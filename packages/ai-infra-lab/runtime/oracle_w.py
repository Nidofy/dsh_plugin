import heapq
import numpy as np
from infra_sim.stage_w import train_product_codebooks

STEPS = {
    "w01-pq-adc-scan-v1":["build_pq_distance_table","adc_topk_search"],
    "w02-ivf-nprobe-recall-v1":["assign_ivf_lists_and_residuals","ivf_probe_topk"],
    "w03-hnsw-beam-search-v1":["greedy_upper_layer_descent","base_layer_beam_search"],
    "w04-rag-pipeline-sched-v1":["size_reranker_batch_timeout","simulate_rag_three_stage_queue"],
}
GUIDANCE = {
    "build_pq_distance_table":["按子空间切查询，每个质心的表项是该段的平方距离。","Split the query by subspace and store the squared distance to every centroid in that subspace."],
    "adc_topk_search":["按文档的码字取同一子空间的表项，合计后按距离及文档号排序。","Sum entries addressed by each document's codes, then order by distance and document ID."],
    "assign_ivf_lists_and_residuals":["先找最近粗质心，入桶时保存全局文档号与相对质心的残差。","Find the nearest coarse centroid and retain the global ID and centroid-relative residual in its list."],
    "ivf_probe_topk":["只扫描最近的候选桶，使用本桶的查询残差来核对库内残差。","Scan only the nearest lists and compare stored residuals against the query relative to that list's centroid."],
    "greedy_upper_layer_descent":["比较当前节点与其邻居的距离，只在严格改善时继续向前。","Compare neighbors with the incumbent and continue descending only on a strict distance improvement."],
    "base_layer_beam_search":["候选最小堆用于扩展，结果集合按搜索宽度保留，每个节点只算一次距离。","Expand a min-priority frontier, bound retained results by the beam width and score a node at most once."],
    "size_reranker_batch_timeout":["先扣去服务本身的耗时，再用到达间隔核对凑齐批次的可用等待。","Reserve service time, then use the arrival interval to budget the waiting needed to fill a batch."],
    "simulate_rag_three_stage_queue":["分别跟踪两个检索工作线程、单重排器与单预填充引擎的可用时刻。","Track two retrieval workers, one reranker and one prefill engine on separate clocks."],
}


def queue_reference(requests, ann, cap, prefill, top):
    # Independent event simulation. Arrival -> retrieval completion -> batch dispatch -> prefill.
    jobs = {key:dict(arrival=a,docs=d) for key,a,d in requests}
    workers = [(0,0),(0,1)]
    ready = []
    for key,a,d in sorted(requests,key=lambda e:(e[1],e[0])):
        free,worker = heapq.heappop(workers)
        start = max(free,a)
        jobs[key]["retrieve"] = [start,start+ann]
        heapq.heappush(workers,(start+ann,worker))
        heapq.heappush(ready,(start+ann,key))
    batch_free = prefill_free = 0.
    while ready:
        first = ready[0][0]
        arrivals = sorted(ready)[:cap]
        trigger = min(first+4,arrivals[-1][0]) if len(arrivals)==cap else first+4
        start = max(batch_free,trigger)
        batch = []
        while ready and len(batch)<cap and ready[0][0]<=start:
            batch.append(heapq.heappop(ready)[1])
        batch_free = start+2+.25*sum(jobs[key]["docs"] for key in batch)
        for key in batch:
            j = jobs[key]
            keep = min(j["docs"],top)
            t = max(prefill_free,batch_free)
            prefill_free = t+prefill*keep
            j["row"] = [key,*j["retrieve"],start,batch_free,t,prefill_free,keep]
    return [jobs[key]["row"] for key,_,_ in requests]


def verify(key,step,rng,call,metric,emit,config):
    def probe(*args):
        def plain(x):
            return x.tolist() if isinstance(x,np.ndarray) else x
        packet = call("lab_step",{"key":key,"step":step,"case":{"probes":[[plain(a) for a in args]]}})
        return packet[0] if isinstance(packet,list) and len(packet)==1 else None

    if key.startswith("w01"):
        samples=rng.normal(size=(512,8))
        book=train_product_codebooks(samples,4,256,rounds=2)
        q=rng.normal(size=8)
        table=((q.reshape(4,1,2)-book)**2).sum(axis=-1)
        if step=="build_pq_distance_table":
            out=probe(q,book)
            return out is not None and np.allclose(out,table,rtol=0,atol=1e-8)
        codes=rng.integers(0,256,(44,4),dtype=np.uint8)
        codes[1]=codes[0]
        q=book[np.arange(4),codes[0]].ravel()
        table=((q.reshape(4,1,2)-book)**2).sum(axis=-1)
        dense=book[np.arange(4),codes].reshape(len(codes),-1)
        distance=((dense-q)**2).sum(axis=1)
        ids=np.argsort(distance,kind="stable")[:9]
        out=probe(table,codes,9)
        if out is None or not np.array_equal(out[0],ids) or not np.allclose(out[1],distance[ids]): return False
        metric("pq_code_bytes",codes.nbytes,"B",step,"乘积码文档区字节","Bytes of document product codes")
        return probe(table,codes,0)==[[],[]]
    if key.startswith("w02"):
        centers=np.array([[x,y] for x in range(4) for y in range(2)],dtype=float)*2
        vectors=rng.uniform(-.3,6.4,(96,2))
        vectors[0]=[1,0]
        assigned=((vectors[:,None]-centers)**2).sum(-1).argmin(1)
        residuals=vectors-centers[assigned]
        if step.startswith("assign"):
            out=probe(vectors,centers)
            return out is not None and np.array_equal(out[0],assigned) and np.allclose(out[1],residuals)
        lists=[[] for _ in centers]
        for i,b in enumerate(assigned):
            lists[b].append([i,residuals[i].tolist()])
        n=int(config.get("nprobe",2)); hits=examined=0
        for q in [[1.05,1.1],[2.9,.2],[6.3,3.1]]:
            buckets=np.argsort(((centers-q)**2).sum(1),kind="stable")[:n]
            candidates=[i for i,b in enumerate(assigned) if b in buckets]
            distance=((vectors-q)**2).sum(1)
            best=sorted(candidates,key=lambda i:(distance[i],i))[:5]
            out=probe(q,centers,lists,n,5)
            if out!=[best,len(candidates)]: return False
            hits+=len(set(best)&set(np.argsort(distance,kind="stable")[:5]))
            examined+=len(candidates)
        metric("recall_at_5",hits/15,"ratio",step,"相对精确扫描的召回","Recall against exact search")
        metric("scan_fraction",examined/(3*len(vectors)),"ratio",step,"倒排扫描比例","Fraction of corpus examined")
        return True
    if key.startswith("w03"):
        n=192
        coords=np.c_[np.arange(n),np.sin(np.arange(n)*.23)]
        q=np.array([118.3,.7])
        sparse=[sorted({i+j for j in [-16,16,-32,32] if 0<=i+j<n}) for i in range(n)]
        base=[sorted({i+j for j in [-2,-1,1,2,8,-8] if 0<=i+j<n}) for i in range(n)]
        d=((coords-q)**2).sum(1)
        if step.startswith("greedy"):
            current=0
            while True:
                target=min([current,*sparse[current]],key=lambda i:(d[i],i))
                if d[target]>=d[current]:break
                current=target
            out=probe(q,coords,sparse,0)
            return out is not None and out[0]==current and len(out[1])<n//3
        out=probe(q,coords,base,112,12,5)
        if out is None or out[0] is None:return False
        (found,count),reads=out
        if found!=np.argsort(d,kind="stable")[:5].tolist() or count!=len(reads) or len(set(reads))!=count or count>=n//2:return False
        metric("distance_evaluations",count,"rows",step,"图检索实际向量读取","Actual vector reads during graph search")
        return True
    if step.startswith("size"):
        for rate,single,overhead,budget in [(100,4,2,35),(60,10,2,30),(100,12,8,8),(0,4,1,30)]:
            # Max integer batch B: (B-1)*interarrival + overhead + B*service <= budget.
            feasible = [b for b in range(1,256) if rate>0 and (b-1)*1000/rate+overhead+b*single<=budget]
            expected = [(max(feasible)-1)*1000/rate,max(feasible)] if feasible else [0,0]
            out=probe(rate,single,overhead,budget)
            if out is None or not np.allclose(out,expected):return False
        return True
    requests=[[i,t,int(rng.integers(2,14))] for i,t in enumerate([0,0,1,3,4,6,16,17,18,35])]
    for rows,cap,top in [(requests,3,3),(requests[::-1],1,2),([],4,4)]:
        out=probe(rows,2,cap,1.5,top)
        if out!=queue_reference(rows,2,cap,1.5,top):return False
        if rows and cap==3:
            ttft=[r[6]-req[1] for r,req in zip(out,rows)]
            metric("rag_p95_ms",float(np.percentile(ttft,95)),"ms",step,"三级流水端到端 P95","End-to-end three-stage P95")
    return True
