"""Protocol fixtures for chunked communication and real four-rank training."""
from contextlib import ExitStack


def observe(module, step, case):
    return [getattr(module, step)(*args) for args in case["probes"]]


def rank_case(step, case, rank, size):
    if step == "overlapped_ring_ag_matmul":
        return {"x":case["shards"][rank], "w":case["columns"][rank]}
    slices = []
    for layer in case["layers"]:
        flat = [v for row in layer for v in row]
        width = len(flat) // size
        slices.append(flat[rank*width:(rank+1)*width])
    return dict(x=case["x"][rank], y=case["y"][rank], shards=slices, width=case["width"], lr=case["lr"])


def rank_step(module, step, case, rank, tensor):
    import torch
    import torch.distributed as dist
    from torch.multiprocessing.reductions import StorageWeakRef
    from torch.utils._python_dispatch import TorchDispatchMode

    pending = {}
    storage_refs = {}
    peak = 0
    overlap = {"ring":0, "gather":0, "scatter":0}

    class RecordedWork:
        def __init__(self, work, op):
            self.work = work
            pending[id(self)] = op

        def wait(self, *args, **kwargs):
            result = self.work.wait(*args, **kwargs)
            pending.pop(id(self), None)
            return result

        def __getattr__(self, name):
            return getattr(self.work, name)

    def record(op, primitive):
        def invoke(*args, **kwargs):
            nonlocal peak
            if op == "gather":
                target = args[0] if args else kwargs["output_tensor"]
                for ptr in list(storage_refs):
                    if storage_refs[ptr].expired():
                        del storage_refs[ptr]
                storage = target.untyped_storage()
                storage_refs[storage.data_ptr()] = StorageWeakRef(storage)
                peak = max(peak,len(storage_refs))
            work = primitive(*args, **kwargs)
            return RecordedWork(work,op) if work is not None else None
        return invoke

    class MatmulTrace(TorchDispatchMode):
        def __torch_dispatch__(self, func, types, args=(), kwargs=None):
            if func in (torch.ops.aten.mm.default, torch.ops.aten.addmm.default):
                for op in set(pending.values()):
                    overlap[op] += 1
            return func(*args, **(kwargs or {}))

    with ExitStack() as stack:
        for name, op in [("irecv","ring"),("isend","ring"),("all_gather_into_tensor","gather"),("reduce_scatter_tensor","scatter")]:
            original = getattr(dist,name)
            setattr(dist,name,record(op,original))
            stack.callback(setattr,dist,name,original)
        if step == "overlapped_ring_ag_matmul":
            x = tensor(case["x"])
            w = tensor(case["w"])
            with MatmulTrace():
                result = module.overlapped_ring_ag_matmul(x,w)
            if result is None:
                return None
            return [*result.flatten().tolist(), int(overlap["ring"]>=3 and not pending)]
        local_weights = [tensor(shard) for shard in case["shards"]]
        with MatmulTrace():
            result = module.zero3_allgather_forward_reducescatter_step(
                tensor(case["x"]), tensor(case["y"]), local_weights, case["width"], case["lr"])
        if result is None:
            return None
        return [*[v for shard in result for v in shard.flatten().tolist()],
                int(0<peak<=2), int(overlap["gather"]>=2), int(overlap["scatter"]>=1), int(not pending)]
