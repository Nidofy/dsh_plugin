import numpy as np

STEPS = {
    "u01-2to4-sparse-gemm-v1": ["compress_2to4_semi_structured", "sparse_2to4_matmul"],
    "u02-hadamard-quarot-v1": ["fast_walsh_hadamard_transform", "rotated_w4a4_linear"],
    "u03-vector-codebook-vq-v1": ["encode_subvectors_nearest_codebook", "vq_lookup_gemv"],
    "u04-kivi-2bit-kv-v1": ["kivi_quantize_kv_2bit", "streaming_kivi_append_and_attend"],
}
GUIDANCE = {
    "compress_2to4_semi_structured": ["绝对值并列时保留较早列，两个组的四个下标共占一个字节。", "Break magnitude ties by column. Pack four two-bit indices from two groups into each byte."],
    "sparse_2to4_matmul": ["解开半字节获得两条局部列号，只聚集对应的激活分量。", "Unpack the nibble into two local columns and gather their activation components."],
    "fast_walsh_hadamard_transform": ["蝶形运算先保存两半输入，再同时写和与差，最后除以根号宽度。", "Preserve both butterfly inputs, write their sum and difference, then divide by the square root of width."],
    "rotated_w4a4_linear": ["激活与权重行使用同一正交基，分别按行建立对称四位刻度。", "Rotate activation and weight rows into the same basis, using a separate symmetric four-bit scale for each row."],
    "encode_subvectors_nearest_codebook": ["按短向量的平方距离选码字，平距取最小编号。", "Select each short vector's nearest codeword by squared distance, breaking ties by lower index."],
    "vq_lookup_gemv": ["查询与每个码本行的乘积只算一次，再按各输出行的索引累加。", "Compute query–codeword products once per subspace and sum the selected entries for each output row."],
    "kivi_quantize_kv_2bit": ["键沿时间取极值，值沿通道取极值，每四个两位码从低位开始打包。", "Reduce keys over time and values over channels. Place four two-bit codes per byte, low bits first."],
    "streaming_kivi_append_and_attend": ["只把满窗写入压缩块，读出时将已压缩块和尾窗按时间拼接参与同一个归一化。", "Flush a full window, then normalize attention jointly over packed history and the chronological floating tail."],
}


def hadamard_matrix(d):
    matrix = np.ones((1, 1))
    while len(matrix) < d:
        matrix = np.block([[matrix, matrix], [matrix, -matrix]])
    return matrix / np.sqrt(d)


def direct_four_bit(a):
    scale = abs(a).max(axis=-1, keepdims=True) / 7
    safe = np.where(scale == 0, 1., scale)
    return np.clip(np.rint(a/safe), -7, 7) * safe


def packed_weights(w):
    rows, dim = w.shape
    mask = np.zeros_like(w)
    packed, meta = [], []
    for row in range(rows):
        vals, bits = [], 0
        for base in range(0, dim, 4):
            a, b = sorted(sorted(range(4), key=lambda j: (-abs(float(w[row,base+j])), j))[:2])
            for j in [a,b]:
                vals.append(w[row,base+j])
                mask[row,base+j] = w[row,base+j]
            bits |= (a | (b << 2)) << base
        packed.append(vals)
        meta.append(list(bits.to_bytes(dim//8, "little")))
    return np.asarray(packed), np.array(meta, dtype=np.uint8), mask


def compress_plane(array, group, key_axis):
    t, d = array.shape
    blocks = array.reshape(t//group,group,d) if key_axis else array.reshape(t,d//group,group)
    axis = 1 if key_axis else 2
    mins = blocks.min(axis=axis)
    scales = (blocks.max(axis=axis) - mins) / 3
    scales = np.where(scales==0, 1., scales)
    codes = np.clip(np.rint((blocks - np.expand_dims(mins,axis)) / np.expand_dims(scales,axis)),0,3).astype(np.uint8)
    groups = codes.reshape(t,d//4,4)
    packed = (groups[...,0] + groups[...,1]*4 + groups[...,2]*16 + groups[...,3]*64).astype(np.uint8)
    decoded = (codes * np.expand_dims(scales,axis) + np.expand_dims(mins,axis)).reshape(t,d)
    return packed, scales, mins, decoded


def attend(q,k,v):
    score = k @ q / np.sqrt(k.shape[1])
    probs = np.exp(score - np.max(score))
    return (probs/probs.sum()) @ v


def verify(key, step, rng, call, metric, emit, config):
    def run(*args):
        inputs = [v.tolist() if isinstance(v,np.ndarray) else v for v in args]
        results = call("lab_step", {"key":key,"step":step,"case":{"probes":[{"args":inputs}]}})
        return results[0] if isinstance(results,list) and len(results)==1 else None

    if key.startswith("u01"):
        w = (rng.integers(-9,10,(5,24))/4).astype(np.float16)
        w[0,:8] = [1,-1,1,-1,0,0,0,0]
        vals, indices, dense = packed_weights(w)
        if step.startswith("compress"):
            out = run(w)
            if out is None: return False
            correct = (out[2:4]==["float16","uint8"] and np.array_equal(out[0],vals) and np.array_equal(out[1],indices)
                       and out[4]*16==w.nbytes*9)
            if correct: metric("sparse_weight_bytes",out[4],"B",step,"非零值和列索引占用","Compressed values and indices")
            return correct
        x = rng.integers(-5,6,(7,24)).astype(np.float32)/4
        out = run(x,vals,indices)
        return out is not None and np.allclose(out,x@dense.T,rtol=0,atol=1e-6)
    if key.startswith("u02"):
        if step.startswith("fast"):
            for d in [1,8,32]:
                x = rng.normal(size=(2,3,d))
                out = run(x)
                if out is None or not np.allclose(out,x@hadamard_matrix(d),atol=1e-9): return False
            return True
        # In the rotated basis both rows are exactly representable. Two perturbed
        # coefficients yield a physical-space spike 81x the largest remaining channel.
        d = 64
        h = hadamard_matrix(d)
        x_rot = np.full((5,d),5.)
        for i in range(4):
            x_rot[i,rng.choice(d,2,replace=False)] = 7
        x_rot[-1] = 0
        w_rot = rng.integers(-7,8,(9,d)).astype(float)
        w_rot[:,0] = 7
        x,w = x_rot@h,w_rot@h
        out = run(x,w)
        if out is None: return False
        reference = x@w.T
        direct = np.linalg.norm(direct_four_bit(x)@direct_four_bit(w).T-reference)
        error = np.linalg.norm(np.asarray(out)-reference)
        if error > direct/4: return False
        # A dense float GEMM is also exact on that input; force an actual W4A4 rounding error here.
        x,w = rng.normal(size=(4,d)),rng.normal(size=(7,d))
        rounded = direct_four_bit(x@h)@direct_four_bit(w@h).T
        again = run(x,w)
        if again is None or not np.allclose(again,rounded,rtol=1e-6,atol=1e-6): return False
        metric("rotated_relative_error",float(error/max(1.,np.linalg.norm(reference))),"ratio",step,"旋转四位相对误差","Rotated four-bit relative error")
        return True
    if key.startswith("u03"):
        book = rng.integers(-7,8,(256,2)).astype(np.float32)/4
        book[255] = [12,13]
        book[7] = book[0]
        w = rng.normal(size=(11,8)).astype(np.float32)
        w[0,:4] = [*book[255],*book[0]]
        codes = ((w.reshape(11,4,1,2)-book)**2).sum(-1).argmin(-1)
        if step.startswith("encode"):
            out = run(w,book)
            return out is not None and out[1]=="uint8" and np.array_equal(out[0],codes)
        x = rng.normal(size=8).astype(np.float32)
        out = run(x,codes.astype(np.uint8),book)
        return out is not None and np.allclose(out,book[codes].reshape(11,8)@x,rtol=0,atol=1e-5)
    if step.startswith("kivi_quantize"):
        k,v = (rng.integers(-7,8,(8,12)).astype(np.float32) for _ in range(2))
        k[:,0]=2
        v[0,:4]=-7
        kp,ks,km,_ = compress_plane(k,4,True)
        vp,vs,vm,_ = compress_plane(v,4,False)
        out = run(k,v,4)
        return (out is not None and out[1]==["uint8","uint8"] and len(out[0])==6 and
                all(np.allclose(a,b,atol=1e-6) for a,b in zip(out[0],[kp,ks,km,vp,vs,vm])))
    window = 8
    n,d = 21,8
    k = (rng.normal(0,.35,(n,d)) + np.array([40,-40,3,-2,1,0,1,-1])).astype(np.float32)
    v = (np.arange(n)[:,None]*2 + rng.normal(0,.2,(n,d))).astype(np.float32)
    q = np.tile([.2,.1,2.,-2.,1.,-1.,3.,1.],(n,1))
    trace = run(k,v,q,window,4)
    if not isinstance(trace,list) or len(trace)!=n: return False
    decoded_k, decoded_v, same_k = k.copy(),v.copy(),k.copy()
    correct_error = baseline_error = 0.
    for i,(value,nblocks,ktail,vtail) in enumerate(trace):
        history = slice(None,i+1)
        if (i+1)%window==0:
            block = slice(i+1-window,i+1)
            decoded_k[block]=compress_plane(k[block],4,True)[3]
            decoded_v[block]=compress_plane(v[block],4,False)[3]
            same_k[block]=compress_plane(k[block],4,False)[3]
        if [nblocks,ktail,vtail]!=[(i+1)//window,(i+1)%window,(i+1)%window]: return False
        ref = attend(q[i],decoded_k[history],decoded_v[history])
        if not np.allclose(value,ref,rtol=1e-5,atol=1e-5): return False
        exact = attend(q[i],k[history],v[history])
        correct_error += np.linalg.norm(value-exact)
        baseline_error += np.linalg.norm(attend(q[i],same_k[history],decoded_v[history])-exact)
    metric("attention_error_ratio",float(correct_error/max(baseline_error,1e-12)),"ratio",step,"按轴选刻度后的注意力误差比","Attention error relative to token-wise keys")
    return correct_error < baseline_error
