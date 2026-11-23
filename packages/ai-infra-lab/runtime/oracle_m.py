"""Independent controller-side checks for stage M."""
import numpy as np

STEPS = {
    "m01-quant-collapse-v1": [
        "calibrate_channels",
        "unpack_group"
    ],
    "m02-spec-radix-incident-v1": [
        "reject_and_rewind",
        "split_active_edge"
    ],
    "m03-mesh-incident-v1": [
        "mesh_groups",
        "column_input_grad"
    ],
    "m04-grpo-incident-v1": [
        "packed_causal_mask",
        "response_kl"
    ]
}
GUIDANCE = {
    "calibrate_channels": [
        "分别下限钳制再取分数次幂。",
        "Clamp both operands before taking fractional powers."
    ],
    "unpack_group": [
        "低位和高位分别 &15，按顺序交错并减去零点。",
        "Mask both nibbles, interleave, truncate, then subtract the zero point."
    ],
    "reject_and_rewind": [
        "按正残差累积抽样，游标落在提示和成功草稿之后。",
        "Draw from positive residual mass and retain the prompt plus accepted draft tokens."
    ],
    "split_active_edge": [
        "保留原子树，将原引用复制给两个区段。",
        "Carry the old subtree to the suffix and preserve existing pins on both segments."
    ],
    "mesh_groups": [
        "先构造所有行，再构造所有列，只保存自己的句柄。",
        "Construct every row, then every column, retaining only local handles."
    ],
    "column_input_grad": [
        "先做本地误差乘转置权重，再在 TP 行内求和。",
        "Multiply by the local transposed weights and sum the contributions along the TP row."
    ],
    "packed_causal_mask": [
        "同时约束时间、文档相等与有效位置。",
        "Intersect temporal order, document equality and validity."
    ],
    "response_kl": [
        "取 d=logref−logp，按有效位置平均 expm1(d)−d。",
        "Average expm1(d) minus d on active positions, with d equal to reference minus policy log probability."
    ]
}

from oracle_g import distributed
from oracle_k import training_fixture


def verify(key,step,rng,call,metric,emit,config):
    def obs(**c):return call("lab_step",dict(key=key,step=step,case=c))
    if step=="calibrate_channels":
        a=np.array([0.,.1,100.,1e-16]);b=np.array([0.,2.,.1,1e-13])
        result=obs(x=a.tolist(),w=b.tolist())
        return result is not None and np.allclose(result,np.sqrt(np.maximum(a,1e-5)/np.maximum(b,1e-5)))
    if step=="unpack_group":
        width=21;group=5
        x=rng.normal(size=(12,width));x[:,0]*=64
        w=rng.uniform(-1,1,(width,8));w[0]*=.03;w[2]=0
        scale=np.sqrt(np.maximum(abs(x).max(0),1e-5)/np.maximum(abs(w).max(1),1e-5))
        folded=w*scale[:,None]; packets=[]
        for j in range(w.shape[1]):
            blocks=[]
            for i in range(0,width,group):
                v=folded[i:i+group,j];s=max(abs(v).max()/7,1e-8);q=(np.rint(v/s)+8).astype(np.uint8)
                buf=q[::2].copy();buf[:len(q)//2]|=q[1::2]<<4
                blocks.append([buf.tolist(),len(v),s,8])
            packets.append(blocks)
        y=obs(x=x.tolist(),xp=abs(x).max(0).tolist(),wp=abs(w).max(1).tolist(),packets=packets)
        if y is None:return False
        a=np.ravel(y); b=(x.astype(np.float16)@w.astype(np.float16)).astype(float).ravel()
        cosine=float(a@b/(np.linalg.norm(a)*np.linalg.norm(b)))
        metric("projection_cosine",cosine,"cos",step,"与半精度投影的余弦相似度","Cosine against the FP16 projection")
        return cosine>.992
    if step=="reject_and_rewind":
        p,q=np.array([.1,.6,.3]),np.array([.7,.2,.1]);draws=(np.arange(300)+.5)/300
        out=obs(p=p.tolist(),q=q.tolist(),draws=draws.tolist(),prefix=9,accepted=2)
        return out is not None and all(pair==[1 if u<2/3 else 2,11] for pair,u in zip(out,draws)) and len(out)==len(draws)
    if step=="split_active_edge":
        for cut,n in ((1,3),(4,1)):
            node=dict(tokens=[2,4,6,8,10],pages=[13,19,14,11,17],refs=n,children=[])
            out=obs(node=node,cut=cut,active=n)
            if out!=[[n,n],[1,0],node["pages"],node["tokens"][:cut],node["tokens"][cut:]]:return False
        return True
    if step=="mesh_groups":
        return distributed(step,{},[[1,2],[1,4],[5,2],[5,4]],call,emit,lambda ops,r:ops.get("new_group")==4)
    if step=="column_input_grad":
        case,ref=training_fixture(rng)
        return distributed(step,case,ref,call,emit,lambda ops,r:ops.get("all_reduce")==15 and ops.get("new_group")==4)
    if step=="packed_causal_mask":
        ids=[0,0,1,1,1,2,-1,-1];out=obs(ids=ids)
        return out is not None and np.array_equal(out,[[j<=i and ids[i]==ids[j] and ids[i]>=0 for j in range(len(ids))] for i in range(len(ids))])
    p,q=rng.normal(-2,.7,(2,3,8));mask=rng.random((3,8))>.6
    for m in (mask,np.zeros_like(mask)):
        d=(q-p)[m];expect=(np.expm1(d)-d).mean() if d.size else 0.
        val=obs(p=p.tolist(),q=q.tolist(),mask=m.tolist())
        if val is None or val<0 or not np.isclose(val,expect):return False
    trace=obs(trace=True)
    return trace is not None and len(trace)==7 and np.all(np.diff(trace)>0)
