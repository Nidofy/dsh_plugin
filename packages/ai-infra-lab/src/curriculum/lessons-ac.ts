import { defineUnit } from './authoring.ts'

export const ac01 = defineUnit({
  id: 'AC01',
  prerequisites: ['P02', 'H01'],
  title: ['3D 时空 Patchify 与 CFG 双分支合批显存账本', '3D spatiotemporal Patchify and CFG batch memory accounting'],
  objective: [
    '把三维视频潜空间尺寸按时空块切分算清 DiT 词元序列总长，并在显存上限约束下决策合批或顺序执行 CFG。',
    'Calculate DiT token sequence lengths from 3D video latents and choose between batched or sequential Classifier-Free Guidance execution within HBM caps.',
  ],
  summary: [
    '视频 DiT 在进入自注意力前要将时空三维潜变量切块展平，并发无分类器引导还会让有效激活体积翻倍。只有算准切块后序列长与双分支激活字节数，才能避免高分辨率视频触发 OOM。',
    'Video DiTs flatten 3D latents into long spatiotemporal token streams while Classifier-Free Guidance doubles per-step activations. Accurate token counts and CFG memory accounting keep high-resolution synthesis within HBM bounds.',
  ],
  diagram: `\`\`\`text
3D latent (T_lat, H_lat, W_lat) --patch (pt,ph,pw)--> S = ceil(T/pt)*ceil(H/ph)*ceil(W/pw)
             |
   cfg_scale > 1.0  --> batched (2*B, S, D) vs sequential (B, S, D) x2
\`\`\``,
  paragraphs: [
    [
      '图像与视频扩散变换器（DiT）并不直接在原像素上做二维卷积，而是先通过时空变分自编码器把输入压缩成包含时间帧、空间高度与宽度的三维潜特征网格，再按给定时间步块和宽高面块切分展开为一维长词元序列。看似温和的帧数与分辨率翻倍，经过三维展开后会让注意力矩阵边长急剧膨胀：例如二十秒七百二十帧级潜表往往切出八千到四万个时空词元，二次方注意力激活瞬间接管绝大部分加速卡显存。',
      'Video diffusion transformers operate on compressed 3D latent volumes produced by a variational autoencoder before partitioning along time, height, and width into flattened token sequences. Doubling frame rate or spatial frame dimensions multiplies sequence length aggressively: long clips routinely generate eight thousand to forty thousand tokens, turning quadratic attention score buffers and feed-forward activations into the primary HBM consumer.',
    ],
    [
      '工程部署上紧接着第二重放大器就是无分类器引导（Classifier-Free Guidance，简称 CFG）。每个去噪步模型都得算一遍条件提示驱动的特征，同时算一遍空提示无条件分支，最后把两条分支的预测按引导系数加权外推。当引导系数大于一时，若想压榨算力复用把条件与无条件样本拼接成两倍微批尺寸（Batched CFG）同时送入矩阵乘法，前向激活显存就同步翻番；一旦拼接峰值越过设备安全水位，引擎就必须退回两次独立微批顺序前向（Sequential CFG），用一点点计算耗时换回一半激活空间。',
      'Classifier-Free Guidance adds a second memory multiplier at every denoising step. Whenever guidance scale exceeds 1.0, inference runs both a conditioned forward pass and an unconditioned null-prompt pass before extrapolating their difference. Concatenating both branches along the batch axis (batched CFG) improves tensor-core utilization by doubling GEMM occupancy, yet immediately doubles intermediate activation memory; if batched buffers breach the runtime limit, the engine falls back to sequential CFG execution, saving half of the activation footprint at a modest throughput trade-off.',
    ],
    [
      '设三维潜空间网格维度为十六帧、六十四行、六十四列，采用二乘二乘二时空切块（pt=2, ph=2, pw=2），则三轴各自向上取整得出八乘三十二乘三十二，总共产生八千一百九十二个 DiT 时空词元。当引导系数为七点五时需运行双分支，隐藏层维度为两千零四十八、半精度两字节元素。单个双分支并发特征张量占据二乘八千一百九十二乘两千零四十八乘两字节，恰好等于六十七兆一千零八十八点六四万字节，也就是六十四兆字节（64 MiB）；一旦整个块激活乘以放大系数超过可用配额，账本必须自动切换成单分支顺序模式。',
      'Consider a 3D latent volume of (T=16, H=64, W=64) split by spatiotemporal patches (2, 2, 2). Ceiling division produces 8 by 32 by 32 equals 8192 transformer tokens. Under CFG guidance scale 7.5 with hidden width 2048 and 2-byte BF16 activations, a single paired activation slab across both branches occupies 2 * 8192 * 2048 * 2 = 67,108,864 bytes, or 64 MiB. When deeper multi-layer working buffers multiply past the per-step HBM ceiling, switching from batched to sequential mode drops memory by 50 percent cleanly.',
    ],
    [
      '进入实验前先手动算一遍十六乘六十四乘六十四经（2,2,2）切块、CFG 并发双分支在宽度两千零四十八半精度下的总激活字节数。随后思考两个临界情形：如果引导系数恰好等于或低于一点零，系统是否仍需额外运行无条件空白分支；以及潜空间尺寸不能被切块大小整除时采用向上补齐取整后词元总数如何计算。',
      'Before coding, calculate the exact BF16 bytes held by paired conditional and unconditional hidden tensors for 8192 tokens at hidden width 2048. Next examine two corner cases: whether guidance scale <= 1.0 needs a second branch at all (mult stays 1), and how non-divisible latent dimensions round up cleanly per axis using ceiling patch counts.',
    ],
    [
      '三维时空切块把体积潜网格映射为一维注意力词元序列，序列长度随时间步与面块尺寸成反比。',
      '3D patchification converts volumetric latents into flat token sequences whose length grows inversely with patch volume.',
    ],
    [
      '当合并 CFG 双分支导致激活峰值超过可用显存上限时，退回到双次顺序前向可立省一半显存。',
      'Falling back from batched CFG to sequential single-branch execution cuts activation footprint in half when HBM headroom tightens.',
    ],
  ],
  terms: [
    [
      'spatiotemporal-patchify',
      ['时空三维切块映射', 'Spatiotemporal 3D patchify'],
      [
        '按时间与高宽块步长将四维视频潜张量切割重排为一维时空词元序列的输入投影方式。',
        'Partitioning 3D video latents across time, height, and width into flattened 1D token streams for transformer attention.',
      ],
      [
        '木工把一整块长方原木沿长宽厚三向均等截断成规格完全一致的实木拼花小方块。',
        'Sawing a rectangular timber block evenly along length, width, and thickness into uniform parquet cubes.',
      ],
    ],
    [
      'cfg-dual-branch-batching',
      ['无分类器引导合批切换', 'CFG dual-branch batching'],
      [
        '根据空闲显存决策将有条件与无条件去噪前向拼批并行算或是拆为两次顺序算以控住激活峰。',
        'Choosing between concatenated parallel CFG passes or memory-saving sequential passes against runtime HBM limits.',
      ],
      [
        '制卡车间对双面覆膜工位做选择：台面够宽就两卷同时压过热辊，空间局促则正反分两轮进膜。',
        'Feeding card sheets through two parallel laminator rollers when workbench space permits, or running front and back sequentially when tight.',
      ],
    ],
  ],
  activity: {
    title: ['估算 3D Patchify 与 CFG 合批的激活字节', 'Estimate BF16 activation footprint for 3D Patchify + CFG batch'],
    prompt: [
      '三维潜网格 (16, 64, 64) 经 (2, 2, 2) 切块并启用双分支合批 CFG（倍数 2），隐藏宽 D = 2048，采用 2 字节 BF16 存储。这个合并后的潜隐状态张量占多少字节？',
      'Latents shaped (16, 64, 64) use (2, 2, 2) patches and batched CFG (mult = 2) at width D = 2048 in 2-byte BF16. How many bytes does the batched hidden tensor occupy?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 67108864,
      canonicalDisplay: '64 MiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先算三个维度的切块数：16/2 = 8，64/2 = 32，64/2 = 32。', 'Compute patch counts per axis: 16/2 = 8, 64/2 = 32, and 64/2 = 32.'],
      ['时空总词元数 S = 8 × 32 × 32 = 8192。', 'Multiply patch counts to get S = 8 * 32 * 32 = 8192 tokens.'],
      ['再乘以 CFG 分支数 2、宽度 2048 与每元素 2 字节。', 'Multiply 8192 tokens by CFG multiplier 2, width 2048, and 2 bytes per BF16 element.'],
      ['总乘积 2 × 8192 × 2048 × 2 = 67108864 字节 = 64 MiB。', 'Compute 2 * 8192 * 2048 * 2 = 67,108,864 bytes, or 64 MiB.'],
    ],
  },
  code: {
    key: 'ac01-dit-patchify-cfg-v1',
    dataSource: 'simulated',
    title: ['实现 3D 序列长度推算与 CFG 显存决策', 'Implement 3D patch token counting and CFG memory budgeting'],
    prompt: [
      '完成非整除向上取整的时空词元计算与按显存配额自动退避的 CFG 运行模式决策函数。',
      'Implement ceiling 3D patch token counting and HBM-capped selection between batched and sequential CFG execution.',
    ],
    hints: [
      [
        '向上取整切块数公式为 (dim + patch - 1) // patch；当 cfg_scale > 1.0 时分支倍数为 2，否则为 1。',
        'Use (dim + patch - 1) // patch per axis; set CFG multiplier to 2 when cfg_scale > 1.0 else 1.',
      ],
      [
        '计算合并字节时先把单一分支激活字节算出，再与双分支 2 倍结果比较 mem_cap_mb * 1024 * 1024。',
        'Compute single-branch bytes first, double for batched mode, and test against mem_cap_mb * 1024 * 1024.',
      ],
      [
        '若合批即超上限，则把模式置为 "sequential" 并汇报单分支峰值 MiB 与合规布尔值。',
        'When batched bytes exceed cap, select "sequential", report single-branch MiB, and check if sequential fits.',
      ],
      [
        `# 3D 时空切块词元与 CFG 引导倍乘计算
if pt <= 0 or ph <= 0 or pw <= 0 or t_lat <= 0 or h_lat <= 0 or w_lat <= 0:
    return [0, 1, 0]
seq_len = ((t_lat + pt - 1) // pt) * ((h_lat + ph - 1) // ph) * ((w_lat + pw - 1) // pw)
mult = 2 if cfg_scale > 1.0 else 1
return [seq_len, mult, seq_len * mult]`,
        `# 3D patch sequence length and CFG multiplier
if pt <= 0 or ph <= 0 or pw <= 0 or t_lat <= 0 or h_lat <= 0 or w_lat <= 0:
    return [0, 1, 0]
seq_len = ((t_lat + pt - 1) // pt) * ((h_lat + ph - 1) // ph) * ((w_lat + pw - 1) // pw)
mult = 2 if cfg_scale > 1.0 else 1
return [seq_len, mult, seq_len * mult]`,
      ],
    ],
    steps: [
      {
        signature: 'compute_spatiotemporal_seq(t_lat, h_lat, w_lat, pt, ph, pw, cfg_scale)',
        input: [
          '潜特征维度 (t_lat, h_lat, w_lat)、切块步长 (pt, ph, pw) 与浮点数引导强度 cfg_scale。',
          'Latent dimensions (t_lat, h_lat, w_lat), patch sizes (pt, ph, pw), and float cfg_scale.',
        ],
        edge: [
          '任意尺寸或切块步长 <= 0 时返回 [0, 1, 0]；非整除按维向上取整填充；仅当 cfg_scale > 1.0 时倍数为 2。',
          'Return [0, 1, 0] if any dimension/patch <= 0; ceiling-pad non-multiples; set cfg_mult = 2 only when cfg_scale > 1.0.',
        ],
        guide: [
          '返回 [seq_len, cfg_mult, seq_len * cfg_mult]。',
          'Return [seq_len, cfg_mult, seq_len * cfg_mult].',
        ],
        implementation: `if pt <= 0 or ph <= 0 or pw <= 0 or t_lat <= 0 or h_lat <= 0 or w_lat <= 0:
    return [0, 1, 0]
nt = (t_lat + pt - 1) // pt
nh = (h_lat + ph - 1) // ph
nw = (w_lat + pw - 1) // pw
seq_len = nt * nh * nw
mult = 2 if float(cfg_scale) > 1.0 else 1
return [seq_len, mult, seq_len * mult]`,
      },
      {
        signature: 'budget_cfg_memory(batch, seq_len, hidden_dim, elem_bytes, activation_factor, mem_cap_mb)',
        input: [
          '微批大小、词元长度、隐藏宽、单元素字节、缓冲放大倍数与显存上限（MiB）。',
          'Batch size, token seq_len, hidden_dim, elem_bytes, activation_factor, and memory limit mem_cap_mb.',
        ],
        edge: [
          '优先选 "batched"；仅当双分支超出 mem_cap_mb 时退回 "sequential" 并核对单分支是否低于上限，数值保留两位小数。',
          'Prefer "batched" when 2 * seq_mb <= mem_cap_mb; fall back to "sequential" otherwise and verify sequential <= mem_cap_mb.',
        ],
        guide: [
          '返回 [chosen_mode, used_mb_rounded_2, fits_cap]。',
          'Return [chosen_mode, round(used_mb, 2), used_mb <= mem_cap_mb].',
        ],
        implementation: `seq_bytes = int(batch) * int(seq_len) * int(hidden_dim) * int(elem_bytes) * int(activation_factor)
seq_mb = seq_bytes / (1024.0 * 1024.0)
batched_mb = 2.0 * seq_mb
if batched_mb <= mem_cap_mb:
    return ["batched", round(batched_mb, 2), True]
return ["sequential", round(seq_mb, 2), seq_mb <= mem_cap_mb]`,
      },
    ],
  },
})

export const ac02 = defineUnit({
  id: 'AC02',
  prerequisites: ['AC01', 'G02', 'K01'],
  title: ['Ulysses 序列并行双向转置与全注意力验证', 'Ulysses sequence parallelism and bidirectional attention equivalence'],
  objective: [
    '借助两次多对多集合转置（all_to_all）在序列切分与注意力头切分布局间切换，并在四进程 Gloo 上达成全双向注意力零误差等价。',
    'Transpose layouts between sequence-sharded and head-sharded partitions via symmetric all_to_all collectives on 4 Gloo ranks with exact bidirectional attention equivalence.',
  ],
  summary: [
    '扩散视频模型需要所有帧与全画幅斑块两两全双向互看。Ulysses 并行先把按序列切分的 QKV 经 all_to_all 转置为按头切分执行全局点积，算完后再原路转置拼回序列分片。',
    'Video DiTs require full bidirectional attention across every spatial and temporal token. Ulysses transposes sequence shards to head shards via all_to_all for exact full-sequence attention, then reverses the layout.',
  ],
  diagram: `\`\`\`text
rank r holds Q/K/V [S/P, H, D]
   |-- chunk H across P -> dist.all_to_all --> [S, H/P, D] (full sequence for local heads)
   |                                                |
   |                                  exact full softmax(QK^T/sqrt(D))V
   |                                                |
   +<-- chunk S across P <- dist.all_to_all <-------+  returns [S/P, H, D]
\`\`\``,
  paragraphs: [
    [
      '自回归大语言模型长上下文常采用基于环形点对点传递的 Ring Attention，原因在于因果掩码可以让早期分片和后期块传输高效重叠且每次仅单向移动键值块。但在视频 DiT 里，第一帧背景和最后一帧前景必须毫无遮挡地执行全双向自注意力（Bidirectional Full Attention），而且高维潜视频在节点内通常只有四到八张紧耦合高速互联加速卡。如果强行套用多轮环形传块，流水级之间多轮同步与键值中转会白白放慢局部热点头计算。',
      'Autoregressive LLMs often favor Ring Attention because causal masks pair naturally with multi-step peer-to-peer KV passing. In video DiTs, however, frames and spatial tiles attend bidirectionally across the entire clip without causal masking, and deployments typically span four to eight fast-interconnected GPUs inside one server or compact island. Multi-hop KV ring forwarding pays repeated launch and buffer-stitching latency across non-causal full attention matrices.',
    ],
    [
      'DeepSpeed Ulysses 给出了更干脆的解法：既然每张卡拿到了全部词元序列的四分之一、却带有完整的全部注意力头，那就直接调用集合多对多通信（dist.all_to_all）执行一次分布式维度转置。转置完成后，每张卡拿到了横跨整条视频从头到尾的完整序列长度 S，但只负责总数除以世界规模（H / P）的少数几个独立注意力头。于是本地无需任何通信改写，直接把单机完整缩放点积注意力算出，然后再通过一次反向 all_to_all 把结果从头切分变回序列切分输出给后层残差网络。',
      'DeepSpeed Ulysses resolves bidirectional full attention with clean collective dimension transposes. Initially, each rank owns one sequence shard [S/P, H, D] across all H attention heads. Executing dist.all_to_all on Q, K, and V redistributes data along the head axis so each rank temporarily holds the full sequence length [H/P, S, D] for its slice of independent heads. Every rank then computes exact dense softmax attention locally with zero further communication, followed by one reverse dist.all_to_all restoring [S/P, H, D] sequence shards for downstream linear layers and layer norms.',
    ],
    [
      '设世界并行度 P 为四、总序列长度 S 为十六、共八个注意力头、单头维度 D 为四。最初每张卡局部持有的 Q 形状为 [4, 8, 4]。沿着注意力头维把八个头切成四份，每份形状为 [4, 2, 4]，经过前向 all_to_all 交换后再把四份长度为四的序列首尾拼接，每张卡就齐备了 [16, 2, 4] 的全序列数据、独占两个完整注意力头。经过完整十六乘十六点积与软最大值归一化后，将结果切回四段序列各送一轮反向 all_to_all 并沿头维合并，还原后的 [4, 8, 4] 与把四个分片并在一张卡上直接跑全注意力再切片的结果在浮点精度误差一万分之一以内全等。',
      'With world size P = 4, total tokens S = 16, total heads H = 8, and head width D = 4, each rank begins holding a shard of shape [4, 8, 4]. Splitting heads into P = 4 chunks gives four tensors of shape [4, 2, 4]. After forward dist.all_to_all on Q, K, and V and concatenating along the sequence axis, every rank owns shape [16, 2, 4], representing the complete 16-token sequence for 2 heads. Local full-sequence bidirectional attention yields [2, 16, 4], and the reverse dist.all_to_all returns [4, 8, 4] outputs matching single-device reference attention within floating-point rounding tolerances.',
    ],
    [
      '编写四进程代码前请核对好两处张量维度顺序陷阱：第一，点积矩阵乘法期望布局是头维度最前、序列其次，因此从 [S, H_local, D] 进入本地注意力前必须先执行维度重排换为 [H_local, S, D]，算完输出后切记立刻重排回 [S, H_local, D] 再切分发送；第二，送入 dist.all_to_all 的所有分块张量都必须调用 .contiguous() 保证底层步幅连续，否则多进程通信读取到非连续切片就会产生错位乱码。',
      'Watch two layout invariants closely before coding: first, local batched attention expects [H_local, S, D], so transpose dim 0 and dim 1 before dot products and transpose back afterward prior to splitting along S; second, always call .contiguous() on chunks handed to dist.all_to_all so collective buffers copy exact adjacent memory offsets rather than strided views.',
    ],
    [
      'Ulysses 序列并行仅通过前向与反向两次 all_to_all 布局转置即可零近似复现全双向时空注意力。',
      'Ulysses sequence parallelism computes exact non-causal bidirectional attention using forward and inverse all_to_all layout transposes.',
    ],
    [
      '张量块进入多进程多对多传输前必须保证物理步幅连续，且总头数能整除并行度以均衡切分计算负载。',
      'Chunks entering dist.all_to_all must be physically contiguous and evenly divide head count H across world ranks.',
    ],
  ],
  terms: [
    [
      'ulysses-sequence-parallel',
      ['Ulysses 序列并行', 'Ulysses sequence parallelism'],
      [
        '通过集合 all_to_all 在序列并行与头并行之间转置张量布局以高效支持双向全视频注意力的并行策略。',
        'A distributed strategy switching between sequence-sharded and head-sharded layouts via all_to_all for exact bidirectional attention.',
      ],
      [
        '四位速记员各自记录同一段录音的四分之一时区文稿，临时交换活页使每人专责一位发言人全程校对后再拼回原页序。',
        'Four stenographers transcribe consecutive quarters of a recording, swap sheets so each edits one speaker end-to-end, then return pages to timeline order.',
      ],
    ],
    [
      'head-to-sequence-alltoall',
      ['头维与序列维多对多转置', 'Head-to-sequence all-to-all'],
      [
        '各进程先把本地张量沿头维（或序列维）均匀切片并通过 dist.all_to_all 成对重排组装完整另一维度。',
        'Partitioning local tensors along heads or tokens and exchanging slices via dist.all_to_all to reconstruct the full complementary axis.',
      ],
      [
        '四桌牌手将手里混花色的四副散牌按四种花色分类派发给对应桌长，使每位桌长立刻集齐一门完整长顺子。',
        'Four tables deal mixed-suit hands across tables by suit so each dealer holds one unbroken full-deck sequence of a single suit.',
      ],
    ],
  ],
  activity: {
    title: ['辨析 Ulysses 与 Ring 在全视频注意力上的本质差异', 'Distinguish Ulysses from Ring Attention on bidirectional video'],
    prompt: [
      '在四卡高速互联机器上训练全双向视频 DiT 时，DeepSpeed Ulysses 如何仅凭本地标准注意力算子得出全序列准确结果？',
      'During 4-GPU training of a bidirectional video DiT, how does Ulysses compute exact full-sequence attention with local attention kernels?',
    ],
    quiz: {
      correctOptionId: 'transpose',
      options: [
        {
          id: 'transpose',
          label: {
            zh: '用前向 all_to_all 把序列切分转成按注意力头切分（含完整 S 长度），算完后再反向转置回序列切分',
            en: 'Transpose from sequence-sharded to head-sharded via all_to_all so each rank sees full S, then transpose back',
          },
        },
        {
          id: 'drop_cross',
          label: {
            zh: '每张卡只与本机序列分片内邻帧做局部注意力并抛弃跨卡帧关联',
            en: 'Restrict every GPU to local-chunk self-attention and discard cross-shard temporal dependencies',
          },
        },
        {
          id: 'replicate',
          label: {
            zh: '通过 all_gather 把全部长序列张量复制四份给每张卡，同时保留全部注意力头重算四遍',
            en: 'Replicate the entire full-sequence Q, K, and V across every rank and redundantly compute all heads on every GPU',
          },
        },
      ],
    },
    hints: [
      ['重点对比注意力矩阵的切分维度：序列维 vs 头维。', 'Compare which tensor axis is sharded during attention computation: sequence vs attention heads.'],
      ['只要某个维度集齐了全部长度，沿另一维互不依赖的计算就能完全在本地无通信完成。', 'Independent heads require no cross-head communication once the full token sequence resides on the rank.'],
      ['全连接点积之后需要把特征拼回原来的序列分片布局以便后续线性层计算。', 'Downstream sequence-sharded MLP and norms expect [S/P, H, D] layout restored after attention.'],
      ['一次去、一次回的对称 all_to_all 正是 Ulysses 的标志性通信结构。', 'Select the answer describing forward and reverse all_to_all transposes between sequence and head sharding.'],
    ],
  },
  code: {
    key: 'ac02-ulysses-sp-v1',
    dataSource: 'simulated',
    profile: 'distributed-gloo',
    imports: 'import math\nimport torch\nimport torch.distributed as dist',
    title: ['实现无因果全双向注意力与四进程 Ulysses 序列并行', 'Implement bidirectional attention and 4-rank Ulysses all-to-all'],
    prompt: [
      '实现高精度缩放点积双向注意力核函数，并在四进程 Gloo 上通过对称 dist.all_to_all 验证序列分片输出的全局一致性。',
      'Build the exact non-causal scaled dot-product kernel and 4-rank Gloo Ulysses attention via symmetric dist.all_to_all.',
    ],
    hints: [
      [
        '双向注意力先按 last_dim 计算缩放分数 q @ k.transpose(-1, -2) / math.sqrt(d)，不对上三角做掩码遮蔽，再行维度 softmax 并乘 v。',
        'Compute q @ k.transpose(-1, -2) / math.sqrt(d) without upper-triangular masking, apply softmax(-1), and multiply v.',
      ],
      [
        '前向转置：将 [S_local, H, D] 沿 dim=1 切成 world 份列表（确保 .contiguous()），调用 dist.all_to_all 收齐后再沿 dim=0 拼为 [S_full, H_local, D]。',
        'Split [S_local, H, D] across heads with .contiguous(), call dist.all_to_all, then cat gathered chunks on dim=0.',
      ],
      [
        '注意在本地注意力前后切换 [S_full, H_local, D] 与 [H_local, S_full, D]，算完再沿 S 切 world 份做反向 dist.all_to_all 并沿 H 合并。',
        'Permute [S_full, H_local, D] -> [H_local, S_full, D] around local attention, then split on S for reverse all_to_all.',
      ],
      [
        `# 借助对称 all_to_all 实现序列切分与头切分转置
def _a2a(chunks):
    out = [torch.empty_like(chunks[0]) for _ in chunks]
    dist.all_to_all(out, [c.contiguous() for c in chunks])
    return out
world = dist.get_world_size()
q_h, k_h, v_h = [torch.cat(_a2a(list(t.chunk(world, dim=1))), dim=0).transpose(0, 1) for t in (q_shard, k_shard, v_shard)]`,
        `# Bidirectional Sequence <-> Head transpose via symmetric all_to_all
def _a2a(chunks):
    out = [torch.empty_like(chunks[0]) for _ in chunks]
    dist.all_to_all(out, [c.contiguous() for c in chunks])
    return out
world = dist.get_world_size()
q_h, k_h, v_h = [torch.cat(_a2a(list(t.chunk(world, dim=1))), dim=0).transpose(0, 1) for t in (q_shard, k_shard, v_shard)]`,
      ],
    ],
    steps: [
      {
        signature: 'compute_bidirectional_attention(q, k, v)',
        input: [
          '三维浮点张量 q, k, v，形状均为 [heads, seq_len, head_dim]（若传入 Python 列表请转换或用列表输入等价支持）。',
          '3D float tensors q, k, v of shape [heads, seq_len, head_dim].',
        ],
        edge: [
          '绝不加因果下三角掩码；采用数值稳定的最大减值 softmax（torch.softmax(..., dim=-1)）。',
          'Never apply causal masks; compute exact scaled dot-product attention with torch.softmax over dim=-1.',
        ],
        guide: [
          'scores = torch.matmul(q, k.transpose(-1, -2)) / math.sqrt(q.shape[-1])；返回 torch.matmul(probs, v)。',
          'Compute scores = torch.matmul(q, k.transpose(-1, -2)) / math.sqrt(q.shape[-1]) and return softmax(scores) @ v.',
        ],
        implementation: `d = q.shape[-1]
scores = torch.matmul(q, k.transpose(-1, -2)) / math.sqrt(float(d))
probs = torch.softmax(scores, dim=-1)
return torch.matmul(probs, v)`,
      },
      {
        signature: 'ulysses_sequence_attention(q_shard, k_shard, v_shard)',
        input: [
          '三个局部序列分片张量，形状均为 [S_local, H_total, D]，其中 H_total 可被 world_size 整除。',
          'Local sequence shards q_shard, k_shard, v_shard of shape [S_local, H_total, D] with H_total divisible by world_size.',
        ],
        edge: [
          '必须通过 dist.all_to_all 完成 Q/K/V 前向转置与结果反向转置；返回还原后的局部序列输出张量 [S_local, H_total, D]。',
          'Use dist.all_to_all for both sequence-to-head and head-to-sequence transposes; return restored [S_local, H_total, D].',
        ],
        guide: [
          '先沿 dim=1 切成 world 份做前向 all_to_all 并拼成 [H_local, S_total, D] 算双向注意力，再沿 S 切片做反向 all_to_all 并沿 dim=1 拼接。',
          'All-to-all head slices to [H_local, S_total, D], evaluate compute_bidirectional_attention, then reverse all-to-all sequence slices.',
        ],
        implementation: `world = dist.get_world_size()
def _exchange(chunks):
    ins = [c.contiguous() for c in chunks]
    outs = [torch.empty_like(c) for c in ins]
    dist.all_to_all(outs, ins)
    return outs
q_h = torch.cat(_exchange(list(q_shard.chunk(world, dim=1))), dim=0).transpose(0, 1).contiguous()
k_h = torch.cat(_exchange(list(k_shard.chunk(world, dim=1))), dim=0).transpose(0, 1).contiguous()
v_h = torch.cat(_exchange(list(v_shard.chunk(world, dim=1))), dim=0).transpose(0, 1).contiguous()
attn = compute_bidirectional_attention(q_h, k_h, v_h).transpose(0, 1).contiguous()
out_chunks = _exchange(list(attn.chunk(world, dim=0)))
return torch.cat(out_chunks, dim=1).contiguous()`,
      },
    ],
  },
})

export const ac03 = defineUnit({
  id: 'AC03',
  prerequisites: ['AC02', 'N01'],
  widget: 'diffusion-pipeline',
  title: ['去噪步间特征缓存复用（TeaCache）', 'TeaCache inter-step residual reuse and error thresholding'],
  objective: [
    '累计相邻去噪步的时间嵌入变换量作为漂移代理指标，在可控阈值下条件跳步并复用缓存残差。',
    'Accumulate per-step timestep modulation deltas as a proxy drift accumulator to conditionally skip DiT blocks and reuse cached residuals.',
  ],
  summary: [
    '扩散生成中段相邻去噪步的高维网络残差非常相近。TeaCache 用轻量调制差分累计量衡量特征漂移，安全范围内直接复用上一步网络输出从而省去海量 DiT 算力。',
    'Consecutive mid-trajectory denoising steps produce nearly invariant DiT residuals. TeaCache accumulates lightweight modulation deltas to trigger safe block-skip cache hits and slash generation latency.',
  ],
  diagram: `\`\`\`text
step t: anchor step -> compute DiT -> save residual cache, accum = 0
        non-anchor  -> accum + delta[t] < cache_threshold ?
                         |-- yes -> SKIP DiT, emit cached_residual
                         +-- no  -> COMPUTE DiT, refresh cache, accum = 0
\`\`\``,
  paragraphs: [
    [
      '观察一个五十步视频去噪全过程，会发现结构演化极其不均匀：最初三五步负责确立整段场景宏观布局与运动轨迹，最后数步负责精修皮肤纹路与边缘锐度，而居中二十步到第四十步之间的相邻步长里，主干 DiT 块输出的残差偏移特征矩阵往往变动微乎其微。如果每一小步都要让上百层多头自注意力与前馈网络把几万个词元严丝合缝重算一遍，就会将大片宝贵计算周期浪费在近似恒等输出上。',
      'Across a 50-step diffusion rollout, latent evolution is uneven: early steps lock in scene layout and motion arcs while final steps polish crisp details, yet through the long middle stretch consecutive transformer residual outputs barely change. Recomputing full self-attention and MLP stacks across tens of thousands of tokens at every single step wastes tremendous GPU time recalculating nearly identical tensor offsets.',
    ],
    [
      '时间步感知缓存（TeaCache）用极小代价解决判断准则难题：系统不必运行重型主干层才知晓残差是否改变，只需在进入首层之前把时间步条件嵌入向量与上一轮实际计算步之间的相对变化幅度累加入漂移计数器（accum）。当累计偏移量仍严格低于安全容忍阈值、且当前步不是受保护的锚点步时，调度器便果断跳过整组 DiT 计算块并原地复用缓存残差；只要下一次累计误差跨过门限或触及结尾锚点步，就重启完整推理并刷新缓存且把漂移计数清零。',
      'Timestep-Embedding Aware Cache (TeaCache) detects cacheable steps almost for free before launching heavy DiT layers. It adds the relative change in timestep modulation delta into a running drift accumulator. As long as the cumulative delta remains strictly below cache_threshold and the step is not a pinned anchor step (such as the opening step or final step), the scheduler skips all transformer blocks and reuses the last cached residual. Whenever accumulated drift reaches the threshold or hits an anchor step, full compute executes cleanly, refreshes cached output, and resets the accumulator to zero.',
    ],
    [
      '看右边模拟器中五步（或五十步）下的对照曲线：默认全步去噪需要耗尽整段五十步计算，单条潜视频耗时逾四十五秒；把门限调至零点一并启用 TeaCache 后，约有四成二的中段去噪步安全命中缓存跳步，耗时直线降到二十六秒上下且累计残差漂移量仅略高于百分之四。继续看参数扫描（0.02、0.05、0.1、0.2）：若一串十步的调制步差为 [0.03, 0.03, 0.03, 0.08, 0.02, ...]、首尾零号与九号强制锚定重算，门限零点一会在第零步算出基线、一与二步合计仅零点零六小于零点一全部跳过，到第三步累计达零点一四越线触发重算并归零，一步步精细控住整体保真度。',
      'In the simulator panel, switching a 50-step clip from full denoise to TeaCache at threshold 0.10 lifts cache skip hits above 40 percent, dropping latency from ~45 seconds toward ~26 seconds with minor estimated drift. At the step level across thresholds [0.02, 0.05, 0.1, 0.2], suppose non-anchor steps show deltas [0.03, 0.03, 0.03, 0.08]: at threshold 0.10, steps 1 (0.03) and 2 (0.06) remain below 0.10 and reuse cached features, while step 3 reaches 0.14 >= 0.10, forcing fresh recompute and resetting accum to 0. Higher thresholds skip aggressively at slightly higher trajectory drift.',
    ],
    [
      '动手写步调度函数前先梳理清楚在模拟器中观察到的现象：当切换为 TeaCache 模式后，随着 cacheThreshold 从零点零二递增到零点二，有效加速比与漂移估计是如何反向拉扯的。随后核对两点边界逻辑：首尾锚点步即使步差为零也绝不可跳过，同时只有发生真跳过时才累增漂移计分器；一旦触发真计算，漂移计数立刻归零为后续区间重开新局。',
      'First inspect the trade-off inside the simulator across full_denoise and teacache at varying drift thresholds. Next verify two scheduling invariants before coding: pinned anchor steps must always compute regardless of delta magnitude, and executing full compute immediately clears accumulated drift back to zero rather than carrying stale residual debt past a refresh.',
    ],
    [
      '基于调制增量的累积阈值控制能在几乎零额外开销下准确命中安全的去噪跳步区间。',
      'Cumulative modulation-delta thresholding locates safe denoising steps to skip with negligible scheduling overhead.',
    ],
    [
      '必须在重算刷新的同一时刻将漂移累计值清零并保留首尾锚点步，防止生成结尾出现细节坍糊。',
      'Resetting drift accumulators upon cache refresh and pinning boundary anchors preserves sharp structure at step zero and finish.',
    ],
  ],
  terms: [
    [
      'teacache-residual-reuse',
      ['TeaCache 步间残差复用', 'TeaCache inter-step residual reuse'],
      [
        '当相邻去噪步的时间条件调制漂移未破阈值时直接沿用上次计算的 DiT 网络输出以加速采样。',
        'Reusing the previously evaluated DiT residual block output when cumulative timestep modulation delta stays below tolerance.',
      ],
      [
        '气象站看到今晨气压变化幅度极小，直接沿用昨日绘好的高空等压线底图而暂不启动全网流体仿真计算。',
        'A weather desk reuses yesterday’s upper-air pressure contour overlay on calm mornings until barometric shift exceeds tolerance.',
      ],
    ],
    [
      'denoise-drift-threshold',
      ['去噪累积漂移门限', 'Denoise cumulative drift threshold'],
      [
        '控制连续跳过 DiT 主干步的最大可容忍相对特征漂移总量，跨越即强制重算刷新缓存。',
        'Upper tolerance on summed step-to-step feature deltas before forcing full transformer recomputation and resetting error.',
      ],
      [
        '恒温箱设定死区回差带宽：只要室内温降累计还没跌出设定容差，锅炉维持休眠以免频繁启停磨损阀门。',
        'A thermostat hysteresis band holding the furnace idle until cumulative room heat loss drops beyond the preset drift allowance.',
      ],
    ],
  ],
  activity: {
    title: ['探索 TeaCache 跳步阈值与漂移折中关系', 'Explore TeaCache threshold vs speedup and drift'],
    prompt: [
      '在模拟器中保持步数与序列长度相同，记录“全步完整去噪”与“TeaCache 条件跳步”的一对对比观测，查看加速比与累积漂移如何变化。',
      'Record paired observations between full_denoise and teacache at matching step count and sequence length to inspect speedup vs drift.',
    ],
    simulator: {
      widget: 'diffusion-pipeline',
      goalDescription: {
        zh: '在同一负载下分别观测 full_denoise 与 teacache，确认 TeaCache 降低单条视频生成时延。',
        en: 'Record paired full_denoise vs teacache runs verifying lower video generation latency.',
      },
    },
    hints: [
      ['先在默认全步模式下点击记录，或直接选择预设“全步去噪基线”。', 'Record or stay on the full-step baseline first, keeping sequence length and step count fixed.'],
      ['随后切换到“TeaCache 条件跳步”记录配对数据。', 'Next switch policy to TeaCache conditional skip to emit the paired lower-latency entry.'],
      ['留意“缓存命中跳步率”百分比与右侧三条采样步数点的斜率变化。', 'Watch how cache skip percentage and plot slopes diverge as sampling steps rise from 25 to 100.'],
      ['试调节阈值至 0.02 与 0.2，观察加速倍率与漂移估计的一升一降。', 'Compare threshold 0.02 versus 0.2 to examine how speedup trades off against residual drift.'],
    ],
  },
  code: {
    key: 'ac03-teacache-reuse-v1',
    dataSource: 'simulated',
    title: ['实现 TeaCache 调度判定与缓存残差重建', 'Implement TeaCache step scheduling and residual reconstruction'],
    prompt: [
      '实现根据调制漂移阈值决策跳步清单的函数，以及基于该调度表重建输出并度量最大误差的模拟函数。',
      'Complete cumulative-drift step scheduling and trace reconstruction measuring compute steps and peak residual error.',
    ],
    hints: [
      [
        '对每一步先检查是否属于强制锚点（或索引 0）；锚点必须输出 "compute" 并把累加器 accum 清零为 0.0。',
        'Check anchor membership (including step 0) first; anchors always output "compute" and reset accum = 0.0.',
      ],
      [
        '非锚点步把 accum + step_deltas[i] 与 cache_threshold 比较，严格小于才记 "skip" 并更新累加器；否则重算清零。',
        'For non-anchors, skip only when accum + step_deltas[i] < cache_threshold; otherwise recompute and reset accum = 0.0.',
      ],
      [
        '重建循环若碰到 "compute" 则采用真值 clean_residuals[t] 并刷新缓存；碰到 "skip" 则复用最近一次缓存向量并算逐元素误差。',
        'During reconstruction, copy clean_residuals[t] into cache on "compute" and emit cached vector on "skip", tracking max abs error.',
      ],
      [
        `# 判断单步执行策略并维护累积漂移
accum, anchors, decisions = 0.0, set(anchor_steps), []
for idx, delta in enumerate(step_deltas):
    must = idx == 0 or idx in anchors or accum + delta >= cache_threshold
    decisions.append("compute" if must else "skip")
    accum = 0.0 if must else accum + delta
return [decisions, decisions.count("compute"), decisions.count("skip")]`,
        `# Decide per-step compute/skip with drift reset
accum, anchors, decisions = 0.0, set(anchor_steps), []
for idx, delta in enumerate(step_deltas):
    must = idx == 0 or idx in anchors or accum + delta >= cache_threshold
    decisions.append("compute" if must else "skip")
    accum = 0.0 if must else accum + delta
return [decisions, decisions.count("compute"), decisions.count("skip")]`,
      ],
    ],
    steps: [
      {
        signature: 'plan_teacache_steps(step_deltas, cache_threshold, anchor_steps)',
        input: [
          'step_deltas 为非负浮点步漂移列表，cache_threshold 为浮点门限，anchor_steps 为强制重算下标列表。',
          'step_deltas is a non-negative float list; cache_threshold is float tolerance; anchor_steps is list of forced indices.',
        ],
        edge: [
          '空列表返回 [[], 0, 0]；下标 0 始终强制重算；仅当 accum + delta < cache_threshold（严格小于）且非锚点时允许跳过。',
          'Return [[], 0, 0] if empty; step 0 always computes; skip strictly when non-anchor and accum + delta < cache_threshold.',
        ],
        guide: [
          '返回 [decisions_list, compute_count, skip_count]。',
          'Return [decisions_list, compute_count, skip_count].',
        ],
        implementation: `if not step_deltas:
    return [[], 0, 0]
anchors = set(anchor_steps)
accum = 0.0
decisions = []
for idx, delta in enumerate(step_deltas):
    cand = accum + float(delta)
    if idx == 0 or idx in anchors or cand >= float(cache_threshold):
        decisions.append("compute")
        accum = 0.0
    else:
        decisions.append("skip")
        accum = cand
return [decisions, decisions.count("compute"), decisions.count("skip")]`,
      },
      {
        signature: 'reconstruct_teacache_trace(clean_residuals, step_deltas, cache_threshold, anchor_steps)',
        input: [
          'clean_residuals 为每步对应的精确二维特征向量列表，其余参数与规划函数相同。',
          'clean_residuals is a list of per-step reference float vectors matching step_deltas length.',
        ],
        edge: [
          '空序列返回 [[], 0, 0.0]；使用上一步计划输出按步更新/复用，准确给出与真值之间的最大绝对偏差。',
          'Return [[], 0, 0.0] if empty; refresh cached vector on "compute", reuse on "skip", and track peak elementwise abs diff.',
        ],
        guide: [
          '先调用 plan_teacache_steps 获取决策列表，再逐帧组装输出并返回 [outputs, compute_count, max_abs_err]。',
          'Invoke plan_teacache_steps, construct per-step cached outputs, and return [outputs, compute_count, max_abs_err].',
        ],
        implementation: `if not clean_residuals:
    return [[], 0, 0.0]
decisions, computes, _ = plan_teacache_steps(step_deltas, cache_threshold, anchor_steps)
outputs = []
cached = None
max_err = 0.0
for idx, dec in enumerate(decisions):
    ref = [float(x) for x in clean_residuals[idx]]
    if dec == "compute" or cached is None:
        cached = list(ref)
        outputs.append(list(cached))
    else:
        outputs.append(list(cached))
        for a, b in zip(cached, ref):
            err = abs(a - b)
            if err > max_err:
                max_err = err
return [outputs, computes, max_err]`,
      },
    ],
  },
})

export const ac04 = defineUnit({
  id: 'AC04',
  prerequisites: ['AC03', 'C01'],
  title: ['3D VAE 时空分块解码与重叠羽化拼接', '3D VAE spatiotemporal tiled decoding and overlap-add feathering'],
  objective: [
    '把高帧率高分辨视频潜空间拆分为带安全交叠区的时空瓦片按序解码，再用对称线性羽化权重消除拼接接缝。',
    'Slice large video latents into bounded overlapping tiles for tiled 3D VAE decoding and blend boundaries with symmetric linear overlap-add ramps.',
  ],
  summary: [
    '整段长视频直接喂进 3D VAE 上采样解码器会让空间激活体积膨胀几十倍并冲爆显存。采用分块切窗并辅以交叠区线性权重羽化融合，即可在恒定单块显存上限内稳定出片且零视觉接缝。',
    'Full-clip 3D VAE upsampling multiplies activation volumes into tens of gigabytes. Decoding bounded overlapping tiles and blending joints via linear overlap-add feathering bounds HBM while preventing visible seams.',
  ],
  diagram: `\`\`\`text
tile 0: [0 ........ 6]      overlap zone [4, 6] weights:
tile 1:      [4 ........ 10]   outgoing = [0.75, 0.25]
tile 2:           [8 .... 12]  incoming = [0.25, 0.75]  --> sum = 1.0 everywhere
\`\`\``,
  paragraphs: [
    [
      '前面 DiT 去噪是在经过时间下采样四倍、空间下采样八倍的压缩潜空间上跑完的，到了生成最后一步必须由 3D 变分自编码器的解码器把紧凑潜张量上采样还原成红绿蓝像素帧。由于空间宽度、高度以及时序帧数全部按倍率展开，像素解码器中间卷积层激活体积往往比 DiT 本身还要惊人：一条五秒高分辨视频在解码末段的特征张量轻易跨越几十吉字节，单卡极易在这最后临门一脚惨遭 OOM 中断。',
      'Because DiTs denoise in a heavily compressed 3D latent grid, the final generation stage relies on a 3D VAE decoder to upsample spatial height, width, and frame depth back into RGB pixels. Expanding width, height, and temporal length simultaneously causes middle decoder feature maps to mushroom far beyond DiT working buffers. Decoding an entire 720p clip in a single forward pass demands tens of gigabytes of temporary activation memory and frequently triggers late-stage OOM failures.',
    ],
    [
      '工业界标准解法是时空分块解码（Tiled 3D VAE）结合重叠羽化拼接（Overlap-Add Feathering）。解码器不再吞下整段潜视频，而是按固定瓦片步长每次只解算一小块窗口（例如十六帧、宽两百五十六像素），使工作显存死死锁定在单块常数峰值之内。如果块与块之间生硬对齐截断，由于三维卷积与组归一化边缘感受野差异，交界帧或拼接边就会出现明显的闪烁方格线。因此相邻窗口特意保留若干个像素或帧的重叠区，并用严格互补的对称线性渐变权重平滑过渡。',
      'Production inference resolves this bottleneck via 3D tiled decoding paired with overlap-add feathering. Rather than feeding the full latent volume at once, the runtime sweeps a fixed-budget sliding tile window across time and space so peak HBM never exceeds a single tile allocation. Naive hard cuts between adjacent tiles leave visible flickering grids or color steps along borders because 3D convolutions lose context at crop boundaries. Keeping a shared overlap margin between consecutive tiles and applying strictly complementary linear feathering ramps eliminates boundary discontinuities completely.',
    ],
    [
      '考察一维十二步信号按瓦片宽六、交叠宽二进行滑动切块，有效前进跨度为六减二等于四，生成 [0,6]、[4,10]、[8,12] 三段区间。相邻片段恰好在索引四五以及索引八九共有两个交叠样点。羽化算法将左块末尾权重按 ((overlap - 1 - k + 0.5) / overlap) 线性降为 [0.75, 0.25]，同时将右块起首权重按 ((k + 0.5) / overlap) 线性升为 [0.25, 0.75]，对应点之和恒等于一点零；而非重叠中心区权重大于零且唯一覆盖，全序列加权求和除权之和就能按任意平滑曲线无损复原常值与过渡信号。',
      'Consider tiling a length-12 axis with tile size 6 and overlap 2. The stride equals 6 minus 2 = 4, emitting intervals [0, 6], [4, 10], and [8, 12], sharing exact 2-element borders [4, 6] and [8, 10]. Along a border index k in 0..overlap-1, the outgoing tail receives linear ramp ((overlap - 1 - k + 0.5) / overlap) giving [0.75, 0.25], while the incoming head receives ((k + 0.5) / overlap) giving [0.25, 0.75]. Their weights sum identically to 1.0 at every position, guaranteeing exact reconstruction for flat signals and smooth blending across divergent tile edges.',
    ],
    [
      '进入计算前先估计一个单块潜空间上采样张量的内存开销：假设 3D VAE 单块输出时空网格大小为十六帧、二百五十六乘二百五十六像素、展开一百二十八个隐藏通道，使用二字节 FP16 存储，试手算这一个中间激活块占用多少兆字节，从而验证分块把原本几十吉字节峰值压进三百兆以内。接着确认当输入长度本身小于瓦片尺寸时切分函数只需发出 [0, length] 单块，不可拆成无效重复块。',
      'First compute the exact FP16 byte volume of one middle 3D VAE activation tile dimensioned (16 frames, 256 height, 256 width, 128 channels) to verify how tiling keeps single-pass working sets near 256 MiB. Next check one tiling boundary case before coding: if total length does not exceed tile_size, emit only a single interval [0, length] cleanly.',
    ],
    [
      '时空滑窗分块把 3D VAE 解码的峰值激活显存锁定在单块常数规模而与视频总长解耦。',
      'Spatiotemporal sliding tiles cap 3D VAE decoder HBM at constant single-tile budgets regardless of total video duration.',
    ],
    [
      '在瓦片交叠边界使用和恒等于一的对称线性渐变权重，可消除卷积感受野边界产生的明暗接缝。',
      'Symmetric complementary linear ramps across tile overlap zones eliminate color steps and frame flicker along crop boundaries.',
    ],
  ],
  terms: [
    [
      'vae-3d-tiling',
      ['3D VAE 时空分块解码', '3D VAE spatiotemporal tiling'],
      [
        '按带有重叠加宽的滑动三维窗口逐块运行变分上采样器，将像素重构显存压进单块预算内。',
        'Decoding video latents in bounded overlapping 3D windows sequentially so peak activation memory stays constant.',
      ],
      [
        '摄影师用高倍显微镜头逐格分段拍摄整幅长卷壁画并拼合全貌，保证每格成像缓冲区不超出机身缓存容量。',
        'Photographing an oversize mural wall in shifting overlapping frames so each exposure fits cleanly inside the camera sensor buffer.',
      ],
    ],
    [
      'overlap-add-feathering',
      ['交叠区线性羽化融合', 'Overlap-add feathering'],
      [
        '在相邻解密瓦片共享边缘按互补线性坡度加权累加再除以总权重和以抹平拼接折痕。',
        'Blending shared borders across consecutive tiles with complementary linear ramp weights to cancel edge discontinuities.',
      ],
      [
        '裱画师把两幅邻接古画绢片边缘削出互补斜坡搭接上浆，使接缝处颜料过渡柔顺不见台阶。',
        'Joining parchment strips along beveled tapered borders so adjacent pigments merge smoothly with zero step edge.',
      ],
    ],
  ],
  activity: {
    title: ['估算单个 3D VAE 中间特征瓦片的字节量', 'Estimate memory footprint of one 3D VAE feature tile'],
    prompt: [
      '3D VAE 单个解算瓦片激活形状为 (T=16, H=256, W=256, C=128)，数据类型为 2 字节 FP16。这一单个中间激活张量占用多少字节？',
      'A single 3D VAE decoder feature tile has shape (T=16, H=256, W=256, C=128) in 2-byte FP16. How many bytes does this tile occupy?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 268435456,
      canonicalDisplay: '256 MiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先把四个维度相乘求出总标量元素数量：16 × 256 × 256 × 128。', 'Multiply all four tensor extents first: 16 * 256 * 256 * 128 elements.'],
      ['再乘以每个 FP16 元素占用的 2 字节。', 'Multiply total scalar elements by 2 bytes per FP16 value.'],
      ['16 × 256 × 256 = 1048576；乘以 256（128 × 2）得 268435456 字节。', '16 * 256 * 256 equals 1 Mi; multiplying by 128 * 2 = 256 gives 256 MiB.'],
      ['268435456 字节准确等于 256 MiB。', '268,435,456 bytes simplifies cleanly to 256 MiB.'],
    ],
  },
  code: {
    key: 'ac04-vae-3d-tiling-v1',
    dataSource: 'simulated',
    title: ['实现滑窗瓦片切分与交叠线性羽化拼接', 'Implement sliding tile partitioning and overlap-add blending'],
    prompt: [
      '完成单维带交叠瓦片坐标生成与互补线性斜坡权重拼接融合函数，确保全序列平直信号零误差复原。',
      'Implement sliding overlap tile interval planning and linear overlap-add feathering ensuring exact flat-signal reconstruction.',
    ],
    hints: [
      [
        '先处理 length <= 0 返回 [] 与 length <= tile_size 直接返回 [[0, length]]；正常推进步幅为 stride = max(1, tile_size - overlap)。',
        'Return [] when length <= 0 and [[0, length]] when length <= tile_size; advance start by stride = max(1, tile_size - overlap).',
      ],
      [
        '对每块索引 idx，仅在右端（且不是最后一块）叠加长度 overlap 的下降坡 (overlap - 1 - k + 0.5) / overlap，在左端（当 idx > 0）叠加升坡 (k + 0.5) / overlap。',
        'Ramp incoming left edges (idx > 0) by (k + 0.5) / overlap and outgoing right edges (not last tile) by (overlap - 1 - k + 0.5) / overlap.',
      ],
      [
        '其余内部采样权重恒取 1.0；最后逐点把累加数值除以权重总和数组得到平滑输出。',
        'Keep weight 1.0 outside overlap zones and divide each position by accumulated total weight at the end.',
      ],
      [
        `# 生成覆盖 [0, length) 的滑动交叠区间
if tile_size >= length or length <= 0: return [[0, length]] if length > 0 else []
stride, out, s = max(1, tile_size - overlap), [], 0
while s < length:
    out.append([s, min(length, s + tile_size)])
    s = length if out[-1][1] >= length else s + stride
return out`,
        `# Partition [0, length) into sliding overlap tile bounds
if tile_size >= length or length <= 0: return [[0, length]] if length > 0 else []
stride, out, s = max(1, tile_size - overlap), [], 0
while s < length:
    out.append([s, min(length, s + tile_size)])
    s = length if out[-1][1] >= length else s + stride
return out`,
      ],
    ],
    steps: [
      {
        signature: 'plan_3d_vae_tiles(length, tile_size, overlap)',
        input: [
          '正整数 axis 总长度 length、瓦片窗长 tile_size 与相邻交叠长度 overlap。',
          'Positive integers axis total length, tile_size, and adjacent overlap width.',
        ],
        edge: [
          '当 length <= 0 时返回 []；当 tile_size >= length 时只返回 [[0, length]]；推进步幅 clamp 为 max(1, tile_size - overlap)。',
          'Return [] for length <= 0 and single [[0, length]] if tile_size >= length; step forward by max(1, tile_size - overlap).',
        ],
        guide: [
          '从 start = 0 开始生成 [start, min(length, start + tile_size)] 直至终点触及 length 停止。',
          'Emit [start, min(length, start + tile_size)] stepping by stride until reaching length.',
        ],
        implementation: `if length <= 0 or tile_size <= 0:
    return []
if tile_size >= length:
    return [[0, int(length)]]
stride = max(1, int(tile_size) - max(0, int(overlap)))
tiles = []
start = 0
while start < length:
    end = min(int(length), start + int(tile_size))
    tiles.append([start, end])
    if end >= length:
        break
    start += stride
return tiles`,
      },
      {
        signature: 'blend_overlapping_tiles_1d(tiles, starts, overlap, total_length)',
        input: [
          'tiles 为各解码片段的浮点列表，starts 为各段起始下标，overlap 为交叠长度，total_length 为输出全长。',
          'tiles are decoded 1D float lists, starts hold start offsets, overlap is seam width, total_length is final signal size.',
        ],
        edge: [
          '当 overlap <= 0 时退化为等权平均（各点权 1.0）；当存在多段交叠时按索引邻接边界斜坡融合并在最后除以权重和。',
          'Use uniform weight 1.0 when overlap <= 0; otherwise feather adjacent overlap zones linearly and normalize by weight sums.',
        ],
        guide: [
          '维护 acc 与 wsum 两个长度为 total_length 的列表；按块位置构造左升坡和右降坡权重，遍历填充并归一化返回。',
          'Maintain acc and wsum buffers; weight leading/trailing overlap bands with complementary linear ramps and normalize.',
        ],
        implementation: `if total_length <= 0:
    return []
acc = [0.0] * total_length
wsum = [0.0] * total_length
n_tiles = len(tiles)
ov = max(0, int(overlap))
for idx, (tile, st) in enumerate(zip(tiles, starts)):
    tlen = len(tile)
    left_ov = min(ov, tlen) if idx > 0 else 0
    right_ov = min(ov, tlen) if idx < n_tiles - 1 else 0
    for k, val in enumerate(tile):
        g = st + k
        if g < 0 or g >= total_length:
            continue
        w = 1.0
        if left_ov > 0 and k < left_ov:
            w = min(w, (k + 0.5) / float(left_ov))
        if right_ov > 0 and k >= tlen - right_ov:
            rk = tlen - 1 - k
            w = min(w, (rk + 0.5) / float(right_ov))
        acc[g] += float(val) * w
        wsum[g] += w
return [acc[i] / wsum[i] if wsum[i] > 0.0 else 0.0 for i in range(total_length)]`,
      },
    ],
  },
})

export const lessonsAC = [ac01, ac02, ac03, ac04]
