"""Call the installed project through its read-only driver in the unprivileged worker."""
import os
import statistics
import time


def readonly_contract(module):
    import pathlib
    root=pathlib.Path(module.__file__).parent
    if os.access(root,os.W_OK):
        return False
    for path in root.glob("*.py"):
        try:
            fd=os.open(path,os.O_WRONLY)
        except PermissionError:
            continue
        os.close(fd)
        return False
    return True


def observe(module, step, c):
    if not readonly_contract(module):
        raise RuntimeError("工程文件必须只读 / Project must be read-only")
    if step=="abort_request":
        if "events" in c:
            count=c["capacity"]
            pool={"refs":[0]*count,"free":list(range(count)),"pages":{}}
            for action,name,pages in c["events"]:
                if action=="admit":
                    pool["pages"][name]=pages
                    for p in pages:
                        if not pool["refs"][p]:pool["free"].remove(p)
                        pool["refs"][p]+=1
                else:
                    module.abort_request(pool,name)
            return pool
        pool=c["pool"]
        for name in c["order"]:
            module.abort_request(pool,name)
        return pool
    if step=="schedule_tick":
        return module.replay(c["trace"],c["budget"],c["chunk"])
    import torch
    torch.set_num_threads(1)
    if step=="safe_masked_softmax":
        values=module.safe_masked_softmax(torch.tensor(c["scores"],dtype=torch.float16),torch.tensor(c["mask"]))
        if values is None or not torch.isfinite(values).all():return None
        return values.float().tolist()
    if step=="amp_step":
        return module.train_trace()
    from torch.utils._python_dispatch import TorchDispatchMode
    class Allocation(TorchDispatchMode):
        def __init__(self):
            self.bytes=0
        def __torch_dispatch__(self,op,types,args=(),kwargs=None):
            from torch.utils._pytree import tree_leaves
            values=op(*args,**(kwargs or {}))
            inputs={t.untyped_storage().data_ptr() for t in tree_leaves((args,kwargs)) if torch.is_tensor(t)}
            for t in tree_leaves(values):
                if torch.is_tensor(t) and t.untyped_storage().data_ptr() not in inputs:
                    self.bytes+=t.numel()*t.element_size()
            return values

    fn=getattr(module,step)
    args,baseline=module.fixture(step,c["length"])
    expected=baseline(*args)
    count=Allocation()
    with count: actual=fn(*args)
    if actual is None or actual.shape!=expected.shape:return None
    def median_ms(f):
        samples=[]
        for _ in range(5):
            begin=time.perf_counter()
            f(*args)
            samples.append((time.perf_counter()-begin)*1000)
        return statistics.median(samples)
    return {"error":(actual-expected).abs().max().item(),"bytes":count.bytes,
            "payload":expected.numel()*expected.element_size(),"slow_ms":median_ms(baseline),"fast_ms":median_ms(fn)}


def rank_step(module,step,c,rank,tensor):
    import torch
    if not readonly_contract(module):
        raise RuntimeError("工程权限错误 / Invalid project permissions")
    if step=="eval_total":
        return module.eval_total(tensor(c["scores"][rank]))
    weight={k:torch.zeros(2) for k in ("a","b")}
    for round_ in c["rounds"]:
        # Bucket order deliberately varies by rank, while names carry the meaning.
        items=list(round_[rank].items())
        grads={k:tensor(v) for k,v in (items if rank%2==0 else items[::-1])}
        reduced=module.sync_named_grads(grads)
        if reduced is None:return None
        for k in weight:weight[k]-=0.1*reduced[k]
    return [weight[k].tolist() for k in ("a","b")]
