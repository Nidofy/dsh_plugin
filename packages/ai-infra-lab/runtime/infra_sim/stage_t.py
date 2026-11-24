"""Public compiler exercise fixtures executed inside the learner process."""
from collections import Counter


class TileMemory:
    """Separate source/destination planes. Disabled lanes have no memory interface."""
    def __init__(self, values, enabled):
        self.values = values
        self.enabled = set(enabled)
        self.output = [None] * len(values)
        self.reads = Counter()
        self.writes = Counter()

    def __getitem__(self, offset):
        if offset not in self.enabled:
            raise IndexError("掩码外读取 / Read outside the active tile")
        self.reads[offset] += 1
        return self.values[offset]

    def __setitem__(self, offset, value):
        if offset not in self.enabled:
            raise IndexError("掩码外写入 / Write outside the active tile")
        self.writes[offset] += 1
        self.output[offset] = value


def probe(module, step, case):
    args = case["args"]
    if step == "lower_2d_tile_ptrs":
        # Logical launch extents specialize the kernel, independently of padded strides.
        module.M, module.N = case["shape"]
    if step == "masked_tile_load_store":
        values, ptrs, mask, other = args
        enabled = [p for row, flags in zip(ptrs, mask) for p, flag in zip(row, flags) if flag]
        mem = TileMemory(values, enabled)
        tile = getattr(module, step)(mem, ptrs, mask, other)
        return [tile, mem.output, sorted(mem.reads.items()), sorted(mem.writes.items())]
    return getattr(module, step)(*args)


def observe(module, step, case):
    return [probe(module, step, item) for item in case["probes"]]
