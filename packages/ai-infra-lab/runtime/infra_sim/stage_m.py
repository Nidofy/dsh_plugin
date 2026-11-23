import numpy as np
from .stage_h import readonly_contract


def observe(module,step,c):
    if not readonly_contract(module):
        raise ValueError("只读测试桩不可写 / The project driver must be read-only")
    if step=="calibrate_channels":
        result=module.calibrate_channels(np.asarray(c["x"]),np.asarray(c["w"]),.5)
        return result if result is not None and np.isfinite(result).all() else None
    if step=="unpack_group":
        return module.decode_projection(c)
    if step=="reject_and_rewind":
        return [module.reject_and_rewind(np.array(c["p"]),np.array(c["q"]),u,c["prefix"],c["accepted"]) for u in c["draws"]]
    if step=="split_active_edge":
        node=c["node"]
        module.split_active_edge(node,c["cut"])
        children=node["children"]
        if not children:return None
        refs=[node["refs"],children[0]["refs"]]
        # Original readers release both fragments. A shorter reader holds just the prefix.
        node["refs"]+=1
        for _ in range(c["active"]):
            node["refs"]-=1;children[0]["refs"]-=1
        during=[node["refs"],children[0]["refs"]]
        node["refs"]-=1
        free=[p for n in (node,children[0]) if n["refs"]==0 for p in n["pages"]]
        return [refs,during,free,node["tokens"],children[0]["tokens"]]
    if step=="packed_causal_mask":return module.packed_causal_mask(c["ids"])
    if "trace" in c:return module.optimize_responses()
    return module.response_kl(np.array(c["p"]),np.array(c["q"]),np.array(c["mask"],dtype=bool))


def rank_step(module,step,c,rank,tensor):
    import torch
    import torch.distributed as dist
    from .stage_k import rank_inputs
    if not readonly_contract(module):raise ValueError("工程权限错误 / Invalid project permissions")
    if step=="mesh_groups":
        tp,dp=module.mesh_groups(rank)
        x=torch.tensor(rank);y=x.clone()
        dist.all_reduce(x,group=tp);dist.all_reduce(y,group=dp)
        return [x.item(),y.item()]
    return module.train_five_steps(rank,*rank_inputs(c,rank,tensor),c["lr"],c["steps"])
