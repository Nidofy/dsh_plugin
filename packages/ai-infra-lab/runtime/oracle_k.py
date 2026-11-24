"""Independent controller-side checks for stage K."""
import numpy as np

STEPS = {
    "k01-varlen-packing-v1": [
        "ffd_pack_batches",
        "varlen_packed_causal_attention"
    ],
    "k02-grpo-loss-v1": [
        "compute_grpo_group_advantages",
        "grpo_clipped_surrogate_loss"
    ],
    "k03-rl-rollout-sched-v1": [
        "quantify_rollout_straggler_bubble",
        "dynamic_queue_rollout_scheduler"
    ],
    "k04-hybrid-2d-mesh-v1": [
        "build_2d_mesh_coords",
        "hybrid_tp_dp_mlp_step"
    ]
}
GUIDANCE = {
    "ffd_pack_batches": [
        "先按长度降序，放入从左数第一个尚能容纳的箱子。",
        "Sort by decreasing length, then place in the first row with enough space."
    ],
    "varlen_packed_causal_attention": [
        "在每个半开区间单独执行缩放点积、下三角屏蔽和稳定 softmax。",
        "Apply scaled causal dot products and stable softmax inside each half-open segment."
    ],
    "compute_grpo_group_advantages": [
        "减组内均值再除以总体标准差。",
        "Center within each group and divide by its population standard deviation."
    ],
    "grpo_clipped_surrogate_loss": [
        "r=exp(new−old)，取裁剪前后优势乘积的较小值；KL 用 expm1(ref−new)−(ref−new)。",
        "Take the minimum of unclipped and clipped advantage products. Evaluate KL with expm1 on the reference-minus-policy log ratio."
    ],
    "quantify_rollout_straggler_bubble": [
        "每组取耗时总和，最长 worker 决定结束时间。",
        "Sum each worker’s assigned lengths. The slowest worker determines the barrier."
    ],
    "dynamic_queue_rollout_scheduler": [
        "完成事件先归还未完成序列，再把队首任务交给空闲工作进程。",
        "Requeue unfinished requests only at completion events, then dispatch to idle workers."
    ],
    "build_2d_mesh_coords": [
        "rank//tp 定位行，rank%tp 定位列。",
        "Use quotient for row and remainder for column."
    ],
    "hybrid_tp_dp_mlp_step": [
        "两层线性前向，平方误差按本地样本平均；复制组间平均梯度后更新。",
        "Use two linear maps and mean squared-error gradients per local batch. Average replica gradients before updating."
    ]
}

from oracle_g import distributed


def training_fixture(rng,steps=5):
    x,y,w0,w1=[rng.normal(0,.45,size=s) for s in [(2,3,4),(2,3,6),(4,5),(5,6)]]
    lr=.08
    case={k:v.tolist() for k,v in dict(x=x,y=y,w0=w0,w1=w1).items()}
    case.update(lr=lr,steps=steps)
    x=x.reshape(-1,4);y=y.reshape(-1,6)
    for _ in range(steps):
        h=x@w0; error=(h@w1-y)/len(x)
        w0,w1=w0-lr*x.T@(error@w1.T),w1-lr*h.T@error
    return case,[np.r_[w0.ravel(),np.split(w1,2,axis=1)[r%2].ravel()] for r in range(4)]


def verify(key,step,rng,call,metric,emit,config):
    def observe(*args):
        return call("lab_step",dict(key=key,step=step,case={"args":[a.tolist() if isinstance(a,np.ndarray) else a for a in args]}))
    if step=="ffd_pack_batches":
        cap=int(config.get("pack_capacity",128))
        if cap not in (64,128,256):return False
        lengths=[63,18,17,9,2,17,4,60,28,49]
        out=observe(lengths,cap)
        if out is None:return False
        bins=[];usage=[]
        for i in sorted(range(len(lengths)),key=lambda i:(-lengths[i],i)):
            loc=next((j for j,v in enumerate(usage) if v+lengths[i]<=cap),len(bins))
            if loc==len(bins):bins.append([]);usage.append(0)
            bins[loc].append(i);usage[loc]+=lengths[i]
        bounds=[[0]+np.cumsum([lengths[i] for i in b]).tolist() for b in bins]
        pos=[[p for i in b for p in range(lengths[i])] for b in bins]
        metric("pack_fill",sum(lengths)/(len(bins)*cap)*100,"%",step,"装箱有效词元占比","Packed token occupancy")
        return out==[bins,bounds,pos]
    if step=="varlen_packed_causal_attention":
        q,k,v=rng.normal(size=(3,13,5));bounds=[0,1,7,9,13]
        expected=[]
        for lo,hi in zip(bounds,bounds[1:]):
            for end in range(lo,hi):
                a=k[lo:end+1]@q[end]/5**.5
                p=np.exp(a-a.max());expected.append(p@v[lo:end+1]/p.sum())
        out=observe(q,k,v,bounds)
        return out is not None and np.max(np.abs(out-np.array(expected)))<1e-6
    if step=="compute_grpo_group_advantages":
        scores=np.array([4,4,4,2,4,6,-1,2,1])
        expected=np.r_[np.zeros(3),*((r-r.mean())/r.std() for r in (scores[3:6],scores[6:]))]
        out=observe(scores,3)
        return out is not None and np.allclose(out,expected)
    if step=="grpo_clipped_surrogate_loss":
        new,old,ref=rng.normal(-2,.4,(3,4,7)); advantages=rng.normal(size=4); mask=rng.random((4,7))>.55
        new[~mask]=1000
        for valid in (mask,np.zeros_like(mask)):
            actual=observe(new,old,ref,advantages,valid,.2,.1)
            if actual is None:return False
            values=[];penalties=[]
            for i,j in zip(*np.where(valid)):
                ratio=np.exp(new[i,j]-old[i,j]);d=ref[i,j]-new[i,j]
                penalties.append(np.expm1(d)-d)
                values.append(min(ratio*advantages[i],np.clip(ratio,.8,1.2)*advantages[i]))
            kl=np.mean(penalties) if penalties else 0
            if not np.allclose(actual,[.1*kl-(np.mean(values) if values else 0),kl]):return False
        return True
    if key.startswith("k03"):
        lengths=[36,1,1,1]*12;workers=4;base=sum(lengths[::workers]);total=sum(lengths)
        if step.startswith("quantify"):
            out=observe(lengths,workers)
            return out is not None and np.allclose(out,[base,1-total/(base*workers)]) and observe([],workers)==[0,0]
        out=observe(lengths,workers,8)
        if out is None:return False
        span,trace=out;ends=[0]*workers;last=[0]*len(lengths);done=[0]*len(lengths)
        for w,j,t,end in trace:
            if not (0<=w<workers and 0<=j<len(lengths) and t>=ends[w] and t>=last[j] and 0<end-t<=8):return False
            ends[w]=end;last[j]=end;done[j]+=end-t
        if done!=lengths or max(ends)!=span:return False
        metric("rollout_speedup",base/span,"x",step,"动态拉取吞吐增益","Dynamic dispatch throughput gain")
        emit("config","rollout_timeline",step=step,timeline=[dict(rank=w,op="compute",startMs=t,endMs=end) for w,j,t,end in trace[:120]],message={"zh":"工作进程分片时间线（模拟毫秒）","en":"Worker chunk timeline in simulated milliseconds"})
        return base/span>=2.2
    if step=="build_2d_mesh_coords":
        for dp,tp in [(2,2),(2,3)]:
            for r in range(dp*tp):
                if observe(r,dp,tp)!=[[i for i in range(dp*tp) if i//tp==r//tp],[i for i in range(dp*tp) if i%tp==r%tp]]:return False
        return True
    case,ref=training_fixture(rng)
    return distributed(step,case,ref,call,emit,lambda ops,r:ops.get("new_group")==4 and ops.get("all_reduce",0)>=15)
