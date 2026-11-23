"""Independent controller-side checks for stage I."""
import numpy as np

STEPS = {
    "i01-int8-outlier-v1": [
        "symmetric_per_tensor_int8",
        "per_token_group_int8"
    ],
    "i02-smoothquant-v1": [
        "compute_migration_scale",
        "smooth_w8a8_linear"
    ],
    "i03-w4a16-pack-v1": [
        "pack_uint4_pairs",
        "w4a16_grouped_matmul"
    ],
    "i04-fp8-block-gemm-v1": [
        "quantize_fp8_e4m3_tile",
        "blockwise_fp8_gemm"
    ]
}
GUIDANCE = {
    "symmetric_per_tensor_int8": [
        "绝对峰值分成 127 格，舍入后截断。",
        "Divide the absolute peak into 127 steps and round to the nearest code."
    ],
    "per_token_group_int8": [
        "分别用各行各组的幅度最大值求步距。",
        "Find the absolute maximum separately within each group of each row."
    ],
    "compute_migration_scale": [
        "s = max(x,ε)^α / max(w,ε)^(1−α)。",
        "Balance activation and weight peaks with complementary exponents."
    ],
    "smooth_w8a8_linear": [
        "先以仿射激活的峰值校准，将倒数折进增益与偏置，再对变换后的操作数量化。",
        "Calibrate on the affine activation, fold reciprocal scales into gain and bias, then quantize the transformed operands."
    ],
    "pack_uint4_pairs": [
        "两个四位数用位或合到一个 uint8 元素。",
        "Join two unsigned four-bit values in a single uint8 with bitwise OR."
    ],
    "w4a16_grouped_matmul": [
        "以 k//g 定位比例，按 (q−z)×s 反量化并用 FP32 累加。",
        "Select scales by k//g and accumulate (q−z) times scale in FP32."
    ],
    "quantize_fp8_e4m3_tile": [
        "动态步距来自指数和三位尾数，E4M3FN 封顶 448。",
        "Use the exponent and three mantissa bits of E4M3FN, capped at 448."
    ],
    "blockwise_fp8_gemm": [
        "在每个 K 块内恢复对应行比例和权重块比例后再跨块求和。",
        "Restore the row and weight scales for each K tile before summing across tiles."
    ]
}

def verify(key, step, rng, call, metric, emit, config):
    def observe(*args):
        return call("lab_step",dict(key=key,step=step,case={"args":[a.tolist() if isinstance(a,np.ndarray) else a for a in args]}))
    if key.startswith("i01"):
        x = rng.uniform(-.35,.35,(6,35))
        x[:,0] = 100
        x[-1] = 0
        grouped = step=="per_token_group_int8"
        out = observe(x,8) if grouped else observe(x)
        if out is None or out[2]!="int8":
            return False
        codes,scales = np.asarray(out[0]),np.asarray(out[1])
        blocks = np.array_split(x, np.arange(8,35,8),axis=1)
        correct = np.stack([abs(b).max(1)/127 for b in blocks],axis=1) if grouped else abs(x).max()/127
        correct = np.where(correct==0,1,correct)
        if not np.allclose(scales,correct):
            return False
        scale = scales[:,np.arange(35)//8] if grouped else scales
        if not np.array_equal(codes,np.rint(x/scale)):
            return False
        if not grouped:
            return np.unique(codes[:,1:]).size<3
        signal = x[:,8:]
        sqnr = 10*np.log10((signal**2).sum()/max(((codes*scale-x)[:,8:]**2).sum(),1e-20))
        metric("ordinary_group_sqnr",float(sqnr),"dB",step,"普通组信噪比","Ordinary-group SQNR")
        return sqnr>32
    if key.startswith("i02"):
        if step=="compute_migration_scale":
            a,b=np.array([0,1.,64.,.5]),np.array([0,0.,.25,3.])
            return all((out:=observe(a,b,alpha)) is not None and np.allclose(out,np.maximum(a,1e-5)**alpha/np.maximum(b,1e-5)**(1-alpha)) for alpha in (0,.5,1))
        x=rng.normal(size=(8,32)); gain=np.ones(32); gain[0]=128
        bias=rng.uniform(-.1,.1,32); w=rng.normal(size=(32,7)); w[0]*=.008
        act=x*gain+bias
        def dq(a):
            s=abs(a).max()/127
            return np.rint(a/s).clip(-127,127)*s
        out=observe(x,gain,bias,w,.5)
        if out is None:return False
        y,g,h,weight=map(np.asarray,out)
        s=np.maximum(abs(act).max(0),1e-5)**.5/np.maximum(abs(w).max(1),1e-5)**.5
        error=np.linalg.norm(y-act@w)
        improvement=np.linalg.norm(dq(act)@dq(w)-act@w)/max(error,1e-15)
        metric("error_reduction",float(improvement),"x",step,"量化误差缩减","Quantization error reduction")
        return (np.allclose(g,gain/s) and np.allclose(h,bias/s) and np.allclose(weight,w*s[:,None])
                and np.allclose(y,dq(x*g+h)@dq(weight),atol=1e-5) and improvement>=5)
    if key.startswith("i03"):
        group=int(config.get("group_size",64))
        if group not in (32,64,128):return False
        for k in (128,135):
            q=rng.integers(0,16,(k,5),dtype=np.uint8)
            packed=np.zeros(((k+1)//2,5),dtype=np.uint8)
            packed[:]=q[::2];packed[:k//2]+=16*q[1::2]
            if step=="pack_uint4_pairs":
                out=observe(q)
                if out is None or out[1:]!=["uint8",packed.nbytes] or not np.array_equal(out[0],packed):return False
            else:
                g=(k+group-1)//group
                s=rng.uniform(.01,.15,(g,5)); z=rng.integers(2,11,(g,5))
                x=rng.normal(size=(4,k)).astype(np.float16)
                out=observe(x,packed,s,z,group)
                w=(q.astype(float)-z[np.arange(k)//group])*s[np.arange(k)//group]
                if out is None or not np.allclose(out,x.astype(float)@w,atol=1e-4):return False
        metric("metadata_bytes",g*5*3 if step!="pack_uint4_pairs" else ((k+group-1)//group)*5*3,"B",step,"比例与零点元数据","Scale and zero-point metadata")
        return True
    # Independent software E4M3FN codebook, including subnormals and ties to even.
    codes=np.arange(127)
    levels=np.where(codes<8,codes*2.**-9,(1+(codes%8)/8)*2.**(codes//8-7))
    def round_fp(a):
        u=abs(a).clip(0,448); hi=np.searchsorted(levels,u).clip(0,126); lo=(hi-1).clip(0)
        left=u-levels[lo];right=levels[hi]-u
        return np.sign(a)*levels[np.where((right<left)|((left==right)&(hi%2==0)),hi,lo)]
    x=rng.normal(size=(3,137)).astype(np.float32);x[0,:128]=0;x[:,129]*=60
    q=np.empty_like(x); scales=[]
    for start in (0,128):
        tile=x[:,start:start+128];s=np.abs(tile).max(1,keepdims=True)/448
        s[s==0]=1;scales.append(s);q[:,start:start+128]=round_fp(tile/s)
    if step=="quantize_fp8_e4m3_tile":
        out=observe(x)
        return out is not None and np.allclose(out[0],q) and np.allclose(out[1],np.concatenate(scales,axis=1))
    w=rng.normal(size=(137,131)).astype(np.float32);expected=np.zeros((3,131))
    for j in (0,128):
        for h,i in enumerate((0,128)):
            tile=w[i:i+128,j:j+128]; sw=abs(tile).max()/448 or 1
            expected[:,j:j+128]+=(q[:,i:i+128]@round_fp(tile/sw))*(scales[h]*sw)
    out=observe(x,w)
    if out is None:return False
    stale=round_fp(x*448/3)*3/448
    relative=np.linalg.norm(np.asarray(out)-x@w)/np.linalg.norm(x@w)
    metric("fp8_relative_error",float(relative),"ratio",step,"块缩放相对误差","Blockwise relative error")
    return np.allclose(out,expected,atol=3e-4,rtol=2e-5) and relative<np.linalg.norm(stale@w-x@w)/np.linalg.norm(x@w)
