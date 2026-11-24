import { defineUnit } from './authoring.ts'

export const ad01 = defineUnit({
  id: 'AD01',
  prerequisites: ['D01', 'I01'],
  title: ['分片数据湖字节偏移索引与读放大合并', 'Shard-indexed data lakes and byte-range read coalescing'],
  objective: [
    '用有序紧凑字节索引以对数复杂度定位分片样本，并将邻近字节跨度合并成连续对象存储范围读取以降低 IOPS 开销。',
    'Index compact packed shards via binary search on byte offsets and coalesce nearby reads to eliminate tiny object IOPS bottlenecks.',
  ],
  summary: [
    '把数千万张零散图片和多模态文本直接丢进文件系统或对象桶会把元数据节点拖垮。打包成大体积分片配合紧凑偏移索引与范围读合并，才能喂饱千卡训练流水线。',
    'Storing millions of tiny samples as standalone objects overwhelms metadata servers. Packing shards with a compact offset index and range-read coalescing keeps thousand-GPU loaders IO-bound efficient.',
  ],
  diagram: `\`\`\`text
sample_id --bisect_left--> [shard_id, offset, len]
                                 |
   gap <= max_gap_bytes --> coalesce into single Range GET [start, span_bytes]
\`\`\``,
  paragraphs: [
    [
      '在百卡或千卡集群上训练视觉语言或视频基座模型时，数据加载管线最常遭遇的隐形瓶颈不是显卡算力不够，而是海量小文件引起的元数据风暴。当一亿条三十二千字节（32 KiB）图文样本分别存作独立小文件时，每个训练轮次都会发出上亿次独立的目录寻址、权限校验与连接握手请求，对象存储的每秒请求数（QPS）早早触顶，大量高性能显卡只能把百分之四十以上的时间耗在原地等数据回传。',
      'Across multi-hundred-GPU pretraining runs of multimodal and video foundation models, the dominant IO bottleneck is rarely sequential bandwidth; it is metadata request saturation from millions of tiny files. Storing one hundred million 32 KiB image-text pairs as separate objects fires hundreds of millions of lookup, open, and TLS round trips per epoch, pinning remote storage control planes while expensive GPUs idle awaiting batches.',
    ],
    [
      '分布式训练数据湖通过分片归档（Shard-Indexed Tar / MDS）从根本上消除了百万文件寻址。数据写入前按数百兆或一吉字节为单位顺序装订成少数连续大分片文件，同时在尾部或旁路生成一张轻巧的定长有序索引表，记录每条全局样本编号所在的分片序号、精确起始字节偏移与字节长度。读取阶段先对索引表执行二分查找，获得物理字节区间后并不立刻一条发一次 HTTP Range 请求，而是把同分片上距离不超过合并间隔门限（max_gap_bytes）的邻近请求连同中间小间隙一并合并成一次大跨度顺序读取，大幅削减网络往返数，同时严格监控略微上升的读放大比值。',
      'High-throughput training data lakes eliminate tiny-object metadata thrashing through shard indexing. Data ingestion packs thousands of variable-size records into continuous gigabyte-scale tar or MDS shards accompanied by a compact sorted index table tracking [sample_id, shard_id, byte_offset, byte_len]. During loading, workers locate sample coordinates via O(log N) binary search, sort spans per shard, and coalesce adjacent reads whose inter-span gap sits at or below max_gap_bytes into a single sequential Range GET—dramatically lowering request counts while capping read amplification overhead.',
    ],
    [
      '设一份包含两百万条样本的分片全局索引每项占十六字节，整张表驻留主机内存只需三十二兆字节；若是一百万（1048576）条索引项则正好只占十六兆字节（16 MiB），随随便便即可全量加载进各节点高速页缓存并支撑微秒级二分查表。当某批次同时命中同一分片上的 [1000, 1200] 与 [1300, 1500] 两个片段、中间间隔一百字节且合并门限为一百二十八字节时，读取器合并发出一笔 [1000, 500] 的单次请求：真实有效载荷为四百字节、实际抓取五百字节，读放大比仅为一点二五，却少跑了一趟耗时的对象网关往返延迟。',
      'Consider a compact shard index of 1,048,576 (2^20) records storing 16 bytes per entry (uint32 shard_id, uint64 offset, uint32 length): total RAM stays cleanly at 16 MiB, small enough to pin permanently in host cache for microsecond binary lookup. Suppose one microbatch requests ranges [offset 1000, len 200] and [offset 1300, len 200] inside shard 3 with a gap of 100 bytes under max_gap_bytes 128: coalescing folds both into one contiguous request [shard 3, start 1000, span 500], delivering a read amplification ratio of 500 / 400 = 1.25 while cutting network round-trips in half.',
    ],
    [
      '开始编写二分查询和区间合并前，先手工核算百万条十六字节分片索引表需要多少主存空间。同时检查两个易错边角条件：如果待合并列表中包含重叠片段（后一段起始位置小于前一段结束位置），合并时跨度终点必须取两者结束位置的最大值而不能简单叠加；而且缺失样本号查询时不应抛出索引越界异常，而是规范返回空值占位。',
      'First compute total host memory needed for 1,048,576 compact 16-byte shard index entries. Next inspect two coding boundary conditions: when spans within the same shard overlap rather than leave a gap, the merged end must use max(cur_end, next_end) cleanly; and when a requested sample ID is absent from the sorted index table, binary search must return None rather than matching an adjacent neighbor record.',
    ],
    [
      '分片顺序装袋结合内存中定长二分索引表，把数千万次小文件寻址收缩为极少数高速顺序定位。',
      'Packing training samples into indexed shards trades tiny random metadata calls for fast binary search in host memory.',
    ],
    [
      '按照受控间隙上限合并同分片内的字节区间读取，可用微小的额外带宽读放大换取对象请求数数量级下降。',
      'Coalescing nearby shard spans within a bounded gap cap trades minor read amplification for orders-of-magnitude fewer object requests.',
    ],
  ],
  terms: [
    [
      'shard-indexed-tar',
      ['分片归档字节索引', 'Shard-indexed archive storage'],
      [
        '将大量训练小样本顺序打入少数大容量连续分片文件，并以紧凑偏移索引表实现定长二分定位。',
        'Packing numerous tiny samples into contiguous shard files indexed by a compact sorted [sample_id, shard, offset, len] table.',
      ],
      [
        '档案馆把成箱零散野外勘测手稿装订进带连续页码的精装合订本，仅用一页薄薄总目录卡就精准定位任意页码。',
        'Binding boxes of loose survey slips into numbered hardcover volumes navigated from a single thin catalog index card.',
      ],
    ],
    [
      'range-read-coalescing',
      ['区间读取合并与读放大', 'Range-read coalescing'],
      [
        '把同分片中彼此间隔小于阈值的小范围请求拼合成单次大块顺序读取以换取更少 IOPS 往返开销。',
        'Merging nearby byte-range GETs on a shard separated by small gaps into one contiguous read to slash request round-trips.',
      ],
      [
        '档案库取件员推车路过书架时把相隔不到两格的两份卷宗连带中间空盒一并抱出，省得来回多跑一趟电梯。',
        'An archivist pulling one continuous shelf span covering adjacent call numbers in a single cart trip instead of repeating elevator walks.',
      ],
    ],
  ],
  activity: {
    title: ['计算百万样本紧凑字节索引表的内存体积', 'Estimate memory size of a 1M-entry shard offset index'],
    prompt: [
      '分片索引表包含 1,048,576 (2^20) 条训练样本记录，每条记录定长编码为 16 字节（shard_id + offset + length + sample_id 哈希校验）。整张索引表常驻主机内存需要多少字节？',
      'A shard index stores 1,048,576 (2^20) sample entries at 16 bytes each. How many bytes of host RAM hold the full index table?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 16777216,
      canonicalDisplay: '16 MiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['用索引条目总数量 1,048,576 乘以每条占用的 16 字节。', 'Multiply 1,048,576 records by 16 bytes per index entry.'],
      ['注意 1,048,576 正好等于 1 Mi（1024 × 1024）。', 'Note that 1,048,576 equals exact 1024 * 1024 (1 Mi).'],
      ['1 Mi × 16 字节 = 16 MiB（16,777,216 字节）。', '1 Mi * 16 bytes yields 16 MiB (16,777,216 bytes).'],
      ['结果在内存缓存里只占微不足道的 16 MiB。', 'Enter 16 MiB or 16777216 bytes.'],
    ],
  },
  code: {
    key: 'ad01-shard-datalake-v1',
    dataSource: 'simulated',
    imports: 'from bisect import bisect_left',
    title: ['实现二分样本索引查找与顺序读合并', 'Implement binary shard lookup and range coalescing'],
    prompt: [
      '完成有序字节偏移表的二分样本查寻与同分片邻近字节区间合并函数，精确返回范围与读放大比值。',
      'Complete bisect-based shard coordinate lookup and shard-local byte-range coalescing with read amplification reporting.',
    ],
    hints: [
      [
        '提取排序键列表配合 bisect_left 执行 O(log N) 查找；命中后核对 offsets_table[idx][0] == target_id 才返回 [shard, offset, length]，否则返回 None。',
        'Run bisect_left against extracted sample IDs and verify exact key equality before returning [shard, offset, length] or None.',
      ],
      [
        '合并区间时按 (shard_id, offset) 排序，若 shard_id 相同且 next_offset <= cur_end + max_gap_bytes，就把合并结束点扩为 max(cur_end, next_offset + next_len)。',
        'Sort spans by (shard_id, offset); merge consecutive entries on matching shard_id whenever next_offset <= cur_end + max_gap_bytes.',
      ],
      [
        '读放大比值等于合并后所有范围读取总字节除以原始各请求有用载荷字节和；空输入返回 [[], 1.0]。',
        'Compute read_amp_ratio as total fetched range bytes divided by raw payload sum; return [[], 1.0] on empty input.',
      ],
      [
        `# 合并同分片内小于间隙阈值的区间并算读放大
merged = []
for sh, off, ln in sorted(spans, key=lambda x: (x[0], x[1])):
    if merged and merged[-1][0] == sh and off <= merged[-1][2] + max_gap_bytes:
        merged[-1][2] = max(merged[-1][2], off + ln)
    else:
        merged.append([sh, off, off + ln])`,
        `# Coalesce adjacent same-shard spans and track merged ends
merged = []
for sh, off, ln in sorted(spans, key=lambda x: (x[0], x[1])):
    if merged and merged[-1][0] == sh and off <= merged[-1][2] + max_gap_bytes:
        merged[-1][2] = max(merged[-1][2], off + ln)
    else:
        merged.append([sh, off, off + ln])`,
      ],
    ],
    steps: [
      {
        signature: 'lookup_shard_offsets(offsets_table, target_sample_ids)',
        input: [
          'offsets_table 为按 sample_id 升序排列的 [sample_id, shard_id, byte_offset, byte_len] 列表；target_sample_ids 为整数列表。',
          'offsets_table is sorted ascending by sample_id ([sample_id, shard_id, byte_offset, byte_len]); target_sample_ids is an int list.',
        ],
        edge: [
          '查无此 ID 时对应位置输出 None（不能回退错误邻项），保持 target_sample_ids 查询顺序返回结果。',
          'Return None at missing ID slots rather than falling back to adjacent indices, preserving query order.',
        ],
        guide: [
          '从 offsets_table 提取有序 keys 列表，使用 bisect_left 查找位置后比对 ID 返回 [shard_id, offset, len] 或 None。',
          'Extract sorted keys list, apply bisect_left, verify offsets_table[idx][0] == tid, and emit [shard_id, offset, len] or None.',
        ],
        implementation: `keys = [row[0] for row in offsets_table]
out = []
for tid in target_sample_ids:
    pos = bisect_left(keys, tid)
    if pos < len(offsets_table) and offsets_table[pos][0] == tid:
        _, sh, off, ln = offsets_table[pos]
        out.append([sh, off, ln])
    else:
        out.append(None)
return out`,
      },
      {
        signature: 'coalesce_range_reads(spans, max_gap_bytes)',
        input: [
          'spans 为 [shard_id, byte_offset, byte_len] 列表；max_gap_bytes 为非负允许并读间隙字节。',
          'spans is a list of [shard_id, byte_offset, byte_len]; max_gap_bytes is maximum bridgeable gap.',
        ],
        edge: [
          '空列表返回 [[], 1.0]；同一分片上存在重叠片段时合并后总长按并集端点计算，useful_bytes <= 0 时读放大取 1.0。',
          'Return [[], 1.0] on empty input; handle overlapping same-shard spans via max end without double-counting.',
        ],
        guide: [
          '先按 (shard_id, byte_offset) 排序并追踪 [sh, start, end]，最后转成 [[sh, start, end - start], ...] 与读放大浮点比值。',
          'Sort by (shard_id, offset), fold intervals into [sh, start, end], convert to span lengths, and return [merged, ratio].',
        ],
        implementation: `if not spans:
    return [[], 1.0]
useful = sum(int(s[2]) for s in spans)
ordered = sorted(spans, key=lambda item: (item[0], item[1], item[2]))
merged_ends = []
for sh, off, ln in ordered:
    end = off + ln
    if merged_ends and merged_ends[-1][0] == sh and off <= merged_ends[-1][2] + max(0, int(max_gap_bytes)):
        if end > merged_ends[-1][2]:
            merged_ends[-1][2] = end
    else:
        merged_ends.append([sh, off, end])
merged = [[sh, st, en - st] for sh, st, en in merged_ends]
fetched = sum(item[2] for item in merged)
amp = float(fetched) / float(useful) if useful > 0 else 1.0
return [merged, round(amp, 6)]`,
      },
    ],
  },
})

export const ad02 = defineUnit({
  id: 'AD02',
  prerequisites: ['AD01', 'Y04'],
  title: ['跨 Rank 确定性断点续训数据采样器', 'Cross-rank deterministic resume data sampler'],
  objective: [
    '借助基于校验和的稳定轮次置换与四进程全局最小游标同步（all_reduce MIN），实现中断重启后全集群样本流无重无漏。',
    'Combine hash-deterministic epoch shuffles with 4-rank Gloo minimum-cursor synchronization so crash restarts stream remaining data with zero repeats or skips.',
  ],
  summary: [
    '大规模训练遇到硬件抢占中断重启后，如果只按近似步数估算数据游标或者忘记对齐各卡落盘进度，续训时极易造成部分样本被重复喂给梯度或永久遗漏。通过跨卡最小安全游标回滚与确定性索引切片，恢复后的集群流能逐样本精准吻合完整轮次。',
    'Naive checkpoint restarts skip or duplicate training examples when distributed workers commit asynchronously. Synchronizing the minimum safe cursor across 4 Gloo ranks over a deterministic shuffle guarantees zero gaps and zero overlaps.',
  ],
  diagram: `\`\`\`text
epoch permutation P = deterministic_shuffle(dataset_ids, seed, epoch)
   |
crash rollback: ranks hold [4, 5, 4, 6] steps done
   |-- dist.all_reduce(min) --> safe_step = 4 (global offset = 4 * world = 16)
   +-- each rank r emits P[16 + r :: 4] --> Phase1[0:16] U Phase2[all ranks] == P
\`\`\``,
  paragraphs: [
    [
      '长周期基座模型预训练平均每隔几小时就会遭遇节点坏块、网络闪断或弹性作业抢占，被迫退回上一份保存好的检查点重新起飞。如果在数据采样器设计上只靠简单的伪随机种子随手打乱顺序而不在重启时精准记下读取流游标，更甚至在各张加速卡本地仅记自己消化到了第几步，重起后各卡的样本分发就会出现致命分裂：有些数据被两批工人反复过拟合，另一些则被直接跨过去永远学不到，整轮次损失曲线也会在中段出现莫名跳变。',
      'Multi-week foundation runs restart frequently after hardware faults, network drops, or cluster preemptions. If data loaders reseed stochastically without preserving exact shuffle provenance or restart using misaligned local step counters across ranks, resumed epochs either duplicate earlier samples across workers—injecting biased gradient updates—or skip batches entirely, causing unexplained loss spikes at every resume boundary.',
    ],
    [
      '要做到任何时刻断点重开均无重无漏，需要两把锁紧扣协同。第一把锁是纯确定性轮次置换（Deterministic Epoch Permutation）：给定数据集编号清单、全局随机数种子与轮次编号，对每条编号做稳定的加密摘要排序，只要种子和轮次相同，哪怕断电重换物理机重启、各进程环境差异再大，重排出的全局样本序列在所有节点眼里都一字不差。第二把锁是跨 Rank 游标对齐：由于故障瞬间各张卡异步进度可能停在四、五、六等参差不齐的位置，重启握手的头件事就是调用四进程 Gloo 的全归约最小值（dist.all_reduce MIN）找出全组共同落地的安全已完成步数，并按 world_size 跨步切出各卡剩余子流。',
      'Guaranteed zero-gap, zero-duplicate resume rests on two mechanisms working together. First, a deterministic epoch shuffle sorts sample IDs by stable SHA-256 digest keys derived from (seed, epoch, sample_id), producing an identical global permutation independent of Python hash randomization or host count. Second, during restart across ranks whose pre-crash buffers stalled at slightly uneven step counts, workers execute dist.all_reduce(..., op=dist.ReduceOp.MIN) on committed steps so the cluster rolls cleanly back to the highest safe global offset divisible by world_size, then strides tail samples modulo rank.',
    ],
    [
      '举一个四十条样本交由四张卡并发消化的实操例子：第一轮洗牌生成了四十个唯一序号，断电重开前四张卡各自上报最后确认完成的微步数为 [4, 5, 4, 6]。通过跨进程最小归约算出安全对齐步数为四，也就是全集群前十六条样本 [0..16) 确定已经稳定消化并进入参数权重，从索引十六开始直到末尾的二十四条样本尚待消化。重连之后零号卡认领索引 [16, 20, 24, 28, 32, 36]，一号卡认领 [17, 21, ...]，以此类推。把故障前消费的十六条和恢复后四张卡吐出的全部子流合在一起，刚好严丝合缝铺满原本四十条样本，不多一条也不少一条。',
      'Walk through forty samples split across four GPUs: before a fault interrupts training, ranks report committed step progress of [4, 5, 4, 6]. Global MIN reduction locks the aligned checkpoint step to 4, establishing that exact samples [0..16) in the deterministic permutation are safely committed in optimizer state. Upon resume, rank 0 reads slice [16 + 0 :: 4], rank 1 reads [16 + 1 :: 4], rank 2 reads [16 + 2 :: 4], and rank 3 reads [16 + 3 :: 4]. Merging pre-crash samples [0..16) with the four resumed rank streams reconstructs all 40 unique permutation elements in exact membership with zero repeats or skips.',
    ],
    [
      '编码之前先核对两项分布式的微秒级隐患：第一，在跨进程归约同步前要把局部整步数转成至少六十四位整数张量（torch.long），防止大规模训练步数越过三十二位边界造成符号溢出或精度失真；第二，切记不能用 Python 内置的随机运行态 hash() 来生成置换键，因为每次新建子进程环境变量 PYTHONHASHSEED 都不一致，必须使用 hashlib.sha256 才会让四个独立容器进程排出分毫不差的同一序列。',
      'Before coding, double check two distributed invariants: first, pass committed local steps to dist.all_reduce inside an explicit torch.long tensor with op=dist.ReduceOp.MIN so all ranks converge on the exact global cursor without integer truncation; second, never sort using Python built-in hash(), whose random per-process salt breaks consistency across worker processes—always compute hashlib.sha256 digests cleanly.',
    ],
    [
      '确定性摘要轮次排列确保跨进程独立恢复重现一字不差的全局样本序列。',
      'SHA-256 keyed deterministic epoch permutations guarantee identical global sample orders across restarted worker processes.',
    ],
    [
      '借由跨 Rank 最小步数全归约对齐断点偏移并用跨步切片分发尾流，全面消除断点漏采样或重复样本。',
      'Minimum all-reduce cursor alignment paired with rank-strided slicing delivers zero-gap, zero-duplicate checkpoint recovery.',
    ],
  ],
  terms: [
    [
      'deterministic-resume-sampler',
      ['确定性断点续训采样器', 'Deterministic resume data sampler'],
      [
        '依靠跨进程一致的轮次置换规则与全局游标定位，使作业崩溃重启后的剩余样本分布精确延续先前状态。',
        'A distributed sampler combining reproducible epoch ordering and exact cursor tracking so restarted jobs never drop or repeat data.',
      ],
      [
        '同步接力赛的计分长卷为每段交接标明精确米数路标，即使暴雨中断重赛也能回到原定刻度线接着完成剩余路段。',
        'Marking exact milestone distances on a relay ledger so interrupted runners resume exact leg boundaries with zero skipped or repeated segments.',
      ],
    ],
    [
      'distributed-cursor-rollback',
      ['分布式最小游标回滚', 'Distributed min-cursor rollback'],
      [
        '多卡故障重启时经由全归约最小值统一退回所有工作节点共同已落实的安全步号，防止落后节点漏算数据。',
        'Reducing local committed progress via ReduceOp.MIN across ranks on restart so trailing workers never permanently lose buffered batches.',
      ],
      [
        '四支测绘小队遇突发停电撤离时，全队统一按进展最慢那队插下的基准木桩坐标重新出发补齐测区，确保不漏测一块地皮。',
        'Rolling all four survey crews back to the earliest verified benchmark stake after an outage so zero plots remain unmeasured.',
      ],
    ],
  ],
  activity: {
    title: ['验证崩溃重开时使用跨卡最小游标的原由', 'Identify why distributed resume reduces cursors with MIN'],
    prompt: [
      '四卡集群因单机故障强行中断，重启握手时各卡局部完成的步数分别为 [100, 102, 100, 101]。为什么必须对四卡局部计数执行 ReduceOp.MIN 对齐全局断点游标？',
      'Four ranks report local step progress [100, 102, 100, 101] when restarting after a crash. Why must recovery reduce those counters with ReduceOp.MIN?',
    ],
    quiz: {
      correctOptionId: 'safe_min',
      options: [
        {
          id: 'safe_min',
          label: {
            zh: '保证所有卡已落实最新优化器检查点的最大共同安全境界，绝不永久跳过落后节点尚未消化完成的批次',
            en: 'Snap all workers back to the furthest checkpointed boundary safely committed across all ranks so zero batches are lost',
          },
        },
        {
          id: 'max_cursor',
          label: {
            zh: '应改用 ReduceOp.MAX 取最高卡步数作为起点，这样能够尽量跳过已经落后的慢机器样本',
            en: 'ReduceOp.MAX should be used instead to jump ahead to the fastest rank and discard trailing work',
          },
        },
        {
          id: 'avg_cursor',
          label: {
            zh: '取四卡整数平均值并在重启后打乱重读前面全部数据一轮以抵消偏差',
            en: 'Take the rounded average cursor and reshuffle earlier data to cancel any drift',
          },
        },
      ],
    },
    hints: [
      ['分析若选 102（MAX）时会发生什么：进度还停在 100 的卡 0 与卡 2 在 100、101 步上的样本会直接没人算。', 'Check what happens if resuming at MAX (102): samples at steps 100 and 101 assigned to trailing ranks vanish permanently.'],
      ['同步训练一步步提交的权重只包含所有卡都完整参与归约通过的步数。', 'Cluster checkpoints capture gradients finalized across all ranks up to the common committed frontier.'],
      ['退回到 MIN(100) 虽然少数超前预取流微重放了半拍数据，却能让全组重新在统一起跑线保持零漏样。', 'Snapping to MIN guarantees every sample beyond the verified frontier runs cleanly without gaps.'],
      ['选出通过对齐到最安全公共基线防止数据漏采样的选项。', 'Choose the option emphasizing collective safety against silently skipped batches.'],
    ],
  },
  code: {
    key: 'ad02-deterministic-sampler-v1',
    dataSource: 'simulated',
    profile: 'distributed-gloo',
    imports: 'import hashlib\nimport torch\nimport torch.distributed as dist',
    title: ['实现跨进程确定性置换切片与四卡最小游标续训', 'Implement SHA-256 deterministic slice and 4-rank Gloo resume'],
    prompt: [
      '实现跨进程稳定轮次洗牌切片与四进程 Gloo 全归约同步恢复流函数，通过合并集合校验无重无漏。',
      'Implement stable hash-shuffled rank slicing and 4-rank Gloo minimum-cursor resumption verified for exact set coverage.',
    ],
    hints: [
      [
        '用 hashlib.sha256(f"{seed}:{epoch}:{idx}:{sid}".encode()).hexdigest() 作为排序键即可跨进程产生完全一样的全局排列。',
        'Sort dataset indices using hashlib.sha256(f"{seed}:{epoch}:{idx}:{sid}".encode()).hexdigest() for cross-process consistency.',
      ],
      [
        '全局消费偏移为 consumed_per_rank * world_size；剩余切片再按 [global_offset + rank :: world_size] 步进抽样分配给当前 rank。',
        'Advance global_offset = consumed_per_rank * world_size and slice remaining shuffled IDs using [global_offset + rank :: world_size].',
      ],
      [
        '分布式恢复阶段先把本机已落盘步数转成六十四位整型张量再做全局最小归约，使所有卡齐步对齐到共同安全界线。',
        'Convert local committed steps to a 64-bit integer tensor and globally MIN-reduce to snap all ranks onto a shared safe cursor.',
      ],
      [
        `# 四卡 MIN 游标同步后按 rank 切分余流
cur = torch.tensor([int(local_done_steps)], dtype=torch.long)
dist.all_reduce(cur, op=dist.ReduceOp.MIN)
world = dist.get_world_size()
rank = dist.get_rank()
global_offset = int(cur.item()) * world
return [global_offset, list(shuffled_ids[global_offset + rank :: world])]`,
        `# Synchronize safe cursor across 4 ranks via MIN before slicing tail
cur = torch.tensor([int(local_done_steps)], dtype=torch.long)
dist.all_reduce(cur, op=dist.ReduceOp.MIN)
world = dist.get_world_size()
rank = dist.get_rank()
global_offset = int(cur.item()) * world
return [global_offset, list(shuffled_ids[global_offset + rank :: world])]`,
      ],
    ],
    steps: [
      {
        signature: 'slice_deterministic_epoch(dataset_ids, seed, epoch, world_size, rank, consumed_per_rank)',
        input: [
          'dataset_ids 为样本 ID 列表，seed/epoch/world_size/rank/consumed_per_rank 为非负整数参数。',
          'dataset_ids is a sample ID list; seed, epoch, world_size, rank, and consumed_per_rank are non-negative integers.',
        ],
        edge: [
          '使用 SHA-256 对每条元素计算稳定排序键（包含原下标消歧重复值），再从 consumed_per_rank * world_size + rank 按 world_size 步进切片。',
          'Sort deterministically using SHA-256 keys (never Python hash()) and slice from consumed_per_rank * world_size + rank by world_size.',
        ],
        guide: [
          '返回当前 rank 在断点之后应消费的剩余有序样本 ID 列表。',
          'Return the remaining ordered list of sample IDs assigned to this rank after the committed checkpoint offset.',
        ],
        implementation: `keyed = sorted(
    enumerate(dataset_ids),
    key=lambda pair: hashlib.sha256(f"{seed}:{epoch}:{pair[0]}:{pair[1]}".encode("utf-8")).hexdigest(),
)
perm = [sid for _, sid in keyed]
start = max(0, int(consumed_per_rank)) * int(world_size)
return perm[start + int(rank) :: int(world_size)]`,
      },
      {
        signature: 'sync_resume_epoch_stream(shuffled_ids, local_done_steps)',
        input: [
          'shuffled_ids 为预先确定的全局轮次排列列表；local_done_steps 为当前 rank 本机最后落盘步数整数。',
          'shuffled_ids is the global epoch permutation list; local_done_steps is this rank local committed step counter.',
        ],
        edge: [
          '必须通过 dist.all_reduce(..., op=dist.ReduceOp.MIN) 求得全网安全最小步数；返回 [global_offset, tail_ids]。',
          'Call dist.all_reduce(..., op=dist.ReduceOp.MIN) across 4 ranks to compute safe global_offset = min_step * world_size.',
        ],
        guide: [
          '对单元素 torch.long 张量执行全归约取最小，计算 global_offset = min_step * world，并返回 [global_offset, shuffled_ids[global_offset + rank :: world]]。',
          'All-reduce a torch.long step tensor with ReduceOp.MIN, compute global_offset, and return [global_offset, tail_slice].',
        ],
        implementation: `cur = torch.tensor([int(local_done_steps)], dtype=torch.long)
dist.all_reduce(cur, op=dist.ReduceOp.MIN)
world = dist.get_world_size()
rank = dist.get_rank()
global_offset = int(cur.item()) * world
return [global_offset, list(shuffled_ids[global_offset + rank :: world])]`,
      },
    ],
  },
})

export const ad03 = defineUnit({
  id: 'AD03',
  prerequisites: ['AD01', 'Y04'],
  widget: 'storage-pipeline',
  title: ['三级异步检查点落盘（HBM -> RAM -> NVMe -> Object）', 'Three-tier asynchronous checkpointing and backpressure gating'],
  objective: [
    '分离高速设备内存快照与慢速远程持久层后台排空流水，定量计算锁页内存池不足引发的训练背压停顿。',
    'Decouple fast GPU-to-pinned-RAM snapshots from background NVMe/object drains and quantify GPU stalls under pinned buffer backpressure.',
  ],
  summary: [
    '每次保存百吉字节模型与优化器检查点若让显卡原地傻等到远端对象存储传完，集群有效产出率会腰斩。三级异步落盘把前端快照压缩到一两秒，仅在锁页池未能及时排空时才施加受控背压门控。',
    'Blocking GPUs while writing hundred-gigabyte optimizer states directly to remote object storage slashes cluster goodput. Three-tier async checkpointing bounds GPU stalls to quick PCIe RAM snapshots while monitoring pinned-buffer backpressure.',
  ],
  diagram: `\`\`\`text
GPU HBM --(PCIe D2H snapshot)--> Host Pinned RAM --(NVMe flush)--> Local NVMe --(Object link)--> Durable Store
   |                                    |
   +--> unblocks GPU after snapshot     +--> if pinned RAM full on next trigger -> backpressure GPU stall
\`\`\``,
  paragraphs: [
    [
      '分布式训练集群的真实有效算力产出率（Goodput）不仅取决于通信优化得好不好，更取决于耐错写盘策略有多聪明。对于千亿参数模型的优化器全状态检查点，哪怕切到几十个数据并行副本上，单个工作节点依然要在每一轮落盘周期向外吐出六十四吉字节甚至一百二十八吉字节权重和动量切片。假如由训练进程用同步阻塞写文件方式直接顺着百兆或千兆级别远程网络往对象网关猛冲，每存一回盘所有加速卡就要干瞪眼白等一分钟以上，算力损耗极其惨重。',
      'True cluster training goodput depends heavily on how fault-tolerance checkpoints interact with optimizer steps. Across large models, each host worker still exports 64 GiB to 128 GiB of sharded weights and FP32 optimizer moments on every save interval. Blocking training threads until distant object storage acknowledges a full multi-terabyte snapshot forces thousands of GPUs to idle for over half a minute per save, eating deep into total compute utilization.',
    ],
    [
      '现代训练框架采用三级异步存储级联清晰解绑前后耗时。第一级发生极短同步阻断窗口：GPU 通过高速 PCIe 通道以接近三十吉字节每秒的速率将状态瞬间拷贝进主机固定锁页内存（Pinned RAM），耗时仅约两秒即可立刻恢复显卡上的下一轮前向反向计算；第二级与第三级随即交给独立 CPU I/O 守护线程池后台异步执行——先把锁页缓冲区顺畅倾泻进本机 NVMe 固态硬盘阵列以便释放珍贵的锁页内存槽，再在低优先级通道慢慢推进远程对象库归档。只要在下次触发保存前主存完成释放，GPU 便无须为慢网速再多等一秒。',
      'Modern trainers eliminate remote-link waiting via a three-tier asynchronous pipeline. Tier 1 runs a brief blocking GPU-to-host DMA copy across PCIe into Pinned RAM at tens of gigabytes per second, releasing the GPUs back to training within a couple seconds. Tier 2 asynchronously flushes Pinned RAM to local NVMe arrays to recycle host buffers quickly, while Tier 3 uploads durable copies from NVMe to object storage in the background. Whenever local NVMe drains Pinned RAM before the next checkpoint fires, GPUs never absorb slow wide-area network latency.',
    ],
    [
      '把右侧模拟器的检查点触发间隔与体积调成高压状态便能直观观察失衡征兆：当单卡六十四吉字节、触发间隔两百五十步、对象链路两吉字节每秒时，同步模式单次停顿高达三十四点五秒、有效产出仅八成六；开启三级异步流水后每次只停二点二九秒，有效产出直冲九成九。可是如果把单卡状态升至一百二十八吉字节同时把间隔缩短到一百步、本地落盘仅四吉字节每秒，后台主机缓冲在八十五秒窗口内未能及时腾空，就会被迫施加背压停顿等待前置检查点腾出空间。',
      'Explore that saturation point inside the right-hand simulator: at 64 GiB per rank, 250-step intervals, and 2 GB/s object links, synchronous writes stall GPUs for 34.5 seconds per save, capping goodput around 86 percent, whereas 3-tier async drops GPU pauses to ~2.3 seconds and lifts goodput near 99 percent. Under extreme stress (128 GiB state every 100 steps with slower 4 GB/s NVMe drain), host Pinned RAM stays busy past the trigger boundary and imposes deterministic backpressure stalls until prior slots clear.',
    ],
    [
      '编写模拟器函数前，请先在工作台观测同步阻断模式与三级异步模式下集群有效产出率的剪刀差变化，特别是缩小触发间隔时的曲线走势。接着理顺事件驱动模拟的时间线规则：每份进入的检查点都需要经过两个相继占满主机缓冲的过程（D2H 拷贝与向 NVMe 刷盘），唯有当此前仍在场上的占用槽排空并释放容积后，新到达且会超限的请求才能记录背压等待时间并夺得锁页内存名额。',
      'First test the explorer presets to verify how 3-tier async preserves high cluster goodput as checkpoint frequency increases. Next verify the exact event timeline before coding: each active snapshot occupies pinned host RAM from snapshot start until (start + d2h_time + nvme_flush_time), and when admitting a new checkpoint would exceed pinned_cap_gb, training stalls strictly until the earliest draining slots free enough capacity.',
    ],
    [
      '通过 HBM 至主机锁页内存的极速快照，使计算卡只需支付两三秒延迟即可立即回到训练正轨。',
      'Fast device-to-pinned-RAM snapshots confine GPU training stalls to brief PCIe transfer windows.',
    ],
    [
      '必须在本地主存池与落盘速率之间设定容量防线，超频触发写入时按时间线施加精准背压阻止主机 OOM。',
      'Capacity-bounded pinned buffers apply deterministic backpressure stalls when save intervals outpace background NVMe drain rates.',
    ],
  ],
  terms: [
    [
      'three-tier-async-checkpoint',
      ['三级异步检查点级联', 'Three-tier async checkpointing'],
      [
        '按 HBM 快照入锁页主存、后台冲刷进本地 NVMe 再慢速异步上传对象存储的分层无阻断写盘机制。',
        'Decoupling HBM-to-pinned-RAM snapshots from background NVMe flushing and durable object uploads.',
      ],
      [
        '天文摄影队先用高速转接盒把玻璃底片底稿抢拍进便携胶片匣，望远镜随即转向拍下一天区，暗房卡车在车队行进途慢慢冲洗封装。',
        'An astronomy crew transfers telescope plates to fast film magazines so tracking resumes while darkroom trucks develop and crate prints behind.',
      ],
    ],
    [
      'pinned-ram-backpressure',
      ['锁页缓冲背压门控', 'Pinned-RAM backpressure gating'],
      [
        '当密集保存周期导致前序未刷净检查点填满主存固定区配额时，强制新保存暂停等候释槽以保住主机内存安全。',
        'Throttling new checkpoint captures whenever active un-flushed snapshots exhaust host pinned memory budgets.',
      ],
      [
        '画室湿画晾晒架一旦挂满，画师必须等最早那几幅颜料阴干撤架空出钩位，才能接续画下一幅新布面。',
        'Painters pause starting new canvases once the studio drying rack fills completely until the earliest oil layers cure and vacate hooks.',
      ],
    ],
  ],
  activity: {
    title: ['探索三级异步检查点与频繁触发背压的平衡点', 'Explore 3-tier async ckpt goodput and stress backpressure'],
    prompt: [
      '在右侧模拟器保持 64 GiB、250 步默认参数不变，分别记录“同步阻断上传”与“三级异步流水”一对对比数据，再尝试触发 128 GiB 高频压力预设查看变化。',
      'Compare Blocking sync upload vs 3-tier async pipeline at identical load inside the explorer, then inspect the 128 GiB stress preset.',
    ],
    simulator: {
      widget: 'storage-pipeline',
      goalDescription: {
        zh: '在相同负载参数下采集 sync_ckpt 与 async_3tier 一组对比观测，确认异步三级流水大幅提高有效产出率。',
        en: 'Capture paired sync_ckpt and async_3tier readings confirming 3-tier async boosts cluster training goodput.',
      },
    },
    hints: [
      ['先保留默认参数在 sync_ckpt 模式下确认一次基线读数（产出率约 86%）。', 'Keep default settings under sync_ckpt first to lock in the baseline (~86% goodput).'],
      ['随后切换到“三级异步落盘”预设记录配对点，留意产出率攀升至近 99%。', 'Switch to 3-tier async mode for the paired entry and watch cluster goodput approach 99%.'],
      ['查看下方柱线/折线图在间隔缩小至 100 步时同步与异步方案拉开的巨大落差。', 'Observe on the plot how blocking stalls collapse goodput far more severely at 100-step intervals.'],
      ['点击第三个“高频 128GiB 压力”预设，观察主机锁页峰值与停顿变化。', 'Click the third preset (128 GiB high-freq stress) to observe backpressure effects on GPU stalls.'],
    ],
  },
  code: {
    key: 'ad03-async-3tier-ckpt-v1',
    dataSource: 'simulated',
    title: ['实现三级异步耗时建模与背压队列模拟', 'Implement 3-tier drain sizing and pinned-RAM backpressure simulation'],
    prompt: [
      '编写单个检查点各层级流转耗时建模与多轮触发时序下的锁页内存背压排队模拟器。',
      'Implement per-tier drain latency calculation and chronological pinned-RAM backpressure queue simulation across trigger times.',
    ],
    hints: [
      [
        '单次规划分别用 ckpt_gb 除以对应层级吞吐率算得 snapshot_sec、nvme_sec、object_sec；若 ckpt_gb 超出 pinned_budget_gb 则无法无阻挂起，blocking_sec 等同全阻断。',
        'Compute d2h, nvme, and object durations from ckpt_gb / bandwidth; if ckpt_gb > pinned_budget_gb, GPU cannot buffer asynchronously.',
      ],
      [
        '多轮时间线模拟维护活跃槽列表 [release_time, size_gb]；每到达新触发时刻 t 先清理已经排完（release_time <= t）的旧槽。',
        'Maintain active slots [release_time, size_gb]; at trigger t, retire finished slots with release_time <= t before admission checks.',
      ],
      [
        '若单份大于容量上限 pinned_cap_gb 抛出或无法容纳（假定输入单份不超过上限或全阻退，按循环弹出最早释槽叠加 wait），直到可用空间够容纳后再插入并记录释放时刻 start + d2h + nvme。',
        'While active bytes + ckpt_gb > pinned_cap_gb, advance current_start to earliest release_time, retire it, and add stall delay.',
      ],
      [
        `# 按触发时间模拟锁页释放与背压累计停顿
active, stall_total = [], 0.0
for t in trigger_times:
    now, active = float(t), sorted([s for s in active if s[0] > t])
    while active and sum(s[1] for s in active) + ckpt_gb > pinned_cap_gb:
        rel, _ = active.pop(0)
        stall_total += max(0.0, rel - now); now = max(now, rel)`,
        `# Chronological pinned-RAM queue retirement and stall tracking
active, stall_total = [], 0.0
for t in trigger_times:
    now, active = float(t), sorted([s for s in active if s[0] > t])
    while active and sum(s[1] for s in active) + ckpt_gb > pinned_cap_gb:
        rel, _ = active.pop(0)
        stall_total += max(0.0, rel - now); now = max(now, rel)`,
      ],
    ],
    steps: [
      {
        signature: 'plan_async_ckpt_pipeline(ckpt_gb, d2h_gbps, nvme_gbps, obj_gbps, ckpt_interval_sec, pinned_budget_gb)',
        input: [
          '检查点大小(GB)、三段读写速度(GB/s)、保存间隔(秒)及主机锁页区上限(GB)。',
          'Checkpoint size (GB), 3 tier bandwidths (GB/s), interval (s), and host pinned RAM limit (GB).',
        ],
        edge: [
          '当单次检查点 > pinned_budget_gb 时无缓冲可用，GPU 阻断等于 d2h + nvme；否则 GPU 阻断等于 d2h + max(0, d2h + nvme - ckpt_interval_sec)，均保留四位小数。',
          'When ckpt_gb > pinned_budget_gb fallback blocking equals d2h + nvme; else GPU stall = d2h + max(0.0, d2h + nvme - interval).',
        ],
        guide: [
          '返回 [gpu_stall_sec, total_durable_sec, fits_pinned_ram]。',
          'Return [round(gpu_stall_sec, 4), round(total_durable_sec, 4), ckpt_gb <= pinned_budget_gb].',
        ],
        implementation: `d2h = float(ckpt_gb) / float(d2h_gbps)
nvme = float(ckpt_gb) / float(nvme_gbps)
obj = float(ckpt_gb) / float(obj_gbps)
total_durable = d2h + nvme + obj
fits = float(ckpt_gb) <= float(pinned_budget_gb)
if not fits:
    gpu_stall = d2h + nvme
else:
    backpressure = max(0.0, (d2h + nvme) - float(ckpt_interval_sec))
    gpu_stall = d2h + backpressure
return [round(gpu_stall, 4), round(total_durable, 4), fits]`,
      },
      {
        signature: 'simulate_ckpt_triggers(trigger_times, ckpt_gb, d2h_gbps, nvme_gbps, pinned_cap_gb)',
        input: [
          '非降序触发时刻列表 trigger_times、检查点体积 ckpt_gb、d2h 与 nvme 吞吐率及主机锁页容量上限。',
          'Non-decreasing arrival timestamps trigger_times, checkpoint GB, d2h/nvme rates, and pinned_cap_gb.',
        ],
        edge: [
          '空列表返回 [0.0, 0.0, 0]；单份超容时退回空栈后强制同步完成并计入全停顿 d2h+nvme；其余每轮先把 d2h 算作必停快照时长加上排队等槽背压时长。',
          'Return [0.0, 0.0, 0] if empty; each admitted checkpoint adds backpressure wait + d2h snapshot stall, freeing at start + d2h + nvme.',
        ],
        guide: [
          '遍历到达时刻更新排队背压，累加 GPU 停顿（backpressure + d2h），追踪最大主存占用并返回 [total_gpu_stall_sec, max_pinned_used_gb, len(trigger_times)]。',
          'Process arrivals with release retirement and min-heap/sorted eviction; return [round(total_stall, 4), round(max_used, 4), count].',
        ],
        implementation: `if not trigger_times:
    return [0.0, 0.0, 0]
d2h = float(ckpt_gb) / float(d2h_gbps)
nvme = float(ckpt_gb) / float(nvme_gbps)
size = float(ckpt_gb)
cap = float(pinned_cap_gb)
active = []
gpu_stall = 0.0
max_used = 0.0
for t in trigger_times:
    now = float(t)
    active = [s for s in active if s[0] > now]
    if size > cap:
        if active:
            wait_until = max(s[0] for s in active)
            if wait_until > now:
                gpu_stall += wait_until - now
            active = []
        gpu_stall += d2h + nvme
        max_used = max(max_used, cap)
        continue
    while active and sum(s[1] for s in active) + size > cap:
        active.sort(key=lambda s: s[0])
        rel, _ = active.pop(0)
        if rel > now:
            gpu_stall += rel - now
            now = rel
    gpu_stall += d2h
    active.append([now + d2h + nvme, size])
    used = sum(s[1] for s in active)
    if used > max_used:
        max_used = used
return [round(gpu_stall, 4), round(max_used, 4), len(trigger_times)]`,
      },
    ],
  },
})

export const ad04 = defineUnit({
  id: 'AD04',
  prerequisites: ['AD03', 'E02'],
  title: ['分布式分层 KV Cache 卸载与频次带宽受限淘汰', 'Distributed tiered KV cache offload and frequency-bounded eviction'],
  objective: [
    '多线程构建带父链内容哈希键并按命中频次与写入带宽预算准入冷层卸载，在有限驱逐配额下执行冷块淘汰。',
    'Compute content-chained KV block hashes in parallel workers, apply frequency-and-bandwidth admission, and evict cold tiers within I/O caps.',
  ],
  summary: [
    '多轮智能体会话里大量高频系统提示与共用知识库前缀会在显存淘汰后反复出现。分层 KV 卸载通过内容哈希索引复捞历史页，用频次门槛与带宽配额拦住一次性垃圾写入并维持冷池健康周转。',
    'Agentic workloads repeatedly re-reference system prompts and shared corpora after GPU cache eviction. Tiered KV offloading keys blocks by chained content hashes, filtering one-shot traffic behind frequency and bandwidth admission gates.',
  ],
  diagram: `\`\`\`text
prefix_tokens --> chained SHA256(parent_hash || block_tokens) --> block_key
    |
    +-- hits < min_hits         --> reject (avoid NVMe wear)
    +-- spend + size > io_cap   --> reject (bandwidth-capped)
    +-- admitted                --> write to tiered cache, evict cold LRU <= evict_budget
\`\`\``,
  paragraphs: [
    [
      '在长对话推理和代码智能体场景中，成千上万个用户会话往往共享同一段系统提示词、相同的函数工具说明书或固定的仓储检索正文。单卡显存容量昂贵有限，当一批活跃连接占满页池后，较长时间未说话的旧前缀 KV 块就必须被逐出 HBM。如果不做分级持久化而直接丢弃，两分钟后老用户发来下一轮追问时，引擎又不得不把一两万个前缀词元全部重算一遍预填充（Prefill），把昂贵算力浪费在重复计算已经算出过无数回的冷状态上。',
      'In multi-turn assistants and coding agents, thousands of requests share common system prompts, tool schemas, and retrieved repository context. Because HBM is scarce, idle blocks must regularly leave GPU memory. Simply discarding evicted KV tensors forces expensive full prefill recomputation minutes later whenever a user sends their next follow-up message or asks another query touching the same pinned repository files.',
    ],
    [
      '分布式分层 KV 卸载体系把淘汰下来的张量下沉到单机大内存与集群 NVMe 池，并使用前向链式内容哈希（Chained Content Hash）标识每一块：块零只靠自己词元序列化生出 SHA-256 哈希，后续每个块都把直接前驱块哈希串接上本块词元再算摘要，天然防止中间相同后缀在错误上下文里误命中。更关键的是必须扼住写放大咽喉：并不是每块被刷出 HBM 的数据都配进昂贵的固态盘；系统用命中频次计分器挡掉只读一次的随机聊天，再对单周期准入字节与淘汰驱逐字节双重限流。',
      'Tiered KV offloading migrates cold KV blocks to large host DRAM and shared NVMe pools using chained content hashes: chunk 0 hashes its own token slice while chunk k hashes (parent_hash + block_tokens), guaranteeing identical suffixes under divergent prefixes never collide. Equally important, storage links must block destructive write amplification: frequency admission rejects single-hit ephemeral generations below min_hits while strict per-tick offload and eviction byte caps prevent NVMe queues from stalling live inference.',
    ],
    [
      '举例来说，假设一段十六吉字节的常驻工具文档 KV 前缀被完整换出到每秒八吉字节读带宽的 NVMe 存储池，下次热请求回来时将它重新拉回内存池仅仅花费两秒，远低于二十卡秒级别的重算代价。而进入卸载门控核对时：并发线程池先行算出链式哈希标识后，第一块出现四次且写入预算富余因而正常准入（admitted）；第二块历史命中只有一次低于双次门槛，立刻被低频闸门拒之门外（low_frequency）；第三块虽然也是三次热门块但加上它就会超出单刻四块总写上限，则老老实实记为带宽受限跳过（bandwidth_capped）。',
      'For example, reloading a shared 16 GiB knowledge-base KV prefix from an 8 GiB/s NVMe tier takes just 2 seconds of PCIe bandwidth rather than burning tens of seconds of tensor-core prefill compute. On admission across candidate requests, concurrent worker threads compute canonical chained hashes, then sequential gating enforces rules cleanly: a block seen 4 times within write_budget enters as "admitted"; a one-shot block with 1 hit below min_hits 2 returns "low_frequency"; and a popular block arriving after remaining write_budget hits zero exits cleanly as "bandwidth_capped".',
    ],
    [
      '进代码前先心算一下从每秒八吉字节通道读取十六吉字节 KV 状态所需时间，验证卸载相对重算的带宽优势。接下来看透多线程与顺序配额边界的分工：哈希摘取相互独立可放进线程池并行计算，而准入扣减写入配额与 LRU 淘汰计费都存在强前后顺序依赖，必须保持单线有序结算才不会破坏配额总账或驱逐次序。',
      'First compute the seconds needed to reload 16 GiB of offloaded KV cache at 8 GiB/s. Next recognize why concurrency splits across stages: content-hash computation across blocks has zero shared mutable state and runs cleanly inside ThreadPoolExecutor workers, whereas subtracting write_budget and walking bounded LRU evictions are strictly stateful sequential operations requiring deterministic order.',
    ],
    [
      '链式前缀摘要将历史上下文血统嵌入单块哈希键中，保障跨租户与跨会话卸载复用零错位。',
      'Chained prefix hashing embeds full ancestor lineage into every KV block digest so multi-turn lookups stay context-exact.',
    ],
    [
      '访问频次准入加上双侧 I/O 字节封顶，能保住存储器件寿命并防止卸载拥塞反噬在线服务。',
      'Gating cold KV writes behind hit-frequency filters and byte budgets avoids NVMe write-amplification storms.',
    ],
  ],
  terms: [
    [
      'kv-content-hash-offload',
      ['链式内容哈希分层卸载', 'Chained-hash KV tier offload'],
      [
        '用父块哈希拼接当前块词元生成全局唯一内容主键，将冷热分离后的 KV 张量安全卸载复用。',
        'Keying cold KV blocks by chained SHA-256 digests of parent hash plus block tokens for collision-free cross-tier retrieval.',
      ],
      [
        '道路工程队在拆改立交桥旧梁时为每段预制构件漆上带前序节点编号的几何指纹码，后续新路开建可直接从堆料场精确吊回拼装。',
        'Stenciling geometry digests onto salvaged precast bridge girders so highway crews lift verified sections from storage yards instead of pouring fresh concrete.',
      ],
    ],
    [
      'frequency-gated-nvme-admission',
      ['频次门控与带宽受限准入', 'Frequency-gated bandwidth admission'],
      [
        '仅允许复用频率跨过阈值的热门缓存块在写带宽限额之内落入高速持久池，屏蔽一次性低价值写入。',
        'Permitting only multi-hit blocks into NVMe within per-tick byte caps so single-use requests cannot exhaust disk endurance.',
      ],
      [
        '工具保管室核对借还流水单，仅把一周借用两次以上的常用精密仪表放入恒温地下金库，其余临时小物件放门厅普通铁架。',
        'Checking tool-crib logs before dedicating climate-controlled vault lockers strictly to instruments checked out multiple times within capacity.',
      ],
    ],
  ],
  activity: {
    title: ['计算从 NVMe 池重加载共用前缀 KV 的耗时', 'Estimate NVMe KV prefix reload latency'],
    prompt: [
      '一段大型系统提示与工具说明书对应的共享 KV Cache 共占 16 GiB，已预先卸载至聚合有效读带宽为 8 GiB/s 的本地 NVMe 阵列。当下一位用户触发复用时，将这份缓存读回内存需要多少秒？',
      'A 16 GiB shared prefix KV cache is stored on a local NVMe tier delivering 8 GiB/s read throughput. How many seconds does reloading it take?',
    ],
    estimate: {
      dimension: 'time',
      expectedBase: 2,
      canonicalDisplay: '2 s',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先把需要从 NVMe 池重载的总 KV 体积 16 GiB 直接除以 8 GiB/s 通道带宽。', 'Divide the 16 GiB total reloaded KV size by the 8 GiB/s NVMe read throughput.'],
      ['因为分子 16 GiB 与分母 8 GiB/s 均以二进制吉字节计，无须转换即可直接相除。', 'Both numerator (GiB) and denominator (GiB/s) share binary units, requiring no conversion.'],
      ['算得重载耗时为 16 / 8 = 2 秒，与单步几十卡秒的预填充形成鲜明对比。', 'Dividing 16 GiB by 8 GiB/s yields exactly 2 seconds compared against prefill cost.'],
      ['提交对应时间 2 s（代表恢复该共享冷 KV 池仅需两秒加载延迟）。', 'Submit 2 s as the total transfer time needed to restore this warm KV prefix.'],
    ],
  },
  code: {
    key: 'ad04-tiered-kv-offload-v1',
    dataSource: 'cpu_measured',
    profile: 'multicore-cpu',
    imports: 'import hashlib\nfrom concurrent.futures import ThreadPoolExecutor',
    title: ['实现并发链式哈希准入与有界容量淘汰', 'Implement concurrent chained-hash admission and bounded eviction'],
    prompt: [
      '使用线程池并发计算前缀链式内容哈希后执行频次/带宽准入决策，并实现有写字节上限保护的 LRU 淘汰函数。',
      'Compute chained block hashes concurrently with ThreadPoolExecutor before sequential frequency/bandwidth gating, then enforce IO-bounded LRU eviction.',
    ],
    hints: [
      [
        '链式哈希对每一组 (req_id, parent_hash, tokens) 按 hashlib.sha256(f"{parent}:{",".join(map(str, tokens))}".encode()).hexdigest()[:16] 并行计算（16 字符前导短摘要）。',
        'Hash each request across workers via hashlib.sha256(f"{parent}:{",".join(map(str, tokens))}".encode()).hexdigest()[:16].',
      ],
      [
        '得到每个请求的哈希键后按输入顺序检查：先判 hit_counts.get(key, 0) < min_hits -> "low_frequency"；再判 spent + 1 > write_budget -> "bandwidth_capped"；否则准入加一。',
        'Evaluate hits first ("low_frequency" if hits < min_hits), then budget ("bandwidth_capped" if used + 1 > write_budget), else admit.',
      ],
      [
        '淘汰函数把现存项从队头遍历试腾位置；只有当新项写入且需淘汰的总字节 <= max_evict_bytes 时才逐个驱逐直至满足容量，否则拒收并归入 rejected_keys。',
        'Simulate FIFO/LRU head eviction against capacity_blocks; only commit evictions when evicted bytes stay within max_evict_bytes, else reject insert.',
      ],
      [
        `# 线程池计算十六位链式哈希键后再顺序执行准入
def _hash_item(req):
    rid, parent, toks = req
    raw = f"{parent}:{','.join(str(t) for t in toks)}".encode("utf-8")
    return [rid, hashlib.sha256(raw).hexdigest()[:16]]
with ThreadPoolExecutor(max_workers=max(1, int(workers))) as pool:
    hashed = list(pool.map(_hash_item, requests))`,
        `# Concurrent 16-hex chained block digests via ThreadPoolExecutor
def _hash_item(req):
    rid, parent, toks = req
    raw = f"{parent}:{','.join(str(t) for t in toks)}".encode("utf-8")
    return [rid, hashlib.sha256(raw).hexdigest()[:16]]
with ThreadPoolExecutor(max_workers=max(1, int(workers))) as pool:
    hashed = list(pool.map(_hash_item, requests))`,
      ],
    ],
    steps: [
      {
        signature: 'admit_tiered_kv_blocks(requests, hit_counts, min_hits, write_budget, workers)',
        input: [
          'requests 为 [req_id, parent_hash, token_ids] 列表；hit_counts 映射短摘要或 req_id -> 频次（同时支持按计算出的 16 位短哈希或 req_id 查表）；min_hits、write_budget、workers 为整数。',
          'requests holds [req_id, parent_hash, token_ids]; hit_counts maps key/digest -> hits; min_hits, write_budget, workers are ints.',
        ],
        edge: [
          '空请求返回 []；优先级判定严格先检频次（low_frequency）再检带宽预算（bandwidth_capped）；注意用十六位 hex 前缀摘要作返回 block_hash，查 hit_counts 时优先命中短哈希，若无则回退查 req_id。',
          'Check low_frequency before bandwidth_capped; compute 16-hex chained SHA256 digest and query hit_counts by digest (fallback req_id).',
        ],
        guide: [
          '并发算出各块 [req_id, digest]，顺序检查频次和 write_budget，返回 [[req_id, digest, admitted_bool, reason], ...]。',
          'Map hashes in ThreadPoolExecutor, enforce min_hits and write_budget sequentially, and return [[req_id, digest, admitted, reason], ...].',
        ],
        implementation: `if not requests:
    return []
def _hash(item):
    rid, parent, toks = item
    payload = f"{parent}:{','.join(str(t) for t in toks)}".encode("utf-8")
    return [rid, hashlib.sha256(payload).hexdigest()[:16]]
with ThreadPoolExecutor(max_workers=max(1, int(workers))) as pool:
    digests = list(pool.map(_hash, requests))
used = 0
out = []
for rid, dig in digests:
    hits = hit_counts.get(dig, hit_counts.get(rid, 0))
    if hits < int(min_hits):
        out.append([rid, dig, False, "low_frequency"])
    elif used + 1 > int(write_budget):
        out.append([rid, dig, False, "bandwidth_capped"])
    else:
        used += 1
        out.append([rid, dig, True, "admitted"])
return out`,
      },
      {
        signature: 'evict_bounded_kv_tier(cache_entries, new_entries, capacity_blocks, max_evict_bytes)',
        input: [
          'cache_entries（按最旧到最新排列）与 new_entries 均为 [key, size_bytes] 列表；后两项为块容量上限和单周期可淘汰最大字节。',
          'cache_entries (LRU->MRU) and new_entries are lists of [key, size_bytes]; capacity_blocks and max_evict_bytes bound size and churn.',
        ],
        edge: [
          '若需腾出空间所累计的驱逐字节超过剩余 max_evict_bytes 预算，则不执行该块驱逐并把新块加入 rejected_keys；若 key 已存在则原地刷新至队尾 MRU 而不占新槽。',
          'Do not evict beyond max_evict_bytes; reject insertion into rejected_keys if eviction budget runs short, and promote duplicate keys to MRU.',
        ],
        guide: [
          '维护有序缓存清单与剩余淘汰字节预算，按到达顺序接入新项并返回 [resident_keys, evicted_keys, rejected_keys]。',
          'Maintain LRU queue and remaining evict byte budget; return [resident_keys, evicted_keys, rejected_keys].',
        ],
        implementation: `res = [list(e) for e in cache_entries]
evicted = []
rejected = []
evict_rem = max(0, int(max_evict_bytes))
cap = max(0, int(capacity_blocks))
for key, sz in new_entries:
    existing_idx = next((i for i, e in enumerate(res) if e[0] == key), -1)
    if existing_idx >= 0:
        entry = res.pop(existing_idx)
        res.append(entry)
        continue
    if cap == 0:
        rejected.append(key)
        continue
    if len(res) < cap:
        res.append([key, int(sz)])
        continue
    if res and res[0][1] <= evict_rem:
        old_k, old_sz = res.pop(0)
        evict_rem -= old_sz
        evicted.append(old_k)
        res.append([key, int(sz)])
    else:
        rejected.append(key)
return [[e[0] for e in res], evicted, rejected]`,
      },
    ],
  },
})

export const lessonsAD = [ad01, ad02, ad03, ad04]
