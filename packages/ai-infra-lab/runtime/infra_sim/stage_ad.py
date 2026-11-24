def observe(module, step, case):
    return getattr(module, step)(*case["args"])


def rank_case(step, case, rank, size):
    _ = size
    if step != "sync_resume_epoch_stream":
        raise ValueError(f"Unsupported distributed AD step: {step}")
    return {"perm": case["perm"], "done": case["done"][rank]}


def rank_step(module, step, case, rank, tensor):
    _ = (rank, tensor)
    if step != "sync_resume_epoch_stream":
        raise ValueError(f"Unsupported distributed AD step: {step}")
    return getattr(module, step)(case["perm"], case["done"])
