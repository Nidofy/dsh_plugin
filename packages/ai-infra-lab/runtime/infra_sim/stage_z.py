from collections import OrderedDict
import numpy as np


def observe(module, step, case):
    if step == "prepare_rotated_tile":
        seen, observations = set(), []
        for rows, weights in case["inputs"]:
            x,w,n = module.prepare_rotated_tile(np.array(rows),np.array(weights),seen)
            observations.append([x,w,n,len(seen)])
        return observations
    if step == "pack_sparse_nibbles":
        arena, records = {}, []
        for matrix in case["matrices"]:
            values, meta = module.pack_sparse_nibbles(np.array(matrix),arena)
            records.append([values.copy(),meta.copy(),arena["buffer"].size,arena["allocations"]])
        return records
    if step == "scaled_valid_rows":
        seen, arena = set(), {}
        return [module.serve_projection(np.array(x),np.array(w),seen,arena) for x,w in case["inputs"]]
    if step == "probe_query_residuals":
        return module.probe_query_residuals(np.array(case["query"]),np.array(case["centers"]),case["lists"],2,5,case["cap"])
    if step == "masked_rerank_batch":
        return module.masked_rerank_batch(*case["args"])
    if step == "versioned_prefix_key":
        requests=[(q,np.array(v),revs) for q,v,revs in case["requests"]]
        return module.serve_context(requests,np.array(case["centers"]),case["lists"],case["docs"],OrderedDict(),2,8,2)
    if step == "remap_balanced_shards" and "requests" in case:
        return module.replay_cluster(case["requests"],case["caps"],case["world"],case["elements"])
    return [getattr(module,step)(*row) for row in case["probes"]]


def rank_case(step, case, rank, size):
    width=case["width"]
    length=width*width//size
    return dict(width=width,lr=case["lr"],inputs=[x[rank] for x in case["inputs"]],
                targets=[y[rank] for y in case["targets"]],shard=case["weight"][rank*length:(rank+1)*length])


def rank_step(module, step, case, rank, tensor):
    import torch
    inputs=[]
    for x in case["inputs"]:
        local=tensor(x)
        carrier=local.new_full((len(local),case["width"]*2),-470.)
        carrier[:,::2]=local
        inputs.append(carrier[:,::2])
    shard=tensor(case["shard"])
    if step=="exchange_rotated_rows":
        return torch.cat([module.exchange_rotated_rows(x,kind).flatten()
                          for x,kind in zip(inputs,["fp4","fp8"])]).tolist()
    if step=="retain_parameter_view":
        restore=module.retain_parameter_view(shard,case["width"])
        first=restore()
        first.zero_()
        return restore().flatten().tolist()
    return module.run_four_updates(inputs,[tensor(y) for y in case["targets"]],shard,case["width"],case["lr"]).tolist()
