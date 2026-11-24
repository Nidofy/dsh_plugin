from collections import OrderedDict
import hashlib
import json
import numpy as np
from oracle_g import distributed
from oracle_u import hadamard_matrix, packed_weights

STEPS = {
    "z01-rot-sparse-epilogue-v1":["prepare_rotated_tile","pack_sparse_nibbles","scaled_valid_rows"],
    "z02-async-zero3-race-v1":["exchange_rotated_rows","retain_parameter_view","mean_gradient_shard"],
    "z03-rag-cache-cascade-v1":["probe_query_residuals","masked_rerank_batch","versioned_prefix_key"],
    "z04-overload-cascade-v1":["schedule_retry","select_live_clock","remap_balanced_shards"],
}
GUIDANCE = {
    "prepare_rotated_tile":["按容量分桶并核对旋转前后各行范数。","Bucket by capacity and compare row norms before and after rotation."],
    "pack_sparse_nibbles":["每个半字节只写一组，共用缓冲按容量增长。","Write one group per nibble and grow shared scratch space by capacity."],
    "scaled_valid_rows":["分别恢复输入行比例与输出列比例，裁掉补齐行。","Restore activation-row and weight-column scales, then crop padded rows."],
    "exchange_rotated_rows":["先缩放再低位转换，环上按源号在等待之后读取。","Scale before low-bit conversion and read completed ring blocks by original ownership."],
    "retain_parameter_view":["保存独立分片并在前向区释放后重聚集。","Retain an independent shard and regather after forward storage is released."],
    "mean_gradient_shard":["归约后按卡数平均，比较连续四步的权重。","Average the reduced shard by rank count and compare four consecutive updates."],
    "probe_query_residuals":["对每个被选中心转换查询，热桶也遵守扫描预算。","Translate the query for each selected center and enforce the hot-list scan budget."],
    "masked_rerank_batch":["评分仅覆盖有效行前缀，批量上限与长度掩码分别核对。","Score valid row prefixes only and check the batch cap independently of padding."],
    "versioned_prefix_key":["用有序文档修订标识上下文，更新后必须重新取页。","Identify the context by ordered document revisions and miss after an update."],
    "schedule_retry":["先比较下一次完成时刻与原请求期限，再消费一次尝试。","Compare the next possible completion with the original deadline before spending another attempt."],
    "select_live_clock":["让已接纳工作以正时钟运行，并独立决定新准入。","Maintain a positive clock for existing work and decide new admission separately."],
    "remap_balanced_shards":["分配余数并检查最后端点，核对超载回放的限期交付。","Distribute the remainder, check the final endpoint and verify deadline delivery in the replay."],
}


def verify(key,step,rng,call,metric,emit,config):
    def run(**case):
        return call("lab_step",{"key":key,"step":step,"case":case})
    if key.startswith("z01"):
        h=hadamard_matrix(8)
        inputs, expected=[], []
        for n in [5,6,7,9]:
            x=rng.normal(size=(n,8)); x[0]=0
            raw=rng.integers(-7,8,size=(3,8)).astype(float)
            raw[0]=[-3,1,3,0,0,-4,1,5]
            _,_,wr=packed_weights(raw)
            w=wr@h
            inputs.append([x.tolist(),w.tolist()])
            expected.append((x,w,wr))
        if step=="prepare_rotated_tile":
            out=run(inputs=inputs)
            if not out or len(out)!=len(expected):return False
            for i,((x,w,wr),(xr,rot,n,seen)) in enumerate(zip(expected,out)):
                padded=np.pad(x@h,((0,(8 if i<3 else 16)-len(x)),(0,0)))
                if n!=len(x) or seen!=(1 if i<3 else 2) or np.shape(xr)!=padded.shape or not np.allclose(xr,padded) or not np.allclose(rot,wr):return False
            return True
        if step=="pack_sparse_nibbles":
            mats=[x[2] for x in expected]
            out=run(matrices=[w.tolist() for w in mats])
            if not out or len(out)!=len(mats):return False
            for w,(values,meta,capacity,allocs) in zip(mats,out):
                vals,indices,_=packed_weights(w)
                if not np.array_equal(vals,values) or not np.array_equal(meta,indices) or capacity!=64 or allocs!=1:return False
            return True
        out=run(inputs=inputs)
        if not out or len(out)!=len(expected):return False
        cosines=[]
        for y,(x,w,wr) in zip(out,expected):
            actual=np.asarray(y); target=x@w.T
            if actual.shape!=target.shape or np.linalg.norm(actual-target)>0.025*np.linalg.norm(target):return False
            cosines.append(float(np.vdot(actual,target)/(np.linalg.norm(actual)*np.linalg.norm(target))))
        metric("min_projection_cosine",min(cosines),"ratio",step,"最小输出余弦","Minimum output cosine")
        return min(cosines)>.995
    if key.startswith("z02"):
        import torch
        d,lr=4,.015
        w=rng.normal(0,.25,(d,d)).astype(np.float32)
        xs=rng.normal(0,.5,(4,4,2,d)).astype(np.float32)
        if step=="exchange_rotated_rows":xs[:,0,0,0]=1200
        ys=rng.normal(0,.4,(4,4,8,d)).astype(np.float32)
        case=dict(width=d,lr=lr,inputs=xs.tolist(),targets=ys.tolist(),weight=w.ravel().tolist())
        def reconstruct(a,i):
            y=a.reshape(-1,d)@hadamard_matrix(d)
            peak=6 if i%2==0 else 448
            scale=np.maximum(np.max(abs(y),axis=1,keepdims=True),1e-12)/peak
            z=np.clip(y/scale,-peak,peak)
            if i%2:
                codes=torch.tensor(z,dtype=torch.float32).to(torch.float8_e4m3fn).float().numpy()
            else:
                levels=np.array([0,.5,1,1.5,2,3,4,6])
                codes=np.sign(z)*levels[np.abs(abs(z)[...,None]-levels).argmin(-1)]
            return (codes*scale).astype(np.float32)
        if step=="exchange_rotated_rows":
            expected=[np.concatenate([reconstruct(xs[i],i).ravel() for i in range(2)])]*4
            return distributed(step,case,expected,call,emit,lambda c,r:c.get("irecv",0)==6 and c.get("isend",0)==6)
        if step=="retain_parameter_view":
            return distributed(step,case,[w.ravel()]*4,call,emit,lambda c,r:c.get("all_gather_into_tensor",0)>=2)
        for i in range(4):
            x=reconstruct(xs[i],i)
            hidden=x@w
            diff=(hidden@w-ys[i].mean(0))/len(x)
            w=w-lr*(hidden.T@diff + x.T@(diff@w.T))
        return distributed(step,case,np.split(w.ravel(),4),call,emit,lambda c,r:c.get("reduce_scatter_tensor",0)==4 and c.get("irecv",0)==12)
    if key.startswith("z03"):
        centers=np.array([[100.,20.],[-40.,-50.]])
        q=np.array([100.01,20.02])
        vec=np.vstack([q+rng.normal(0,.08,(5,2)),centers[0]+rng.normal(3,.2,(59,2)),centers[1]+rng.normal(1,.5,(8,2))])
        labels=np.array([0]*64+[1]*8)
        lists=[[[i,(v-centers[b]).tolist()] for i,v in enumerate(vec) if labels[i]==b] for b in range(2)]
        docs=[[[i+1.,i+3.,999.],2] for i in range(len(vec))]
        ordered=np.argsort(((vec-q)**2).sum(1),kind="stable")[:5].tolist()
        if step=="probe_query_residuals":
            result=run(query=q.tolist(),centers=centers.tolist(),lists=lists,cap=8)
            if not result or result[1]!=16:return False
            hits=len(set(result[0])&set(ordered))/5
            metric("recall_at_5",hits,"ratio",step,"热桶前五召回","Hot-list Recall@5")
            return hits>=.9 and result[0]==ordered
        if step=="masked_rerank_batch":
            return run(args=[[[1,3,999],[8,77,-1],[0,9,7],[3,4,5],[1,2,3]],[2,1,0,3,2],2])==[[2,8,0,4,1.5],[2,2,1]]
        base=[1]*len(vec)
        requests=[]
        for question,edit in [("价格|?",False),("价格|?",False),("价格|?",True),("other",False),("价格|?",True)]:
            rev=base.copy()
            if edit:rev[ordered[0]]=2
            requests.append([question,q.tolist(),rev])
        result=run(requests=requests,centers=centers.tolist(),lists=lists,docs=docs)
        if not result or len(result)!=len(requests):return False
        cache=OrderedDict()
        for (text,_,rev),(ids,reads,batches,key,hit,keys) in zip(requests,result):
            ranked=sorted(ordered,reverse=True)
            data=json.dumps([text,[[str(i),rev[i]] for i in ranked]],ensure_ascii=False,separators=(",",":")).encode()
            want=hashlib.sha256(data).hexdigest()
            if ids!=ranked or reads!=16 or batches!=[2,2,1] or want!=key or hit!=(want in cache):return False
            cache[want]=True
            cache.move_to_end(want)
            while len(cache)>2:cache.popitem(last=False)
            if keys!=list(cache):return False
        return True
    if step=="schedule_retry":
        probes=[[a,5,d,4,o,3] for a in [1,2,3,4] for d in [7,9,12] for o in [1,4]]
        return run(probes=probes)==[5+2**(a-1) if a<3 and o<4 and 8+2**(a-1)<=d else None for a,_,d,_,o,_ in probes]
    if step=="select_live_clock":
        probes=[[2,c,40,20,[2,1]] for c in [40,60,110,200,230]]
        return run(probes=probes)==[[1,False],[1,True],[1,True],[2,True],[2,True]]
    probes=[[11,3],[2,5],[0,4],[21,4]]
    actual=run(probes=probes)
    if not actual or len(actual)!=len(probes):return False
    for (n,p),bounds in zip(probes,actual):
        if len(bounds)!=p or [i for a,b in bounds for i in range(a,b)]!=list(range(n)):return False
        if [b-a for a,b in bounds]!=[len(c) for c in np.array_split(np.arange(n),p)]:return False
    requests=[[i,3*i,80 if i%13==0 else 4,3*i+8] for i in range(30)]
    out=run(requests=requests,caps=[[200,200,200],[200,85,200],[100,200,200]],world=3,elements=11)
    if not out:return False
    good,retries,bubbles,bounds=out
    metric("deadline_goodput",good/len(requests),"ratio",step,"原始期限内产出","Original-deadline goodput")
    return good/len(requests)>=.85 and retries==0 and bubbles>0 and bounds==actual[0]
