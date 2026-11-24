import numpy as np


class RowReads:
    """Count the value rows actually gathered, including conversion of the whole table."""
    def __init__(self, values):
        self.data = np.asarray(values)
        self.shape = self.data.shape
        self.bytes = 0

    def __len__(self):
        return len(self.data)

    def __getitem__(self, index):
        result = self.data[index]
        self.bytes += result.nbytes
        return result

    def __array__(self, dtype=None, copy=None):
        self.bytes += self.data.nbytes
        return np.asarray(self.data, dtype=dtype)


def observe(module, step, case):
    fn = getattr(module, step)
    args = case['args']
    if step in ('recurrent_linear_step','chunkwise_linear_attention'):
        return fn(*map(np.asarray,args[:3]), *args[3:])
    if step == 'rolling_kv_ring_step':
        k,v = map(np.asarray,args[:2])
        width = args[2]
        rk,rv = np.zeros((width,k.shape[1])), np.zeros((width,v.shape[1]))
        outputs = [fn(rk,rv,i,key,val) for i,(key,val) in enumerate(zip(k,v))]
        return [outputs,rk,rv]
    if step == 'pool_block_landmarks':
        return fn(np.asarray(args[0]),args[1])
    if step == 'causal_block_sparse_attention':
        values = RowReads(args[2])
        result = fn(np.asarray(args[0]),np.asarray(args[1]),values,*args[3:])
        if result is None:
            return None
        return [*result,values.bytes]
    return fn(*args)
