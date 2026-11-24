import numpy as np
from .stage_h import readonly_contract


def observe(module,step,c):
    if not readonly_contract(module):
        raise ValueError('驱动模块须只读 / The driver must be read-only')
    args=c['args']
    if step=='chronological_slots':return module.cache_history(*args)
    if step=='select_visible_blocks':return module.causal_rows(*args)
    if step=='merge_spatial':return module.merge_sample(np.asarray(args[0]),*args[1:])
    if step=='scatter_adapter_updates':return module.apply_updates(np.asarray(args[0]),args[1],np.asarray(args[2]))
    if step=='release_session_pages':return module.retire_session()
    if step=='freeze_for_writer':return module.snapshot_after_update(np.asarray(args[0]))
    return module.find_bad_cell(*map(np.asarray,args[:3]),args[3])


def rank_step(module,step,c,rank,tensor):
    import torch
    if not readonly_contract(module):
        raise ValueError('只读模块权限异常 / Read-only driver permissions changed')
    rows=torch.tensor(c['gradients'][rank],dtype=torch.float64).reshape(-1,c['width'])
    return module.reduce_shard(rows)
