import numpy as np

STEPS = {
    "r01-abft-sdc-v1": [
        "abft_encode_checksums",
        "abft_detect_and_repair"
    ],
    "r02-gray-link-probe-v1": [
        "generate_round_robin_matchings",
        "probe_and_locate_slow_pair"
    ],
    "r03-async-ckpt-fence-v1": [
        "stage_immutable_cpu_snapshot",
        "atomic_commit_checkpoint_dir"
    ],
    "r04-deterministic-reduce-v1": [
        "measure_reassociation_drift",
        "fixed_leaf_pairwise_logsumexp"
    ]
}
GUIDANCE = {
    "abft_encode_checksums": [
        "沿收缩轴两端分别求和，记清两个校验向量的长度。",
        "Sum the outside axes and keep the length of each checksum vector."
    ],
    "abft_detect_and_repair": [
        "分别求行列残差，检查偏差一致后原地减去一次。",
        "Locate the two syndromes and subtract the common discrepancy once."
    ],
    "generate_round_robin_matchings": [
        "固定一个进程，其余进程沿圈旋转后首尾配对。",
        "Hold one participant fixed, rotate the others and pair opposite ends."
    ],
    "probe_and_locate_slow_pair": [
        "测量匹配的点对点往返，对多次样本取中位数再比较边。",
        "Time matching peer exchanges and compare per-edge medians across the group."
    ],
    "stage_immutable_cpu_snapshot": [
        "训练继续前先保存字节所有权，不能只复制字典键。",
        "Capture independent bytes before training resumes rather than sharing mutable buffers."
    ],
    "atomic_commit_checkpoint_dir": [
        "每个分片写完并回读后，最后一次替换发布清单。",
        "Read back finished shards and publish the manifest with a final atomic replacement."
    ],
    "measure_reassociation_drift": [
        "每次相加均舍入到 float32，分别记录两个归约顺序。",
        "Round each addition to float32 and retain both accumulation orders."
    ],
    "fixed_leaf_pairwise_logsumexp": [
        "固定每行的叶宽、合并顺序与奇数尾节点的传递规则。",
        "Fix leaf width, merge order and the carry rule for each unpaired final node."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def run(*args):
        return call('lab_step',dict(key=key,step=step,case={'args':list(args)}))
    if step.startswith('abft_'):
        for m,k,n in [(3,5,7),(8,2,3)]:
            a,b=rng.normal(size=(m,k)),rng.normal(size=(k,n))
            ac,br=np.ones(m)@a,b@np.ones(n)
            if step=='abft_encode_checksums':
                out=run(a.tolist(),b.tolist())
                if out is None or not np.allclose(out[0],ac) or not np.allclose(out[1],br):return False
                continue
            c=a@b
            for pos in (None,[m-1,1],[0,n-1]):
                damaged=c.copy()
                if pos:damaged[tuple(pos)]-=3.25
                out=run(damaged.tolist(),ac.tolist(),br.tolist(),a.tolist(),b.tolist(),1e-6)
                if out is None or out[0]!=pos or np.max(np.abs(np.asarray(out[1])-c))>=1e-5:return False
        return True
    if step=='generate_round_robin_matchings':
        import itertools
        for n in (2,4,6):
            rounds=run(n)
            if rounds is None or len(rounds)!=n-1 or any(sorted(v for edge in r for v in edge)!=list(range(n)) for r in rounds):return False
            if {tuple(sorted(e)) for r in rounds for e in r}!=set(itertools.combinations(range(n),2)):return False
        return True
    if step=='probe_and_locate_slow_pair':
        from oracle_g import distributed
        pair=sorted(rng.choice(4,2,replace=False).tolist())
        return distributed(step,{'link':pair},[pair]*4,call,emit,lambda ops,r:ops.get('irecv',0)>=3 and ops.get('isend',0)>=3 and ops.get('all_reduce',0)>=1)
    if step in ('stage_immutable_cpu_snapshot','atomic_commit_checkpoint_dir'):
        import hashlib
        arrays={'weight':rng.normal(size=(3,7)).astype('<f4'),'velocity':np.zeros(9,dtype='<f4')}
        out=run({k:v.tolist() for k,v in arrays.items()})
        expected={k:[a.tobytes().hex(),a.nbytes,hashlib.sha256(a.tobytes()).hexdigest()] for k,a in arrays.items()}
        if step.startswith('atomic'):return out==[7,expected,True]
        return out=={k:[x[0],x[2]] for k,x in expected.items()}
    if step=='measure_reassociation_drift':
        return run([16777216.,-16777216.,.5])==[.5,0.,.5]
    rows=rng.normal(size=(8,51)).astype(np.float32)*25
    def bits(batch):
        out=run(batch.tolist(),16)
        return None if out is None else np.array(out,dtype=np.uint32)
    base=bits(rows)
    if base is None:return False
    expect=np.logaddexp.reduce(rows.astype(np.float64),axis=1)
    if not np.allclose(base.view(np.float32),expect,atol=1e-5,rtol=1e-7):return False
    return np.array_equal(bits(rows[::-1]),base[::-1]) and np.array_equal(bits(rows[3:4]),base[3:4])
