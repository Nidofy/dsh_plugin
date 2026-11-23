import os
import tempfile
import time
import numpy as np


def observe(module,step,c):
    fn=getattr(module,step)
    if step=="slice_mmap_token_stream":
        with tempfile.TemporaryDirectory() as folder:
            path=os.path.join(folder,'corpus.bin')
            block=np.asarray(c['data'],dtype='<i4')
            with open(path,'wb') as file:
                block.tofile(file)
                if 'tail' in c:
                    file.seek(c['tail']*4)
                    block.tofile(file)
            import resource
            baseline=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
            args=c['args']
            result=[]
            for position in c['steps']:
                out=fn(path,c['offsets'],position,*args)
                if out is None:return None
                result.append([a.tolist() for a in out])
            peak=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
            return {"windows":result,"extra_kib":max(0,peak-baseline)}
    if step=="autotune_tiled_kernel":
        configs,warm,rep=c['configs'],c['warm'],c['rep']
        calls={tuple(v):[] for v in configs}
        a=np.ones((128,32),dtype=np.float32);b=np.ones((32,32),dtype=np.float32)
        def runner(v):
            start=time.perf_counter_ns()
            for i in range(0,len(a),v[0]):
                _=a[i:i+v[0]]@b
            elapsed=max(1,time.perf_counter_ns()-start)
            calls[tuple(v)].append(elapsed)
            return elapsed
        out=fn(configs,runner,warm,rep)
        return None if out is None else [out,[calls[tuple(v)] for v in configs]]
    return fn(*c['args'])
