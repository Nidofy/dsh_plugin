import numpy as np

STEPS = {
    "o01-anyres-merger-v1": [
        "choose_anyres_tile_grid",
        "pixel_shuffle_merge_2x2"
    ],
    "o02-multimodal-rope-v1": [
        "build_mrope_positions",
        "apply_axial_2d_rope"
    ],
    "o03-vlm-dp-balance-v1": [
        "greedy_balance_vlm_shards",
        "weighted_token_dp_step"
    ],
    "o04-vision-embed-cache-v1": [
        "vision_cache_lookup_or_store",
        "splice_visual_embeddings"
    ]
}
GUIDANCE = {
    "choose_anyres_tile_grid": [
        "候选面积先按比例缩放且限制放大，然后用留白打破并列。",
        "Fit without upscaling and break ties by unused canvas area."
    ],
    "pixel_shuffle_merge_2x2": [
        "将大网格拆成外部块坐标与内部偏移，再把内部邻居放进通道。",
        "Separate block coordinates from within-block offsets before folding neighbors into channels."
    ],
    "build_mrope_positions": [
        "文本沿三轴同步增加，图像离开时按最长空间轴推进。",
        "Advance all text axes together and resume after the longest image axis."
    ],
    "apply_axial_2d_rope": [
        "把通道均分成两个子空间，在各自的成对分量内旋转。",
        "Use separate channel halves and rotate adjacent pairs in each half."
    ],
    "greedy_balance_vlm_shards": [
        "从最贵的样本开始，每次放进累计代价最低的桶。",
        "Place each remaining largest sample in the least expensive bucket."
    ],
    "weighted_token_dp_step": [
        "分别归约梯度和计数，零词元进程也要参加。",
        "Reduce summed gradients and counts, including replicas with zero targets."
    ],
    "vision_cache_lookup_or_store": [
        "先编码版本与字节，再按实际数组大小驱逐旧项。",
        "Key by version and bytes and evict by actual array size."
    ],
    "splice_visual_embeddings": [
        "分别推进源与目标游标，把未替换的尾段抄到末端。",
        "Advance independent source and destination cursors, then copy the untouched suffix."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def run(*args):
        return call('lab_step',dict(key=key,step=step,case={'args':list(args)}))
    if step=='choose_anyres_tile_grid':
        for h,w,edge,cap in [(1024,256,256,6),(250,410,128,5),(50,50,128,9),(300,900,100,4)]:
            options=[(r,c) for r in range(1,cap+1) for c in range(1,cap+1) if r*c<=cap]
            def score(rc):
                r,c=rc
                side=min(h,r*edge,c*edge*h/w)
                area=side*side*w/h
                return (-area,r*c*edge**2-area,r,c)
            if run(h,w,edge,cap)!=list(min(options,key=score)):return False
        return True
    if step=='pixel_shuffle_merge_2x2':
        for h,w in [(2,2),(4,6),(2,8)]:
            a=rng.integers(-30,30,(h,w,3))
            out=run(a.reshape(-1,3).tolist(),h,w)
            if out is None or not np.array_equal(out,[a[r:r+2,c:c+2].ravel() for r in range(0,h,2) for c in range(0,w,2)]):return False
        return True
    if step=='build_mrope_positions':
        return run([['text',2],['image',2,3],['image',1,2],['text',2]])==[[0,0,0],[1,1,1],[2,2,2],[2,2,3],[2,2,4],[2,3,2],[2,3,3],[2,3,4],[5,5,5],[5,5,6],[7,7,7],[8,8,8]]
    if step=='apply_axial_2d_rope':
        x=rng.normal(size=(7,8));pos=rng.integers(0,8,(2,7));freq=np.array([1.,.1]);baseline=None
        for shift in (0,5):
            actual=run(x.tolist(),(pos[0]+shift).tolist(),(pos[1]+shift).tolist(),freq.tolist())
            if actual is None:return False
            pairs=x[:,::2]+1j*x[:,1::2]
            angle=np.concatenate([(p[:,None]+shift)*freq for p in pos],1)
            expected=pairs*np.exp(1j*angle)
            if not np.allclose(actual,np.stack([expected.real,expected.imag],-1).reshape(x.shape)):return False
            gram=np.asarray(actual)@np.asarray(actual).T
            if baseline is not None and not np.allclose(gram,baseline):return False
            baseline=gram
        return True
    if step=='greedy_balance_vlm_shards':
        return run([9,3,8,2,8,1],4)==[[0],[2],[4],[1,3,5]] and run([3,3],4)==[[0],[1],[],[]]
    if step=='weighted_token_dp_step':
        return weighted(step,rng,call,emit)
    if step=='vision_cache_lookup_or_store':
        from hashlib import sha256
        entries=[([1,2],'v1',4),([3,4],'v1',4),([1,2],'v1',4),([7,8],'v1',4),([1,2],'v2',4),([0]*8,'v1',4)]
        a,b,c,d=[sha256(tag.encode()+bytes(data)).hexdigest() for data,tag,_ in [entries[i] for i in [0,1,3,4]]]
        orders=[[a],[a,b],[b,a],[a,c],[c,d],[c,d]]
        return run(*entries)==[[entries[i][0] for i in [0,1,3,4,5]],[[o,e[0]] for o,e in zip(orders,entries)]]
    a=rng.normal(size=(8,3)); u=rng.normal(size=(3,3));v=rng.normal(size=(1,3))
    out=run(a.tolist(),[[0,1],[4,7]],[u.tolist(),v.tolist()])
    return out is not None and np.allclose(out,np.concatenate([u,a[1:4],v,a[7:]])) and np.array_equal(run(a.tolist(),[],[]),a)


def weighted(step,rng,call,emit):
    arrays=[rng.normal(size=(n,3)) for n in (0,1,11,3)]
    mean=np.concatenate(arrays).mean(0)
    case={'gradients':[x.tolist() for x in arrays],'width':3}
    reply=call('distributed',dict(step=step,case=case,size=4),timeout=33)
    if 'diagnosis' in reply:raise ValueError(reply['diagnosis'])
    rows=reply['ranks']
    emit('config','rank_timeline',step=step,timeline=[v for r in rows for v in r['trace']],message={'zh':'有效词元加权归约','en':'Token-weighted gradient reduction'})
    return len({r['pid'] for r in rows})==4 and all(r['uid']==65534 and r['counts'].get('all_reduce',0)>=1 and r['value'] is not None and np.max(np.abs(np.asarray(r['value'])-mean))<1e-6 for r in rows)
