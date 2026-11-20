"""Local tensor and per-rank adapters. Reference computations live in oracle_g."""
def observe(module, step, c):
    fn = getattr(module, step)
    if step == "restore_shards":
        try:
            return {"restored": fn(c["checkpoint"])}
        except ValueError:
            return {"rejected": True}
    if "args" in c:
        return fn(*c["args"])
    import torch
    from .stage_c import TensorPeak
    torch.set_num_threads(1)
    if step == "topk_capacity_dispatch":
        result=fn(torch.tensor(c["scores"]),c["k"],c["capacity"])
        return None if result is None else [v.tolist() for v in result]
    args=[torch.tensor(c[name],dtype=torch.float32) for name in ("q","latent","uk","uv","out","qpos","kpos")]
    peak=TensorPeak()
    with peak:
        result=fn(*args)
    return None if result is None else {"output":result.detach().tolist(), "peak":peak.elements}


def rank_step(module, step, c, rank, tensor):
    import torch
    fn = getattr(module,step)
    if step == "ep_all_to_all_exchange":
        group=slice(c["bounds"][rank],c["bounds"][rank+1])
        # The small global router table defines deterministic capacity ties. Hidden
        # states and expert weights remain local inputs to the exchange function.
        route = module.topk_capacity_dispatch(tensor(c["scores"]),c["k"],c["capacity"])
        if route is None:
            return None
        ids,weights,keep = route
        return fn(tensor(c["x"])[group],ids[group],weights[group],keep[group],
                  tensor(c["w1"][rank]),tensor(c["w2"][rank]))
    indices=torch.tensor(c["indices"][rank],dtype=torch.long)
    return fn(*(tensor(c[k])[indices] for k in ("q","k","v")),indices,c["striped"])
