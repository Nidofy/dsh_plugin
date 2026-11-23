"""Unprivileged adapters. Only observations cross the process boundary."""
import numpy as np


def observe(module, step, c):
    fn = getattr(module, step)
    if step in ("quantize_fp8_e4m3_tile", "blockwise_fp8_gemm"):
        import torch
        args = [torch.tensor(v, dtype=torch.float32) for v in c["args"]]
        out = fn(*args)
        if out is None:
            return None
        if isinstance(out, tuple):
            return [t.tolist() for t in out]
        return out.tolist()
    if step == "pack_uint4_pairs":
        q = fn(np.asarray(c["args"][0],dtype=np.uint8))
        return None if q is None else [q.tolist(),str(q.dtype),q.nbytes]
    args = [np.asarray(v) if isinstance(v,list) else v for v in c["args"]]
    if step == "w4a16_grouped_matmul":
        args[0],args[1] = args[0].astype(np.float16),args[1].astype(np.uint8)
    out = fn(*args)
    if step in ("symmetric_per_tensor_int8","per_token_group_int8") and out is not None:
        return [out[0].tolist(),np.asarray(out[1]).tolist(),str(out[0].dtype)]
    return out
