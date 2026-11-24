import math
import numpy as np

STEPS = {
    "ac01-dit-patchify-cfg-v1": ["compute_spatiotemporal_seq", "budget_cfg_memory"],
    "ac02-ulysses-sp-v1": ["compute_bidirectional_attention", "ulysses_sequence_attention"],
    "ac03-teacache-reuse-v1": ["plan_teacache_steps", "reconstruct_teacache_trace"],
    "ac04-vae-3d-tiling-v1": ["plan_3d_vae_tiles", "blend_overlapping_tiles_1d"],
}

GUIDANCE = {
    "compute_spatiotemporal_seq": [
        "按各轴向上取整求得块数乘积，并在 cfg_scale > 1.0 时把分支倍乘设为 2。",
        "Multiply ceiling patch counts per axis and set CFG multiplier to 2 strictly when cfg_scale > 1.0.",
    ],
    "budget_cfg_memory": [
        "双分支不超上限选 batched，超出则降为 sequential 并回报单分支显存与合规标记。",
        "Choose batched when doubled MiB fits mem_cap_mb; fall back to sequential otherwise and report fit status.",
    ],
    "compute_bidirectional_attention": [
        "计算缩放点积得分后不做因果掩码，沿末维做 softmax 再与 v 相乘。",
        "Evaluate scaled dot products with zero causal masking, apply softmax(-1), and multiply v.",
    ],
    "ulysses_sequence_attention": [
        "通过前向 dist.all_to_all 把 [S_local, H, D] 转为 [H_local, S, D] 计算全注意力，再反向 all_to_all 还原。",
        "Use forward and reverse dist.all_to_all to switch sequence/head sharding around local bidirectional attention.",
    ],
    "plan_teacache_steps": [
        "第 0 步及 anchor_steps 强制 compute 且累加清零；非锚点仅当 accum + delta < cache_threshold 时 skip。",
        "Force compute + reset on step 0 and anchors; skip non-anchors only when accum + delta < cache_threshold.",
    ],
    "reconstruct_teacache_trace": [
        "利用规划决策列表，compute 时更新缓存真值，skip 时复用缓存并计算最大逐元绝对误差。",
        "Apply planned compute/skip decisions to refresh or reuse cached vectors and report peak abs drift.",
    ],
    "plan_3d_vae_tiles": [
        "长度小于等于瓦片大小直接单块返回；否则以 max(1, tile_size - overlap) 步进覆盖全长。",
        "Emit [[0, length]] when tile_size >= length; otherwise sweep by max(1, tile_size - overlap) through length.",
    ],
    "blend_overlapping_tiles_1d": [
        "交叠左侧升坡与右侧降坡采用 (k + 0.5) / overlap 对称权，逐点除以权重和还原无接缝输出。",
        "Apply complementary (k + 0.5) / overlap ramps across shared tile borders and divide accumulated totals by weight sums.",
    ],
}


def verify(key, step, rng, call, metric, emit, config):
    def run(**case):
        return call("lab_step", {"key": key, "step": step, "case": case})

    if key.startswith("ac01"):
        if step == "compute_spatiotemporal_seq":
            cases = [
                ([16, 64, 64, 2, 2, 2, 7.5], [8192, 2, 16384]),
                ([17, 65, 64, 2, 4, 4, 1.0], [9 * 17 * 16, 1, 9 * 17 * 16]),
                ([0, 64, 64, 2, 2, 2, 5.0], [0, 1, 0]),
            ]
            return all(run(args=args) == exp for args, exp in cases)
        c1 = run(args=[1, 8192, 2048, 2, 1, 100.0])
        c2 = run(args=[1, 8192, 2048, 2, 4, 200.0])
        c3 = run(args=[1, 8192, 2048, 2, 8, 200.0])
        if c1 != ["batched", 64.0, True] or c2 != ["sequential", 128.0, True] or c3 != ["sequential", 256.0, False]:
            return False
        metric("cfg_sequential_mib", c2[1], "MiB", step, "退避顺序 CFG 单步激活", "Sequential CFG activation per step")
        return True

    if key.startswith("ac02"):
        if step == "compute_bidirectional_attention":
            q = np.array([[[1.0, 0.0], [0.0, 1.0], [-1.0, 0.0]]], dtype=np.float32)
            k = q.copy()
            v = np.array([[[2.0, 0.0], [0.0, 4.0], [6.0, 0.0]]], dtype=np.float32)
            out = run(q=q.tolist(), k=k.tolist(), v=v.tolist())
            scores = np.matmul(q, np.swapaxes(k, -1, -2)) / math.sqrt(2.0)
            scores = np.exp(scores - scores.max(axis=-1, keepdims=True))
            probs = scores / scores.sum(axis=-1, keepdims=True)
            ref = np.matmul(probs, v)
            return out is not None and np.allclose(out, ref, atol=1e-5)

        q_full = rng.normal(size=(16, 8, 4)).astype(np.float32)
        k_full = rng.normal(size=(16, 8, 4)).astype(np.float32)
        v_full = rng.normal(size=(16, 8, 4)).astype(np.float32)
        res = call("distributed", {"step": step, "case": {"q": q_full.tolist(), "k": k_full.tolist(), "v": v_full.tolist()}, "size": 4}, timeout=33)
        if "diagnosis" in res:
            return False
        ranks = res.get("ranks") or []
        if len(ranks) != 4 or len({r["pid"] for r in ranks}) != 4 or any(r.get("uid") != 65534 for r in ranks):
            return False
        q_h = np.transpose(q_full, (1, 0, 2))
        k_h = np.transpose(k_full, (1, 0, 2))
        v_h = np.transpose(v_full, (1, 0, 2))
        sc = np.matmul(q_h, np.swapaxes(k_h, -1, -2)) / math.sqrt(4.0)
        sc = np.exp(sc - sc.max(axis=-1, keepdims=True))
        ref_h = np.matmul(sc / sc.sum(axis=-1, keepdims=True), v_h)
        ref_seq = np.transpose(ref_h, (1, 0, 2))
        for r in ranks:
            if r["value"] is None or r["counts"].get("all_to_all", 0) < 2:
                return False
            rk = r["rank"]
            expected_shard = ref_seq[rk * 4 : (rk + 1) * 4]
            if not np.allclose(r["value"], expected_shard, atol=1e-5):
                return False
        emit(
            "config",
            "rank_timeline",
            step=step,
            timeline=[t for r in ranks for t in r["trace"]],
            message={"zh": "四个进程的实际通信原语", "en": "Actual communication calls across four ranks"},
        )
        metric("ulysses_a2a_collectives", min(r["counts"].get("all_to_all", 0) for r in ranks), "calls", step, "单卡 all_to_all 集合次数", "All-to-all collectives per rank")
        return True

    if key.startswith("ac03"):
        th = float(config.get("cache_threshold", 0.1))
        if th not in (0.02, 0.05, 0.1, 0.2):
            raise ValueError("Unsupported cache_threshold")
        deltas = [0.05, 0.03, 0.03, 0.03, 0.06, 0.02, 0.02, 0.08, 0.04, 0.05]
        anchors = [0, 9]
        if step == "plan_teacache_steps":
            out = run(args=[deltas, th, anchors])
            accum = 0.0
            exp_dec = []
            for idx, d in enumerate(deltas):
                if idx == 0 or idx in anchors or accum + d >= th:
                    exp_dec.append("compute")
                    accum = 0.0
                else:
                    exp_dec.append("skip")
                    accum += d
            return out == [exp_dec, exp_dec.count("compute"), exp_dec.count("skip")] and run(args=[[], th, anchors]) == [[], 0, 0]
        clean = [[float(i), float(i) * 0.5 + 1.0] for i in range(len(deltas))]
        out = run(args=[clean, deltas, th, anchors])
        if not isinstance(out, list) or len(out) != 3:
            return False
        accum = 0.0
        cached = None
        exp_out = []
        exp_err = 0.0
        comp = 0
        for idx, d in enumerate(deltas):
            if idx == 0 or idx in anchors or accum + d >= th:
                cached = clean[idx]
                exp_out.append(list(cached))
                accum = 0.0
                comp += 1
            else:
                exp_out.append(list(cached))
                accum += d
                exp_err = max(exp_err, max(abs(a - b) for a, b in zip(cached, clean[idx])))
        if out[1] != comp or not np.allclose(out[0], exp_out, atol=1e-6) or abs(out[2] - exp_err) > 1e-6:
            return False
        metric("teacache_compute_steps", comp, "steps", step, "TeaCache 实际重算步数", "TeaCache recomputed steps")
        metric("teacache_skip_rate", (len(deltas) - comp) / len(deltas) * 100.0, "%", step, "TeaCache 命中跳步率", "TeaCache hit skip rate")
        return True

    if step == "plan_3d_vae_tiles":
        return (
            run(args=[12, 6, 2]) == [[0, 6], [4, 10], [8, 12]]
            and run(args=[5, 8, 2]) == [[0, 5]]
            and run(args=[0, 6, 2]) == []
        )
    tiles_const = [[3.5] * 6, [3.5] * 6, [3.5] * 4]
    out_const = run(args=[tiles_const, [0, 4, 8], 2, 12])
    if out_const is None or not np.allclose(out_const, [3.5] * 12, atol=1e-6):
        return False
    tiles_step = [[0.0, 0.0, 0.0, 0.0, 0.0, 0.0], [4.0, 4.0, 4.0, 4.0, 4.0, 4.0], [4.0, 4.0, 4.0, 4.0]]
    out_blend = run(args=[tiles_step, [0, 4, 8], 2, 12])
    expected_blend = [0.0, 0.0, 0.0, 0.0, 1.0, 3.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0]
    if out_blend is None or not np.allclose(out_blend, expected_blend, atol=1e-6):
        return False
    metric("vae_seam_midpoint", out_blend[4], "val", step, "交叠缝 0.25 羽化过渡值", "Overlap zone feathered value")
    return True
