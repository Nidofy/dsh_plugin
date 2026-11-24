def observe(module, step, case):
    import torch

    if "args" in case:
        return getattr(module, step)(*case["args"])
    q = torch.tensor(case["q"], dtype=torch.float32)
    k = torch.tensor(case["k"], dtype=torch.float32)
    v = torch.tensor(case["v"], dtype=torch.float32)
    out = getattr(module, step)(q, k, v)
    return None if out is None else out.detach().tolist()


def rank_case(step, case, rank, size):
    _ = step
    s_total = len(case["q"])
    chunk = s_total // size
    sl = slice(rank * chunk, (rank + 1) * chunk)
    return {
        "q": case["q"][sl],
        "k": case["k"][sl],
        "v": case["v"][sl],
    }


def rank_step(module, step, case, rank, tensor):
    _ = rank
    if step != "ulysses_sequence_attention":
        raise ValueError(f"Unsupported distributed AC step: {step}")
    return getattr(module, step)(tensor(case["q"]), tensor(case["k"]), tensor(case["v"]))
