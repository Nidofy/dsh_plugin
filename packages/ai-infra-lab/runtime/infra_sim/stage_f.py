"""Observe learner functions after dropping privileges. Only bounded JSON leaves this process."""
def observe(module, step, case):
    fn = getattr(module, step)
    if "args" in case:
        return fn(*case["args"])

    import torch
    torch.set_num_threads(1)
    torch.manual_seed(case["seed"])

    if step == "pack_qkv_projections":
        from torch.utils._python_dispatch import TorchDispatchMode

        class Counter(TorchDispatchMode):
            def __init__(self):
                self.mm = 0

            def __torch_dispatch__(self, op, types, args=(), kwargs=None):
                if op in (torch.ops.aten.mm.default, torch.ops.aten.addmm.default):
                    self.mm += 1
                return op(*args, **(kwargs or {}))

        x = torch.randn(5, 4)
        weights = [torch.randn(4, width) for width in (2, 3, 5)]
        expected = [x @ w for w in weights]
        counter = Counter()
        with counter:
            result = fn(x, *weights)
        if result is None:
            return None
        return {"mm": counter.mm, "error": max((a-b).abs().max().item() for a,b in zip(result,expected,strict=True))}

    class Block(torch.nn.Module):
        def __init__(self):
            super().__init__()
            self.proj = torch.nn.Linear(4, 4, bias=False)
            self.bias = torch.nn.Parameter(torch.randn(4))

        def forward(self, x):
            return torch.relu(self.proj(x) + self.bias)

    gm = torch.fx.symbolic_trace(Block())
    x = torch.randn(case["batch"], 4)
    if step == "count_op_categories":
        return fn(gm)
    if step == "estimate_graph_io_bytes":
        return fn(gm, x)

    from torch.fx.passes.shape_prop import ShapeProp
    def traffic(graph):
        ShapeProp(graph).propagate(x)
        result = 0
        for node in graph.graph.nodes:
            if node.op.startswith("call_"):
                for value in [node, *node.all_input_nodes]:
                    meta = value.meta["tensor_meta"]
                    result += meta.shape.numel() * torch.empty((), dtype=meta.dtype).element_size()
        return result

    probe = torch.cat([x, -x, 3*x])
    expected = gm(probe).detach()
    before = traffic(gm)
    count = len(list(gm.graph.nodes))
    result = fn(gm)
    if result is None:
        return None
    gm.graph.lint()
    return dict(error=(gm(probe)-expected).abs().max().item(), before=count, after=len(list(gm.graph.nodes)),
                bytes_before=before, bytes_after=traffic(gm))
