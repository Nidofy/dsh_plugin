"""Typed learner-side tensor adapters. The numeric grading fixtures stay in the controller."""
import numpy as np


def probe(module, step, c):
    fn = getattr(module, step)
    args = c["args"]
    if step == "compress_2to4_semi_structured":
        result = fn(np.array(args[0], dtype=np.float16))
        if result is None:
            return None
        weights, metadata = map(np.asarray, result)
        return [weights, metadata, str(weights.dtype), str(metadata.dtype), weights.nbytes + metadata.nbytes]
    if step == "sparse_2to4_matmul":
        return fn(np.array(args[0], dtype=np.float32), np.array(args[1], dtype=np.float16), np.array(args[2], dtype=np.uint8))
    if step == "encode_subvectors_nearest_codebook":
        result = fn(*(np.asarray(a, dtype=np.float32) for a in args))
        if result is None:
            return None
        array = np.asarray(result)
        return [array, str(array.dtype)]
    if step == "vq_lookup_gemv":
        x, codes, book = args
        return fn(np.asarray(x, dtype=np.float32), np.asarray(codes, dtype=np.uint8), np.asarray(book, dtype=np.float32))
    if step == "kivi_quantize_kv_2bit":
        k, v, group = args
        out = fn(np.asarray(k, dtype=np.float32), np.asarray(v, dtype=np.float32), group)
        if out is None:
            return None
        widths = [str(np.asarray(out[n]).dtype) for n in [0, 3]]
        return [out, widths]
    if step == "streaming_kivi_append_and_attend":
        keys, values, queries, window, group = args
        state = {"blocks": [], "k_tail": [], "v_tail": [], "group_len": group}
        trace = []
        for k, v, q in zip(keys, values, queries):
            output = fn(np.asarray(q), state, np.asarray(k), np.asarray(v), window)
            if output is None:
                return None
            trace.append([output, len(state["blocks"]), len(state["k_tail"]), len(state["v_tail"])])
        return trace
    return fn(*(np.asarray(a,dtype=np.float64) for a in args))


def observe(module, step, case):
    return [probe(module, step, c) for c in case["probes"]]
