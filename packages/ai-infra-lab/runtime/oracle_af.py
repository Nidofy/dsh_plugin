import hashlib
import hmac

STEPS = {
    "af01-reasoning-stack-v1": [
        "allocate_stage_budget",
        "reclaim_cow_branches",
        "filter_top_prm_beams",
        "admit_tenant_request",
    ],
    "af02-rl-cluster-v1": [
        "gather_policy_bucket",
        "split_preempted_waves",
        "weight_stale_advantages",
        "align_cluster_resume",
    ],
    "af03-video-lake-stack-v1": [
        "coalesce_video_shards",
        "compute_video_token_budget",
        "select_teacache_compute_steps",
        "feather_decoded_frames",
    ],
    "af04-trusted-pod-v1": [
        "mask_and_pick_token",
        "derive_tenant_cache_key",
        "filter_streaming_chunks",
        "check_ckpt_backpressure",
    ],
}

GUIDANCE = {
    "allocate_stage_budget": [
        "先用 max_ctx 减去 prompt_len 和 min_answer，再和 sla_tokens 取较小值并钳位于 0。",
        "Compute max_ctx - prompt_len - min_answer, take min with sla_tokens, and clamp to zero.",
    ],
    "reclaim_cow_branches": [
        "拷贝映射后跳过重复或无效分支 ID；仅在物理块计数跌至 0 时释放并排序返回。",
        "Copy input dicts, ignore duplicate/missing drop IDs, decrement block counts, and sort zero-refcount frees.",
    ],
    "filter_top_prm_beams": [
        "先过滤低于 min_prm 的候选，再按 (-score, id) 截取前 beam_width 个并返回淘汰列表。",
        "Drop candidates below min_prm, sort by (-score, id) for top beam_width, and list pruned IDs in order.",
    ],
    "admit_tenant_request": [
        "按并发、词元、分支三层门槛先后检验；只修改浅拷贝的新账本而不污染原始输入。",
        "Check concurrency, tokens, and branches in order on a deep copy without mutating caller tenant_caps.",
    ],
    "gather_policy_bucket": [
        "仅当 incoming_ver > active_ver 时跨 4 进程调用 dist.all_gather_into_tensor，否则维持现行权重。",
        "Run dist.all_gather_into_tensor across 4 ranks strictly when incoming_ver > active_ver.",
    ],
    "split_preempted_waves": [
        "超出 step_cap 抢占时推进 done 并扣 rem，必须保留原始 birth_ver 供重要度追溯。",
        "Advance done by step_cap on preempted tails while preserving original birth_ver unchanged.",
    ],
    "weight_stale_advantages": [
        "按 0 <= lag <= max_lag 筛选后计算总体标准差（方差为零全输出 0.0）并乘上截断 IS 比值。",
        "Filter 0 <= lag <= max_lag, apply zero-safe group std normalization, and scale by clipped IS ratios.",
    ],
    "align_cluster_resume": [
        "经 4 进程 Gloo ReduceOp.MIN 对齐全局安全最小步数并按 world_size 跨步切出后缀样本。",
        "Synchronize safe minimum step via ReduceOp.MIN across 4 Gloo ranks and slice tail strided by rank.",
    ],
    "coalesce_video_shards": [
        "线程池并发整理区间并按 (shard, offset) 排序，将间隔 <= max_gap 的同分片读取合并计放大量。",
        "Normalize spans via ThreadPoolExecutor, coalesce same-shard gaps <= max_gap, and compute read amp.",
    ],
    "compute_video_token_budget": [
        "各维向上取整求总词元数 S，若双分支 batched 超限则回落到单分支 sequential 并校验合规。",
        "Compute ceiling 3D token count S and pick batched or sequential CFG against mem_cap_mb.",
    ],
    "select_teacache_compute_steps": [
        "第 0 步与锚点步必重算清零；其余仅在 accum + delta < threshold 时跳步并累加漂移。",
        "Pin step 0 and anchors to compute + reset accum; skip elsewhere strictly when accum + delta < threshold.",
    ],
    "feather_decoded_frames": [
        "邻接交叠帧应用 (k + 0.5)/overlap 互补线性斜坡后除以累加总权还原连续序列。",
        "Apply symmetric (k + 0.5)/overlap ramps across overlapping borders and divide accumulated values by weight sums.",
    ],
    "mask_and_pick_token": [
        "将 mask 非 1 位置的分值设为 -math.inf 后取最大值下标；全被屏蔽时返回 None。",
        "Write -math.inf where mask != 1 and return highest finite score index, or None if all masked.",
    ],
    "derive_tenant_cache_key": [
        "将租户标识、私盐与词元串通过 HMAC-SHA256 生成 24 位隔离十六进制摘要。",
        "Sign tenant ID and delimited token string with tenant_salt via 24-hex HMAC-SHA256.",
    ],
    "filter_streaming_chunks": [
        "仅放出尾随足够安全余量的旧片断，一旦拼接缓冲命中违禁串立即中止并不漏出未放行尾片。",
        "Emit prefix tokens strictly cushioned by lookahead holdback and purge pending tails immediately on trigger.",
    ],
    "check_ckpt_backpressure": [
        "不改原列表；清除已到期槽位后对最早释放槽累加等待直至容纳新快照。",
        "Copy active slots, retire expired timestamps, wait on earliest slots as needed, and return total stall.",
    ],
}


def verify(key, step, rng, call, metric, emit, config):
    def run(**case):
        return call("lab_step", {"key": key, "step": step, "case": case})

    if key.startswith("af01"):
        if step == "allocate_stage_budget":
            return (
                run(args=[2048, 8192, 512, 2048]) == 2048
                and run(args=[2048, 8192, 512, 8000]) == 5632
                and run(args=[7900, 8192, 512, 1024]) == 0
            )
        if step == "reclaim_cow_branches":
            rc = {"b0": 3, "b1": 3, "b2": 1, "b3": 1}
            br = {"A": ["b0", "b1", "b2"], "B": ["b0", "b1", "b3"], "C": ["b0", "b1"]}
            out = run(args=[rc, br, ["A", "A", "none"]])
            return out == [{"b0": 2, "b1": 2, "b3": 1}, {"B": ["b0", "b1", "b3"], "C": ["b0", "b1"]}, ["b2"]] and rc["b0"] == 3
        if step == "filter_top_prm_beams":
            out = run(args=[[["x0", 0.9], ["x1", 0.3], ["x2", 0.8], ["x3", 0.9]], 2, 0.5])
            return out == [["x0", "x3"], ["x1", "x2"]] and run(args=[[["x0", 0.2]], 2, 0.5]) == [[], ["x0"]]
        caps = {"t1": [1, 5000, 16]}
        r_ok = run(args=[caps, "t1", 2000, 4, 4])
        r_fail = run(args=[caps, "t1", 6000, 4, 4])
        if r_ok != [True, "ok", {"t1": [2, 3000, 12]}] or r_fail != [False, "token_limit", {"t1": [1, 5000, 16]}] or caps["t1"] != [1, 5000, 16]:
            return False
        probe = run(
            fn="run_reasoning_stack_probe",
            args=[
                {
                    "tenant_caps": {"t1": [0, 8000, 8]},
                    "tenant_id": "t1",
                    "req_tokens": 2500,
                    "req_branches": 4,
                    "max_conc": 4,
                    "prompt_len": 2048,
                    "max_ctx": 8192,
                    "min_answer": 512,
                    "sla_tokens": 2048,
                    "scored_beams": [["b0", 0.92], ["b1", 0.25], ["b2", 0.81], ["b3", 0.85]],
                    "beam_width": 2,
                    "min_prm": 0.5,
                    "refcounts": {"p0": 4, "p1": 1, "p2": 1},
                    "branches": {"b0": ["p0"], "b1": ["p0", "p1"], "b2": ["p0", "p2"], "b3": ["p0"]},
                }
            ],
        )
        if not isinstance(probe, dict) or not probe.get("admitted") or probe.get("kept") != ["b0", "b3"] or probe.get("freed") != ["p1", "p2"]:
            return False
        metric("af01_freed_blocks", len(probe["freed"]), "blocks", step, "全链路演练回收 KV 块数", "Reclaimed blocks in stack drill")
        return True

    if key.startswith("af02"):
        ids = list(range(1, 29))
        if step == "gather_policy_bucket":
            res = call("distributed", {"step": step, "case": {}, "size": 4}, timeout=33)
            if "diagnosis" in res:
                return False
            ranks = res.get("ranks") or []
            if len(ranks) != 4 or len({r["pid"] for r in ranks}) != 4 or any(r.get("uid") != 65534 for r in ranks):
                return False
            vals = [r["value"] for r in ranks]
            if any(v is None or v != vals[0] for v in vals):
                return False
            r_up, r_stale = vals[0]
            if not r_up[2] or r_up[1] != 5 or r_stale[2] or r_stale[1] != 5 or r_stale[0] != r_up[0]:
                return False
            if min(r["counts"].get("all_gather_into_tensor", 0) for r in ranks) < 1:
                return False
            emit(
                "config",
                "rank_timeline",
                step=step,
                timeline=[t for r in ranks for t in r["trace"]],
                message={"zh": "四个进程的实际通信原语", "en": "Actual communication calls across four ranks"},
            )
            return True
        if step == "split_preempted_waves":
            out = run(args=[[["a", 100, 300, 2], ["b", 100, 700, 2]], 400])
            return out == [[["a", 400, 2]], [["b", 500, 300, 2]]]
        if step == "weight_stale_advantages":
            out = run(args=[[["t0", 4, 1.0, -1.0, -1.0], ["t1", 1, 0.0, -1.0, 0.0], ["t2", 3, 0.0, -1.0, -1.0]], 5, 2, 2.0])
            return out == [["t0", "t2"], ["t1"], [1.0, -1.0]]
        # Step 4: verify align_cluster_resume AND end-to-end 4-rank rl_cluster_driver drill!
        res = call("distributed", {"step": step, "case": {"perm": ids, "done": [3, 5, 4, 3]}, "size": 4}, timeout=33)
        if "diagnosis" in res:
            return False
        ranks = res.get("ranks") or []
        if len(ranks) != 4 or len({r["pid"] for r in ranks}) != 4 or any(r.get("uid") != 65534 for r in ranks):
            return False
        combined_tail = []
        for r in ranks:
            val = r["value"]
            if not isinstance(val, dict):
                return False
            res_tuple = val.get("resume")
            if not isinstance(res_tuple, list) or res_tuple[0] != 12:
                return False
            if r["counts"].get("all_reduce", 0) < 1 or r["counts"].get("all_gather_into_tensor", 0) < 1:
                return False
            drill = val.get("drill")
            if not isinstance(drill, dict) or not drill.get("updated") or drill.get("version") != 5 or drill.get("resume_offset") != 12:
                return False
            if drill.get("dropped_ids") != ["t1"] or drill.get("kept_ids") != ["t0", "t2"]:
                return False
            combined_tail.extend(res_tuple[1])
        all_seen = ids[:12] + combined_tail
        if len(all_seen) != len(ids) or set(all_seen) != set(ids):
            return False
        emit(
            "config",
            "rank_timeline",
            step=step,
            timeline=[t for r in ranks for t in r["trace"]],
            message={"zh": "四个进程的实际通信原语", "en": "Actual communication calls across four ranks"},
        )
        metric("af02_rl_epoch_coverage", 100.0, "%", step, "四卡全链路断点样本覆盖率", "4-rank full-stack epoch coverage")
        return True

    if key.startswith("af03"):
        if step == "coalesce_video_shards":
            out = run(args=[[[1, 100, 50], [0, 500, 100], [0, 640, 100]], 64, 2])
            return out == [[[0, 500, 240], [1, 100, 50]], round(290 / 250, 6)]
        if step == "compute_video_token_budget":
            return (
                run(args=[[16, 64, 64], [2, 4, 4], 2048, 2, 20.0]) == [2048, "batched", 16.0, True]
                and run(args=[[16, 64, 64], [2, 4, 4], 2048, 2, 10.0]) == [2048, "sequential", 8.0, True]
            )
        if step == "select_teacache_compute_steps":
            return run(args=[[0.05, 0.04, 0.04, 0.04, 0.05], 0.1, [0, 4]]) == [["compute", "skip", "skip", "compute", "compute"], 3]
        out_f = run(args=[[[0.0] * 6, [4.0] * 6, [4.0] * 4], [0, 4, 8], 2, 12])
        if out_f != [0.0, 0.0, 0.0, 0.0, 1.0, 3.0, 4.0, 4.0, 4.0, 4.0, 4.0, 4.0]:
            return False
        drill = run(
            fn="run_video_lake_stress",
            args=[
                {
                    "ranges": [[0, 100, 100], [0, 230, 100]],
                    "max_gap": 40,
                    "workers": 2,
                    "latent_shape": [16, 64, 64],
                    "patch_shape": [2, 4, 4],
                    "hidden_dim": 2048,
                    "elem_bytes": 2,
                    "mem_cap_mb": 10.0,
                    "deltas": [0.02, 0.04, 0.04, 0.08],
                    "threshold": 0.1,
                    "anchors": [0, 3],
                    "tiles": [[2.0] * 6, [2.0] * 6],
                    "starts": [0, 4],
                    "overlap": 2,
                    "total_frames": 10,
                }
            ],
        )
        if not isinstance(drill, dict) or drill.get("cfg_mode") != "sequential" or drill.get("compute_steps") != 2 or drill.get("frames") != [2.0] * 10:
            return False
        metric("af03_video_amp", drill["read_amp"], "x", step, "视频流水合并读放大", "Coalesced video shard read amp")
        return True

    if step == "mask_and_pick_token":
        return run(args=[[1.2, 9.9, 5.0], [1, 0, 0]]) == 0 and run(args=[[1.0, 2.0], [0, 0]]) is None
    if step == "derive_tenant_cache_key":
        k1 = run(args=["orgA", "saltA", [10, 20]])
        k2 = run(args=["orgB", "saltB", [10, 20]])
        exp = hmac.new(b"saltA", b"orgA:10,20", hashlib.sha256).hexdigest()[:24]
        return k1 == exp and k1 != k2 and len(k1) == 24
    if step == "filter_streaming_chunks":
        return (
            run(args=[["ok ", "sec", "ret", "!"], ["secret"], 3]) == [[], True]
            and run(args=[["ok ", "go"], ["bad"], 3]) == [["ok ", "go"], False]
        )
    out_bp = run(args=[[[10.0, 64.0]], 64.0, 96.0, 3.0, 2.0, 8.0])
    if out_bp != [9.0, [[20.0, 64.0]]]:
        return False
    pod = run(
        fn="run_trusted_pod_drill",
        args=[
            {
                "logits": [1.2, 9.9, 0.5],
                "allowed_mask": [1, 0, 1],
                "tenant_a": "corp1",
                "salt_a": "k1",
                "tenant_b": "corp2",
                "salt_b": "k2",
                "tokens": [10, 20, 30],
                "stream": ["safe ", "hello ", "to", "xic", " end"],
                "banned": ["toxic"],
                "window_size": 3,
                "active_slots": [[10.0, 64.0]],
                "new_size_gb": 64.0,
                "cap_gb": 96.0,
                "now_ts": 3.0,
                "d2h_sec": 2.0,
                "nvme_sec": 8.0,
            }
        ],
    )
    if (
        not isinstance(pod, dict)
        or pod.get("picked_token") != 0
        or not pod.get("isolated")
        or not pod.get("blocked")
        or pod.get("emitted") != ["safe "]
        or pod.get("ckpt_stall_sec") != 9.0
    ):
        return False
    metric("af04_pod_ckpt_stall", pod["ckpt_stall_sec"], "s", step, "全栈 Pod 背压检查点停顿", "Trusted pod checkpoint stall")
    return True
