import numpy as np

STEPS = {
    "p01-xor-swizzle-v1": [
        "xor_swizzle_col",
        "audit_swizzled_tile_banks"
    ],
    "p02-async-pipeline-v1": [
        "emit_software_pipeline_schedule",
        "verify_pipeline_hazards"
    ],
    "p03-stream-k-split-v1": [
        "wave_quantization_utilization",
        "stream_k_partition_iters"
    ],
    "p04-epilogue-fusion-v1": [
        "unfused_linear_gate_quant",
        "tiled_epilogue_swiglu_int8"
    ]
}
GUIDANCE = {
    "xor_swizzle_col": [
        "按行相位取低位异或，行号本身不参与搬移。",
        "XOR the low phase bits into the column while preserving the row."
    ],
    "audit_swizzled_tile_banks": [
        "先查每行物理列是否是排列，再数同行及同列银行的重数。",
        "Check the row permutations before counting bank multiplicities along each axis."
    ],
    "emit_software_pipeline_schedule": [
        "先装满空槽，等对应块就绪、消费后再发下一轮加载。",
        "Prime free slots, wait for the matching tile and refill after consumption."
    ],
    "verify_pipeline_hazards": [
        "记录每槽所属块与待定状态，覆盖或先用后等都应拒绝。",
        "Track the tile and pending state per slot to catch overwrites and early consumption."
    ],
    "wave_quantization_utilization": [
        "最后一个非满波也占用完整一轮的资源。",
        "A partially occupied final wave still reserves all multiprocessors."
    ],
    "stream_k_partition_iters": [
        "对总迭代数做带余除法，用半开区间切分线性工作号。",
        "Divide the global iteration count with a remainder and assign contiguous half-open intervals."
    ],
    "unfused_linear_gate_quant": [
        "先保留两路投影再逐行生成对称量化刻度。",
        "Keep both projections and derive a symmetric scale for each row."
    ],
    "tiled_epilogue_swiglu_int8": [
        "只让当前行块的浮点中间量存活，尾块按实际行数写回。",
        "Keep float intermediates local to each tile and write only its actual rows."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def run(*args,**kw):
        return call('lab_step',dict(key=key,step=step,case=dict(args=list(args),**kw)))
    if step=='xor_swizzle_col':
        return all(run(r,c,g,b)==c ^ ((r//g)%2**b) for r,c,g,b in [(7,5,1,3),(7,5,2,2),(3,2,1,0),(15,9,4,2)])
    if step=='audit_swizzled_tile_banks':
        return all(run(8,8,32,b)==[True,1,n] for b,n in [(0,2),(3,1)]) and run(16,16,32,3)==[True,1,2]
    if step in ('emit_software_pipeline_schedule','verify_pipeline_hazards'):
        for count,stages in [(0,2),(1,3),(7,3),(6,1)]:
            events=[];issued=waited=0
            for t in range(count):
                while issued<min(count,t+stages):
                    events.append(['load',issued,issued%stages,issued+1-waited]);issued+=1
                waited+=1
                events.extend([['wait',t,t%stages,issued-waited],['compute',t,t%stages,issued-waited]])
            if step.startswith('emit'):
                if run(count,stages)!=events:return False
            else:
                if run(events,count,stages)!=True:return False
                if count:
                    for bad in [events[1:],events[:-1],[events[0],events[0],*events[1:]],[[*events[0][:3],99],*events[1:]]]:
                        if run(bad,count,stages)!=False:return False
        return True
    if step=='wave_quantization_utilization':
        return all(run(t,80)==v for t,v in [(0,0),(1,1/80),(80,1),(84,84/160)])
    if step=='stream_k_partition_iters':
        sms=int(config.get('num_sms',80))
        for m,n,k in [(3,5,7),(4,2,3)]:
            a=rng.integers(-8,9,(m,k));b=rng.integers(-8,9,(k,n))
            out=run(m*n,k,sms,matrices=[a.tolist(),b.tolist()])
            if out is None:return False
            pieces,y=out
            if len(pieces)!=sms or pieces[0][0]!=0 or pieces[-1][-1]!=m*n*k or any(u[1]!=v[0] for u,v in zip(pieces,pieces[1:])):return False
            widths=[j-i for i,j in pieces]
            if min(widths)<0 or max(widths)-min(widths)>1 or not np.array_equal(y,a@b):return False
        metric('max_iterations',max(widths),'steps',step,'最长工作段','Longest work segment')
        return True
    x,w,u,b=[rng.integers(-3,4,s).astype(np.float32)/4 for s in [(19,8),(8,11),(8,11),(11,)]]
    x[0]=0
    g=x@w+b;z=(g/(1+np.exp(-g)))*(x@u)
    scales=np.maximum(abs(z).max(1)/127,1e-12);codes=np.rint(z/scales[:,None]).clip(-127,127)
    args=[a.tolist() for a in (x,w,u,b)]
    out=run(*args,*([4] if step.startswith('tiled') else []))
    if out is None or out[2]!='int8' or not np.array_equal(codes,out[0]) or not np.allclose(scales,out[1],rtol=1e-5,atol=1e-15):return False
    metric('global_write_bytes',out[3],'B',step,'整块中间量与输出的写入字节','Full-tile intermediate and output writes')
    minimum=2*x.shape[0]*u.shape[1]*4+codes.size+scales.nbytes
    return minimum/out[3]>=3.5 if step.startswith('tiled') else out[3]>=minimum
