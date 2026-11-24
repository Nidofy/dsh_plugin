import numpy as np

STEPS = {
    "ab01-tidal-memory-v1": ["plan_tidal_transition", "reconcile_sleep_wake_cycle"],
    "ab02-fsdp-refit-v1": ["pack_weight_buckets", "sync_fsdp_weight_bucket"],
    "ab03-partial-rollout-v1": ["preempt_tail_rollouts", "backfill_rollout_microbatch"],
    "ab04-staleness-is-v1": ["filter_staleness_window", "compute_clipped_is_advantages"],
}

GUIDANCE = {
    "plan_tidal_transition": [
        "先扣除安全预留与常驻权重，再把余量按块大小向下取整授予采样。",
        "Subtract reserve and pinned weights first, then floor remaining MiB by kv_block_mb up to requested_blocks.",
    ],
    "reconcile_sleep_wake_cycle": [
        "休眠模式校验残余占用是否为零；唤醒模式校验已占与申请之和不超总容量。",
        "Verify zero residual blocks on sleep and check total capacity before admitting requested blocks on wake.",
    ],
    "pack_weight_buckets": [
        "按输入顺序累加分片字节，超出单桶上限时先封存当前桶，单张超大张量独立成桶。",
        "Pack shards sequentially up to bucket_bytes, flushing non-empty buckets before overflow and isolating oversized tensors.",
    ],
    "sync_fsdp_weight_bucket": [
        "仅当 incoming_version > current_version 时跨 4 进程调用 all_gather_into_tensor，否则保持原权重返回 False。",
        "Run dist.all_gather_into_tensor across 4 ranks only when incoming_version > current_version; otherwise keep weights unchanged.",
    ],
    "preempt_tail_rollouts": [
        "按步长上限拆分成完结与续跑两列，续跑项推进已算长度但必须保持原出生版本不变。",
        "Split finished items cleanly and advance preempted tails by step_cap while keeping birth_version unchanged.",
    ],
    "backfill_rollout_microbatch": [
        "优先调度续跑队列，再填新请求；遇到过大请求跳过以继续打包后续小请求。",
        "Admit resumables ahead of fresh prompts and skip oversized entries without stopping tail packing.",
    ],
    "filter_staleness_window": [
        "严格仅保留 0 <= current_version - sample_version <= max_staleness 的记录。",
        "Retain only records with 0 <= current_version - sample_version <= max_staleness and list dropped IDs.",
    ],
    "compute_clipped_is_advantages": [
        "计算总体标准差做组内归一化（全等归零），再乘以截断到 clip_high 的概率比。",
        "Normalize group rewards with population std (zero when flat) and scale by upper-clipped importance ratios.",
    ],
}


def verify(key, step, rng, call, metric, emit, config):
    def run(**case):
        return call("lab_step", {"key": key, "step": step, "case": case})

    if key.startswith("ab01"):
        if step == "plan_tidal_transition":
            cases = [
                ([81920, 14336, 52224, 3072, 32, 1024], [1024, 66560, 47104, True]),
                ([81920, 14336, 52224, 3072, 32, 4096], [2016, 66560, 78848, True]),
                ([81920, 14336, 70000, 3072, 32, 500], [500, 84336, 30336, False]),
                ([16384, 15000, 2000, 2048, 32, 10], [0, 17000, 15000, False]),
            ]
            return all(run(args=args) == exp for args, exp in cases)
        c1 = run(args=[2048, 1024, 1024, 0, "sleep"])
        c2 = run(args=[2048, 1024, 1012, 0, "sleep"])
        c3 = run(args=[2048, 512, 0, 1024, "wake"])
        c4 = run(args=[2048, 1500, 0, 800, "wake"])
        if c1 != ["sleep", 2048, 0, True] or c2 != ["sleep", 2036, 12, False]:
            return False
        if c3 != ["wake", 512, 1536, True] or c4 != ["wake", 548, 1500, False]:
            return False
        metric("tidal_leaked_blocks", c2[2], "blocks", step, "休眠对账检出泄漏块", "Detected leaked blocks on Sleep")
        return True

    if key.startswith("ab02"):
        if step == "pack_weight_buckets":
            shards = [["w0", 1500, 2], ["w1", 1500, 2], ["w2", 3000, 2], ["w3", 1000, 2], ["big", 5000, 2]]
            exp = [[["w0", "w1"], 6000], [["w2", "w3"], 8000], [["big"], 10000]]
            return run(args=[shards, 8000]) == exp and run(args=[[], 8000]) == []
        res = call("distributed", {"step": step, "case": {}, "size": 4}, timeout=33)
        if "diagnosis" in res:
            return False
        ranks = res.get("ranks") or []
        if len(ranks) != 4 or len({r["pid"] for r in ranks}) != 4 or any(r.get("uid") != 65534 for r in ranks):
            return False
        values = [r["value"] for r in ranks]
        if any(v is None for v in values):
            return False
        first = values[0]
        if any(v != first for v in values[1:]):
            return False
        expected_v2 = [round(0.1 * (rk * 4 + j + 1), 4) for rk in range(4) for j in range(4)]
        expected_v5 = [round(1.0 + 0.1 * (rk * 4 + j + 1), 4) for rk in range(4) for j in range(4)]
        r1, r2, r3 = first
        if r1[1] != 2 or r1[2] is not True or not np.allclose(r1[0], expected_v2, atol=1e-5):
            return False
        if r2[1] != 2 or r2[2] is not False or not np.allclose(r2[0], expected_v2, atol=1e-5):
            return False
        if r3[1] != 5 or r3[2] is not True or not np.allclose(r3[0], expected_v5, atol=1e-5):
            return False
        if min(r["counts"].get("all_gather_into_tensor", 0) for r in ranks) < 2:
            return False
        emit(
            "config",
            "rank_timeline",
            step=step,
            timeline=[t for r in ranks for t in r["trace"]],
            message={"zh": "四个进程的实际通信原语", "en": "Actual communication calls across four ranks"},
        )
        metric("refit_policy_version", r3[1], "ver", step, "四卡重装最新策略版本号", "Synchronized policy version across 4 ranks")
        return True

    if key.startswith("ab03"):
        if step == "preempt_tail_rollouts":
            req = [["q0", 100, 300, 2], ["q1", 200, 700, 3], ["q2", 0, 500, 4]]
            exp = [
                [["q0", 400, 2], ["q2", 500, 4]],
                [["q1", 700, 200, 3]],
            ]
            return run(args=[req, 500, 5]) == exp and run(args=[[], 500, 5]) == [[], []]
        out = run(
            args=[
                [["tail_a", 600, 3], ["tail_big", 700, 2]],
                [["new_huge", 500], ["new_fit", 350]],
                1000,
                5,
            ]
        )
        exp = [
            [["tail_a", "resumed", 3, 600], ["new_fit", "fresh", 5, 350]],
            [["tail_big", 700, 2]],
            950,
        ]
        if out != exp:
            return False
        metric("backfill_utilization", 950 / 1000 * 100.0, "%", step, "动态回填微批饱和率", "Backfilled microbatch token saturation")
        return True

    if step == "filter_staleness_window":
        trajs = [["t0", 10, 1.0, -2.0, -1.8], ["t1", 7, 0.0, -2.0, -1.5], ["t2", 12, 1.0, -1.0, -1.0], ["t3", 8, 1.0, -1.0, -0.5]]
        out = run(args=[trajs, 10, 2])
        return out == [[["t0", 10, 1.0, -2.0, -1.8], ["t3", 8, 1.0, -1.0, -0.5]], ["t1", "t2"]]
    eff, ratios = run(args=[[1.0, 0.0, 1.0, 0.0], [-0.5, -1.0, 0.0, -1.0], [-1.88629436, -1.0, -2.0, -1.0], 2.0])
    flat_eff, flat_ratios = run(args=[[1.0, 1.0], [0.0, 0.0], [-1.0, -1.0], 2.0])
    if flat_eff != [0.0, 0.0] or not np.allclose(flat_ratios, [2.0, 2.0], atol=1e-5):
        return False
    if not np.allclose(ratios, [2.0, 1.0, 2.0, 1.0], atol=1e-5):
        return False
    if not np.allclose(eff, [2.0, -1.0, 2.0, -1.0], atol=1e-5):
        return False
    metric("clipped_is_cap", max(ratios), "ratio", step, "截断重要性权重峰值", "Peak clipped importance ratio")
    return True
