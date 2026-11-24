"""Public vector-index fixtures. Graph experiments record real row fetches."""
import numpy as np


class VectorRows:
    def __init__(self, rows):
        self.rows = np.asarray(rows, dtype=np.float64)
        self.reads = []

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        if not isinstance(index, (int,np.integer)) or not 0 <= index < len(self):
            raise IndexError("需按节点取向量 / Fetch a vector by node ID")
        self.reads.append(int(index))
        return self.rows[index]


def train_product_codebooks(data, subspaces, count, rounds=5):
    """Fit deterministic Lloyd centroids separately in each disjoint subspace."""
    samples = np.asarray(data).reshape(len(data), subspaces, -1)
    centers = samples[np.linspace(0,len(data)-1,count,dtype=int)].transpose(1,0,2).copy()
    for _ in range(rounds):
        for g in range(subspaces):
            labels = ((samples[:,g,None,:]-centers[g])**2).sum(-1).argmin(1)
            for j in range(count):
                members = samples[labels==j,g]
                if len(members):
                    centers[g,j] = members.mean(0)
    return centers


def observe(module, step, case):
    result = []
    fn = getattr(module, step)
    for args in case["probes"]:
        if step in ("greedy_upper_layer_descent","base_layer_beam_search"):
            query, rows, adj, *rest = args
            graph = VectorRows(rows)
            out = fn(np.asarray(query),graph,adj,*rest)
            result.append([out, graph.reads])
        elif step in ("build_pq_distance_table","assign_ivf_lists_and_residuals"):
            result.append(fn(*(np.asarray(a) for a in args)))
        elif step == "adc_topk_search":
            table, codes, k = args
            result.append(fn(np.asarray(table),np.asarray(codes,dtype=np.uint8),k))
        elif step == "ivf_probe_topk":
            q, centers, lists, nprobe, k = args
            result.append(fn(np.asarray(q),np.asarray(centers),lists,nprobe,k))
        else:
            result.append(fn(*args))
    return result
