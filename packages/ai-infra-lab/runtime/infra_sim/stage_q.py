import numpy as np


def observe(module,step,c):
    fn,args=getattr(module,step),c['args']
    if step=='multi_lora_sgmv_forward':
        x,w,a,b,ids,scales=args
        return fn(np.asarray(x),np.asarray(w),[np.asarray(v) for v in a],[np.asarray(v) for v in b],ids,scales)
    if step=='critical_pause_threshold_sec':
        out=fn(*args)
        return 'unbounded' if out is not None and np.isposinf(out) else out
    return fn(*args)
