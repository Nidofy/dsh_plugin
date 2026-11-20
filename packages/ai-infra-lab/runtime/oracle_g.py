import hashlib
import json
import math
import numpy as np

STEPS={"g01-mla-absorption-v1":["mla_naive_decode_step","mla_absorbed_decode_step"],
       "g02-moe-ep-v1":["topk_capacity_dispatch","ep_all_to_all_exchange"],
       "g03-ring-attention-v1":["causal_ring_attention","striped_vs_contiguous_load_ratio"],
       "g04-checkpoint-goodput-v1":["checkpoint_policy","pack_shards","restore_shards","diagnose_stragglers"]}
GUIDANCE={
    "mla_naive_decode_step":("显式解压每个头，再按序列轴归一化。","Expand each head and normalize across positions."),
    "mla_absorbed_decode_step":("先收缩查询与键投影，再在低秩空间累加值。","Contract query with key projection, then aggregate in latent space."),
    "topk_capacity_dispatch":("先定前 K 名，再按词元和槽位顺序消耗每位专家的配额。","Choose top K first, then consume expert slots in token and slot order."),
    "ep_all_to_all_exchange":("同步计数后成对收发，返回时按原词元和门控权重合并。","Exchange counts, post matching peers, then combine replies in source order with gate weights."),
    "causal_ring_attention":("逐块更新行最大值，收到未来位置的整行时保留原累加器。","Update row maxima per block. Preserve the accumulator when a whole block lies in the future."),
    "striped_vs_contiguous_load_ratio":("逐行数可见键，再按对应布局累加到进程。","Count visible keys per row and accumulate into its owner under each layout."),
    "checkpoint_policy":("把写盘占比和失败后期望重算占比相加。","Add the save-time fraction and expected recomputation fraction."),
    "pack_shards":("按名字保存数据并对规范 JSON 字节取 SHA-256。","Store each named shard and hash its canonical JSON bytes with SHA-256."),
    "restore_shards":("先核对所有名字与摘要，完整通过后才返回状态。","Check all names and digests before returning any state."),
    "diagnose_stragglers":("将每个进程的计算和通信时长分别与同组中位数比较。","Compare compute and communication times separately against peer medians.")}


def distributed(step, case, expected, call, emit, require, identical=False):
    reply=call("distributed",dict(step=step,case=case,size=4),timeout=33)
    if "diagnosis" in reply:
        raise ValueError(reply["diagnosis"])
    rows=reply["ranks"]
    if len({r["pid"] for r in rows})!=4: return False
    if identical and any(r['value']!=rows[0]['value'] for r in rows):return False
    emit("config","rank_timeline",step=step,timeline=[t for r in rows for t in r["trace"]],
         message={"zh":"四个进程的实际通信原语","en":"Actual communication calls across four ranks"})
    return all(r["uid"]==65534 and r["value"] is not None and require(r["counts"],i)
               and np.allclose(r["value"],expected[i],rtol=1e-5,atol=1e-5) for i,r in enumerate(rows))


def routing(scores,k,cap):
    ids=np.argsort(-scores,axis=1,kind="stable")[:,:k]
    logits=np.take_along_axis(scores,ids,axis=1)
    weights=np.exp(logits-logits.max(1,keepdims=True)); weights/=weights.sum(1,keepdims=True)
    keep=np.zeros(ids.shape,dtype=bool)
    used=np.zeros(scores.shape[1],dtype=int)
    for i,row in enumerate(ids):
        for j,expert in enumerate(row):
            if used[expert]<cap:
                keep[i,j]=True; used[expert]+=1
    return ids,weights,keep


def verify(key,step,rng,call,metric,emit):
    def observe(c): return call("lab_step",dict(key=key,step=step,case=c))
    if key.startswith("g01"):
        for n in (17,31):
            h,d,r,p=4,8,4,2
            q,c,uk,uv,out,qp,kp=[rng.normal(0,.35,size=size) for size in [(h,d),(n,r),(h,r,d),(h,r,d),(h,d,5),(h,p),(n,p)]]
            keys=np.einsum("nr,hrd->hnd",c,uk); vals=np.einsum("nr,hrd->hnd",c,uv)
            scores=(np.einsum("hd,hnd->hn",q,keys)+qp@kp.T)/math.sqrt(d+p)
            a=np.exp(scores-scores.max(1,keepdims=True)); a/=a.sum(1,keepdims=True)
            expected=np.einsum("hn,hnd,hdo->o",a,vals,out)
            actual=observe({name:v.tolist() for name,v in zip(["q","latent","uk","uv","out","qpos","kpos"],[q,c,uk,uv,out,qp,kp])})
            if actual is None or not np.allclose(actual["output"],expected,rtol=1e-5,atol=1e-5): return False
            if step=="mla_absorbed_decode_step" and actual["peak"]>=n*h*d: return False
        ratio=(2*h*d+p)/(r+p)
        metric("cache_reduction",ratio,"x",step,"显式缓存与低秩缓存之比","Expanded to latent cache ratio")
        return ratio>=4
    if key.startswith("g02"):
        n=13
        scores=rng.normal(size=(n,4)); scores[:5,0]+=3; scores[0]=[1,1,1,1]
        ids,weights,keep=routing(scores,2,4)
        if step=="topk_capacity_dispatch":
            actual=observe(dict(scores=scores.tolist(),k=2,capacity=4))
            return actual is not None and np.array_equal(actual[0],ids) and np.allclose(actual[1],weights) and np.array_equal(actual[2],keep)
        x,w1,w2=[rng.normal(size=shape) for shape in [(n,3),(4,3,5),(4,5,3)]]
        bounds=[0,2,7,10,13]; y=np.zeros_like(x)
        for i,j in np.argwhere(keep):
            e=ids[i,j]; y[i]+=weights[i,j]*(np.maximum(0,x[i]@w1[e])@w2[e])
        case={k:v.tolist() for k,v in dict(x=x,w1=w1,w2=w2,scores=scores).items()}
        case.update(bounds=bounds,k=2,capacity=4)
        return distributed(step,case,[y[a:b] for a,b in zip(bounds,bounds[1:])],call,emit,
                           lambda ops,i: ops.get("all_gather")==1 and ops.get("isend",0)>0 and ops.get("irecv",0)>0)
    if step=="striped_vs_contiguous_load_ratio":
        for n in (16,32):
            ids=np.arange(n); contiguous=np.split(ids,4); striped=[ids[i::4] for i in range(4)]
            chunks=np.split(ids,8); paired=[np.r_[chunks[i],chunks[7-i]] for i in range(4)]
            ratios=[]
            for plan in (contiguous,striped,paired):
                loads=[(v+1).sum() for v in plan];ratios.append(max(loads)/min(loads))
            actual=observe({"args":[n,4]})
            if actual is None or not np.allclose(actual,ratios): return False
        return True
    if step=="causal_ring_attention":
        n,d=16,4
        q,k,v=[rng.normal(size=(n,d)) for _ in range(3)]
        scores=q@k.T/math.sqrt(d);scores[np.triu_indices(n,1)]=-np.inf
        a=np.exp(scores-scores.max(1,keepdims=True)); full=(a/a.sum(1,keepdims=True))@v
        for striped in (False,True):
            ids=np.arange(n); indices=[ids[i::4] for i in range(4)] if striped else np.split(ids,4)
            case=dict(q=q.tolist(),k=k.tolist(),v=v.tolist(),indices=[v.tolist() for v in indices],striped=striped)
            if not distributed(step,case,[full[g] for g in indices],call,emit,
                               lambda ops,i:ops.get("isend")==3 and ops.get("irecv")==3 and len(ops)==2):return False
        return True
    if step=="checkpoint_policy":
        for m,c in [(28800,30),(3600,8)]:
            t=math.sqrt(2*m*c); expected=[t,1-c/t-t/(2*m)]
            result=observe({"args":[m,c]})
            if result is None or not np.allclose(result,expected):return False
        return True
    if step=="diagnose_stragglers":
        return observe({"args":[[[10,2],[31,2],[11,9],[10,2]]]})=={"compute":[1],"communication":[2]}
    shards={"r0":[1,3,5],"r1":[4,6],"r2":[]}
    digest=lambda v:hashlib.sha256(json.dumps(v,separators=(",",":"),allow_nan=False).encode()).hexdigest()
    checkpoint={"shards":shards,"sha256":{k:digest(v) for k,v in shards.items()}}
    if step=="pack_shards":return observe({"args":[shards]})==checkpoint
    if observe({"checkpoint":checkpoint})!={"restored":shards}:return False
    checkpoint["shards"]["r0"]=[99]
    if observe({"checkpoint":checkpoint})!={"rejected":True}:return False
    del checkpoint["sha256"]["r1"]
    return observe({"checkpoint":checkpoint})=={"rejected":True}
