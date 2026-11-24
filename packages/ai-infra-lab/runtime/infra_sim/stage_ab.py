def observe(module, step, case):
    return getattr(module, step)(*case["args"])


def rank_case(step, case, rank, size):
    _ = (step, size)
    return {"rank": rank, **case}


def rank_step(module, step, case, rank, tensor):
    if step != "sync_fsdp_weight_bucket":
        raise ValueError(f"Unsupported distributed AB step: {step}")
    fn = getattr(module, step)
    s1 = tensor([round(0.1 * (rank * 4 + j + 1), 4) for j in range(4)])
    s_stale = tensor([9.9, 9.9, 9.9, 9.9])
    s3 = tensor([round(1.0 + 0.1 * (rank * 4 + j + 1), 4) for j in range(4)])
    init_bucket = tensor([0.0] * 16)
    r1 = fn(s1, 2, 1, init_bucket)
    r2_bucket = tensor(r1[0]) if isinstance(r1, (list, tuple)) and len(r1) >= 1 else init_bucket
    r2_ver = r1[1] if isinstance(r1, (list, tuple)) and len(r1) >= 2 else 1
    r2 = fn(s_stale, 2, r2_ver, r2_bucket)
    r3_bucket = tensor(r2[0]) if isinstance(r2, (list, tuple)) and len(r2) >= 1 else r2_bucket
    r3_ver = r2[1] if isinstance(r2, (list, tuple)) and len(r2) >= 2 else r2_ver
    r3 = fn(s3, 5, r3_ver, r3_bucket)
    return [r1, r2, r3]
