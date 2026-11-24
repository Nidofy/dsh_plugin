import numpy as np


def observe(module, step, c):
    args = c['args']
    fn = getattr(module,step)
    if step == 'pixel_shuffle_merge_2x2':
        return fn(np.asarray(args[0]),*args[1:])
    if step == 'apply_axial_2d_rope':
        return fn(*map(np.asarray,args))
    if step == 'vision_cache_lookup_or_store':
        cache, hits, calls = {}, [], []
        def encode(data):
            calls.append(list(data))
            return np.frombuffer(data,dtype=np.uint8).copy()
        for values,tag,cap in args:
            result = fn(cache,bytes(values),tag,cap,encode)
            if result is None:
                return None
            hits.append([list(cache),np.asarray(result).tolist()])
        return [calls,hits]
    if step == 'splice_visual_embeddings':
        return fn(np.asarray(args[0]),args[1],[np.asarray(v) for v in args[2]])
    return fn(*args)


def rank_step(module,step,c,rank,tensor):
    import torch
    local = torch.tensor(c['gradients'][rank],dtype=torch.float64).reshape(-1,c['width'])
    return module.weighted_token_dp_step(local)
