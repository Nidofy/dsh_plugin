import itertools

STEPS = {"f01-fx-capture-v1": ["count_op_categories", "estimate_graph_io_bytes"],
         "f02-fx-fusion-v1": ["fuse_linear_bias_relu", "pack_qkv_projections"],
         "f03-memory-planner-v1": ["compute_liveness", "plan_arena_offsets"],
         "f04-trace-attribution-v1": ["timeline_breakdown", "diagnose_dominant_bottleneck"]}
GUIDANCE = {
    "count_op_categories": ("按 FX 的 op 字段分组，包含输入和返回节点。", "Group nodes by their FX op field, including input and output."),
    "estimate_graph_io_bytes": ("只统计调用节点。每条输入边读一次，每个输出写一次。", "For each call count its input reads and its output write."),
    "fuse_linear_bias_relu": ("确认中间值没有第二个消费者，重定向使用者后清理旧节点。", "Check for other consumers, redirect users, then erase dead nodes."),
    "pack_qkv_projections": ("沿输出特征拼接不同宽度的权重，最后按原宽度拆开。", "Join weights on output features, then split by their original widths."),
    "compute_liveness": ("最后一个消费者使用张量的那一步仍然存活。", "A tensor remains live through the step of its last consumer."),
    "plan_arena_offsets": ("只有生命周期分离才允许复用同一地址。", "Reuse an address only after the previous lifetime has ended."),
    "timeline_breakdown": ("先将所有边界排序，再给每个相邻小区间分配唯一类别。", "Sort all endpoints and assign each elementary interval to exactly one category."),
    "diagnose_dominant_bottleneck": ("先找临界路径最大份额，再用算术强度区分计算和带宽。", "Find the largest critical-path share, then compare intensity with the ridge."),
}


def verify(step, rng, observe, metric, config, emit):
    if step in STEPS["f01-fx-capture-v1"] + STEPS["f02-fx-fusion-v1"]:
        batch = int(config.get("batch_size", 4))
        if batch not in (1,4,16,32):
            return False
        result = observe({"seed":int(rng.integers(1, 100000)), "batch":batch})
        if result is None:
            return False
        if step == "count_op_categories":
            return result == {"placeholder":1,"get_attr":1,"call_module":1,"call_function":2,"output":1}
        if step == "estimate_graph_io_bytes":
            expected = 6*batch*4*4 + 16
            metric("activation_io", result["bytes"], "B", step, "逻辑输入与输出流量", "Logical input and output traffic")
            return result == {"bytes":expected, "launches":3}
        if step == "pack_qkv_projections":
            return result["error"] < 1e-6 and result["mm"] == 1
        metric("fused_io", result["bytes_after"], "B", step, "融合后逻辑字节", "Logical bytes after fusion")
        return result["error"] < 1e-6 and result["after"] < result["before"] and result["bytes_after"] < result["bytes_before"]
    if step == "compute_liveness":
        ops=[["a",["x"]],["b",["a"]],["c",["a","b"]],["d",["c"]],["unused",[]]]
        return observe({"args":[ops]}) == {"a":[0,2],"b":[1,2],"c":[2,3],"d":[3,3],"unused":[4,4]}
    if step == "plan_arena_offsets":
        # Closed time intervals, half-open address ranges. Random widths include padding.
        for sizes in ([1,64,65,129],[int(n) for n in rng.integers(1,128,4)]):
            tensors=[[name,start,end,n] for (name,start,end),n in zip([("a",0,1),("b",1,2),("c",2,3),("d",4,4)],sizes)]
            result=observe({"args":[tensors,64]})
            if not result: return False
            offsets,peak=result
            if set(offsets)!=set("abcd") or any(type(v)!=int or v<0 or v%64 for v in offsets.values()): return False
            if peak!=max(offsets[name]+n for name,_,_,n in tensors) or peak>=sum((n+63)//64*64 for n in sizes): return False
            for (a,lo,hi,n),(b,l,h,m) in itertools.combinations(tensors,2):
                if max(lo,l)<=min(hi,h) and max(offsets[a],offsets[b])<min(offsets[a]+n,offsets[b]+m): return False
        metric("arena_peak",peak,"B",step,"内存池末地址","Arena high-water mark")
        return observe({"args":[[],64]}) == [{},0]
    if step=="timeline_breakdown":
        spans=[["cpu_op",0,20],["kernel",2,8],["kernel",6,10],["nccl_gloo",7,14],["memcpy",13,16]]
        tracks = {"kernel":0, "nccl_gloo":1, "memcpy":2}
        timeline = [dict(rank=tracks[op],op=op,startMs=a,endMs=b) for op,a,b in spans if op in tracks]
        timeline.extend([dict(rank=3,op="idle",startMs=0,endMs=2),dict(rank=3,op="idle",startMs=16,endMs=20)])
        emit("config","profile_timeline",step=step,timeline=timeline,
             message={"zh":"提供给归因器的二十毫秒教学轨迹","en":"Twenty-millisecond teaching trace used for attribution"})
        return observe({"args":[spans[::-1]]}) == {"compute":8,"communication":4,"copy":2,"bubble":6} and observe({"args":[[]]}) == dict(compute=0,communication=0,copy=0,bubble=0)
    for kind,ai,want in [("compute",8,"compute"),("compute",1,"bandwidth"),("communication",2,"communication"),("bubble",2,"launch"),("copy",2,"copy")]:
        summary=dict(compute=0,communication=0,bubble=0,copy=0,ai=ai)
        summary[kind]=3
        if observe({"args":[summary,4]}) != [want,{"compute":"reduce_flops","bandwidth":"fuse","communication":"overlap","launch":"batch","copy":"reuse"}[want]]:
            return False
    return True
