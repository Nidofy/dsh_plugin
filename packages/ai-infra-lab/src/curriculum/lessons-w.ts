import { defineUnit } from './authoring.ts'

export const w01 = defineUnit({
  id: "W01",
  prerequisites: ["I03", "U03"],
  title: ["以乘积码检索未量化的查询", "Searching product codes with an uncompressed query"],
  summary: [
    "各子空间独立训练质心。文档只存每个子空间的编号，查询保留浮点值，用距离表累计近似分数。",
    "Train centroids in separate subspaces. Store one code per document segment and score an uncompressed query with distance tables.",
  ],
  objective: [
    "构造逐子空间的平方距离表，稳定选出最近文档并与显式解码的距离对照。",
    "Build subspace distance tables and verify stable nearest-document ranking against explicitly decoded vectors.",
  ],
  diagram: `\`\`\`text
query  [q0, q1] | [q2, q3]
book   distances[0, :]  distances[1, :]
doc 7  code 3           code 1       -> D[0,3] + D[1,1]
\`\`\``,
  paragraphs: [
    [
      "存储一条七百六十八维的单精度文档向量需要三千零七十二字节。文档数达到一千万时，每次把所有原始向量读一遍已经是一笔大开销。乘积量化先把向量切成互不重叠的小段，各段分别学习自己的代表点。假设分四十八段，每段有二百五十六种代表，只需一个字节选其中一种。文档本身只占四十八字节编号，共享码本另算。这个压缩比例描述的是常驻文档记录，并不保证排序与原始向量一致。",
      "One 768-dimensional FP32 document vector takes 3,072 bytes. At ten million documents, reading all raw vectors per query carries a substantial cost. Product quantization splits each vector into disjoint segments and learns a separate set of representatives for each segment. With 48 segments and 256 representatives each, a document needs 48 one-byte indices plus its share of common codebooks. This compression ratio applies to stored document codes. It does not guarantee the original ranking.",
    ],
    [
      "在训练样本上，先为每个子空间选一组初始中心。按最近距离给样本分组，再把各组的均值作为新中心，反复进行就是一轮轮的聚类。若某个中心暂时没有成员，保留它避免空集合除零。进入检索阶段，查询端不必也取最近中心；直接用查询的真实小段和所有质心计算平方距离。这样的比较一侧是浮点查询，一侧是压缩文档，因此称为非对称距离。",
      "On training data, initialize centers separately in each subspace. Assign each segment to its nearest center, update each center to its members' mean and repeat. A center with no members may retain its previous value. At retrieval time the query need not snap to a center. Compute distances between its actual segments and all centroids. One side is an uncompressed query and the other a coded document, which is why this distance calculation is asymmetric.",
    ],
    [
      "把四维查询切成两段。第一段到两个质心的平方距离为一和九，第二段为四和零。文档甲的编码是零、一，合计一；文档乙的编码是一、零，合计十三。距离越小越接近，应把甲排在前面。这里已经是平方距离，分量之间没有交叉项，直接相加就等于还原向量后的总平方距离。若两个文档碰巧得到完全相同的编码，得分也相同，按文档号从小到大排列即可得到可复现的前几名。",
      "Split a four-dimensional query in two. Let the first segment's squared distances to two centers be one and nine, and the second segment's be four and zero. Document A has codes [0,1] and scores one. B has [1,0] and scores thirteen. A ranks closer. Squared Euclidean distance has no cross terms between disjoint coordinates, so summing these entries equals the distance to a fully decoded document. Equal codes give equal scores. Break ties by smaller document ID for a reproducible top list.",
    ],
    [
      "先预测维度不变而子空间数翻倍时，单文档占用和每次查表次数如何变化。再在码本中交换同一子空间的两个中心，却保持文档编号原样，看看哪些文档的距离会受到影响。核对程序时先与解码向量逐项比较，再用原始向量测召回；前者检查实现错误，后者评估压缩失真。空结果请求也应直接返回两张空列表，不要为了处理零个名次而读取数组最后一项。",
      "Predict the code bytes and lookup count per document when the number of subspaces doubles at fixed dimension. Swap two centers in one subspace without changing any codes and identify which documents change scores. Compare first with decoded vectors to detect implementation errors, then with original vectors to measure compression loss. A request for zero results should return two empty lists without reading an arbitrary last item.",
    ],
    [
      "每个子空间有独立码本，相同的字节编号在不同子空间指向不同向量。",
      "Each subspace has its own codebook, so the same byte in different segments can refer to different vectors.",
    ],
    [
      "距离表对一次查询只建一次，扫描库时每个文档只做整数索引与求和。",
      "Build the distance table once per query. Each scanned document then requires index lookups and a sum.",
    ],
  ],
  terms: [
    [
      "product-quantization",
      ["乘积量化", "Product quantization"],
      ["把向量切成多个子空间，各用独立聚类中心的编号表示。", "Represent each disjoint vector segment by a centroid index from its own subspace."],
      [
        "邮址由省、市、街分别编码，三本目录中的相同序号含义不同。",
        "An address has separate region, city and street codes. The same number means different things in their three directories.",
      ],
    ],
    [
      "asymmetric-distance-computation",
      ["非对称距离计算", "Asymmetric distance computation"],
      ["用未压缩查询计算到压缩库向量的近似距离。", "Compute approximate document distances using a query that remains unquantized."],
      [
        "地图上村庄位置只标到网格点，测距的人仍可从自己精确的位置出发。",
        "Villages may be pinned to a map grid while a surveyor measures from their exact current position.",
      ],
    ],
  ],
  activity: {
    title: ["估算压缩文档区", "Size a coded document collection"],
    prompt: [
      "每条文档向量分四十八段，每段从二百五十六个质心选一个。二百万条文档的纯编号区有多少字节？",
      "A document uses 48 segments and one of 256 centroids per segment. How many bytes of document codes hold two million documents?",
    ],
    estimate: {
      dimension: "bytes",
      expectedBase: 96000000,
      canonicalDisplay: "96 MB",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先查要表达二百五十六种选择至少需要多少位。", "Count the bits required to distinguish 256 alternatives."],
      [
        "每个子空间选一个质心，无需为该文档另外存质心坐标。",
        "Each segment stores a choice, without repeating the selected centroid's coordinates.",
      ],
      ["单条记录按四十八个八位字段计算。", "Treat each document record as forty-eight eight-bit fields."],
      ["把单条四十八字节乘以十进制的二百万条记录。", "Multiply forty-eight bytes per record by the decimal count of two million records."],
    ],
  },
  code: {
    key: "w01-pq-adc-scan-v1",
    dataSource: "cpu_measured",
    imports: "import numpy as np",
    title: ["从乘积码直接返回最近文档", "Rank documents directly from product codes"],
    prompt: [
      "codebooks 形状 [M,K,d]，query 长度 M×d。生成 [M,K] 平方距离表，再对 uint8 的 [N,M] 文档码找前 k 项，返回 (文档号, 平方距离) 两张列表；同距取较小号。",
      "For books [M,K,d] and query length M×d, build a squared-distance table [M,K]. Rank uint8 document codes [N,M] and return separate lists of IDs and squared distances, breaking ties by lower ID.",
    ],
    hints: [
      [
        "沿原向量的位置把查询切开，每段只和本段的质心比较。",
        "Cut the query at its original segment boundaries and compare each piece only to its own book.",
      ],
      [
        "距离平方和要沿短向量最后一轴求和，保留子空间号和码字号。",
        "Sum squared differences over short-vector coordinates, keeping subspace and codeword axes.",
      ],
      [
        "按每条文档的编号提取一整排表项，排序时保留原始文档顺序解平局。",
        "Gather a row of entries for each document, using original document order to resolve equal totals.",
      ],
      [
        `# 累计一个文档的距离
score = 0
for segment, code in enumerate(document_codes):
    score += distance_table[segment, code]
record(document_id, score)`,
        `# Accumulate a document's distance
score = 0
for segment, code in enumerate(document_codes):
    score += distance_table[segment, code]
record(document_id, score)`,
      ],
    ],
    steps: [
      {
        signature: "build_pq_distance_table(query, codebooks)",
        input: ["查询为一维浮点数组，各子空间有相同数量与宽度的中心。", "A flat floating query and codebooks with equal numbers and widths of centroids."],
        edge: [
          "子空间号也是索引的一部分，不能把所有中心合成一张通用表。",
          "Subspace identity is part of the index. Do not combine all centroids into a shared table.",
        ],
        guide: [
          "给查询段增加一个质心轴，用平方差沿特征维归约。",
          "Add a centroid axis to the query segments and reduce squared differences over features.",
        ],
        implementation: `m, k, width = codebooks.shape
segments = query.reshape(m, 1, width)
return np.sum((segments - codebooks) ** 2, axis=-1)`,
      },
      {
        signature: "adc_topk_search(dist_table, pq_codes, top_k)",
        input: [
          "表按子空间、码字排列，文档编号为 pq_codes 的行号。",
          "The table is indexed by subspace and codeword. A document's ID is its row in pq_codes.",
        ],
        edge: [
          "请求零项时返回两个空列表，同距按较小文档号排序。",
          "Return two empty lists for zero requested results and favor lower IDs on equal distances.",
        ],
        guide: [
          "使用对应子空间的表项对每行求和，再按稳定顺序截取前 k 个。",
          "Sum entries from matching subspaces and take the first k results of a stable ordering.",
        ],
        implementation: `scores = dist_table[np.arange(pq_codes.shape[1]), pq_codes].sum(axis=1)
ids = np.argsort(scores, kind="stable")[:top_k]
return ids.tolist(), scores[ids].tolist()`,
      },
    ],
  },
})

export const w02 = defineUnit({
  id: "W02",
  prerequisites: ["A05", "W01"],
  widget: "ann-index",
  title: ["该多探几个倒排桶吗", "How many inverted lists should a query probe?"],
  summary: [
    "粗质心决定搜索哪些候选，桶内残差决定候选间的距离。遗漏相邻桶会损失召回，即使桶内评分没有误差。",
    "Coarse centroids select candidates and residuals score them. A missed neighboring list can lose relevant documents even with exact scores inside every probed list.",
  ],
  objective: [
    "生成倒排归属和残差，用同一查询扫描不同桶数并记录 Recall@K 与扫描比例。",
    "Assign vectors to lists, encode residuals and measure both Recall@K and scan fraction across probe counts.",
  ],
  diagram: `\`\`\`text
centroids   c0=0              c1=10
stored      id 4: +4.9        id 9: -4.9
query q=5.05 -> q-c0=5.05    -> q-c1=-4.95
\`\`\``,
  paragraphs: [
    [
      "一百万条文档即使已经压成每条几十字节，逐条扫描也会随库规模线性增加。倒排文件先把向量交给离它最近的粗中心，每个中心维护一张文档清单。查询到来时也先和粗中心比较，只打开其中最近的几张清单。打开的桶数称为 nprobe。减少桶数能节省读取，但一条文档与查询非常接近时，两者仍可能位于粗分区边界两侧。漏掉候选后，再准确的重排器也无法把它找回来。",
      "Scanning every compressed document still scales linearly with corpus size. An inverted file assigns each vector to its nearest coarse centroid, which maintains a list of member documents. A query first compares itself with the coarse centers and opens only the nearest few lists. The number of opened lists is nprobe. Fewer lists reduce reads, yet a query and a close document can lie on opposite sides of a coarse boundary. Even an exact reranker cannot recover a candidate that never entered its input.",
    ],
    [
      "每张清单可只记相对本桶中心的位置，这个差向量叫残差。粗中心像街区的起点，残差像从街区入口再向东或向西几米。比较桶内文档与查询时，必须让两者共享原点。可以先用中心加文档残差还原绝对位置，也可以从查询减去同一个中心再与文档残差比距离。不能用全局查询直接减一个局部坐标。文档的全局编号则要随记录一直保留，方便合并不同桶的近邻。",
      "Store a document as a displacement from its bucket's center, called a residual. Think of a precinct entrance and the number of meters east or west from there. Both operands of a distance must use the same origin. Either reconstruct the document by adding the center, or subtract that center from the query and compare residuals. Subtracting a local coordinate from a global query mixes coordinate systems. Keep each original document ID with its entry so results from multiple lists can be merged.",
    ],
    [
      "图中两个中心在零和十。文档四的真实位置是四点九，文档九的位置是五点一。查询五点零五距离十略近，因此只探一个桶时进入右桶。右桶查询残差为负四点九五，到文档九残差负四点九的距离是零点零五。把探测桶数增为二后，左桶的文档四也成为候选，它与查询相距零点一五。若要返回前两名，单桶只能贡献其中一人。此时前两名召回是一半，不能用返回列表自身的长度作为分母。",
      "The two centers in the diagram are zero and ten. Documents four and nine are at 4.9 and 5.1. Query 5.05 prefers the right bucket by a small margin. Relative to that bucket the query is −4.95, only 0.05 from document nine's residual of −4.9. Probing both lists admits document four, 0.15 away. For a top-two query the single-list result contributes only one true neighbor, giving one-half recall. Use the exact requested neighbor set as denominator, not the length of a shortened result.",
    ],
    [
      "固定查询、码本和库内容，预测探测一个、两个、四个和八个桶时，扫描记录数是否等比例增加。各桶大小不同，不能只用桶数除以桶总数代替实测扫描比例。如果某个桶为空，它仍在探测名单中但不会产生一次文档距离计算。保留每次的候选总数、正确近邻数与最终文档号，便能区分召回没有增长是新桶中没有相关文档，还是合并时把全局编号错当作局部下标。",
      "Hold the query, centers and corpus fixed. Predict whether scanned records grow proportionally at one, two, four and eight probes. Unequal lists make the fraction of lists a poor substitute for the measured fraction of records. An empty bucket can be probed without evaluating any document distances. Save candidate count, correct neighbor count and final IDs to distinguish an irrelevant extra bucket from a bug that mixed global and local numbering.",
    ],
    [
      "同桶比较须同原点，原始文档号用于跨桶汇总与稳定排序。",
      "Compare operands in the same coordinate system and carry global IDs through list merging.",
    ],
    [
      "召回率靠精确近邻集合核验，扫描比例靠实际读取条目计数。",
      "Measure recall against the exact neighbors and scan fraction against the entries actually examined.",
    ],
  ],
  terms: [
    [
      "inverted-file-nprobe",
      ["倒排桶探测数", "Inverted-list probe count"],
      ["查询时选入扫描的最近粗质心桶的数量。", "The number of nearest coarse lists opened during a query."],
      [
        "查找临界街区的店铺时，多翻相邻区的名册能补到隔一条街的门店。",
        "Looking in a neighboring district's directory can recover a shop just across a boundary.",
      ],
    ],
    [
      "coarse-centroid-residual",
      ["粗质心残差", "Coarse-centroid residual"],
      [
        "库向量减去其所属粗中心后得到的局部坐标。",
        "Local coordinates obtained by subtracting the assigned coarse centroid from a stored vector.",
      ],
      [
        "地铁出口编号加上向北多少米，才组成能在全市比较的位置。",
        "An exit number and a northward displacement together locate a point on the citywide map.",
      ],
    ],
  ],
  activity: {
    title: ["观察召回和扫描成本", "Inspect recall and scanning cost"],
    prompt: [
      "在同一索引上改变探测桶数，记录距离评估数与小语料召回曲线。比较扫描工作增加后，哪些点还带来新的近邻。",
      "Change probe count on a fixed inverted index and record distance evaluations alongside the small-corpus recall curve. Identify increases in search work that recover an additional neighbor.",
    ],
    simulator: {
      widget: "ann-index",
      goalDescription: {
        zh: "选定同一倒排索引，只改变 nprobe 并保留两次不同扫描量的观察。",
        en: "Keep the inverted-index configuration fixed and record different scan counts by changing only nprobe.",
      },
    },
    hints: [
      [
        "先锁定向量维度和总库规模，观察才有共同基准。",
        "Keep vector dimension and corpus size fixed to give the observations a shared baseline.",
      ],
      ["平坦索引无桶可探，切到倒排索引才能观察这个参数。", "A flat scan has no lists to probe. Use an inverted index to study this control."],
      ["先保留仅查首桶的距离数，再扩到八桶读一次账本。", "Record the count for one list and then read the ledger after expanding to eight."],
      [
        "看折线图中的召回读数和表中的距离评估总量，两者来自不同账本。",
        "Compare recall on the curve with the table's evaluation count, which comes from a separate scale model.",
      ],
    ],
  },
  code: {
    key: "w02-ivf-nprobe-recall-v1",
    dataSource: "cpu_measured",
    prediction: true,
    imports: "import numpy as np",
    title: ["实现倒排分配与探测查询", "Assign inverted lists and query selected buckets"],
    prompt: [
      "先返回每条向量的桶号和残差矩阵。再用 invlists[b] 中的 [全局文档号, 残差] 检索，返回 (最近文档号列表, 实际检查条数)。距离相同按编号升序。",
      "Return bucket IDs and the document residual matrix. Search invlists[b] entries [global document ID,residual] and return (nearest ID list, number of entries examined). Order equal distances by ascending ID.",
    ],
    hints: [
      [
        "在一张草图上给每个文档先标所属中心，再写从该中心指向文档的箭头。",
        "Mark each document's assigned center before drawing a displacement arrow to the document.",
      ],
      ["每个候选桶都需要一份属于本桶坐标系的查询。", "Build a query displacement separately for every probed bucket."],
      [
        "合并前保留距离与原始编号的二元组，实际候选数在截断前统计。",
        "Keep distance and original ID together when merging, and count candidates before truncation.",
      ],
      [
        `# 按桶转换查询坐标
for b in selected:
    relative = query - center[b]
    for doc, residual in lists[b]:
        append(squared_distance(relative, residual), doc)`,
        `# Shift the query origin per bucket
for b in selected:
    relative = query - center[b]
    for doc, residual in lists[b]:
        append(squared_distance(relative, residual), doc)`,
      ],
    ],
    steps: [
      {
        signature: "assign_ivf_lists_and_residuals(vectors, coarse_centroids)",
        input: [
          "输入 [N,D] 文档与 [B,D] 粗质心，输出 [N] 整数编号和 [N,D] 残差。",
          "Documents [N,D] and centers [B,D] yield integer labels [N] and residuals [N,D].",
        ],
        edge: ["距离一样取较小桶号，文档顺序必须在两个输出中一致。", "Favor the lower bucket ID on a tie and preserve document order in both outputs."],
        guide: [
          "先沿特征求到各中心的平方距离，再取最近中心并做逐行相减。",
          "Reduce squared differences over features, select the nearest center and subtract it row by row.",
        ],
        implementation: `distance = ((vectors[:, None] - coarse_centroids[None, :]) ** 2).sum(axis=-1)
labels = distance.argmin(axis=1)
return labels, vectors - coarse_centroids[labels]`,
      },
      {
        signature: "ivf_probe_topk(query, coarse_centroids, invlists, nprobe, top_k)",
        input: [
          "每个候选桶存全局编号和残差列表，返回前 k 个编号及扫描计数。",
          "Candidates store global IDs and residuals by bucket. Return top IDs and the scan count.",
        ],
        edge: [
          "空桶不增加计数，记录数少于 k 时只返回已有候选。",
          "An empty list adds no scans. Return fewer than k IDs when insufficient candidates exist.",
        ],
        guide: [
          "先对粗中心稳定排序，再在选中的各桶内比较查询残差与文档残差。",
          "Order coarse centers stably and compare query and document residuals inside selected lists.",
        ],
        implementation: `dist = ((coarse_centroids - query) ** 2).sum(axis=1)
ranked = []
for bucket in np.argsort(dist, kind="stable")[:nprobe]:
    relative = query - coarse_centroids[bucket]
    for doc, residual in invlists[bucket]:
        score = float(np.sum((relative - residual) ** 2))
        ranked.append((score, doc))
ranked.sort()
return [doc for _, doc in ranked[:top_k]], len(ranked)`,
      },
    ],
  },
})

export const w03 = defineUnit({
  id: "W03",
  prerequisites: ["B01", "W02"],
  title: ["在分层近邻图上保留几条路", "Keeping alternatives in a layered neighbor graph"],
  summary: [
    "上层的长边把查询带到邻近区域，底层再用一个有界候选集合搜索。访问过的节点越少，随机读向量的成本越低。",
    "Long upper-layer edges approach the query region. A bounded search on the base layer refines the result, with each distinct vector read contributing random-access cost.",
  ],
  objective: [
    "由上层贪心下降到底层束搜索，报告实际距离评估数与前 k 个节点。",
    "Descend greedily on an upper layer and use a bounded beam below, reporting distance evaluations and the nearest k nodes.",
  ],
  diagram: `\`\`\`text
upper     0 ---------------- 16 ---------------- 32
base                      15 -- 16 -- 17 -- 18
query                                  ^ 17.4
\`\`\``,
  paragraphs: [
    [
      "线性扫描需要依次读取整个向量库，图检索试图用较少的节点访问逼近查询位置。每条图边指向一个可能更近的节点。上层只保留少量入口和较长连线，一步可以越过许多文档。底层连接更密，负责在附近细查。代价是下一条地址往往要等当前节点的邻接表返回才能知道，所以图上读的字节少，也可能因为随机跳读而遇到较长等待。只报每秒查询数难以解释性能来源，先数实际距离计算。",
      "A graph search aims to approach a query with fewer vector reads than scanning the entire corpus. Edges lead to plausible neighbors. Sparse upper layers use long links to cross large regions, while a denser base layer refines the local search. The next address often becomes known only after reading the current adjacency list. Fewer bytes can therefore come with a higher cost per byte due to random access. Count actual distance evaluations before using throughput to explain the result.",
    ],
    [
      "看图时可以把上层当作停站少的快车。当前站是零，到十六号站比留在原地更接近目标十七点四，就沿这条长边前进。到了十六号站，三十二反而更远，应在这里转到底层。底层除了当前最有希望的一站，还要保留若干备选路径。一个集合保存待扩展候选并优先取最近者，另一个容量有限的集合保留迄今最好的结果。两个集合用途不同，已经看过的节点也要另做记号。",
      "Think of the upper layer as an express route with few stops. From zero, station sixteen is closer to 17.4. At sixteen, station 32 would be farther away, so descend to the base layer. There, keep alternate routes in addition to the currently best stop. A frontier supplies the nearest candidate for expansion and a bounded set retains the best results seen. These are separate roles. A visited set also prevents paying twice to score the same vector through different edges.",
    ],
    [
      "若只保留一个候选，在局部低谷就可能停止。把底层搜索宽度设为三，入口距离为九。第一次读到距离四、六、十二的邻居，最好的三个为四、六、九，十二不进入保留集。扩展距离四的节点又遇到距离一的邻居，把原来的九挤出。判断结束时看待扩展的最近距离与保留集最差距离，只有当保留集已满且前者更远，继续搜索才不能沿当前边界改善结果。图结构本身仍决定相对精确全库搜索的召回。",
      "A one-candidate walk can stop at a local minimum. With a beam of three and an entry distance of nine, newly scored neighbors at four, six and twelve leave four, six and nine in the retained set. Expanding the node at four reveals a neighbor at one, displacing nine. Compare the nearest unexpanded distance with the worst retained distance. Once the retained set is full and the frontier is farther, this search can stop at its boundary. Recall relative to exhaustive search still depends on graph connectivity.",
    ],
    [
      "在一条首尾不相连的链上求最近邻，先猜图中某个节点由两个方向发现时会不会计算两次距离。用已访问集合记录第一次发现的时刻，即使节点没能进入结果集合，也不用重新评分。把预算从十二降到一，观察被剪掉的绕行机会。搜索计数应包括入口本身；如果为了最后排序又逐个读回向量，而不是利用已缓存的距离，实际读取数就会超过报告值。",
      "On a chain, predict whether a node discovered from both sides is scored twice. Mark it on first discovery even when it fails to enter the retained set. Shrink the beam from twelve to one and identify which detours disappear. Count the entry node itself. If final ranking rereads vectors instead of using cached distances, actual row accesses exceed the claimed distance count.",
    ],
    [
      "上层只接受严格更近的移动，平距不能触发两个节点间来回跳转。",
      "Require strict improvement in upper-layer descent to avoid alternating between equally distant nodes.",
    ],
    [
      "底层以保留集的最差项控制剪枝，读取计数要与真正取过的向量逐项吻合。",
      "Prune against the worst retained distance and reconcile the evaluation count with real row fetches.",
    ],
  ],
  terms: [
    [
      "hnsw-beam-search",
      ["HNSW 束搜索", "HNSW beam search"],
      [
        "底层扩展最近的候选，保留容量受限的近邻集合。",
        "Expand nearest frontier candidates on the base layer while retaining a bounded set of promising neighbors.",
      ],
      [
        "山径勘察员保留几条尚可通行的岔路，避免因眼前一处低坡就放弃整片山谷。",
        "A trail survey keeps several promising forks open instead of abandoning a valley at the first local dip.",
      ],
    ],
    [
      "pointer-chasing-latency",
      ["指针追逐延迟", "Pointer-chasing latency"],
      [
        "下一次读取的地址依赖前一次返回的邻居编号，限制并行预取。",
        "The next read address depends on a returned neighbor ID, limiting independent prefetch.",
      ],
      [
        "上一张取件条上才写着下一个柜号，仓库员不能提前跑向未知柜子。",
        "Each pickup slip reveals the next locker number, so the clerk cannot walk to that locker in advance.",
      ],
    ],
  ],
  activity: {
    title: ["分辨图搜索的停止条件", "Recognize a beam-search stop condition"],
    prompt: [
      "底层保留集已满，最差保留距离为 5，待扩展堆中最近距离为 7。当前束搜索下一步应做什么？",
      "The base-layer retained set is full with worst distance 5. The closest frontier entry has distance 7. What should this beam search do next?",
    ],
    quiz: {
      correctOptionId: "stop",
      options: [
        {
          id: "restart",
          label: {
            zh: "清空已访问集合重新搜索",
            en: "Clear all visits and restart",
          },
        },
        {
          id: "stop",
          label: {
            zh: "结束本次搜索并返回保留结果",
            en: "End the search and return retained results",
          },
        },
        {
          id: "grow",
          label: {
            zh: "把束宽自动增大一倍",
            en: "Double the beam width automatically",
          },
        },
      ],
    },
    hints: [
      ["先看待扩展集合中最有希望的一项，而不是最后插入的一项。", "Inspect the most promising frontier entry rather than the last one inserted."],
      ["距离数值越小越好，保留集已经具备完整的固定容量。", "Smaller distances are better, and the retained set already fills its budget."],
      ["当前最有希望的边界也比最差保留项更远。", "Even the best current frontier entry lies beyond the worst retained distance."],
      [
        "既定宽度下的停止规则已经满足，返回前按距离与编号排列。",
        "The fixed-width stopping rule is satisfied. Order the retained entries by distance and ID for return.",
      ],
    ],
  },
  code: {
    key: "w03-hnsw-beam-search-v1",
    dataSource: "cpu_measured",
    imports: `import heapq
import numpy as np`,
    title: ["实现上层贪心与底层束搜索", "Implement upper descent and base-layer beam search"],
    prompt: [
      "vectors 只允许按单一节点编号读取。上层返回严格局部最优的入口编号。底层返回 (top_k 编号, 距离评估次数)，不能全库扫描或重复评分。相同距离优先较小编号。",
      "vectors permits individual row reads by node ID. Return a strict local optimum on the upper layer. On the base layer return (top IDs, distance evaluations) without a full scan or duplicate scoring. Resolve distance ties by lower ID.",
    ],
    hints: [
      ["每条邻边只提供编号，只有取出向量才支付一次距离求值。", "An edge provides an ID. Fetching its vector incurs a distance evaluation."],
      [
        "在第一次发现节点时缓存它的分数，循环边就不会造成额外读取。",
        "Cache a score on first discovery so a cycle does not produce another vector fetch.",
      ],
      [
        "候选堆按距离升序展开，保留列表满时用最差项控制插入和终止。",
        "Expand the nearest frontier node and use the worst retained item to control admission and termination.",
      ],
      [
        `# 在首次发现时登记读取
if neighbor not in visited:
    visited.add(neighbor)
    score = squared_distance(query, vectors[neighbor])
    consider(score, neighbor)`,
        `# Charge the first discovery of a node
if neighbor not in visited:
    visited.add(neighbor)
    score = squared_distance(query, vectors[neighbor])
    consider(score, neighbor)`,
      ],
    ],
    steps: [
      {
        signature: "greedy_upper_layer_descent(query, vectors, upper_adj, entry_id)",
        input: ["输入查询、可按编号读取的向量表、稀疏邻接表和入口号。", "A query, ID-indexed rows, a sparse adjacency list and an entry ID."],
        edge: [
          "若所有邻居都不严格更近则停在原节点，孤立节点同样合法。",
          "Stop at the incumbent when no neighbor is strictly closer, including an isolated entry.",
        ],
        guide: [
          "缓存已访问距离，每轮考察当前节点的邻居，再决定是否向前。",
          "Cache evaluated distances, inspect the current neighborhood and move only after comparing scores.",
        ],
        implementation: `scores = {}
def score(i):
    if i not in scores:
        scores[i] = float(np.sum((vectors[i] - query) ** 2))
    return scores[i]
current = entry_id
while True:
    best = min([current, *upper_adj[current]], key=lambda i: (score(i), i))
    if score(best) >= score(current):
        return current
    current = best`,
      },
      {
        signature: "base_layer_beam_search(query, vectors, base_adj, entry_id, ef_search, top_k)",
        input: [
          "底层图与入口、正整数束宽和不超过束宽的 k，结果按距离排序。",
          "Base graph, entry, positive beam width and k no greater than that width. Return results in distance order.",
        ],
        edge: ["每个编号只取一次向量，入口的距离也必须计入总数。", "Read each ID once, including the entry node in the reported evaluation count."],
        guide: [
          "用最小堆逐步扩展，在有界的保留列表中剔除最远项，并记录首次发现数。",
          "Expand a min-heap frontier, evict the farthest retained entry and count first discoveries.",
        ],
        implementation: `entry = (float(np.sum((vectors[entry_id] - query) ** 2)), entry_id)
frontier, best, seen = [entry], [entry], {entry_id}
while frontier:
    item = heapq.heappop(frontier)
    if len(best) == ef_search and item[0] > best[-1][0]:
        break
    for node in base_adj[item[1]]:
        if node in seen:
            continue
        seen.add(node)
        candidate = (float(np.sum((vectors[node] - query) ** 2)), node)
        if len(best) < ef_search or candidate < best[-1]:
            heapq.heappush(frontier, candidate)
            best.append(candidate)
            best.sort()
            del best[ef_search:]
return [node for _, node in best[:top_k]], len(seen)`,
      },
    ],
  },
})

export const w04 = defineUnit({
  id: "W04",
  prerequisites: ["E02", "Q04", "W02"],
  title: ["把首词预算分给检索、重排与预填充", "Sharing a first-token budget across retrieval, reranking and prefill"],
  summary: [
    "检索完成只是请求到达重排器的时刻。一次动态批处理的等待和截断后的文档数共同影响首词延迟。",
    "Retrieval completion is an arrival at the reranker. Dynamic batch waiting and the number of retained documents both affect first-token latency.",
  ],
  objective: [
    "为给定到达率算出攒批上限，并用独立资源时钟复核每个请求的端到端完成时间。",
    "Size the batch window for an arrival rate and use separate resource clocks to check each request's end-to-end completion.",
  ],
  diagram: `\`\`\`text
CPU 0/1     retrieve candidates -> ready queue
reranker    wait until full or 4 ms -> score batch
prefill     keep top m documents -> first token
\`\`\``,
  paragraphs: [
    [
      "一个检索增强请求先找候选文档，再由小模型逐对阅读查询和文档，最后把保留下来的材料交给语言模型。用户看到首词以前，这三站的排队和工作都算在等待时间里。只让第一站更快，可能只是更早把一堆工作推入下一站。重排器喜欢凑批，因为固定启动开销可以在多个请求间分摊。但在低到达率时，多等一个请求可能比整次重排还久。需要把允许等待和真正计算的时间同时写进预算。",
      "A retrieval-augmented request first finds candidates, then a smaller model reads query–document pairs and a language model consumes the retained context. Queues and service at all three stops count toward the first visible token. Faster retrieval can merely push work into the next queue earlier. Batching amortizes a reranker's launch overhead, but under light traffic waiting for the next request can take longer than scoring the batch. Budget both waiting and actual service.",
    ],
    [
      "把两个检索线程画在不同横线，它们可以同时完成两个请求。重排器只有一条服务线；从最早就绪的候选开始计时，批满或者计时到期便可发车。若上个批还没结束，即使队列已经满了也要等这条服务线空闲。预填充又有自己的时钟，它只读取经过重排保留的文档。对于同一个请求，这三个阶段有固定的先后次序；不同请求则可以分布在不同站同时工作。",
      "Draw the two retrieval workers on separate lanes so two requests can finish retrieval together. The reranker is a single service lane. Start the timeout at the oldest ready request and dispatch when full or when it expires. If another batch still owns the reranker, even a full queue must wait. Prefill has a separate clock and reads only the retained documents. Each request follows a fixed order across the three stations while different requests can occupy different stations concurrently.",
    ],
    [
      "假设每秒到达一百个请求，平均间隔十毫秒。每批固定开销两毫秒，每个请求的服务时间四毫秒，允许从第一个请求到达到整批结束最多三十五毫秒。三请求批要等二十毫秒，再花十四毫秒服务，合计三十四，仍在预算内。四请求批要等三十毫秒并服务十八毫秒，明显超时。所以这一条件下能等的最大成批窗口是二十毫秒。进入三级轨迹模拟后采用单独给定的四毫秒计时器，并按真实到达序列逐个排队。",
      "At a rate of one hundred requests per second, arrivals are ten milliseconds apart. Suppose batch launch costs two milliseconds, each request costs four milliseconds and the first arrival to batch completion budget is 35 milliseconds. Three requests take twenty milliseconds to collect and fourteen to serve, totaling 34. Four take thirty to collect and eighteen to serve, exceeding the budget. The largest useful batch timeout for that uniform stream is twenty milliseconds. The separate trace experiment uses a fixed four-millisecond timer and the actual arrival sequence.",
    ],
    [
      "把每次检索的候选数增加到原先两倍，同时把进入预填充的上限固定为二，预测受到影响的是哪一站。若重排按候选数付费，重排器仍要多做工作，预填充则未必变长。再把请求顺序打乱，但保留编号与到达时间，核对输出能否按原传入顺序归位。看尾延迟时用完成时刻减自己的到达时刻，不能把最后一项的绝对时间当作每位用户的等待。",
      "Double the retrieved candidate counts but cap prefill at two retained documents. Predict which station slows down. A reranker charged per candidate has more work, while prefill need not take any longer. Shuffle the input rows without changing IDs or arrival times and verify that outputs return in caller order. When reporting tail latency, subtract each request's own arrival from its completion rather than treating the last absolute timestamp as every user's wait.",
    ],
    [
      "到达率决定凑齐批次要等多久，固定启动和逐项服务决定还剩多少时间可等。",
      "Arrival rate sets fill time. Fixed launch and per-item service determine how much waiting the budget can support.",
    ],
    [
      "预填充只处理留下的材料，检索与重排仍为后来被丢弃的候选付费。",
      "Prefill pays only for retained context, but retrieval and reranking still pay for discarded candidates.",
    ],
  ],
  terms: [
    [
      "cross-encoder-reranking",
      ["交叉编码重排", "Cross-encoder reranking"],
      ["对查询与每条候选联合编码，用所得分数重新排列候选。", "Jointly encode each query–candidate pair and reorder the candidates by its score."],
      [
        "图书员拿着完整问题逐本查看候选书的目录，先前的粗略书单只是起点。",
        "A librarian checks each candidate's contents against the complete question after an initial shelf search.",
      ],
    ],
    [
      "rag-stage-budgeting",
      ["检索生成分段预算", "RAG stage budgeting"],
      [
        "把首词期限分摊给候选检索、重排等待及计算、上下文预填充。",
        "Allocate a first-token deadline across retrieval, reranking queues and service, and context prefill.",
      ],
      [
        "转机行程除了飞行还得留出换航站楼和排队过闸的时间。",
        "A connecting itinerary must budget terminal transfers and gate queues in addition to airborne time.",
      ],
    ],
  ],
  activity: {
    title: ["预算中还能等多久", "Find the remaining queue budget"],
    prompt: [
      "首词期限 500 ms。检索花 65 ms，重排计算 45 ms，预填充 320 ms，其他固定工作 20 ms，最多能留多少时间等候重排批次？",
      "A first-token deadline is 500 ms. Retrieval takes 65 ms, reranking service 45 ms, prefill 320 ms and fixed tasks 20 ms. What remains for rerank batch waiting?",
    ],
    estimate: {
      dimension: "time",
      expectedBase: 0.05,
      canonicalDisplay: "50 ms",
      relativeTolerance: 0.01,
    },
    hints: [
      ["在同一个请求的时间线上圈出四段已经承诺的工作。", "Mark the four committed intervals on the timeline of one request."],
      ["这里各项按同一请求的关键路径累加，单位都是毫秒。", "All listed durations are milliseconds on that request's critical path."],
      ["固定工作加三站的执行时间一共占去四百五十毫秒。", "Fixed work and the three service stages consume four hundred fifty milliseconds."],
      ["总期限减去已承诺总量，把差额作为等待窗口上界。", "Subtract the committed duration from the deadline to bound the wait window."],
    ],
  },
  code: {
    key: "w04-rag-pipeline-sched-v1",
    dataSource: "simulated",
    profile: "multicore-cpu",
    imports: `import math
import heapq`,
    title: ["模拟异构三级动态批处理", "Simulate a heterogeneous three-stage batching pipeline"],
    prompt: [
      "先求均匀到达下的最大可行 (等待毫秒,批量)。再调度 [id,到达毫秒,候选数]，双检索线程、四毫秒重排计时器，重排耗时 2+0.25×批内候选数之和。返回原顺序的 [id,检索起,检索止,重排起,重排止,预填起,完成,保留文档数]，同刻按编号升序。",
      "First find the largest feasible uniform-arrival batch as (wait ms,size). Schedule [id,arrival ms,candidate count] on two retrieval workers, a four-ms rerank timer and a rerank service time of 2 + 0.25 × all candidates in the batch. In input order return [id,retrieval start,end,rerank start,end,prefill start,finish,kept documents]. Break simultaneous arrivals by ID.",
    ],
    hints: [
      [
        "从首个请求开始计时，等到第 b 个请求只经过 b 减一个到达间隔。",
        "Counting from the first arrival, collecting b requests takes only b minus one interarrival intervals.",
      ],
      [
        "先减固定启动，再用每增加一人所需的到达和服务时间核算上限。",
        "Reserve the fixed launch, then price each extra member by both its interarrival and service time.",
      ],
      [
        "排重排批时取“批满”和“到期”中较早者，再核对上一批是否释放资源。",
        "Choose the earlier of batch fill and timeout, then check when the previous batch releases the reranker.",
      ],
      [
        `# 动态批次的实际起点
trigger = min(oldest + timeout, time_batch_would_fill)
start = max(reranker_free, trigger)
batch = take_ready(start, capacity)
reranker_free = start + service(batch)`,
        `# Actual start of a dynamic batch
trigger = min(oldest + timeout, time_batch_would_fill)
start = max(reranker_free, trigger)
batch = take_ready(start, capacity)
reranker_free = start + service(batch)`,
      ],
    ],
    steps: [
      {
        signature: "size_reranker_batch_timeout(arrival_rate, single_rerank_ms, batch_overhead_ms, budget_ms)",
        input: [
          "到达率以请求每秒计，其余输入毫秒；返回最大批的等待时长与请求数。",
          "Arrival rate is in requests per second, other inputs in milliseconds. Return fill wait and size of the largest feasible batch.",
        ],
        edge: [
          "零到达率或单个请求也无法在预算内完成时，返回零等待和零容量。",
          "With zero arrival rate or insufficient budget for a single request, return zero wait and zero capacity.",
        ],
        guide: [
          "对每个 b 检查 (b−1) 个到达间隔加启动与 b 次服务是否在期限内。",
          "Require b−1 interarrival intervals plus one launch and b service costs to fit the deadline.",
        ],
        implementation: `if arrival_rate <= 0 or batch_overhead_ms + single_rerank_ms > budget_ms:
    return 0, 0
interval = 1000 / arrival_rate
cap = math.floor((budget_ms - batch_overhead_ms + interval) / (interval + single_rerank_ms))
return (cap - 1) * interval, cap`,
      },
      {
        signature: "simulate_rag_three_stage_queue(requests, ann_ms, rerank_batch_cap, prefill_ms_per_doc, top_m_keep)",
        input: [
          "请求编号唯一，两个检索线程等速，一个重排器和一个预填充引擎。",
          "Unique request IDs, two identical retrieval workers, one reranker and one prefill engine.",
        ],
        edge: ["输入可能未按时间排序，输出必须与调用方的原请求顺序一致。", "Input need not be chronological. Return rows in the original caller order."],
        guide: [
          "先给检索分配最早空闲线程，再按就绪时间发批并逐请求预填。",
          "Assign retrieval to the earliest free worker, dispatch by readiness and process prefill one request at a time.",
        ],
        implementation: `workers = [0., 0.]
records = {}
ordered = []
for ident, arrival, docs in sorted(requests, key=lambda row: (row[1], row[0])):
    free = heapq.heappop(workers)
    start = max(arrival, free)
    end = start + ann_ms
    heapq.heappush(workers, end)
    records[ident] = [ident, start, end]
    ordered.append((end, ident, docs))
ordered.sort()
pos = 0
rerank_free = prefill_free = 0.
while pos < len(ordered):
    stop = pos + rerank_batch_cap
    trigger = ordered[pos][0] + 4
    if stop <= len(ordered):
        trigger = min(trigger, ordered[stop - 1][0])
    start = max(trigger, rerank_free)
    batch = [row for row in ordered[pos:stop] if row[0] <= start]
    pos += len(batch)
    rerank_free = start + 2 + .25 * sum(d for _, _, d in batch)
    for _, ident, docs in batch:
        kept = min(docs, top_m_keep)
        read = max(prefill_free, rerank_free)
        prefill_free = read + kept * prefill_ms_per_doc
        records[ident].extend([start, rerank_free, read, prefill_free, kept])
return [records[ident] for ident, _, _ in requests]`,
      },
    ],
  },
})

export const lessonsW = [w01, w02, w03, w04]
