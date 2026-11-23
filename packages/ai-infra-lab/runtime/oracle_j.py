"""Independent controller-side checks for stage J."""
import numpy as np

STEPS = {
    "j01-spec-decode-v1": [
        "verify_draft_chain",
        "sample_residual_bonus"
    ],
    "j02-radix-cache-v1": [
        "radix_insert_and_match",
        "radix_evict_lru"
    ],
    "j03-pd-disagg-v1": [
        "prefill_pack_kv_transfer",
        "pd_disagg_step"
    ],
    "j04-fsm-constrained-v1": [
        "precompile_state_token_masks",
        "apply_fsm_mask_and_advance"
    ]
}
GUIDANCE = {
    "verify_draft_chain": [
        "比较 u 和 min(1,p[token]/q[token])。",
        "Compare a uniform draw with the clipped target-to-draft ratio."
    ],
    "sample_residual_bonus": [
        "对正残差归一化，沿累积概率找首个超过 u 的词。",
        "Normalize positive residuals and find the first cumulative probability above u."
    ],
    "radix_insert_and_match": [
        "先找公共长度，再切分旧边并更新本次请求经过的节点。",
        "Find common length, split the old edge, and increment only nodes on the new path."
    ],
    "radix_evict_lru": [
        "在未引用叶边中按时间戳与页号稳定排序，逐次重算候选。",
        "Pick the oldest unpinned leaf, break ties by first page, then rescan."
    ],
    "prefill_pack_kv_transfer": [
        "分数除以 √D，各层的加权值取均值。",
        "Scale scores by √D, then average the attended value from each layer."
    ],
    "pd_disagg_step": [
        "P 配对 rank+2。D 安装本地块，以前次输出为新键与值，连续计算两步并回传。",
        "Pair each P with rank+2. Decode appends the previous output as a key and value twice and replies."
    ],
    "precompile_state_token_masks": [
        "从每个状态读完整个词的所有字符，再填写表格。",
        "Walk every character of a token from each starting state before filling its cell."
    ],
    "apply_fsm_mask_and_advance": [
        "选择一行预编译位掩码批量填 −inf，然后按选中词查表。",
        "Read one precompiled mask row, fill invalid scores with −inf, then look up the selected transition."
    ]
}

from oracle_g import distributed


def verify(key,step,rng,call,metric,emit,config):
    def observe(**case):return call("lab_step",dict(key=key,step=step,case=case))
    if key.startswith("j01"):
        gamma=int(config.get("draft_gamma",3))
        if gamma not in (1,3,5,7):return False
        p=[.12,.58,.30];q=[.52,.28,.20]
        if step=="verify_draft_chain":
            for ids,draws,correct in [([1,2],[.99,.8],2),([1,0,2],[.1,.6,0],1),([0],[.9],0),([],[],0)]:
                if observe(args=[[p]*len(ids),[q]*len(ids),ids,draws])!=correct:return False
            return True
        for a,b,u,t in [(p,q,.5,1),(p,q,.99,2),(p,None,.03,0),(p,p,.99,2)]:
            if observe(args=[a,b,u])!=t:return False
        out=observe(p=p,q=q,gamma=gamma,trials=7500,seed=int(rng.integers(999999)))
        if out is None:return False
        counts,total=out; tv=float(abs(np.asarray(counts)/total-p).sum()/2)
        metric("sampling_tvd",tv,"ratio",step,"经验总变差距离","Empirical total variation distance")
        metric("tokens_per_round",total/7500,"tokens",step,"每轮实际生成数","Observed tokens per round")
        return tv<.025 and sum(counts)==total
    if key.startswith("j02"):
        first=[1,2,3,4]; second=[1,2,9]
        events=[["insert",first,[10,11,12,13]],["insert",second,[20,21,22]],["insert",[1,2],[30,31]]]
        if step.startswith("radix_insert"):
            out=observe(events=events)
            if not out or out["hits"]!=[0,2,2]:return False
            prefix=out["tree"]["children"][0]
            return prefix["tokens"]==[1,2] and prefix["refs"]==3 and prefix["pages"]==[10,11] and [(n["tokens"],n["pages"],n["refs"]) for n in prefix["children"]]==[([3,4],[12,13],1),([9],[22],1)]
        events += [["release",first,0],["evict",[],5],["release",second,0],["evict",[],5],["release",[1,2],0],["evict",[],5]]
        out=observe(events=events)
        if not out or out["freed"]!=[[12,13],[22],[10,11]] or out["tree"]["children"]:return False
        # Release both leaves before eviction: time, not child order, selects the victim.
        events=[["insert",[5],[55]],["insert",[4],[44]],["release",[5],0],["release",[4],0],["insert",[5],[88]],["release",[5],0],["evict",[],1]]
        return observe(events=events)["freed"]==[[44]]
    if key.startswith("j03"):
        def attention(q,k,v):
            z=(k@q)/len(q)**.5
            e=np.exp(z-z.max(1,keepdims=True))
            return ((e/e.sum(1,keepdims=True))[:,:,None]*v).sum(1).mean(0)
        jobs=[];expected=[]
        for j,length in enumerate((3,7)):
            q=rng.normal(size=5); k,v=rng.normal(size=(2,2,length,5))
            first=attention(q,k,v)
            if step=="prefill_pack_kv_transfer":
                out=observe(args=[q.tolist(),k.tolist(),v.tolist()])
                if out is None or not out[2] or not np.allclose(out[0],first,atol=1e-6) or not np.allclose(out[1],[k,v]):return False
            else:
                jobs.append(dict(id=30+j,q=q.tolist(),k=k.tolist(),v=v.tolist()))
                for _ in range(2):
                    tail=np.broadcast_to(first,(2,1,5)); k=np.concatenate((k,tail),1);v=np.concatenate((v,tail),1)
                    first=attention(first,k,v)
                expected.append(first)
        return step=="prefill_pack_kv_transfer" or distributed(step,{"jobs":jobs},expected*2,call,emit,
            lambda ops,r:ops.get("isend")== (3 if r<2 else 1) and ops.get("irecv")== (1 if r<2 else 3))
    # Exact language {"a":0} or {"a":1}; whole tokens can span several DFA edges.
    trans=[{'{':1},{'"':2},{'a':3},{'"':4},{':':5},{'0':6,'1':6},{'}':7},{}]
    vocab=['{','"','a','":','0','1','}', '{"a":','0}','1}','',':']
    if step.startswith("apply"):vocab += ['invalid'+str(i) for i in range(2400)]
    nxt=[]
    for start in range(len(trans)):
        row=[]
        for word in vocab:
            state=start if word else -1
            for ch in word:
                state=trans[state].get(ch,-1)
                if state<0:break
            row.append(state)
        nxt.append(row)
    nxt=np.array(nxt);mask=nxt>=0
    scores=rng.normal(size=nxt.shape)
    out=observe(trans=trans,vocab=vocab,scores=scores.tolist())
    if out is None:return False
    if step.startswith("precompile"):return np.array_equal(out[0],mask) and np.array_equal(out[1],nxt)
    results,speed=out
    for s,(invalid,token,after,unchanged) in enumerate(results):
        chosen=int(np.where(mask[s],scores[s],-np.inf).argmax()) if mask[s].any() else -1
        if not unchanged or chosen!=token or after!=(nxt[s,token] if token>=0 else s) or not np.array_equal(invalid,~mask[s]):return False
    import json
    state=0;words=[]
    while state!=7:
        _,token,state,_=results[state];words.append(vocab[token])
    metric("mask_speedup",float(speed),"x",step,"预编译掩码加速","Precompiled mask speedup")
    return json.loads(''.join(words)) in ({"a":0},{"a":1}) and speed>=15
