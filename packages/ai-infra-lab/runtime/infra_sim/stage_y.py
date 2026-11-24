def observe(module, step, case):
    return [getattr(module,step)(*args) for args in case["probes"]]


def rank_case(step, case, rank, size):
    def bounds(n,w,r):
        q,extra=divmod(n,w)
        start=r*q+min(r,extra)
        return start,start+q+(r<extra)
    n=case["numel"]
    lo,hi=bounds(n,3,rank) if rank<3 else (0,0)
    begin,end=bounds(n,size,rank)
    return dict(numel=n,state=[row[lo:hi] for row in case["state"]],grad=case["grad"][begin:end],
                step=case["step"],lr=case["lr"])


def rank_step(module, step, case, rank, tensor):
    own=tensor(case["state"])
    result=module.elastic_gloo_checkpoint_resume(own,case["numel"],tensor(case["grad"]),case["step"],case["lr"])
    return None if result is None else result.flatten().tolist()
