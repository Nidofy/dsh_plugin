import time
import statistics
import numpy as np


def observe(module, step, c):
    fn = getattr(module,step)
    if step == "sample_residual_bonus" and "seed" in c:
        rng=np.random.default_rng(c["seed"]); p,q=map(np.asarray,(c["p"],c["q"]))
        counts=np.zeros(len(p),dtype=int);tokens=0
        for _ in range(c["trials"]):
            ids=rng.choice(len(q),size=c["gamma"],p=q)
            passed=module.verify_draft_chain([p]*len(ids),[q]*len(ids),ids,rng.random(len(ids)))
            if passed is None:return None
            for tok in ids[:passed]:
                counts[tok]+=1
            tok=fn(p,None if passed==len(ids) else q,rng.random())
            if tok is None:return None
            counts[tok]+=1;tokens+=passed+1
        return [counts.tolist(),tokens]
    if step.startswith("radix_"):
        tree={"children":[],"clock":0}
        hits=[];freed=[]
        for action,tokens,pages in c["events"]:
            if action=="insert":
                hits.append(module.radix_insert_and_match(tree,tokens,pages))
            elif action=="release":
                pos=0;parent=tree
                while pos<len(tokens):
                    node=next((n for n in parent["children"] if n["tokens"][0]==tokens[pos]),None)
                    if not node:return None
                    node["refs"]-=1
                    if node["refs"]<0:return None
                    pos+=len(node["tokens"]);parent=node
            else:
                value=fn(tree,pages)
                if value is None:return None
                freed.append(value)
        return {"tree":tree,"hits":hits,"freed":freed}
    if step=="prefill_pack_kv_transfer":
        import torch
        args=[torch.tensor(a,dtype=torch.float32) for a in c["args"]]
        out=fn(*args)
        return None if out is None else [out[0].tolist(),out[1].tolist(),out[1].is_contiguous()]
    if step in ("precompile_state_token_masks","apply_fsm_mask_and_advance"):
        trans,vocab=c["trans"],c["vocab"]
        tables=module.precompile_state_token_masks(trans,vocab)
        if tables is None:return None
        mask,nxt=map(np.asarray,tables)
        if step.startswith("precompile"):return [mask.tolist(),nxt.tolist()]
        def online(state):
            row=[]
            for word in vocab:
                s=state
                for ch in word:
                    s=trans[s].get(ch,-1)
                    if s<0:break
                row.append(bool(word) and s>=0)
            return row
        checked=[];fast=[];slow=[]
        for state,scores in enumerate(c["scores"]):
            logits=np.asarray(scores)
            out=fn(logits,state,mask,nxt)
            if out is None:return None
            values,token,after=out
            checked.append([np.isneginf(values).tolist(),int(token),int(after),
                            bool(np.array_equal(np.asarray(values)[mask[state]],logits[mask[state]]))])
            for _ in range(15):
                start=time.perf_counter_ns();fn(logits,state,mask,nxt);fast.append(time.perf_counter_ns()-start)
                start=time.perf_counter_ns();online(state);slow.append(time.perf_counter_ns()-start)
        return [checked,statistics.median(slow)/max(1,statistics.median(fast))]
    return fn(*c["args"])


def rank_step(module,step,c,rank,tensor):
    job=c["jobs"][rank%2]
    data=[tensor(job[k]) for k in ("q","k","v")] if rank<2 else [None]*3
    return module.pd_disagg_step(rank,job["id"],*data)
