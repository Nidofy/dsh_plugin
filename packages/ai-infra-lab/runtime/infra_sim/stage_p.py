import numpy as np


def epilogue(module, fn, args):
    x, gate, up, bias = [np.asarray(v,dtype=np.float32) for v in args[:4]]
    full = (len(x),up.shape[1])
    writes = [0]

    class Measured(np.ndarray):
        def __array_ufunc__(self, op, method, *inputs, **kwargs):
            buffers = [np.asarray(v) if isinstance(v,Measured) else v for v in inputs]
            if 'out' in kwargs:
                kwargs['out'] = tuple(np.asarray(v) for v in kwargs['out'])
            result = getattr(op,method)(*buffers,**kwargs)
            if isinstance(result,np.ndarray):
                if result.shape == full and result.dtype.itemsize >= 4:
                    writes[0] += result.nbytes
                return result.view(Measured)
            return result

    out = fn(x.view(Measured),gate,up,bias,*args[4:])
    if out is None:
        return None
    codes,scales = (np.asarray(v) for v in out)
    return [codes,scales,str(codes.dtype),writes[0]+codes.nbytes+scales.nbytes]


def observe(module,step,c):
    fn,args = getattr(module,step),c['args']
    if 'gate_quant' in step or step=='tiled_epilogue_swiglu_int8':
        return epilogue(module,fn,args)
    if step=='stream_k_partition_iters':
        ranges=fn(*args)
        if ranges is None:
            return None
        a,b=map(np.asarray,c['matrices'])
        result=np.zeros((a.shape[0],b.shape[1]))
        for start,end in ranges:
            for u in range(start,end):
                tile,k=divmod(u,args[1])
                row,col=divmod(tile,b.shape[1])
                result[row,col] += a[row,k]*b[k,col]
        return [ranges,result]
    return fn(*args)
