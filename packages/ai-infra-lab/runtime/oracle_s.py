import numpy as np

STEPS = {
    "s01-hybrid-leak-incident-v1": [
        "chronological_slots",
        "select_visible_blocks"
    ],
    "s02-vlm-shard-incident-v1": [
        "merge_spatial",
        "sync_vlm_gradient"
    ],
    "s03-lora-agent-incident-v1": [
        "scatter_adapter_updates",
        "release_session_pages"
    ],
    "s04-ckpt-sdc-incident-v1": [
        "freeze_for_writer",
        "locate_checksum_error"
    ]
}
GUIDANCE = {
    "chronological_slots": [
        "用绝对时标的闭区间决定槽位，写入词元在区间内。",
        "Derive slots from an inclusive interval that contains the current token."
    ],
    "select_visible_blocks": [
        "候选地标的编号小于当前块，局部块仅裁取已到达的词。",
        "Limit candidates to past blocks and truncate the local block at the current token."
    ],
    "merge_spatial": [
        "在整行宽度上先定位相邻两行，不能将扁平输入直接四等分组。",
        "Pair neighboring rows using the original width before grouping four patches."
    ],
    "sync_vlm_gradient": [
        "零目标卡贡献零分子和零分母，仍参与全局归约。",
        "Empty-target ranks contribute zero to both sums while joining the same collective."
    ],
    "scatter_adapter_updates": [
        "排序表的第 j 项给出第 j 个增量的物理去向。",
        "Entry j of the permutation names the destination of delta j."
    ],
    "release_session_pages": [
        "从所有权表取走记录后再归还，终止通知可安全重复。",
        "Remove ownership before returning pages so repeated termination is idempotent."
    ],
    "freeze_for_writer": [
        "异步写者要持有独立存储，更新原数组后检查旧值。",
        "Give the writer independent storage and inspect it after mutating the source."
    ],
    "locate_checksum_error": [
        "行残差长 M、列残差长 N，交点按行号在前返回。",
        "Use an M-entry row syndrome and an N-entry column syndrome, returning row first."
    ]
}

def verify(key,step,rng,call,metric,emit,config):
    def run(*args):
        return call('lab_step',dict(key=key,step=step,case={'args':list(args)}))
    if step=='chronological_slots':
        return all(run(i,w)==[t for t in range(max(i-w+1,0),i+1)] for i,w in [(0,4),(3,4),(4,4),(13,4),(12,1)])
    if step=='select_visible_blocks':
        for scores in ([2,7,1,4,99,98],[2,7,1,4,-50,400]):
            if run(scores,13,4,1)!=[0,1,2,3,4,5,6,7,12,13]:return False
        return run([1,2],0,4,2)==[0]
    if step=='merge_spatial':
        x=rng.normal(size=(4,6,3));out=run(x.reshape(-1,3).tolist(),4,6)
        return out is not None and np.array_equal(out,[x[i:i+2,j:j+2].ravel() for i in [0,2] for j in [0,2,4]])
    if step=='sync_vlm_gradient':
        from oracle_o import weighted
        return weighted(step,rng,call,emit)
    if step=='scatter_adapter_updates':
        x,u=rng.normal(size=(5,3)),rng.normal(size=(5,3));order=[3,1,4,2,0]
        out=run(x.tolist(),order,u.tolist())
        return out is not None and np.allclose(out,x+u[np.argsort(order)])
    if step=='release_session_pages':return run()==[2,0,1,[2,4,7],3]
    if step=='freeze_for_writer':
        a=rng.normal(size=(3,7));out=run(a.tolist())
        return out is not None and np.array_equal(out,a)
    for m,n in [(3,8),(8,3)]:
        a=rng.normal(size=(m,n))
        for i,j in [(m-1,0),(0,n-1)]:
            c=a.copy();c[i,j]+=2.5
            if run(c.tolist(),a.sum(1).tolist(),a.sum(0).tolist(),.001)!=[i,j]:return False
    return True
