import numpy as np


def observe(module,step,c):
    fn=getattr(module,step)
    if step=="varlen_packed_causal_attention":
        return fn(*(np.asarray(v) for v in c["args"][:3]),c["args"][3])
    if step=="grpo_clipped_surrogate_loss":
        return fn(*(np.asarray(v) for v in c["args"][:5]),*c["args"][5:])
    return fn(*c["args"])


def rank_inputs(c,rank,tensor):
    row,col=divmod(rank,2)
    return (tensor(c["x"][row]),tensor(c["y"][row]).chunk(2,dim=1)[col].contiguous(),
            tensor(c["w0"]),tensor(c["w1"]).chunk(2,dim=1)[col].contiguous())


def rank_step(module,step,c,rank,tensor):
    return module.hybrid_tp_dp_mlp_step(rank,*rank_inputs(c,rank,tensor),c["lr"],c["steps"])
