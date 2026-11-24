import { defineUnit } from './authoring.ts'

export const ab01 = defineUnit({
  id: 'AB01',
  prerequisites: ['P01', 'Z01'],
  title: ['Actor 与 Rollout 共置显存潮汐切换', 'Colocated Actor and Rollout tidal memory switching'],
  objective: [
    '在训练与采样共置节点上按阶段规划 Sleep/Wake 显存归还水位，校验残余泄漏块与激活峰值边界。',
    'Plan phase-alternating Sleep/Wake memory handoffs on colocated RL nodes, enforcing KV pool reclamation and activation ceilings.',
  ],
  summary: [
    '大型 RLVR 集群常在同一组 GPU 上交替运行策略梯度训练与批量采样。只有把采样 KV 池休眠释放后再唤醒训练激活，才能避开双高峰叠加造成的 OOM。',
    'Large RLVR clusters time-share Actor training and batch Rollout on the same GPUs. Releasing rollout KV pools during Sleep before allocating training activations prevents dual-peak OOM.',
  ],
  diagram: `\`\`\`text
[Actor Phase / Rollout Sleep]  pinned_weights + opt_offload + act <= safe_hbm
             |  (release opt/acts -> Wake Rollout)
[Rollout Phase / Actor Sleep]  pinned_weights + granted_kv_blocks  <= safe_hbm
\`\`\``,
  paragraphs: [
    [
      '强化学习与可验证奖励训练要求策略模型既担任采样生成器，又担任反传更新主体。当训练器与采样引擎在同一批八十吉字节（80 GiB）显存的加速卡上共置部署时，最常触发的线上崩溃是双峰并发抢占：一方面全分片策略模型在反向传播时需要容纳数十吉字节的梯度与中间激活，另一方面上百组采样轨迹在长思考解码阶段也要划走几十吉字节的键值块池。若两者试图常驻同一张物理显存，留给任意一方的容量都会腰斩。',
      'Reinforcement learning with verifiable rewards alternates between generating rollouts from the policy and backpropagating gradients through it. When the trainer and the inference engine share the same 80 GiB GPUs, dual residency halves headroom for both: backward passes reserve tens of gigabytes for optimizer states and activations, while hundreds of GRPO decode streams expand a massive KV block pool. Holding both sets of dynamic buffers in device memory simultaneously guarantees out-of-memory failures at modest sequence lengths.',
    ],
    [
      '共置架构通过潮汐式显存切换（Sleep/Wake）解决这个问题：同一时刻只允许一个阶段持有大块可变显存。进入训练阶段前，采样引擎先执行休眠（Sleep），显式排空在线队列并归还所有可回收键值物理块，仅保留只读主权重分片；反向传播结束后，训练器释放中间激活并把优化器状态移回主机固定内存，随后唤醒（Wake）采样引擎按当下净空闲容量分配键值物理块池。每轮切换结束必须核对已回收块数是否等于已分配块数，只要存在一块泄漏就会逐轮累积直至宕机。',
      'Colocated clusters avoid dual residency using tidal Sleep and Wake transitions so only one phase holds dynamic allocations at a time. Before an Actor step runs, the Rollout engine enters Sleep, draining requests and freeing every KV pool block down to zero leaks while keeping only shared weight shards. After gradient updates complete, Actor activations are released and optimizer shards offload back to host RAM, letting Rollout enter Wake and claim up to the safe HBM ceiling minus safety reserve.',
    ],
    [
      '以八万一千九百二十兆字节（80 GiB）显卡为例，留出四吉字节系统安全余量后可用上限为七十七吉字节（78848 MiB）。只读权重分片占十四吉字节（14336 MiB）。训练活跃时优化与激活合计占五十四吉字节（55296 MiB），总峰值六十八吉字节低于上限；切换到采样唤醒状态后激活归零，空闲空间为六十四吉字节半，扣除权重后剩五十四吉字节，按每块三十二兆字节（32 MiB）可分出一千七百二十八块（若只需一千零二十四块则授予一千零二十四块并占三十二吉字节键值缓存）。若此前休眠阶段有十二块未归还，总残余将使下次安全校验直接告警。',
      'Consider an 80 GiB GPU (81920 MiB) with a 3072 MiB runtime safety reserve (safe cap 78848 MiB) and 14336 MiB of pinned policy weights. During Actor training, optimizer and activation demand 52224 MiB, totaling 66560 MiB below the 78848 MiB cap. Upon sleeping activations and waking Rollout, free headroom equals 78848 minus 14336 equals 64512 MiB; at 32 MiB per KV block, granting 1024 requested blocks allocates 32768 MiB (32 GiB). If Sleep fails to return even 4 allocated blocks, the residual leak must be flagged immediately.',
    ],
    [
      '先心算唤醒采样后一千零二十四个三十二兆字节键值块对应的总字节容量，再推敲两个异常场景：第一，若计算出的安全空间根本放不下固定权重分片时授予块数应钳位到零且训练合规标记应为假；第二，休眠对账时若已释放块数大于原记录值或小于原记录值分别表示何种状态一致性异常。',
      'First compute total device bytes occupied by 1024 KV blocks of 32 MiB each. Before writing code, check two boundary conditions: first, if remaining headroom after runtime reserve and pinned weights cannot fit a positive number of blocks, granted blocks must clamp to zero without negative overflow; second, during Sleep reconciliation, if freed blocks fall short of allocated blocks, the clean-sleep flag must report false with exact leaked count.',
    ],
    [
      '共置潮汐切换以时间分片换取单阶段独占显存空间，必须在阶段边界校验总峰值水位。',
      'Tidal memory switching trades time-multiplexing for exclusive phase headroom and enforces a shared peak HBM cap across both phases.',
    ],
    [
      '每次采样休眠都必须执行块级回收对账，零残余泄漏是防止长程 RL 训练慢性 OOM 的前提。',
      'Reconciling block releases at every Sleep barrier catches silent KV handle leaks before multi-hour RL runs exhaust HBM.',
    ],
  ],
  terms: [
    [
      'colocated-tidal-memory',
      ['共置显存潮汐切换', 'Colocated tidal memory'],
      [
        '训练器与推理引擎共享同一批 GPU，在阶段边界轮流休眠释放动态缓存并将峰值水位让给对方。',
        'Alternating dynamic HBM ownership between colocated trainer and rollout processes via explicit Sleep and Wake barriers.',
      ],
      [
        '一条潮汐运河船闸把同一座水池分时段放水给远洋货轮进港和内河驳船检修使用。',
        'A tidal canal lock alternately fills a shared basin for ocean freighters and drains it so harbor barges can be serviced.',
      ],
    ],
    [
      'kv-sleep-eviction',
      ['采样休眠键值排空', 'Rollout sleep KV eviction'],
      [
        '在切回策略反传前强制收回采样阶段申请的全部物理 KV 页并对泄漏块数做严格归零校验。',
        'Reclaiming all physical KV blocks allocated by inference engines prior to Actor backward and verifying zero leaked blocks.',
      ],
      [
        '仓库闭馆前把临时充气泳池完全放水收起，确保维修脚手架能平稳落到同一片地坪上。',
        'Draining a portable test tank completely at closing time so overhead scaffolding clears the exact same warehouse floor.',
      ],
    ],
  ],
  activity: {
    title: ['计算 Wake 阶段采样 KV 块池字节峰值', 'Calculate Rollout KV pool bytes after Wake'],
    prompt: [
      'Actor 休眠释放激活后，采样引擎申请 1024 个 KV 物理块，每个块大小为 32 MiB。这批 KV 池独占多少字节显存？',
      'After Actor activations sleep, the rollout engine allocates 1024 KV blocks of 32 MiB each. How many bytes does the KV pool occupy?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 34359738368,
      canonicalDisplay: '32 GiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先把 1024 个块乘以每块 32 MiB，得到总兆字节（MiB）数量。', 'Multiply 1024 blocks by 32 MiB per block to get total MiB.'],
      ['再按 1024 MiB = 1 GiB 换算，或继续乘以 1024 × 1024 转为字节。', 'Convert total MiB to GiB using 1024 MiB per GiB, or multiply by 1048576 for exact bytes.'],
      ['1024 × 32 MiB = 32768 MiB = 32 GiB。', '1024 * 32 MiB equals 32768 MiB, which simplifies cleanly to 32 GiB.'],
      ['确认换算采用 1024 进制的 MiB/GiB，而非 1000 进制的 MB。', 'Verify binary 1024-based GiB units rather than decimal 1000-based GB.'],
    ],
  },
  code: {
    key: 'ab01-tidal-memory-v1',
    dataSource: 'simulated',
    title: ['实现潮汐水位规划与休眠泄漏校验', 'Implement tidal headroom planner and Sleep/Wake reconciliation'],
    prompt: [
      '完成潮汐显存水位规划与块池休眠唤醒状态校验函数，保证双阶段均不越界且无泄漏块漏检。',
      'Complete tidal memory peak planning and Sleep/Wake pool reconciliation to enforce phase bounds and detect block leaks.',
    ],
    hints: [
      [
        '规划安全上限为 max(0, gpu_hbm_mb - reserve_mb)，计算授予块数前需对自由空间做非负钳位。',
        'Compute safe_cap as max(0, gpu_hbm_mb - reserve_mb) and clamp available rollout MiB at zero before dividing.',
      ],
      [
        '当 kv_block_mb <= 0 或 requested_blocks <= 0 时授予块数应为 0。',
        'Return 0 granted blocks cleanly whenever kv_block_mb <= 0 or requested_blocks <= 0.',
      ],
      [
        '对账函数在 sleep 模式下计算 leaked = max(0, allocated - min(allocated, freed))；wake 模式下检查 allocated + requested <= total_blocks。',
        'In sleep mode compute residual leaked blocks from allocated minus reclaimed; in wake mode reject requests exceeding total_blocks.',
      ],
      [
        `# 规划潮汐峰值与可授 KV 块数
safe_cap = max(0, gpu_hbm_mb - reserve_mb)
actor_peak = pinned_weights_mb + actor_opt_act_mb
free_mb = max(0, safe_cap - pinned_weights_mb)
granted = 0 if kv_block_mb <= 0 else min(max(0, requested_blocks), free_mb // kv_block_mb)
return [granted, actor_peak, pinned_weights_mb + granted * kv_block_mb, actor_peak <= safe_cap]`,
        `# Plan tidal memory bounds and KV blocks
safe_cap = max(0, gpu_hbm_mb - reserve_mb)
actor_peak = pinned_weights_mb + actor_opt_act_mb
free_mb = max(0, safe_cap - pinned_weights_mb)
granted = 0 if kv_block_mb <= 0 else min(max(0, requested_blocks), free_mb // kv_block_mb)
return [granted, actor_peak, pinned_weights_mb + granted * kv_block_mb, actor_peak <= safe_cap]`,
      ],
    ],
    steps: [
      {
        signature: 'plan_tidal_transition(gpu_hbm_mb, pinned_weights_mb, actor_opt_act_mb, reserve_mb, kv_block_mb, requested_blocks)',
        input: [
          '六个非负整数分别表示总显存、常驻权重、训练期优化器与激活、安全预留、单 KV 块大小与申请块数。',
          'Six integers (MiB / counts): gpu_hbm_mb, pinned_weights_mb, actor_opt_act_mb, reserve_mb, kv_block_mb, requested_blocks.',
        ],
        edge: [
          '安全上限不得为负；当常驻权重已超安全上限或请求数为非正值时授予块数归零，并据实判断 actor_peak <= safe_cap。',
          'Clamp safe_cap and free rollout space at 0; granted blocks become 0 if kv_block_mb <= 0 or requested_blocks <= 0.',
        ],
        guide: [
          '返回四元列表 [granted_blocks, actor_peak_mb, rollout_peak_mb, actor_fits]。',
          'Return [granted_blocks, actor_peak_mb, rollout_peak_mb, actor_peak_mb <= safe_cap].',
        ],
        implementation: `safe_cap = max(0, gpu_hbm_mb - reserve_mb)
actor_peak = pinned_weights_mb + actor_opt_act_mb
free_mb = max(0, safe_cap - pinned_weights_mb)
if kv_block_mb <= 0 or requested_blocks <= 0:
    granted = 0
else:
    granted = min(requested_blocks, free_mb // kv_block_mb)
rollout_peak = pinned_weights_mb + granted * kv_block_mb
return [granted, actor_peak, rollout_peak, actor_peak <= safe_cap]`,
      },
      {
        signature: 'reconcile_sleep_wake_cycle(total_blocks, allocated_blocks, freed_blocks, requested_blocks, target_mode)',
        input: [
          '总块数、当前已占块数、本次释放块数、本次拟申请块数及目标模式（"sleep" 或 "wake"）。',
          'Block pool capacity, active allocated_blocks, freed_blocks, requested_blocks, and target_mode ("sleep" or "wake").',
        ],
        edge: [
          '若 target_mode=="sleep"，残余占用为 allocated - min(allocated, freed)，仅当残余为 0 时 ok 为 True；若为 "wake"，仅当 requested>=0 且 allocated + requested <= total_blocks 时接纳并返回更新后余量。',
          'Under "sleep", residual is allocated - min(allocated, freed) and ok requires residual == 0; under "wake", check capacity without partial overdraw.',
        ],
        guide: [
          '统一返回四元状态 [target_mode, free_blocks, used_blocks, ok]。',
          'Return [target_mode, free_blocks, used_blocks, ok] for both "sleep" and "wake" transitions.',
        ],
        implementation: `if target_mode == "sleep":
    reclaimed = min(allocated_blocks, max(0, freed_blocks))
    residual = max(0, allocated_blocks - reclaimed)
    free_blocks = max(0, total_blocks - residual)
    return ["sleep", free_blocks, residual, residual == 0]
if requested_blocks < 0 or allocated_blocks + requested_blocks > total_blocks:
    return ["wake", max(0, total_blocks - allocated_blocks), allocated_blocks, False]
used = allocated_blocks + requested_blocks
return ["wake", total_blocks - used, used, True]`,
      },
    ],
  },
})

export const ab02 = defineUnit({
  id: 'AB02',
  prerequisites: ['AB01', 'K01', 'V02'],
  title: ['FSDP 分片权重 Bucket 化广播重装', 'Bucketed FSDP weight refit synchronization'],
  objective: [
    '将全分片参数张量打包进连续通信桶，并在四进程 Gloo 组内完成全汇集重装与单调策略版本号校验。',
    'Pack sharded parameters into contiguous communication buckets and synchronize weight refits across 4 Gloo ranks with monotonic policy-version guards.',
  ],
  summary: [
    '训练端更新完策略参数后，需尽快把散落在各卡上的 FSDP 分片重装为采样引擎可用的完整权重。将张量按字节阈值合桶，再以版本号护航集合汇集，可消弭小包通信开销并杜绝旧版本回退。',
    'After each Actor update, sharded FSDP parameters must reassemble cleanly onto rollout replicas. Packing tensors into size-bounded buckets and gating all-gather refits with monotonic version checks cuts launch overhead and blocks stale overwrites.',
  ],
  diagram: `\`\`\`text
FSDP shards [s0 | s1 | s2 | s3] --(bucket <= B bytes)--> all_gather_into_tensor
                                                          |
   if incoming_ver > current_ver: commit weights + ver <--+--> else: reject stale refit
\`\`\``,
  paragraphs: [
    [
      '在 Actor 与 Rollout 协同更新阶段，训练侧按 FSDP 方式把参数切成跨四卡或八卡的扁平分片，而推理侧为保证单个张量并行组内算子高效运行，往往需要把某几层完整权重重装回采样实例。如果针对模型里上千个参数张量逐一发起点对点发送或零碎集合通信，每次通信都要承担微秒级核函数启动和网络握手固定成本，重装耗时很快就会超过单步生成时间本身。把小张量按序归并成数兆字节的连续通信桶，能把上千次调度折算为几十次饱满带宽传送。',
      'During RL policy synchronization, FSDP trainers store flattened shards across ranks while rollout workers need reconstructed layers ready for inference. Issuing one RPC or collective per parameter tensor incurs fixed kernel-launch and handshake latency thousands of times per step, inflating refit pauses past generation time itself. Coalescing tensors sequentially into multi-megabyte contiguous buckets turns thousands of fragmented transfers into dozens of bandwidth-bound collectives.',
    ],
    [
      '仅有合桶还不够，多机异步分发权重时还伴随另一类隐患：乱序送达或重复下发。设想第三轮更新包因网络抖动迟到，在第四轮权重已经投入推理后才到达部分节点；或者同一版本号被调度中心重放了两次。若工作进程不做版本护栏而盲目覆写显存，集群内部就会出现一部分显卡跑新版策略、另一部分倒退回旧版权重的静默分裂。重装入口必须严格校验传入版本号严格大于当前已生效版本号，拒绝任何旧号或重复号写入。',
      'Contiguous bucketing alone does not protect against stale or replayed refit messages in distributed clusters. If a delayed packet from policy step 3 arrives after step 4 weights are already serving, or a controller retries a delivered version twice, blindly overwriting parameter buffers splits cluster ranks across mismatched policy versions. Refit entrypoints must reject any payload whose incoming version fails to strictly exceed the locally active policy version.',
    ],
    [
      '设模型有五层参数分片，字节数分别为三千、三千、六千与两千，通信桶上限设定为八千字节。顺序扫描装箱时，第一层三千加上第二层三千等于六千不超过八千，归入第一桶；随后遇到六千字节，六千加六千超出八千，于是先封存第一桶并新开第二桶放入六千；第四层两千并入第二桶正好凑满八千字节。在四进程 Gloo 集合汇集中，第一轮从版本一升到版本二，四张卡合力通过全汇集（all_gather_into_tensor）把各四元素分片拼成十六元素完整桶；第二轮重放版本二时因不满足严格递增条件被拦截，旧权重一丝不变。',
      'Suppose parameter shards measure 3000, 3000, 6000, and 2000 bytes under an 8000-byte bucket ceiling. Sequential packing places the first two 3000-byte tensors into bucket 0 (6000 bytes total); adding the 6000-byte tensor would reach 12000 bytes, so bucket 0 closes and bucket 1 opens with 6000 bytes, then absorbs the trailing 2000-byte tensor to hit 8000 bytes. Across four Gloo ranks, moving from policy version 1 to 2 calls all_gather_into_tensor to assemble all four rank shards bit-identically, whereas replaying version 2 skips collective writes and keeps version 2 intact.',
    ],
    [
      '编码之前先推理两种特殊情形：当单个超大参数层自身字节数就已经超过通信桶上限时，分桶函数既不能丢弃该层也不该报错，而应当为其单开一个独立通信桶，保证所有权重点名一个不少；同时在四进程重装步骤中，一旦确认版本过期，四个进程必须一致返回未更新状态且保持原桶向量按比特全等。',
      'Before writing code, trace two edge invariants: first, when a single large parameter shard exceeds bucket_bytes on its own, it must flush any open bucket and occupy its own standalone bucket so zero weights are dropped; second, when all ranks encounter a non-increasing version, every rank must bypass collective overwrite and return the unmodified buffer bit-identically with updated set false.',
    ],
    [
      '按字节上限顺序归并参数分片为连续桶，能在保留顺序语义的前提下显著摊薄集合通信启动延迟。',
      'Packing sharded tensors into byte-capped contiguous buckets amortizes collective launch latency while preserving deterministic parameter order.',
    ],
    [
      '所有权重重装请求都必须校验版本号严格单调递增，阻断延迟重放导致的分布式策略分裂。',
      'Enforcing strictly monotonic policy-version guards prevents delayed refit retries from splitting weights across ranks.',
    ],
  ],
  terms: [
    [
      'bucketed-weight-refit',
      ['分桶权重广播重装', 'Bucketed weight refit'],
      [
        '将多个零碎 FSDP 参数分片按字节上限顺序打包为连续缓冲区后执行全汇集分发以减少调度开销。',
        'Coalescing multiple small FSDP parameter shards up to a byte cap into contiguous buffers before collective weight synchronization.',
      ],
      [
        '货运站把散装螺钉和垫片按二十吨上限打进标准集装箱再吊装上船，避免为每颗螺丝发一辆专车。',
        'Consolidating loose bolts into twenty-ton intermodal containers before crane loading rather than dispatching one courier per screw.',
      ],
    ],
    [
      'monotonic-policy-version',
      ['策略版本单调护栏', 'Monotonic policy-version guard'],
      [
        '重装前核对新版本号是否严格大于本地当前版本，拒收过期或重复版本以保证各卡参数绝对一致。',
        'Checking incoming policy version > active version prior to weight overwrite so delayed replays cannot corrupt rollout replicas.',
      ],
      [
        '钢桥铆接班组在构件上逐道钢印只增不减的检验号，绝不允许昨天作废的旧图号盖过今日加固批号。',
        'Stamping strictly increasing inspection serials onto bridge girders so yesterday’s retired blueprint never overrides today’s reinforcement spec.',
      ],
    ],
  ],
  activity: {
    title: ['分析分桶策略重装的核心收益与防线', 'Identify why bucketed refit enforces size caps and version guards'],
    prompt: [
      '在四卡 FSDP 训练与推理共享权重同步中，为什么要先按桶打包并校验 incoming_version > current_version？',
      'Why do 4-rank FSDP weight refit pipelines pack shards into size-capped buckets and require incoming_version > current_version?',
    ],
    quiz: {
      correctOptionId: 'amortize',
      options: [
        {
          id: 'amortize',
          label: {
            zh: '合并小张量摊薄通信启动延迟，同时凭单调版本号拦住迟到或重复下发的旧权重',
            en: 'Amortize per-tensor collective launch overhead while blocking delayed or replayed stale policy weights',
          },
        },
        {
          id: 'compress',
          label: {
            zh: '把所有模型权重无损压缩到单个标量再传给全部四张显卡',
            en: 'Losslessly compress all neural network tensors into a single scalar prior to broadcast',
          },
        },
        {
          id: 'skip_grad',
          label: {
            zh: '允许每张显卡只保留四分之一权重并在采样时随机跳过另外三层',
            en: 'Allow each rollout worker to serve with only one-quarter of layers and skip missing layers at random',
          },
        },
      ],
    },
    hints: [
      ['分别思考两半机制：合桶解决传输效率问题，版本号解决数据一致性问题。', 'Separate the two mechanisms: bucketing addresses transfer efficiency, while versioning guarantees consistency.'],
      ['上千次独立小张量通信会触发上千次内核启动固定延迟。', 'Issuing thousands of small collectives pays fixed launch overhead thousands of times.'],
      ['严格递增的版本门控能直接丢弃重传或乱序到达的过时策略包。', 'Strict version monotonicity rejects late or retried packets carrying older weights.'],
      ['整合两方面收益：既降延迟，又保版本单调一致。', 'Select the option combining launch amortization with stale-replay protection.'],
    ],
  },
  code: {
    key: 'ab02-fsdp-refit-v1',
    dataSource: 'simulated',
    profile: 'distributed-gloo',
    imports: 'import torch\nimport torch.distributed as dist',
    title: ['实现权重分桶规划与四进程 Gloo 全汇集重装', 'Implement weight bucketing and 4-rank Gloo refit sync'],
    prompt: [
      '完成顺序分桶函数及四进程 Gloo 全汇集权重同步函数，确保跨卡重装比特一致且严格拦截非递增版本号。',
      'Complete ordered shard bucketing and 4-rank Gloo all_gather_into_tensor refit synchronization with strict version checks.',
    ],
    hints: [
      [
        '分桶时保持输入顺序；只要当前桶加上新分片不超过 bucket_bytes 就并入，否则先结算当前桶（空桶除外）。',
        'Iterate shards in input order; append while curr_bytes + size <= bucket_bytes, otherwise flush non-empty bucket first.',
      ],
      [
        '同步步骤中先判断 incoming_version <= current_version，满足则不调用集合通信，直接返回当前权重与 False。',
        'Guard version first: when incoming_version <= current_version, skip the collective and return current_bucket untouched with False.',
      ],
      [
        '版本号有效时预先分配长度等于 local_shard.numel() * dist.get_world_size() 的连续张量，再调用 dist.all_gather_into_tensor。',
        'Allocate an output tensor of size local_shard.numel() * dist.get_world_size() and invoke dist.all_gather_into_tensor.',
      ],
      [
        `# 四进程全汇集重装与版本护栏
if int(incoming_version) <= int(current_version):
    return [current_bucket.detach().tolist(), int(current_version), False]
out = torch.empty(local_shard.numel() * dist.get_world_size(), dtype=local_shard.dtype)
dist.all_gather_into_tensor(out, local_shard.contiguous())
return [out.detach().tolist(), int(incoming_version), True]`,
        `# 4-rank all-gather weight refit with monotonic guard
if int(incoming_version) <= int(current_version):
    return [current_bucket.detach().tolist(), int(current_version), False]
out = torch.empty(local_shard.numel() * dist.get_world_size(), dtype=local_shard.dtype)
dist.all_gather_into_tensor(out, local_shard.contiguous())
return [out.detach().tolist(), int(incoming_version), True]`,
      ],
    ],
    steps: [
      {
        signature: 'pack_weight_buckets(named_shards, bucket_bytes)',
        input: [
          'named_shards 为 [name, numel, elem_bytes] 列表，bucket_bytes 为单桶字节上限。',
          'named_shards is a list of [name, numel, elem_bytes]; bucket_bytes is max target bytes per bucket.',
        ],
        edge: [
          '空列表返回 []；若单个分片字节数大于 bucket_bytes，须单独成桶且不遗漏任何参数。',
          'Return [] for empty input; any single shard larger than bucket_bytes forms its own dedicated bucket.',
        ],
        guide: [
          '顺序扫描累加字节数，超限即封桶并输出 [[names...], total_bytes] 列表。',
          'Scan linearly accumulating bytes, flushing [[names...], total_bytes] whenever adding next shard exceeds bucket_bytes.',
        ],
        implementation: `if not named_shards:
    return []
buckets = []
names = []
total = 0
for name, numel, elem_bytes in named_shards:
    size = int(numel) * int(elem_bytes)
    if names and total + size > bucket_bytes:
        buckets.append([names, total])
        names = [name]
        total = size
    else:
        names.append(name)
        total += size
if names:
    buckets.append([names, total])
return buckets`,
      },
      {
        signature: 'sync_fsdp_weight_bucket(local_shard, incoming_version, current_version, current_bucket)',
        input: [
          'local_shard 与 current_bucket 为一维 float32 张量，两个 version 为整型策略版本号。',
          'local_shard and current_bucket are 1D float32 tensors; incoming_version and current_version are integer policy stamps.',
        ],
        edge: [
          'incoming_version <= current_version 时绝不执行覆写且不修改版本；有效版本需跨四进程调用 dist.all_gather_into_tensor 拼接完整桶。',
          'When incoming_version <= current_version, preserve current_bucket and return False; otherwise gather across all 4 ranks via all_gather_into_tensor.',
        ],
        guide: [
          '先校验版本号单调递增，再准备 world_size 倍长度的输出张量执行 dist.all_gather_into_tensor。',
          'Check strict monotonicity first, then allocate output sized world_size * local_shard.numel() for dist.all_gather_into_tensor.',
        ],
        implementation: `if int(incoming_version) <= int(current_version):
    return [current_bucket.detach().tolist(), int(current_version), False]
out = torch.empty(local_shard.numel() * dist.get_world_size(), dtype=local_shard.dtype)
dist.all_gather_into_tensor(out, local_shard.contiguous())
return [out.detach().tolist(), int(incoming_version), True]`,
      },
    ],
  },
})

export const ab03 = defineUnit({
  id: 'AB03',
  prerequisites: ['AB02', 'AA01'],
  widget: 'rl-rollout',
  title: ['长尾 Rollout 抢占续跑与动态微批回填', 'Long-tail rollout preemption and dynamic microbatch backfill'],
  objective: [
    '把超出单轮步长配额的长思考采样请求抢占保留已有词元并带版本续跑，同时按续跑优先原则回填空闲计算槽。',
    'Preempt long-tail rollouts at step boundaries while retaining generated prefixes and birth versions, backfilling resumed tails ahead of fresh prompts.',
  ],
  summary: [
    'GRPO 同批样本里少数超长思考请求会把同步屏障拖成四倍以上的 GPU 空等气泡。引入边界抢占续跑与动态回填，能把长尾切段并在下一代策略窗口平滑消化。',
    'A handful of long-tail reasoning trajectories force synchronous RL barriers into 4x idle bubbles. Boundary preemption with resume-first microbatch backfill drains tails smoothly across consecutive waves.',
  ],
  diagram: `\`\`\`text
wave step_cap = 512 tokens:
  short tail (rem <= 512) --> completed stream [id, total, birth_ver]
  long  tail (rem >  512) --> preempted queue  [id, done+512, rem-512, birth_ver]
                                  |
  next wave backfill: resumed items first -> fresh prompts fill residual capacity
\`\`\``,
  paragraphs: [
    [
      '在组相对策略优化（GRPO）等强化学习采样循环中，同一提示往往展开八条到十六条并发输出，各条路径结束时刻呈剧烈重尾分布。绝大多数轨迹可能在四百到六百个词元内便给出最终结论并交出算力槽，但往往有百分之五到十的探索分支一路推演到两千甚至四千词元才停笔。如果系统采用刚性同步屏障（Sync Barrier），即等本批最后一条最慢的样本也完全吐字完毕才进入反传与权重刷新，其余先完工的槽位将在长达数倍的时间里保持完全空转，GPU 有效利用度会暴跌到不足三成。',
      'Within GRPO rollout groups, sampling 8 to 16 parallel responses per prompt produces heavy-tailed completion lengths. Roughly 90 percent of trajectories finish within 500 tokens and vacate their decode slots, while a persistent 10 percent continue reasoning past 2000 or 4000 tokens. Under a strict synchronous rollout barrier that holds all training workers until the slowest trajectory ends, most decode capacity sits idle for multiples of median latency, collapsing effective engine utilization below thirty percent.',
    ],
    [
      '破局方案是抢占式部分生成（Partial Rollout）配动态微批回填。每轮采样设置步长切割帽：凡在单轮步长上限内顺利抵达终点的轨迹，直接进入完成池送交训练或奖励裁判；超过上限仍未封口的超长轨迹则原地暂停，把已算好的前缀词元、剩余待算长度以及关键的初始出生策略版本号打包挂入续跑队列，立即释放当前轮次交出权重刷新权。下一轮采样刚起步时，调度器优先从续跑队列摘取老请求填槽，剩余富余显存与计算预算再由全新到达的提示词填补。',
      'Partial rollout combined with dynamic microbatch backfill eliminates that barrier bubble. Each wave sets a per-step token generation cap: trajectories finishing within step_cap flush to grading immediately, while unfinished long tails pause cleanly, persisting completed prefix counts, remaining distance, and original birth_version in a resumable queue so weight refit can proceed. At the start of the next wave, the scheduler backfills resumable trajectories first to drain aging prefixes before admitting fresh prompts into residual token capacity.',
    ],
    [
      '打开右方交互面板切换相同负载下的两种模式即可印证差距：默认批内含一百二十八条提示、每组八条轨迹、长尾倍率四倍。同步屏障下整轮耗时飙升至十秒以上，有效利用率仅约三成四；改用抢占续跑模式后，绝大多数短路径与切段长尾持续满载运行，采样利用率跃升到九成以上且气泡率压低到一成以内。代码层面上，一条已完成两百词元、还剩七百词元且诞生于第三版的轨迹遭遇五百步长墙时，必须输出已完成七百、还剩两百且出生版本号依然标记为三号，以便下游重要性采样识别前面那批旧前缀来自第三版策略。',
      'Compare both policies inside the interactive simulator: with 128 prompts, group size 8, and a 4x tail multiplier, a synchronous barrier stretches wave duration while holding rollout utilization near 34 percent. Switching to partial rollout raises effective engine utilization above 90 percent by filling slots continuously. At the code boundary, if a trajectory at birth_version 3 enters with 200 done and 700 remaining tokens against step_cap 500, preemption emits done=700, remaining=200, and preserves birth_version 3 unchanged so importance sampling still tracks prefix policy provenance.',
    ],
    [
      '动手写代码前请先在模拟器中分别观察“同步屏障基线”与“抢占续跑模式”的利用率与气泡读数，确认抢占策略能在保留真实算力的同时消除空等气泡。随后仔细核对回填算法的准入顺序：为何续跑任务应当排在新提示之前消费剩余预算，以及当某个大任务放不进剩余空档时为何应跳过它去寻找后面体积合适的小新任务填满尾隙。',
      'Use the explorer presets first to compare utilization and tail bubble between sync barrier and partial rollout. Then examine the packing rule carefully: drained resumable trajectories should always inspect capacity ahead of fresh prompts, and when a large pending request cannot fit remaining microbatch tokens, scanning forward lets smaller waiting items pack cleanly into trailing capacity.',
    ],
    [
      '边界抢占使长尾采样不必阻塞同批权重更新周期，同时完整冻结历史前缀的策略出生版本。',
      'Step-bounded preemption decouples long-tail completions from barrier stalls while preserving exact birth-version metadata.',
    ],
    [
      '按续跑优先顺序动态回填计算微批，能防止长尾前缀越拖越老并最大化利用每轮空闲算力槽。',
      'Backfilling resumable tails ahead of new prompts bounds trajectory age while keeping microbatch token slots saturated.',
    ],
  ],
  terms: [
    [
      'partial-rollout-preemption',
      ['部分生成边界抢占', 'Partial rollout preemption'],
      [
        '超出单轮生成上限的长轨迹在边界暂停并保存已算进度与诞生版本，等待下个周期接力解码。',
        'Suspending trajectories exceeding a wave step cap while preserving generated length and birth policy version for later resume.',
      ],
      [
        '烧制耗时极长的定制瓷胚在换班时暂挪到保温侧架，先让短周期常规釉料胚体顺利出窑。',
        'Moving an hours-long custom porcelain piece onto a warm holding rack at shift change so standard quick glazes clear the main kiln.',
      ],
    ],
    [
      'dynamic-rollout-backfill',
      ['动态采样微批回填', 'Dynamic rollout microbatch backfill'],
      [
        '新周期优先装配暂存的续跑尾项，再以新请求填满微批剩余容量以消除端到端空闲空隙。',
        'Scheduling suspended tail trajectories ahead of new prompts and packing small fresh items into leftover microbatch headroom.',
      ],
      [
        '木工坊开机后先把昨天铣到一半的板料装回空出的吸附工位，剩下的边缘台面再拼摆新领的短木方。',
        'Locking half-milled panels onto freshly cleared CNC vacuum tables first, then filling remaining bed space with short stock.',
      ],
    ],
  ],
  activity: {
    title: ['探索长尾抢占与陈旧度对利用率的影响', 'Explore rollout tail bubbles vs partial rollout backfill'],
    prompt: [
      '在模拟器中保持相同的批大小与长尾倍率，对比“同步屏障等待”与“抢占续跑回填”，观察采样引擎有效率与尾部同步空等气泡的变化。',
      'Compare Sync barrier against Partial rollout + backfill at identical tail ratios in the explorer to observe rollout utilization and bubble drops.',
    ],
    simulator: {
      widget: 'rl-rollout',
      goalDescription: {
        zh: '在相同负载参数下记录 sync_barrier 与 partial_rollout 一组配对观测，确认抢占回填提升利用率。',
        en: 'Record a paired sync_barrier vs partial_rollout observation confirming partial rollout raises utilization.',
      },
    },
    hints: [
      ['保持 promptBatch、groupSizeG、tailRatio 不变，仅切换调度策略。', 'Hold batch, group size, and tail ratio steady while changing only scheduling policy.'],
      ['点击“抢占续跑模式”或使用策略下拉框触发第二次观测采样。', 'Choose the partial_rollout preset or select partial rollout from the dropdown to record the pair.'],
      ['注意观察“尾部同步空等”百分比是否从六十以上降到十以内。', 'Notice how tail sync bubble plunges from over 60% into single digits under partial rollout.'],
      ['同时调节 tailRatio 观察 8x 长尾场景下两种方案的曲线拉大趋势。', 'Inspect the 8x tail multiplier curve to verify why sync barriers degrade quadratically with tail outliers.'],
    ],
  },
  code: {
    key: 'ab03-partial-rollout-v1',
    dataSource: 'simulated',
    title: ['实现长尾边界抢占切分与微批回填', 'Implement tail preemption split and priority backfill'],
    prompt: [
      '补全边界抢占归类与续跑优先的微批打包函数，正确维护出生版本号并在不阻塞队尾前提下打满预算。',
      'Complete tail-boundary splitting and resume-first microbatch packing while preserving birth versions and maximizing token utilization.',
    ],
    hints: [
      [
        '抢占时，remaining_tokens <= step_cap 直接完成并记录总长度 done + remaining；其余项推进 step_cap 但绝不改写 birth_version。',
        'Finish requests when remaining_tokens <= step_cap; otherwise advance done by step_cap while leaving birth_version untouched.',
      ],
      [
        '回填函数先遍历 resumable_queue（标注 "resumed" 保留原 birth_version），再遍历 new_prompts（标注 "fresh" 使用 current_version）。',
        'Scan resumable_queue first (tagged "resumed" with original birth_version), then new_prompts (tagged "fresh" with current_version).',
      ],
      [
        '跳过当前放不下的大请求时不要 break，继续尝试后面较小请求把容量塞满；把未能排进的续跑项按原结构放入 leftover_resumable。',
        'Do not break early when one request exceeds remaining capacity; keep packing smaller later requests and record leftover resumables.',
      ],
      [
        `# 按步长切割完成与抢占续跑两队列
completed, resumable = [], []
for rid, done, rem, birth in inflight_requests:
    target = completed if rem <= step_cap else resumable
    target.append([rid, done + rem, birth] if rem <= step_cap else [rid, done + step_cap, rem - step_cap, birth])
return [completed, resumable]`,
        `# Split wave outputs into completed and resumable lists
completed, resumable = [], []
for rid, done, rem, birth in inflight_requests:
    target = completed if rem <= step_cap else resumable
    target.append([rid, done + rem, birth] if rem <= step_cap else [rid, done + step_cap, rem - step_cap, birth])
return [completed, resumable]`,
      ],
    ],
    steps: [
      {
        signature: 'preempt_tail_rollouts(inflight_requests, step_cap, current_version)',
        input: [
          'inflight_requests 为 [req_id, done_tokens, remaining_tokens, birth_version] 列表；step_cap 为正整数配额；current_version 为当前版本。',
          'inflight_requests is a list of [req_id, done_tokens, remaining_tokens, birth_version]; step_cap and current_version are integers.',
        ],
        edge: [
          '空列表返回 [[], []]；remaining <= step_cap 视为在本轮收口；抢占时 birth_version 必须保持原有版本，不改成 current_version。',
          'Return [[], []] if empty; requests with remaining <= step_cap complete, while preempted items keep original birth_version intact.',
        ],
        guide: [
          '分别收集完成列表 [req_id, total_done, birth_version] 与续跑列表 [req_id, done + step_cap, rem - step_cap, birth_version]。',
          'Partition into completed [req_id, done + rem, birth_version] and resumable [req_id, done + step_cap, rem - step_cap, birth_version].',
        ],
        implementation: `_ = current_version
completed = []
resumable = []
cap = max(0, int(step_cap))
for req_id, done, rem, birth in inflight_requests:
    if rem <= cap:
        completed.append([req_id, done + rem, birth])
    else:
        resumable.append([req_id, done + cap, rem - cap, birth])
return [completed, resumable]`,
      },
      {
        signature: 'backfill_rollout_microbatch(resumable_queue, new_prompts, max_batch_tokens, current_version)',
        input: [
          'resumable_queue 为 [req_id, cost_tokens, birth_version]；new_prompts 为 [req_id, cost_tokens]；其余为正整数容量与当前版本号。',
          'resumable_queue holds [req_id, cost_tokens, birth_version]; new_prompts holds [req_id, cost_tokens]; max_batch_tokens and current_version are ints.',
        ],
        edge: [
          '逐条扫描，放得下（used + cost <= max_batch_tokens）即接纳，放不下则跳过继续考察后续更小请求以消除尾部碎片；未排进的续跑项保留原格式放入 leftover_resumable。',
          'Greedily admit items fitting remaining max_batch_tokens without halting on oversized items; retain unscheduled resumables in leftover_resumable.',
        ],
        guide: [
          '返回 [admitted_batch, leftover_resumable, used_tokens]，其中接纳项格式为 [req_id, "resumed"|"fresh", birth_version, cost]。',
          'Return [admitted_batch, leftover_resumable, used_tokens], formatting admitted items as [req_id, tag, birth_version, cost].',
        ],
        implementation: `used = 0
admitted = []
leftover = []
cap = max(0, int(max_batch_tokens))
for req_id, cost, birth in resumable_queue:
    if used + cost <= cap:
        used += cost
        admitted.append([req_id, "resumed", birth, cost])
    else:
        leftover.append([req_id, cost, birth])
for req_id, cost in new_prompts:
    if used + cost <= cap:
        used += cost
        admitted.append([req_id, "fresh", current_version, cost])
return [admitted, leftover, used]`,
      },
    ],
  },
})

export const ab04 = defineUnit({
  id: 'AB04',
  prerequisites: ['AB03'],
  title: ['异步队列陈旧度窗口与截断重要性采样', 'Asynchronous staleness window and clipped importance sampling'],
  objective: [
    '对异步 Rollout 产出的陈旧轨迹实施最大步差准入过滤，并用截断重要性权重修正 GRPO 组相对优势避免梯度方差爆炸。',
    'Filter off-policy trajectories beyond max staleness and compute group-normalized advantages weighted by upper-clipped importance sampling ratios.',
  ],
  summary: [
    '允许跨代续跑后，采样样本与当前反传模型之间必然产生策略版本偏移。系统必须通过陈旧度窗口拦截过老数据，并用封顶的重要性权重修正有效梯度方差。',
    'Asynchronous rollouts decouple sampling from training at the cost of policy version lag. Dropping stale samples beyond max_staleness and clipping importance ratios stabilizes GRPO gradient variance.',
  ],
  diagram: `\`\`\`text
lag = current_version - sample_version
  |-- 0 <= lag <= max_staleness --> rho = min(exp(logp_new - logp_old), clip_high)
  +-- lag > max_staleness or < 0 --> drop stale trajectory before gradient step
\`\`\``,
  paragraphs: [
    [
      '一旦采用异步或跨代续跑策略，采样工人送回训练队列的轨迹常常是由两步乃至五步之前的旧权重生成的。如果策略在最近几次迭代中更新幅值较大，老轨迹对应的分布概率已经和当前在线模型显著偏离。若直接按同策略（On-Policy）公式做策略梯度更新，原本概率极小的动作在新分布下或旧分布下可能产生几十倍的概率比值抖动，导致单个离群样本就把一整轮反传的梯度的方向拉偏甚至引发模型坍缩。',
      'Once rollout workers operate asynchronously or resume trajectories across step boundaries, incoming training batches contain paths generated several optimizer updates behind the live policy. When policy shifts meaningfully between updates, token probabilities diverge between the behavior model and the target model. Treating heavily lagged rollouts as strictly on-policy inflates gradient variance and triggers sudden collapse when rare tokens receive extreme likelihood ratios.',
    ],
    [
      '生产级的异步 RLVR 训练器设置两道互补防线。第一道防线是硬性的陈旧度窗口（Staleness Window）：把样本诞生版本号与当前训练器版本号作差，凡是步差大于容忍窗口的陈旧轨迹（或版本号异常超过当前版的非法记录）一律在组批前剔除回收，不再消耗梯度计算资源。第二道防线针对窗口内允许通行的轻微异步轨迹：计算新旧对数概率差的指数值作为重要性采样（IS）比值，再对其施加截断上限，最后用这份封顶比值加权经过组内均值方差标准化后的 GRPO 优势。',
      'Production asynchronous RLVR pipelines erect two defenses against off-policy drift. First, an explicit staleness window checks current_version minus sample_version and discards trajectories lagging past max_staleness (as well as corrupted negative-lag records) before backward execution. Second, for surviving trajectories inside the window, the trainer exponentiates logp_new minus logp_old, caps the importance sampling ratio at clip_high, and multiplies that bounded weight onto each group-normalized GRPO advantage.',
    ],
    [
      '考察一组四条同题采样轨迹，奖励分别为一、零、一、零，因此组内均值为零点五、标准差亦为零点五，对应的标准化 GRPO 优势分别为正一、负一、正一、负一。假如第一条正样本的对数概率差是零点六九三一五（对应原始概率比等于二），但在另一批剧烈更新的轨迹里某条动作的比值飙到了六点五，若截断上限设定为二点零，裁剪机制会毫不留情把这六点五压回二点零，由此有效优势等于二乘以优势值而不是放大六倍半的反常梯度冲击。',
      'Consider a four-trajectory GRPO prompt group receiving verifiable rewards [1.0, 0.0, 1.0, 0.0]. The group mean is 0.5 and population standard deviation is 0.5, yielding normalized advantages [1.0, -1.0, 1.0, -1.0]. If the policy now assigns four times higher probability to the first action than the behavior policy (raw ratio 4.0) under an upper clip threshold of 2.0, clipped importance sampling scales the weight down to 2.0 so weighted advantage stops at 2.0 instead of injecting an unclipped 4x gradient spike.',
    ],
    [
      '进代码步骤前先演算一个吞吐与浪费比数值题：假设异步采样队列送回四千零九十六条轨迹，每条重占三十二千字节（32 KiB）序列化开销，其中有三成（1228.8 或按精确整比例一千零二十四条占四分之一）超出了陈旧度上限被窗口直接丢弃。先算一算被拦截的丢弃样本浪费了多少兆字节有效载荷，再验证极端情形下如果同组所有奖励完全相等（标准差为零）时标准化优势必须安全回落为零而不能除零报错。',
      'Before coding, calculate how many bytes are wasted when 1024 stale trajectories out of a 4096-trajectory batch are dropped past the staleness window at 64 KiB serialized payload each. Next double check a necessary division guard: when every response in a GRPO prompt group receives identical reward so standard deviation is zero, normalized advantages must return zeros safely without raising a zero-division error.',
    ],
    [
      '陈旧度窗口通过版本差硬过滤阻止过度离群的滞后采样继续参与参数更新。',
      'A bounded staleness window filters trajectories exceeding tolerable optimizer lag before gradient evaluation.',
    ],
    [
      '将组标准化优势与上限截断的重要性比值相乘，在修正策略分布漂移的同时锁住梯度方差上限。',
      'Multiplying group-normalized advantages by upper-clipped importance weights corrects distribution shift without exploding gradient variance.',
    ],
  ],
  terms: [
    [
      'rollout-staleness-window',
      ['采样陈旧度准入窗口', 'Rollout staleness admission window'],
      [
        '样本生成版本与当前训练器版本之间允许的最大步差阈值，超限轨迹直接丢弃不参与反传。',
        'Maximum allowed version lag between rollout generation and actor optimization before dropping stale trajectories.',
      ],
      [
        '地面接收站根据电报时标筛除超过两圈轨道窗口延迟到达的遥测帧，确保姿态控制只采用鲜活观测。',
        'Ground controllers discarding orbital telemetry packets bearing clock lags beyond two passes so thrusters act only on fresh readings.',
      ],
    ],
    [
      'clipped-importance-sampling',
      ['截断重要性采样', 'Clipped importance sampling'],
      [
        '计算新旧策略概率比并设置上界封顶，以无偏近似修正轻微异步偏移并消除高方差尖刺。',
        'Capping policy probability ratios at an upper ceiling to correct mild off-policy lag while blocking high-variance gradient spikes.',
      ],
      [
        '蒸汽轮机进汽阀加装机械离心限压器，当管网突发高压冲击时把进汽推力死死压在安全额定档以下。',
        'A centrifugal steam governor capping intake valve lift whenever sudden boiler surges threaten to overspeed the turbine shaft.',
      ],
    ],
  ],
  activity: {
    title: ['估算超窗丢弃采样载荷体积', 'Estimate serialized payload dropped beyond staleness window'],
    prompt: [
      '异步训练队列收到的 4096 条采样结果中，有 1024 条超出了最大陈旧度窗口被过滤舍弃。若每条轨迹占 64 KiB 传输载荷，共舍弃了多少字节数据？',
      'Out of 4096 trajectories arriving from rollout engines, 1024 exceed max_staleness and get dropped. At 64 KiB payload each, how many bytes were discarded?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 67108864,
      canonicalDisplay: '64 MiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先把被过滤掉的轨迹条数 1024 乘以每条 64 KiB。', 'Multiply the 1024 dropped trajectories by 64 KiB per item.'],
      ['1024 × 64 KiB = 65536 KiB。', 'Compute 1024 * 64 KiB = 65536 KiB.'],
      ['按 1024 KiB = 1 MiB 换算，65536 KiB 正好等于 64 MiB。', 'Using 1024 KiB per MiB, 65536 KiB simplifies to 64 MiB.'],
      ['最终字节数为 64 * 1024 * 1024。', 'Final byte total equals 64 * 1024 * 1024.'],
    ],
  },
  code: {
    key: 'ab04-staleness-is-v1',
    dataSource: 'simulated',
    imports: 'import math',
    title: ['实现陈旧度窗口过滤与截断 IS 优势加权', 'Implement staleness window filtering and clipped IS weighting'],
    prompt: [
      '完成异步版本差窗口过滤器与 GRPO 组标准化加权函数，正确处理零方差组及极端对数概率比。',
      'Complete staleness filtering and GRPO group-advantage weighting with clipped importance ratios and zero-std safety.',
    ],
    hints: [
      [
        '过滤条件是 0 <= current_version - sample_version <= max_staleness；不满足则把轨迹编号加入丢弃列表。',
        'Keep trajectories strictly when 0 <= current_version - sample_version <= max_staleness; record dropped IDs otherwise.',
      ],
      [
        '如果组内所有奖励完全一致导致总体标准差接近零（< 1e-8），各条标准化优势应直接置为 0.0。',
        'Set normalized advantages to 0.0 when group reward standard deviation falls below 1e-8.',
      ],
      [
        '计算截断比值时用 min(math.exp(logp_new - logp_old), float(clip_high))，返回 [effective_advantages, clipped_ratios]。',
        'Compute ratio = min(math.exp(lp_new - lp_old), float(clip_high)) and return [effective_advantages, clipped_ratios].',
      ],
      [
        `# 计算组标准化优势与截断重要性权重
n = len(rewards)
mu = sum(rewards) / n
std = math.sqrt(sum((r - mu) ** 2 for r in rewards) / n)
ratios = [min(math.exp(n_lp - o_lp), clip_high) for n_lp, o_lp in zip(logp_new, logp_old)]
advs = [0.0 if std < 1e-8 else ((r - mu) / std) for r in rewards]
return [[r * a for r, a in zip(ratios, advs)], ratios]`,
        `# Compute normalized advantages with upper-clipped IS weights
n = len(rewards)
mu = sum(rewards) / n
std = math.sqrt(sum((r - mu) ** 2 for r in rewards) / n)
ratios = [min(math.exp(n_lp - o_lp), clip_high) for n_lp, o_lp in zip(logp_new, logp_old)]
advs = [0.0 if std < 1e-8 else ((r - mu) / std) for r in rewards]
return [[r * a for r, a in zip(ratios, advs)], ratios]`,
      ],
    ],
    steps: [
      {
        signature: 'filter_staleness_window(trajectories, current_version, max_staleness)',
        input: [
          'trajectories 为 [traj_id, sample_version, reward, logp_old, logp_new] 列表；后两项为非负整型版本号和最大允许滞后。',
          'trajectories is a list of [traj_id, sample_version, reward, logp_old, logp_new]; current_version and max_staleness are ints.',
        ],
        edge: [
          '同时淘汰超前非法记录（sample_version > current_version）与超窗过期记录，保持留存项与淘汰编号原始顺序。',
          'Drop both negative-lag records (sample_version > current_version) and lagged items > max_staleness while keeping order.',
        ],
        guide: [
          '计算 lag = current_version - item[1]，满足 0 <= lag <= max_staleness 入 kept，否则把 item[0] 入 dropped_ids。',
          'Compute lag = current_version - item[1]; keep full entry when 0 <= lag <= max_staleness, else append item[0] to dropped_ids.',
        ],
        implementation: `kept = []
dropped_ids = []
win = max(0, int(max_staleness))
for item in trajectories:
    lag = int(current_version) - int(item[1])
    if 0 <= lag <= win:
        kept.append(list(item))
    else:
        dropped_ids.append(item[0])
return [kept, dropped_ids]`,
      },
      {
        signature: 'compute_clipped_is_advantages(rewards, logp_new, logp_old, clip_high)',
        input: [
          '等长浮点列表 rewards、logp_new、logp_old，以及截断上界浮点数 clip_high。',
          'Equal-length float lists rewards, logp_new, logp_old, plus positive float ceiling clip_high.',
        ],
        edge: [
          '空列表返回 [[], []]；奖励全等致标准差 < 1e-8 时所有有效优势返回 0.0，截断比仍如实计算。',
          'Return [[], []] when empty; set advantages to 0.0 whenever reward std < 1e-8 while still computing clipped ratios.',
        ],
        guide: [
          '先计算组均值与总体标准差，再对每条求 min(exp(logp_new - logp_old), clip_high) 并乘以标准化优势。',
          'Compute mean and population std across rewards, cap exp(logp_new - logp_old) at clip_high, and multiply onto normalized advantages.',
        ],
        implementation: `if not rewards:
    return [[], []]
n = len(rewards)
mu = sum(rewards) / n
std = math.sqrt(sum((r - mu) ** 2 for r in rewards) / n)
ratios = [min(math.exp(float(n_lp) - float(o_lp)), float(clip_high)) for n_lp, o_lp in zip(logp_new, logp_old)]
if std < 1e-8:
    advs = [0.0] * n
else:
    advs = [(r - mu) / std for r in rewards]
eff = [ratio * adv for ratio, adv in zip(ratios, advs)]
return [eff, ratios]`,
      },
    ],
  },
})

export const lessonsAB = [ab01, ab02, ab03, ab04]
