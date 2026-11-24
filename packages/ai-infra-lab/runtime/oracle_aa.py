import numpy as np

STEPS = {
    "aa01-think-budget-v1": ["allocate_think_budget", "enforce_think_stop"],
    "aa02-kv-block-tree-v1": ["fork_kv_branch", "prune_kv_branches"],
    "aa03-prm-beam-prune-v1": ["update_prm_scores", "prune_beam_step"],
    "aa04-adaptive-ttc-router-v1": ["route_compute_tier", "schedule_ttc_batch"],
}

GUIDANCE = {
    "allocate_think_budget": [
        "先扣除提示词与回答保底长度，再与 SLA 步数上限取较小值。",
        "Subtract prompt length and answer reserve from max_context before taking the minimum with sla_tokens.",
    ],
    "enforce_think_stop": [
        "在预算窗口内查停机词元，若未出现则强制追加收尾标记。",
        "Search the budget slice for stop_token_id; append the marker and flag forced stop when exhausted.",
    ],
    "fork_kv_branch": [
        "不修改原字典，对继承块列表去重后使引用计数加一。",
        "Return a fresh dict and increment counts once per unique inherited block.",
    ],
    "prune_kv_branches": [
        "按分支表校验防重复剪枝，仅在计数归零时释放并排序返回。",
        "Pop active branches idempotently and reclaim blocks strictly when refcounts drop to zero.",
    ],
    "update_prm_scores": [
        "按 (1 - alpha) * prev + alpha * reward 计算步级平滑评分。",
        "Blend prior scores and step rewards using (1 - alpha) * prev + alpha * reward.",
    ],
    "prune_beam_step": [
        "先筛除低于阈值项，再按高分优先与编号升序留取前 beam_width 路。",
        "Drop scores below min_score first, then retain top beam_width ranked by (-score, id).",
    ],
    "route_compute_tier": [
        "先用 SLA 过滤可行档位，再匹配能覆盖熵值的最轻档位。",
        "Filter tiers within sla_ms, then select the lightest tier covering entropy or deepest feasible fallback.",
    ],
    "schedule_ttc_batch": [
        "并发路由后按顺序累加分支预算，超出部分平滑降至最轻档。",
        "Route requests concurrently, then downgrade overflow requests sequentially to stay within budget_cap.",
    ],
}


def verify(key, step, rng, call, metric, emit, config):
    def run(**case):
        return call("lab_step", {"key": key, "step": step, "case": case})

    if key.startswith("aa01"):
        if step == "allocate_think_budget":
            cases = [
                (2048, 8192, 4096, 512, 4096),
                (2048, 8192, 8000, 512, 5632),
                (7800, 8192, 1024, 512, 0),
                (1000, 4096, -50, 256, 0),
            ]
            for args_and_exp in cases:
                *args, exp = args_and_exp
                if run(args=args) != exp:
                    return False
            return True
        cases = [
            ([10, 11, 99, 12], 4, 99, 128, [[10, 11, 99], False, 128]),
            ([10, 11, 12, 13, 14], 3, 99, 128, [[10, 11, 12, 99], True, 128]),
            ([10, 11], 0, 99, 64, [[99], True, 64]),
        ]
        forced = 0
        for tokens, bud, stop_id, ans_bud, exp in cases:
            out = run(args=[tokens, bud, stop_id, ans_bud])
            if out != exp:
                return False
            if out[1]:
                forced += 1
        metric("forced_stop_cases", forced, "count", step, "触发强制收尾测试例", "Triggered forced-stop cases")
        return True

    if key.startswith("aa02"):
        if step == "fork_kv_branch":
            rc = {"p0": 2, "p1": 2, "p2": 1}
            out = run(args=[rc, ["p0", "p1", "p2", "p0"]])
            if out != {"p0": 3, "p1": 3, "p2": 2} or rc != {"p0": 2, "p1": 2, "p2": 1}:
                return False
            return run(args=[{}, ["b0", "b1"]]) == {"b0": 1, "b1": 1}
        rc = {"p0": 3, "p1": 3, "p2": 2, "p3": 1}
        branches = {"A": ["p0", "p1", "p2"], "B": ["p0", "p1", "p3"], "C": ["p0", "p1", "p2"]}
        out1 = run(args=[rc, branches, ["A", "A", "missing"]])
        if out1 != [{"p0": 2, "p1": 2, "p2": 1, "p3": 1}, {"B": ["p0", "p1", "p3"], "C": ["p0", "p1", "p2"]}, []]:
            return False
        out2 = run(args=[out1[0], out1[1], ["C"]])
        if out2 != [{"p0": 1, "p1": 1, "p3": 1}, {"B": ["p0", "p1", "p3"]}, ["p2"]]:
            return False
        metric("physical_kv_blocks", len(out2[0]), "blocks", step, "剪枝后驻留 KV 块", "Resident KV blocks after prune")
        return True

    if key.startswith("aa03"):
        bw = int(config.get("beam_width", 2))
        if bw not in (2, 4, 8, 16):
            raise ValueError("Unsupported beam_width")
        if step == "update_prm_scores":
            out = run(args=[[0.6, 0.6, 0.6, 0.6], [0.8, 0.2, 0.7, 0.9], 0.5])
            return out is not None and np.allclose(out, [0.7, 0.4, 0.65, 0.75]) and run(args=[[], [], 0.5]) == []
        cands = [[i, round(0.95 - 0.04 * i, 4)] for i in range(16)]
        cands[1] = [1, 0.2]
        out = run(args=[cands, bw, 0.5])
        if not isinstance(out, list) or len(out) != 2:
            return False
        eligible = sorted([(b, s) for b, s in cands if s >= 0.5], key=lambda item: (-item[1], item[0]))
        exp_kept = [b for b, _ in eligible[:bw]]
        exp_drop = [b for b, _ in cands if b not in set(exp_kept)]
        if out != [exp_kept, exp_drop]:
            return False
        metric("surviving_beams", len(exp_kept), "beams", step, "剪枝后幸存束数", "Surviving beam count")
        return run(args=[cands, 0, 0.5]) == [[], [b for b, _ in cands]]

    tiers = [["fast", 0.3, 1, 256, 20], ["med", 0.7, 4, 512, 60], ["deep", 1.0, 16, 2048, 180]]
    if step == "route_compute_tier":
        cases = [
            (0.15, 200, ["fast", 1, 256]),
            (0.55, 200, ["med", 4, 512]),
            (0.90, 200, ["deep", 16, 2048]),
            (0.90, 80, ["med", 4, 512]),
            (0.90, 10, ["fast", 1, 256]),
        ]
        return all(run(args=[ent, sla, tiers]) == exp for ent, sla, exp in cases)
    reqs = [
        [0, 0.1, 200],
        [1, 0.9, 200],
        [2, 0.9, 200],
        [3, 0.5, 200],
        [4, 0.9, 200],
    ]
    out = run(args=[reqs, tiers, 4, 34])
    exp = [
        [0, "fast", 1, 256],
        [1, "deep", 16, 2048],
        [2, "deep", 16, 2048],
        [3, "fast", 1, 256],
        [4, "fast", 1, 256],
    ]
    if out != exp:
        return False
    saved = 1.0 - sum(r[2] for r in out) / (16 * len(reqs))
    metric("ttc_branch_saving", saved * 100.0, "%", step, "自适应分支节省率", "Adaptive branch compute saving")
    return True
