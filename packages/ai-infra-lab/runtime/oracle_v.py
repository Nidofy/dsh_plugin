import numpy as np
from oracle_g import distributed

STEPS = {
    "v01-chunked-overlap-v1":["pipelined_gemm_comm_makespan","optimal_overlap_chunk_count"],
    "v02-async-tp-ag-gemm-v1":["ring_step_partner_ranks","overlapped_ring_ag_matmul"],
    "v03-dualpipe-schedule-v1":["split_backward_dependency_dag","schedule_zb_weight_grad_fill"],
    "v04-zero3-prefetch-v1":["zero3_layer_memory_trace","zero3_allgather_forward_reducescatter_step"],
}
GUIDANCE = {
    "pipelined_gemm_comm_makespan":["每块先完成占线传输，再等计算轨空闲才发射乘法。","For each chunk finish the serialized transfer and wait for a free compute lane before multiplication."],
    "optimal_overlap_chunk_count":["逐个比较启动成本、首尾空隙与计算占用造成的跨度变化。","Compare launch overhead, pipeline fill/drain and compute contention across the candidate counts."],
    "ring_step_partner_ranks":["在进程编号环上分别退一位和进一位，两个方向都要处理回绕。","Move one position backward and forward on the rank ring, wrapping at both ends."],
    "overlapped_ring_ag_matmul":["先张贴接收和发送，再计算当前分片；下一轮读入前等待通信句柄。","Post the receive and send, compute the current shard and wait for the handles before consuming the next shard."],
    "split_backward_dependency_dag":["微批方向决定上下游。输入梯度传给上游，权重梯度只占本地设备。","Microbatch direction determines the neighbors. Pass input gradients upstream and keep weight-gradient work local."],
    "schedule_zb_weight_grad_fill":["固定已有发射表，把每个权重梯度放进本地输入反传结束后的第一个空拍。","Preserve the issued slots and place each weight gradient in the first free local cycle after its input gradient."],
    "zero3_layer_memory_trace":["先核算每层持久分片的总和，再单独记当前及下一层的完整临时缓冲。","Count persistent shards across layers separately from the temporary current and next full-weight buffers."],
    "zero3_allgather_forward_reducescatter_step":["两块临时区交替取整层，反向重聚集并将各卡局部梯度求和分片后取平均。","Alternate two buffers for full weights, regather in backward and average the reduced gradient shard."],
}


def overlap_time(compute, volume, bandwidth, startup, count):
    transfer = volume/(bandwidth*1000*count) + startup
    # A modeled 2% compute penalty for each extra active chunk, capped at 16%.
    work = compute * (1 + .02*min(8,count-1)) / count
    return transfer + work + (count-1)*max(transfer,work)


def graph(stages, batches):
    edges = {}
    for m in range(batches):
        ranks = list(range(stages))
        if m%2: ranks.reverse()
        for pos,r in enumerate(ranks):
            def name(rank,op):
                return f"{m}/{rank}/{op}"
            f,b,w = (name(r,op) for op in ["F","Bx","Bw"])
            edges[f] = [] if not pos else [name(ranks[pos-1],"F")]
            edges[b] = [f] + ([name(ranks[pos+1],"Bx")] if pos+1<stages else [])
            edges[w] = [b]
    return edges


def verify(key,step,rng,call,metric,emit,config):
    def run(probes):
        return call("lab_step",dict(key=key,step=step,case={"probes":probes}))
    if key.startswith("v01"):
        probes = [[c,n,b,a,k] for c,n,b,a in [(20,10000,50,1),(200,6400000,32,3),(0,0,4,1)] for k in [1,2,4,8,16]]
        if step.startswith("pipelined"):
            out = run(probes)
            return isinstance(out,list) and None not in out and np.allclose(out,[overlap_time(*p) for p in probes])
        problems = [[p[0],p[1],p[2],p[3],[8,1,4,2,16]] for p in probes[::5]]
        return run(problems)==[min(p[-1],key=lambda k:(overlap_time(*p[:-1],k),k)) for p in problems]
    if step == "ring_step_partner_ranks":
        args = [[r,n] for n in [2,3,4] for r in range(n)]
        return run(args)==[[(r-1)%n,(r+1)%n] for r,n in args]
    if step == "overlapped_ring_ag_matmul":
        x = rng.normal(size=(4,3,5))
        w = rng.normal(size=(4,5,2))
        expected = [np.r_[(x.reshape(-1,5)@wi).ravel(),1] for wi in w]
        return distributed(step,{"shards":x.tolist(),"columns":w.tolist()},expected,call,emit,
                           lambda c,r:c.get("isend",0)==3 and c.get("irecv",0)==3)
    if step == "split_backward_dependency_dag":
        probes = [[2,1],[3,4],[1,2],[4,0]]
        actual=run(probes)
        if not isinstance(actual,list) or len(actual)!=len(probes): return False
        for (s,b),out in zip(probes,actual):
            reference=graph(s,b)
            if not isinstance(out,dict) or set(out)!=set(reference): return False
            if any(sorted(out[k])!=sorted(deps) for k,deps in reference.items()): return False
        return True
    if step == "schedule_zb_weight_grad_fill":
        # Fixed F/Bx schedules are legal causal traces; delays leave holes for eligible Bw work.
        traces = [[["F",0,0,0],["F",0,1,1],["Bx",0,1,2],["Bx",0,0,3],
                   ["F",1,1,5],["F",1,0,6],["Bx",1,0,7],["Bx",1,1,8]],
                  [["F",0,0,0],["F",1,0,1],["Bx",0,0,2],["Bx",1,0,3]], []]
        actual=run([[t,s] for t,s in zip(traces,[2,1,3])])
        if not isinstance(actual,list) or len(actual)!=len(traces): return False
        for events,s,out in zip(traces,[2,1,3],actual):
            if out is None: return False
            filled,peak,saved=out
            if sorted(e for e in filled if e[0]!="Bw")!=sorted(events): return False
            weights=[e for e in filled if e[0]=="Bw"]
            ready={(m,r):t+1 for op,m,r,t in events if op=="Bx"}
            if len(weights)!=len(ready) or {(m,r) for _,m,r,_ in weights}!=set(ready): return False
            slots={(r,t) for _,_,r,t in filled}
            if len(slots)!=len(filled) or any(t<ready[m,r] for _,m,r,t in weights): return False
            used={(r,t) for _,_,r,t in events}
            for _,m,r,t in sorted(weights,key=lambda e:e[3]):
                if any((r,i) not in used for i in range(ready[m,r],t)): return False
                used.add((r,t))
            alive=[0]*s; high=0
            for op,m,r,t in sorted(filled,key=lambda e:e[3]):
                alive[r]+=(op=="F")-(op=="Bw")
                high=max(high,alive[r])
            base=max((t+1 for _,_,_,t in events),default=0) + max((sum(r==i for m,r in ready) for i in range(s)),default=0)
            end=max((t+1 for _,_,_,t in filled),default=0)
            if high!=peak or saved!=s*(base-end): return False
        return True
    if step == "zero3_layer_memory_trace":
        args=[[16,4,3,2],[20,4,1,2],[16,4,5,1],[12,3,0,2]]
        expected=[[n//w*l,[min(d,l-i)*n for i in range(l)]] for n,w,l,d in args]
        return run(args)==expected
    width,lr=4,.03
    x,y=[rng.normal(0,.4,(4,3,width)) for _ in range(2)]
    layers=rng.normal(0,.5,(3,width,width))
    states=[x.reshape(-1,width)]
    for layer in layers: states.append(states[-1] @ layer)
    grad=(states[-1]-y.reshape(-1,width))/len(states[0])
    updated=layers.copy()
    for i in reversed(range(len(layers))):
        updated[i]-=lr*(states[i].T @ grad)
        grad=grad@layers[i].T
    expected=[np.r_[np.concatenate([np.split(w.ravel(),4)[r] for w in updated]),1,1,1,1] for r in range(4)]
    return distributed(step,dict(x=x.tolist(),y=y.tolist(),layers=layers.tolist(),width=width,lr=lr),
                       expected,call,emit,lambda c,r:c.get("all_gather_into_tensor",0)==6 and c.get("reduce_scatter_tensor",0)==3)
