"""Compiler oracle: compute logical addresses, interval conflicts and issue-time proofs independently."""
from collections import Counter
from math import gcd

STEPS = {
    "t01-pointer-lowering-v1": ["lower_2d_tile_ptrs", "masked_tile_load_store"],
    "t02-vectorized-ldst-v1": ["max_vector_width_elems", "split_prologue_body_epilogue"],
    "t03-linear-scan-regalloc-v1": ["linear_scan_allocate", "verify_register_coloring"],
    "t04-instruction-sched-v1": ["critical_path_heights", "list_schedule_cycles"],
}
GUIDANCE = {
    "lower_2d_tile_ptrs": ["先算块首地址，每行加行距，每列加列距。有效性分别比较两个逻辑坐标。", "Hoist the tile origin, advance each axis by its stride and compare logical coordinates with both launch extents."],
    "masked_tile_load_store": ["先检查该格谓词，再从有效地址读取并写回；关闭格只填替代值。", "Test the lane predicate before reading and writing its address. Fill disabled lanes locally."],
    "max_vector_width_elems": ["基址按字节检验，行距和长度按元素检验，并限制每次最多十六字节。", "Check byte alignment at the base, divisibility in elements for stride and length, and a sixteen-byte transaction limit."],
    "split_prologue_body_epilogue": ["先截短到最近对齐边界，再把剩余长度向下取整到整向量。", "Clip the peel at the next alignment boundary, then round the remaining body down to whole vectors."],
    "linear_scan_allocate": ["同拍结束的区间仍活跃；缺少寄存器时比较当前值与活跃值谁结束最晚。", "An interval ending on this tick is live. Compare the incoming end with all live ends before choosing a spill."],
    "verify_register_coloring": ["用闭区间的交集核对同号寄存器的每一对变量。", "Check each pair of values sharing a register for an intersection of their closed intervals."],
    "critical_path_heights": ["沿使用者方向累加延迟，分支汇合前只取最长剩余链。", "Accumulate latency towards consumers and select the longest remaining branch."],
    "list_schedule_cycles": ["发射后在完成拍才释放依赖；可发射集合为空时推进到下一完成拍。", "Release dependents at completion. Advance to the next completion when no instruction can issue."],
}


def verify(key, step, rng, call, metric, emit, config):
    cases = []
    expected = []

    def add(args, answer, **extras):
        cases.append(dict(args=args, **extras))
        expected.append(answer)

    if step == "lower_2d_tile_ptrs":
        for rows, cols, rm, cn, i, j, bm, bn in [(3, 5, 9, 1, 1, 1, 2, 3), (4, 3, 1, 7, 0, 1, 4, 2),
                                                (0, 5, 8, 1, 0, 0, 2, 2), (5, 2, 11, 3, 2, 0, 2, 4)]:
            base = int(rng.integers(1, 17))
            rr = range(i*bm, (i+1)*bm)
            cc = range(j*bn, (j+1)*bn)
            add([base, rm, cn, i, j, bm, bn],
                [[[base+r*rm+c*cn for c in cc] for r in rr], [[r < rows and c < cols for c in cc] for r in rr]],
                shape=[rows, cols])
    elif step == "masked_tile_load_store":
        for ptrs, mask in [([[1, 5, 99], [4, 6, -1]], [[True, True, False], [True, False, False]]),
                           ([[3, 7], [9, 8]], [[False]*2]*2), ([[0, 0]], [[True]*2])]:
            values = rng.integers(-40, 41, 8).tolist()
            tile = [[values[p] if v else -17 for p, v in zip(row, flags)] for row, flags in zip(ptrs, mask)]
            active = Counter(p for row, flags in zip(ptrs, mask) for p, v in zip(row, flags) if v)
            traffic = [list(pair) for pair in sorted(active.items())]
            add([values, ptrs, mask, -17], [tile, [v if i in active else None for i,v in enumerate(values)], traffic, traffic])
    elif step == "max_vector_width_elems":
        for elem in [2, 4, 8]:
            for base, stride, length in [(0, 16, 8), (2*elem, 16, 8), (4*elem, 6, 8), (16, 12, 3), (0, 4, 0)]:
                common = gcd(gcd(base, stride*elem), length*elem)
                width = max(w for w in [1, 2, 4] if w*elem <= 16 and common % (w*elem) == 0)
                add([base,stride,length,elem], width if length else 1)
    elif step == "split_prologue_body_epilogue":
        for start in range(5):
            for size in [0, 1, 2, 7, 12]:
                for width in [1, 2, 4]:
                    end = start + size
                    aligned = next((p for p in range(start,end) if p % width == 0), end)
                    last = aligned + (end-aligned)//width*width
                    add([start,size,width], [[start,aligned],[aligned,last],[last,end]])
    elif step == "verify_register_coloring":
        life = [["a",0,2],["b",2,7],["c",4,6],["d",8,8]]
        for mapping in [{"a":0,"b":0},{"b":1,"c":1},{"a":0,"d":0},{"c":0,"d":0},{}, {"a":0,"b":1,"c":0}]:
            safe = all(a not in mapping or b not in mapping or mapping[a] != mapping[b] or ae < bs or be < ass
                       for i,(a,ass,ae) in enumerate(life) for b,bs,be in life[i+1:])
            add([life, mapping], safe)
    elif step == "linear_scan_allocate":
        limit = int(config.get("max_regs", 12))
        life = [[f"v{i:02}", i, 100-i] for i in range(27)] + [["late",110,120]]
        permuted = [life[int(i)] for i in rng.permutation(len(life))]
        # Nested lifetimes: the last (shortest) 'limit' values stay colored.
        for entries, regs, spills in [(permuted, limit, {f"v{i:02}" for i in range(27-limit)}),
                                      ([["a",0,4],["b",2,8],["c",5,6]], 1, {"b"}),
                                      ([["x",2,2],["y",3,3]], 1, set()), ([], 2, set())]:
            add([entries, regs], spills)
    else:
        # Node order is also the stable tie breaker. Inputs need not be topologically sorted.
        for nodes, deps, latency in [
            (["x","f","y","g","sum"], {"f":["x"],"g":["y"],"sum":["f","g"]}, {"x":24,"y":24,"f":4,"g":4,"sum":1}),
            (["join","q","p","r"], {"join":["p","r"],"r":["q"]}, {"join":2,"q":4,"p":4,"r":3}),
            (["one"], {}, {"one":1}), ([],{},{}),
        ]:
            def paths(n):
                children = [a for a in nodes if n in deps.get(a,[])]
                return latency[n] + max((paths(a) for a in children), default=0)
            heights = {n: paths(n) for n in nodes}
            if step == "critical_path_heights":
                add([nodes,deps,latency],heights)
            else:
                # Exhaustively select the highest-priority legal instruction at each issue slot.
                start, tick = {}, 0
                while len(start)<len(nodes):
                    ready = [n for n in nodes if n not in start and
                             all(p in start and start[p]+latency[p]<=tick for p in deps.get(n,[]))]
                    if ready:
                        chosen = max(ready,key=heights.get)
                        start[chosen]=tick
                    tick+=1
                add([nodes,deps,latency],[start,max((t+latency[n] for n,t in start.items()),default=0)])
    observed = call("lab_step", {"key":key, "step":step, "case":{"probes":cases}})
    if not isinstance(observed,list) or len(observed) != len(expected):
        return False
    if step != "linear_scan_allocate":
        if observed != expected:
            return False
        if step == "list_schedule_cycles":
            metric("scheduled_cycles", observed[0][1], "cycles", step, "双加载汇合图总周期", "Cycles for two joined load chains")
        return True
    for case, spills, out in zip(cases,expected,observed):
        if not isinstance(out,list) or len(out)!=3:
            return False
        reg, slot, traffic = out
        intervals, budget = case["args"]
        if not isinstance(reg,dict) or not isinstance(slot,dict) or set(slot)!=spills or set(reg)!={a for a,_,_ in intervals}-spills:
            return False
        if set(slot.values())!=set(range(len(spills))) or traffic!=8*len(spills):
            return False
        for i,(a,lo,hi) in enumerate(intervals):
            if a not in reg:
                continue
            if type(reg[a])!=int or not 0<=reg[a]<budget:
                return False
            for b,start,end in intervals[i+1:]:
                if reg.get(b)==reg[a] and max(lo,start)<=min(hi,end):
                    return False
    metric("spill_traffic_bytes", observed[0][2], "B", step, "溢出栈槽的一次往返", "Traffic for one spill and reload per stack slot")
    return True
