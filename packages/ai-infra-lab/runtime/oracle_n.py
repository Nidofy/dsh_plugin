import numpy as np

STEPS = {
    "n01-chunk-linear-attn-v1": [
        "recurrent_linear_step",
        "chunkwise_linear_attention"
    ],
    "n02-rolling-swa-kv-v1": [
        "rolling_kv_ring_step",
        "hybrid_backbone_kv_bytes"
    ],
    "n03-block-sparse-attn-v1": [
        "pool_block_landmarks",
        "causal_block_sparse_attention"
    ],
    "n04-tiered-kv-offload-v1": [
        "layer_prefetch_exposed_stall",
        "two_tier_kv_table_step"
    ]
}
GUIDANCE = {
    "recurrent_linear_step": [
        "外积沿特征维累加，每个查询读取更新后的状态。",
        "Read the updated outer-product state at each query."
    ],
    "chunkwise_linear_attention": [
        "把块内的因果衰减和进入本块的旧状态分别计算。",
        "Separate causal decay inside a block from decay of its incoming state."
    ],
    "rolling_kv_ring_step": [
        "用绝对位置取模写槽，再按时间顺序查找有效槽。",
        "Write by absolute position modulo capacity, then gather valid slots chronologically."
    ],
    "hybrid_backbone_kv_bytes": [
        "先分别计算全长层数与封顶层数，再计入键和值。",
        "Count full and capped layers separately and include both keys and values."
    ],
    "pool_block_landmarks": [
        "最后一个不足块长的地标只除以真实行数。",
        "Divide a partial final block by its actual number of rows."
    ],
    "causal_block_sparse_attention": [
        "在历史块上排序，合并两个固定块后裁到当前位置。",
        "Rank past blocks, union the two mandatory blocks and clip at the query."
    ],
    "layer_prefetch_exposed_stall": [
        "传输时间扣掉前序层可重叠计算的毫秒数。",
        "Subtract the available layer-compute overlap from the transfer time."
    ],
    "two_tier_kv_table_step": [
        "重访问要刷新最近使用顺序，回写只针对被改动的页。",
        "Refresh recency on hits and write back modified victims only."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def run(*args):
        return call('lab_step',dict(key=key,step=step,case={'args':list(args)}))
    if step in ('recurrent_linear_step','chunkwise_linear_attention'):
        chunk=int(config.get('chunk_size',16))
        for length,decay in [(1,0.),(21,.82),(65,1.)]:
            q,k,v=(rng.normal(size=(length,d)) for d in (4,4,3))
            lag=np.arange(length)[:,None]-np.arange(length)
            weights=np.where(lag>=0,decay**np.maximum(lag,0),0)
            expected=((q@k.T)*weights)@v
            for n in ([chunk,3] if step.startswith('chunkwise') else [None]):
                out=run(q.tolist(),k.tolist(),v.tolist(),decay,*([n] if n else []))
                if out is None or np.shape(out)!=expected.shape or np.max(np.abs(out-expected))>=1e-5:return False
        metric('state_elements',12,'elements',step,'单头状态元素','Elements in one head state')
        return True
    if step=='rolling_kv_ring_step':
        k,v=rng.normal(size=(11,3)),rng.normal(size=(11,2))
        for width in (1,4,15):
            out=run(k.tolist(),v.tolist(),width)
            if out is None:return False
            y,rk,rv=out
            for i,keyvec in enumerate(k):
                start=max(0,i-width+1);w=k[start:i+1]@keyvec/np.sqrt(3);a=np.exp(w-w.max())
                if y[i] is None or not np.allclose(y[i],a@v[start:i+1]/a.sum()):return False
            for i in range(max(0,len(k)-width),len(k)):
                if not np.allclose(rk[i%width],k[i]) or not np.allclose(rv[i%width],v[i]):return False
        return True
    if step=='hybrid_backbone_kv_bytes':
        return all(run(11,4,7,n,32,2)==sum(2*32*2*(n if l%4==0 else min(n,7)) for l in range(1,12)) for n in (4,21))
    if step=='pool_block_landmarks':
        k=rng.normal(size=(17,4))
        return all((lambda v:v is not None and np.allclose(v,[g.mean(0) for g in np.split(k,np.arange(b,17,b))]))(run(k.tolist(),b)) for b in (1,4,32))
    if step=='causal_block_sparse_attention':
        k,v,q=rng.normal(size=(37,4)),rng.normal(size=(37,3)),rng.normal(size=4)
        for pos,top in [(0,0),(13,0),(17,1),(28,2)]:
            block=4; now=pos//block
            past=sorted(range(1,now),key=lambda b:(-sum(float(row@q) for row in k[b*block:(b+1)*block]),b))[:top]
            ids=[i for i in range(pos+1) if i//block in {0,now,*past}]
            score=k[ids]@q/2;a=np.exp(score-score.max());expect=a@v[ids]/a.sum()
            for perturb in (False,True):
                keys=k.copy();values=v.copy()
                if perturb:keys[pos+1:]+=1000;values[pos+1:]-=500
                out=run(q.tolist(),keys.tolist(),values.tolist(),pos,block,top)
                if out is None or out[1]!=ids or not np.allclose(out[0],expect) or out[2]!=len(ids)*v.strides[0]:return False
        metric('value_bytes',out[2],'B',step,'实际聚集的值字节','Gathered value bytes')
        return True
    if step=='layer_prefetch_exposed_stall':
        return all(run(.25,1000000,8,8,a)==max(0,1-.25*a) for a in (0,2,8))
    ops=[['write',1],['read',2],['read',1],['write',3],['read',4],['read',1],['read',5],['read',1]]
    return run(2,ops)==[2,1,2,2,[5,1]] and run(1,[])==[0,0,0,0,[]]
