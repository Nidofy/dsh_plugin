"""Independent controller-side checks for stage L."""
import numpy as np

STEPS = {
    "l01-bpe-mmap-shard-v1": [
        "bpe_merge_step",
        "slice_mmap_token_stream"
    ],
    "l02-prefetch-pipeline-v1": [
        "simulate_dataloader_timeline",
        "minimum_stall_free_workers"
    ],
    "l03-topology-routing-v1": [
        "count_spine_crossings_ring",
        "hierarchical_ring_time_us"
    ],
    "l04-kernel-autotuner-v1": [
        "prune_invalid_kernel_configs",
        "autotune_tiled_kernel"
    ]
}
GUIDANCE = {
    "bpe_merge_step": [
        "命中时消费两项，未命中只消费一项。",
        "Advance by two after a match and by one otherwise."
    ],
    "slice_mmap_token_stream": [
        "按文档累加 floor((长度−1)/S) 个窗口，以 (step×world+rank)×B 定位。",
        "Prefix-sum the valid windows per document and locate the batch by global step and replica."
    ],
    "simulate_dataloader_timeline": [
        "生产须等前次写入和空槽，消费须等本批就绪及上批计算完成。",
        "Production waits for its predecessor and a slot. Consumption waits for readiness and previous compute."
    ],
    "minimum_stall_free_workers": [
        "需求为 ceil(准备/计算)，可启动数受主机核数限制。",
        "Round the preparation-to-compute ratio up, then cap the actual count at the host core limit."
    ],
    "count_spine_crossings_ring": [
        "先比较节点，再比较机架，每条边只入一个桶。",
        "Compare nodes before racks and add each edge to exactly one bucket."
    ],
    "hierarchical_ring_time_us": [
        "双向阶段数 2(p−1)，搬运 2(1−1/p)M；分层的跨机消息仅 M/g。",
        "Use 2(p−1) startups and 2(1−1/p)M bytes. Each rail exchanges M/g between nodes."
    ],
    "prune_invalid_kernel_configs": [
        "SRAM=2K(M+N)×stages，寄存器数=M×N+8×32×warps。",
        "Shared bytes are 2K(M+N) times stages. Registers include MN accumulators and eight temporaries per lane."
    ],
    "autotune_tiled_kernel": [
        "逐个重复计时，先取中位数，再做跨候选的最小化。",
        "Take a median for each candidate before selecting the minimum across candidates."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def submit(**case):return call('lab_step',dict(key=key,step=step,case=case))
    def observe(*args):return submit(args=args)
    if step=='bpe_merge_step':
        return all(observe(tokens,pair,9)==out for tokens,pair,out in [
            ([4,4,4,4,4],[4,4],[9,9,4]),([7,8,7,8,8],[7,8],[9,9,8]),([],[2,1],[])])
    if step=='slice_mmap_token_stream':
        data=rng.integers(0,499,81);cuts=[0,3,26,58,81];seq=5;batch=2;world=3
        windows=[i for s,e in zip(cuts,cuts[1:]) for i in range(s,e-seq,seq)]
        for rank in (0,2):
            steps=[0,1,2,93,1]
            actual=submit(data=data.tolist(),offsets=cuts,args=[batch,seq,rank,world],steps=steps)
            expect=[]
            for n in steps:
                starts=[windows[((n*world+rank)*batch+b)%len(windows)] for b in range(batch)]
                expect.append([[data[s:s+seq].tolist() for s in starts],[data[s+1:s+seq+1].tolist() for s in starts]])
            if actual is None or actual["windows"]!=expect:return False
        # Seek near both ends of a 32 MiB sparse corpus. Eager full-file reads exceed this working-set budget.
        tail=8*1024*1024
        actual=submit(data=data.tolist(),tail=tail,offsets=[0,tail+len(data)],args=[1,4,0,1],steps=[0,tail//4,0])
        window=[[data[:4].tolist()],[data[1:5].tolist()]]
        if actual is None or actual["windows"]!=[window]*3:return False
        metric("mapped_working_set",actual["extra_kib"],"KiB",step,"稀疏语料窗口新增驻留峰值","Peak extra resident memory for sparse corpus windows")
        return actual["extra_kib"]<8192
    if step=='simulate_dataloader_timeline':
        prep=[2,1,1,8,1,1,4]; compute=[4,4,3,2,5,2,1]
        for depth in (1,2,4):
            out=observe(prep,compute,depth)
            if out is None:return False
            # Independent integer-tick simulation reserves a slot until the consumer takes it.
            ready=[];starts=[];stall=[];queue=[];io=None;gpu=0;last=0;i=0
            for tick in range(100):
                if io is not None and io==tick:
                    ready.append(tick);queue.append(i-1);io=None
                if tick>=gpu and queue:
                    j=queue.pop(0);starts.append(tick);stall.append(tick-last)
                    gpu=tick+compute[j];last=gpu
                if i<len(prep) and io is None and len(queue)<depth:
                    io=tick+prep[i];i+=1
            levels=[min(depth,sum(t<=start for t in ready[j:])) for j,start in enumerate(starts)]
            if out!=[ready,starts,stall,levels]:return False
        emit('config','prefetch_timeline',step=step,timeline=[dict(rank=1,op='compute',startMs=s,endMs=s+d) for s,d in zip(starts,compute)]+[dict(rank=0,op='memory',startMs=end-d,endMs=end) for end,d in zip(ready,prep)],message={"zh":"生产和消费的模拟时间","en":"Simulated producer and consumer times"})
        return True
    if step=='minimum_stall_free_workers':
        return observe(9,2,4)==[5,4,False] and observe(4,2,8)==[2,2,True]
    if step=='count_spine_crossings_ring':
        return observe([[0,0],[0,0],[1,0],[2,1]],4)==[1,1,2] and observe([[0,0]],1)==[1,0,0]
    if step=='hierarchical_ring_time_us':
        for n,g in ((1,4),(4,8),(4,1)):
            m=262144;alpha=2
            def cost(p,bw,b):return 2*(p-1)*alpha+2*(p-1)*b/(p*bw*1000)
            expected=[cost(n*g,50 if n>1 else 900,m),cost(g,900,m)+cost(n,50,m/g)]
            out=observe(m,n,g,900,50,alpha)
            if out is None or not np.allclose(out,expected):return False
        return True
    bm=int(config.get("block_m",32))
    if bm not in (16,32,64):return False
    configs=[[m,n,k,w,s] for m in sorted({8,bm,128}) for n in (16,64) for k in (16,64) for w in (2,8) for s in (1,3)]
    if step.startswith("prune"):
        expected=[v for v in configs if (v[0]*v[2]+v[2]*v[1])*2*v[4]<=16384 and v[0]*v[1]+256*v[3]<=4096]
        return observe(configs,16384,4096)==expected
    candidates=[[m,32,32,4,1] for m in (8,bm,128)]
    out=submit(configs=candidates,warm=3,rep=9)
    if out is None:return False
    (best,medians),samples=out
    if any(len(times)!=12 for times in samples):return False
    measured=[np.median(times[3:]) for times in samples]
    metric("best_kernel_ns",float(min(measured)),"ns",step,"预热后的最佳中位耗时","Best post-warmup median")
    return np.array_equal(medians,measured) and best==candidates[np.argmin(measured)]
