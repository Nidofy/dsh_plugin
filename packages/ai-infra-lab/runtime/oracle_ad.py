import hashlib

STEPS = {
    "ad01-shard-datalake-v1": ["lookup_shard_offsets", "coalesce_range_reads"],
    "ad02-deterministic-sampler-v1": ["slice_deterministic_epoch", "sync_resume_epoch_stream"],
    "ad03-async-3tier-ckpt-v1": ["plan_async_ckpt_pipeline", "simulate_ckpt_triggers"],
    "ad04-tiered-kv-offload-v1": ["admit_tiered_kv_blocks", "evict_bounded_kv_tier"],
}

GUIDANCE = {
    "lookup_shard_offsets": [
        "先提取升序样本 ID 列表用 bisect_left 二分定位，比对命中才返回坐标，否则返回 None。",
        "Binary-search extracted sorted IDs via bisect_left and verify exact ID equality before returning coordinates or None.",
    ],
    "coalesce_range_reads": [
        "按 (shard_id, offset) 排序，若同分片间隙 <= max_gap_bytes 则取并集终点合并并算读放大。",
        "Sort spans by (shard_id, offset) and merge same-shard spans within max_gap_bytes to compute read amplification.",
    ],
    "slice_deterministic_epoch": [
        "用 SHA-256 结合 seed、epoch、下标和样本编号计算一致排序键，再按 world_size 跨步取余流。",
        "Sort sample IDs using stable SHA-256 keys of (seed, epoch, idx, id) and stride from consumed_per_rank * world_size.",
    ],
    "sync_resume_epoch_stream": [
        "跨 4 进程调用 dist.all_reduce(..., ReduceOp.MIN) 对齐最小完成步数再切分各自后缀样本。",
        "Run dist.all_reduce(..., ReduceOp.MIN) across 4 ranks to lock the common safe offset before strided slicing.",
    ],
    "plan_async_ckpt_pipeline": [
        "若单次体积超过主机锁页预算则退回全阻断 d2h + nvme；否则仅计 d2h 与后台未排完引入的背压。",
        "Fall back to blocking d2h + nvme if ckpt_gb exceeds pinned RAM; otherwise add d2h snapshot plus overflow backpressure.",
    ],
    "simulate_ckpt_triggers": [
        "按时间戳退场已排空槽位，若接近超容就等最早槽腾位累加停顿并登记 release_at = now + d2h + nvme。",
        "Retire completed host slots on arrival, stall until earliest eviction frees space when near cap, and add d2h.",
    ],
    "admit_tiered_kv_blocks": [
        "线程池并行算 16 位链式 SHA-256，随后顺序先验 min_hits 再卡 write_budget 返回判定原因。",
        "Compute 16-hex chained digests in ThreadPoolExecutor, then gate sequentially by min_hits before write_budget.",
    ],
    "evict_bounded_kv_tier": [
        "命中缓存只升到队列尾而不新占槽；需替换时仅当最旧块体积 <= 剩余 max_evict_bytes 预算才逐出。",
        "Promote cache hits to MRU; on capacity pressure evict oldest entry strictly when size <= remaining max_evict_bytes.",
    ],
}


def verify(key, step, rng, call, metric, emit, config):
    def run(**case):
        return call("lab_step", {"key": key, "step": step, "case": case})

    if key.startswith("ad01"):
        if step == "lookup_shard_offsets":
            table = [[10, 0, 0, 512], [25, 0, 512, 256], [42, 1, 128, 1024]]
            return run(args=[table, [25, 99, 10, 42]]) == [[0, 512, 256], None, [0, 0, 512], [1, 128, 1024]]
        spans = [[1, 200, 100], [0, 1000, 200], [0, 1300, 200], [0, 1450, 150]]
        out = run(args=[spans, 128])
        exp = [[[0, 1000, 600], [1, 200, 100]], round(700 / 650, 6)]
        if out != exp or run(args=[[], 128]) != [[], 1.0]:
            return False
        metric("datalake_read_amp", exp[1], "x", step, "合并区间读取放大比", "Coalesced range read amplification")
        return True

    if key.startswith("ad02"):
        ids = list(range(100, 140))
        keyed = sorted(enumerate(ids), key=lambda p: hashlib.sha256(f"7:2:{p[0]}:{p[1]}".encode("utf-8")).hexdigest())
        perm = [sid for _, sid in keyed]
        if step == "slice_deterministic_epoch":
            r0 = run(args=[ids, 7, 2, 4, 0, 4])
            r1 = run(args=[ids, 7, 2, 4, 1, 4])
            r2 = run(args=[ids, 7, 2, 4, 2, 4])
            r3 = run(args=[ids, 7, 2, 4, 3, 4])
            if r0 != perm[16::4]:
                return False
            combined = perm[:16] + r0 + r1 + r2 + r3
            return sorted(combined) == sorted(ids) and len(combined) == len(ids)

        res = call("distributed", {"step": step, "case": {"perm": perm, "done": [4, 5, 4, 6]}, "size": 4}, timeout=33)
        if "diagnosis" in res:
            return False
        ranks = res.get("ranks") or []
        if len(ranks) != 4 or len({r["pid"] for r in ranks}) != 4 or any(r.get("uid") != 65534 for r in ranks):
            return False
        tail_all = []
        for r in ranks:
            val = r["value"]
            if not isinstance(val, list) or len(val) != 2 or val[0] != 16:
                return False
            if r["counts"].get("all_reduce", 0) < 1:
                return False
            tail_all.extend(val[1])
        combined = perm[:16] + tail_all
        if len(combined) != len(ids) or len(set(combined)) != len(ids) or set(combined) != set(ids):
            return False
        emit(
            "config",
            "rank_timeline",
            step=step,
            timeline=[t for r in ranks for t in r["trace"]],
            message={"zh": "四个进程的实际通信原语", "en": "Actual communication calls across four ranks"},
        )
        metric("resumed_unique_samples", len(combined), "samples", step, "续训全覆盖样本数", "Zero-gap resumed total samples")
        return True

    if key.startswith("ad03"):
        if step == "plan_async_ckpt_pipeline":
            c1 = run(args=[64.0, 32.0, 8.0, 2.0, 200.0, 96.0])
            c2 = run(args=[64.0, 32.0, 8.0, 2.0, 5.0, 96.0])
            c3 = run(args=[128.0, 32.0, 8.0, 2.0, 200.0, 96.0])
            return c1 == [2.0, 42.0, True] and c2 == [7.0, 42.0, True] and c3 == [20.0, 84.0, False]
        out = run(args=[[0.0, 6.0, 12.0, 18.0], 64.0, 32.0, 8.0, 128.0])
        if not isinstance(out, list) or len(out) != 3:
            return False
        # t=0: stall=2, ends 10, used=64
        # t=6: slot0 still busy until 10, 64+64<=128 so fits! stall=2, ends 16, used=128
        # t=12: slot0 ended at 10 (retired), only slot1 busy until 16, fits! stall=2, ends 22
        # t=18: slot1 ended at 16 (retired), slot2 busy until 22, fits! total_stall = 8.0
        out_stress = run(args=[[0.0, 3.0, 6.0], 64.0, 32.0, 8.0, 96.0])
        # cap=96 => at most 1 slot at a time! t=0 -> ends 10 (stall 2); t=3 waits to 10 (+7 + 2 = 9, ends 20); t=6 waits to 20 (+14 + 2 = 16, ends 30) => total 27.0
        if out != [8.0, 128.0, 4] or out_stress != [27.0, 64.0, 3]:
            return False
        metric("backpressure_stall_sec", out_stress[0], "s", step, "主存背压累计 GPU 停顿", "Backpressure cumulative GPU stall")
        return True

    reqs = [
        ["r0", "root", [10, 20]],
        ["r1", "root", [30, 40]],
        ["r2", "root", [50, 60]],
        ["r3", "root", [70, 80]],
    ]
    d0 = hashlib.sha256(b"root:10,20").hexdigest()[:16]
    d1 = hashlib.sha256(b"root:30,40").hexdigest()[:16]
    d2 = hashlib.sha256(b"root:50,60").hexdigest()[:16]
    d3 = hashlib.sha256(b"root:70,80").hexdigest()[:16]
    if step == "admit_tiered_kv_blocks":
        hits = {d0: 4, d1: 1, d2: 3, d3: 5}
        out = run(args=[reqs, hits, 2, 2, 4])
        exp = [
            ["r0", d0, True, "admitted"],
            ["r1", d1, False, "low_frequency"],
            ["r2", d2, True, "admitted"],
            ["r3", d3, False, "bandwidth_capped"],
        ]
        return out == exp and run(args=[[], {}, 2, 2, 2]) == []
    out = run(args=[[["a", 40], ["b", 40], ["c", 40]], [["a", 40], ["d", 40], ["e", 40]], 3, 50])
    if out != [["c", "a", "d"], ["b"], ["e"]]:
        return False
    metric("bounded_evictions", len(out[1]), "blocks", step, "带宽受限安全淘汰块数", "Bandwidth-capped evicted blocks")
    return True
