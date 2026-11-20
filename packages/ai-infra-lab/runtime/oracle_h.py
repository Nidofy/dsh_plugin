import numpy as np
from oracle_g import distributed

STEPS={"h01-nan-incident-v1":["safe_masked_softmax","amp_step"],
       "h02-deadlock-incident-v1":["sync_named_grads","eval_total"],
       "h03-serving-incident-v1":["abort_request","schedule_tick"],
       "h04-perf-incident-v1":["assemble_kv","apply_rope"]}
GUIDANCE={
    "safe_masked_softmax":("全掩码行应返回零，普通行在 FP32 里归一化。","Return zero for fully masked rows; normalize ordinary rows in FP32."),
    "amp_step":("非有限梯度必须在修改主权重之前退出。","A nonfinite gradient must return before touching master weights."),
    "sync_named_grads":("不同 rank 需在同一个槽位放同一层梯度。","Every rank must put the same layer's gradient in the same slot."),
    "eval_total":("空分片仍以零和、零计数参与归约。","Empty shards still reduce a zero sum and a zero count."),
    "abort_request":("释放每个逻辑引用，最后一位使用者才归还物理页。","Release every logical reference. Return a physical page only after its last user."),
    "schedule_tick":("先让已就绪的解码前进一步，再给各提示词分配有限分块。","Advance ready decodes first and give each prompt a bounded prefill chunk."),
    "assemble_kv":("预留最终的连续缓冲并只写入新到达的切片。","Reserve the final buffer and write only the arriving slice."),
    "apply_rope":("在最后一维配对偶奇元素并沿序列广播相位。","Pair even and odd features, broadcasting phases across the sequence.")}
def verify(key,step,rng,call,metric,emit):
    def observe(c):return call("lab_step",dict(key=key,step=step,case=c))
    if step=="safe_masked_softmax":
        scores=np.array([[50.,-8.,45.],[2.,1.,4.],[-100.,-100.,-100.]])
        mask=np.array([[True,False,True],[False,False,False],[False,True,True]])
        expected=np.zeros_like(scores)
        for i,row in enumerate(mask):
            if row.any():
                x=scores[i,row];a=np.exp(x-x.max());expected[i,row]=a/a.sum()
        got=observe(dict(scores=scores.tolist(),mask=mask.tolist()))
        return got is not None and np.allclose(got,expected,atol=5e-4)
    if step=="amp_step":
        trace=observe({})
        if not trace or not trace["finite"] or len(trace["loss"])!=8:return False
        loss=trace["loss"]
        return trace["skipped"]==[2] and trace["scales"][2]<trace["scales"][1] and all(
            (loss[i]==loss[i-1] if i==2 else loss[i]<loss[i-1]) for i in range(1,8))
    if step=="eval_total":
        for groups in ([[2.],[5.],[8.],[]], [[1.,2.],[-1.,3.],[7.],[4.,5.]]):
            expected=[sum(map(sum,groups)),sum(map(len,groups))]
            if not distributed(step,{"scores":groups},[expected]*4,call,emit,lambda ops,i:ops.get("all_reduce")==1):
                return False
        return True
    if step=="sync_named_grads":
        rounds=[ [{k:rng.normal(size=2).tolist() for k in ("a","b")} for _ in range(4)] for _ in range(3)]
        expected=[(-.1*sum(np.mean([r[k] for r in group],axis=0) for group in rounds)).tolist() for k in ("a","b")]
        return distributed(step,{"rounds":rounds},[expected]*4,call,emit,lambda ops,i:ops.get("all_reduce")==3,identical=True)
    if step=="abort_request":
        pool=dict(refs=[2,2,1,0],free=[3],pages={"a":[0,1,2],"b":[0,1]})
        first=observe({"pool":pool,"order":["a"]})
        if first!={"refs":[1,1,0,0],"free":[3,2],"pages":{"b":[0,1]}}:
            if not first or first["refs"]!=[1,1,0,0] or sorted(first["free"])!=[2,3] or first["pages"]!={"b":[0,1]}:return False
        final=observe({"pool":pool,"order":["a","a","b"]})
        if final["refs"]!=[0]*4 or sorted(final["free"])!=list(range(4)) or final["pages"]:return False
        # A long request owns page zero across repeated admissions and timeouts.
        events=[["admit","long",[0,1]]]
        for i in range(96):
            name="short"+str(i)
            events.extend([["admit",name,[0,2+i%30]],["cancel",name,[]],["cancel",name,[]]])
        events.append(["finish","long",[]])
        drained=observe({"events":events,"capacity":32})
        metric("free_pages",len(drained["free"]),"pages",step,"混合轨迹排空后的空闲页","Free pages after mixed traffic drains")
        return drained["refs"]==[0]*32 and sorted(drained["free"])==list(range(32)) and not drained["pages"]
    if step=="schedule_tick":
        trace=[["long",0,2048,3]]+[["s"+str(i),i,4,3] for i in range(1,10)]
        result=observe(dict(trace=trace,budget=32,chunk=8))
        if not result or not result["complete"] or not result["valid"]:return False
        p95=float(np.percentile(result["short"],95))
        fifo=float(np.percentile(result['fifo_short'],95))
        metric("short_p95",p95,"ticks",step,"短请求首字 P95","Short-request TTFT P95")
        metric("fifo_p95",fifo,"ticks",step,"同轨迹先进先出 P95","FIFO P95 on the identical trace")
        metric("ttft_improvement",fifo/max(1,p95),"x",step,"短请求首字改善倍数","Short-request TTFT improvement")
        return fifo/max(1,p95)>=4 and result["max_chunk"]<=8
    results=[observe({"length":n}) for n in (128,256)]
    if any(not r or r["error"]>=1e-6 for r in results):return False
    a,b=results
    metric("allocated_bytes",b["bytes"],"B",step,"实际分配的张量字节","Observed tensor allocation bytes")
    metric("median_speedup",b["slow_ms"]/max(1e-8,b["fast_ms"]),"x",step,"中位数加速比","Median speedup")
    return b["bytes"]<=3.0*a["bytes"] and b["bytes"]<=8*b["payload"] and b["slow_ms"]>=3*b["fast_ms"]
