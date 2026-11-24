def observe(module, step, case):
    fn_name = case.get("fn", step)
    return getattr(module, fn_name)(*case["args"])


def rank_case(step, case, rank, size):
    _ = size
    return {"rank": rank, **case}


def rank_step(module, step, case, rank, tensor):
    if step == "gather_policy_bucket":
        fn = getattr(module, step)
        s_up = tensor([float(rank * 4 + i + 1) for i in range(4)])
        b0 = tensor([0.0] * 16)
        r_up = fn(s_up, 5, 3, b0)
        b_cur = tensor(r_up[0]) if isinstance(r_up, (list, tuple)) and len(r_up) >= 1 else b0
        v_cur = r_up[1] if isinstance(r_up, (list, tuple)) and len(r_up) >= 2 else 3
        r_stale = fn(tensor([99.0] * 4), 4, v_cur, b_cur)
        return [r_up, r_stale]
    if step == "align_cluster_resume":
        perm = case["perm"]
        done = case["done"][rank]
        resume = getattr(module, "align_cluster_resume")(perm, done)
        drill = None
        if hasattr(module, "run_rl_cluster_drill"):
            s_up = tensor([float(rank * 4 + i + 1) for i in range(4)])
            b0 = tensor([0.0] * 16)
            drill = module.run_rl_cluster_drill(
                s_up,
                b0,
                5,
                3,
                [["w0", 50, 150, 2]],
                400,
                [["t0", 4, 1.0, -1.0, -1.0], ["t1", 1, 0.0, -1.0, 0.0], ["t2", 3, 0.0, -1.0, -1.0]],
                2,
                2.0,
                perm,
                done,
            )
        return {"resume": resume, "drill": drill}
    raise ValueError(f"Unsupported distributed AF step: {step}")
