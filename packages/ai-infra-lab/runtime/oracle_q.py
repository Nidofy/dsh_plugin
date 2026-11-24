import numpy as np

STEPS = {
    "q01-multi-lora-sgmv-v1": [
        "group_tokens_by_adapter",
        "multi_lora_sgmv_forward"
    ],
    "q02-agent-kv-retention-v1": [
        "critical_pause_threshold_sec",
        "simulate_agent_pause_pool"
    ],
    "q03-bounded-prefix-router-v1": [
        "score_replica_affinity",
        "route_stream_bounded_load"
    ],
    "q04-slo-admission-v1": [
        "compute_slo_goodput_metrics",
        "deadline_aware_admission"
    ]
}
GUIDANCE = {
    "group_tokens_by_adapter": [
        "排序索引指向原行，基座行在排序表中保留但不进入适配器段。",
        "Retain base-only rows in the permutation but omit them from adapter spans."
    ],
    "multi_lora_sgmv_forward": [
        "用原行编号散射增量，整批共享一次基座投影。",
        "Scatter adapter deltas to original row indices after a single shared base projection."
    ],
    "critical_pause_threshold_sec": [
        "同一前缀的重算费用除以每秒驻留费用。",
        "Divide prefix recomputation cost by its residency cost per second."
    ],
    "simulate_agent_pause_pool": [
        "回收已经结束的驻留，再比较占用、往返传输和重算代价。",
        "Expire completed pins before comparing occupancy, round-trip transfer and rebuild costs."
    ],
    "score_replica_affinity": [
        "第一个缺失块之后的命中不能延长连续前缀。",
        "A hit after the first gap cannot extend the reusable prefix."
    ],
    "route_stream_bounded_load": [
        "先按加入请求后的平均负载设上界，再在可用实例里评分。",
        "Bound post-arrival active load before scoring eligible replicas."
    ],
    "compute_slo_goodput_metrics": [
        "首词和词间隔分开计数，用同一请求的交集算双达标。",
        "Count first-token and gap targets independently and intersect within each request."
    ],
    "deadline_aware_admission": [
        "拒绝的任务不占服务时段，下一项的队尾保持原值。",
        "A rejected request consumes no service slot and leaves the queue tail unchanged."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def run(*args):
        return call('lab_step',dict(key=key,step=step,case={'args':list(args)}))
    if step=='group_tokens_by_adapter':
        return run([2,-1,0,2,-1,0])==[[1,4,2,5,0,3],[[0,2,4],[2,4,6]]] and run([])==[[],[]]
    if step=='multi_lora_sgmv_forward':
        x,w=rng.normal(size=(9,5)),rng.normal(size=(5,4))
        a=[rng.normal(size=(5,d)) for d in (1,3)];b=[rng.normal(size=(d,4)) for d in (1,3)]
        ids=[1,0,1,-1,0,1,-1,0,0];scales=[.5,1.4]
        expected=[row@w+(0 if j<0 else row@a[j]@b[j]*scales[j]) for row,j in zip(x,ids)]
        out=run(x.tolist(),w.tolist(),[v.tolist() for v in a],[v.tolist() for v in b],ids,scales)
        return out is not None and np.max(np.abs(np.asarray(out)-expected))<1e-6
    if step=='critical_pause_threshold_sec':
        return run(512,32,64,.001,2)==.9765625 and run(256,32,64,0,2)=='unbounded'
    if step=='simulate_agent_pause_pool':
        events=[[0,1,3],[.5,10,2],[2,2,4],[4,2,6]]
        return run(events,4,8,2)==[['pin','swap','swap','reject'],11.,.25] and run([[0,10,2]],4,2,4)==[['recompute'],10.5,0.]
    if step=='score_replica_affinity':
        return run([1,2,3],[[1,3],[1,2],[3]],[0,3,1],4,1)==[4,5,-1]
    if step=='route_stream_bounded_load':
        from math import ceil
        from collections import OrderedDict
        # Interleaved repeated prefixes give a round-robin baseline cold misses over the same arrivals.
        requests=[[i,5 if i%4==0 else 2,[i%3,(i%3)+10]] for i in range(48)]
        out=run(requests,4,1.5,4)
        if out is None:return False
        routes,hits=out
        active=[[] for _ in range(4)]; caches=[OrderedDict() for _ in active];observed=0
        rr=[OrderedDict() for _ in active];baseline=0
        def touch(c,prefix):
            was=all(b in c for b in prefix)
            for b in prefix:
                c[b]=True;c.move_to_end(b)
                if len(c)>4:c.popitem(last=False)
            return was
        if len(routes)!=len(requests):return False
        for i,((time,dur,prefix),r) in enumerate(zip(requests,routes)):
            if r not in range(4):return False
            loads=[sum(end>time for end in bucket) for bucket in active]
            cap=ceil((sum(loads)+1)*1.5/4)
            if loads[r]+1>cap:return False
            scores=[4*sum(all(b in c for b in prefix[:k]) for k in range(1,len(prefix)+1))-l for c,l in zip(caches,loads)]
            eligible=[j for j in range(4) if loads[j]<cap]
            if r!=min(eligible,key=lambda j:(-scores[j],loads[j],j)):return False
            observed+=touch(caches[r],prefix);baseline+=touch(rr[i%4],prefix);active[r].append(time+dur)
        metric('prefix_hits',observed,'requests',step,'完整前缀命中请求数','Requests with a full prefix hit')
        return observed==hits and hits>baseline
    if step=='compute_slo_goodput_metrics':
        out=run([[0,[3,5,7]],[0,[10,11]],[0,[3,4,10]],[2,[]],[1,[3]]],5,4)
        return out is not None and np.allclose(out,[.6,.6,.8,.4])
    return run([0,1,2,6],[6,50,1,2],2)==[True,False,False,True] and run([0,2],[4,1],2)==[True,True]
