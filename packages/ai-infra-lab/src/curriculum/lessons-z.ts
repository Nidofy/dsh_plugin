import { defineUnit } from './authoring.ts'

export const z01 = defineUnit({
  id: "Z01",
  prerequisites: ["M01", "P04", "U01", "U02"],
  title: ["排查变长请求下的稀疏量化投影", "Repairing a sparse projection under variable request lengths"],
  objective: [
    "沿形状缓存、稀疏索引和尾声刻度追查误差，核验不同长度请求的输出和缓冲复用。",
    "Trace shape-cache growth, sparse indices and epilogue scales, then verify outputs and buffer reuse at several request lengths.",
  ],
  summary: [
    "变长请求同时考验编译形状的复用和数值内核的正确性。缓存键、半字节与缩放因子分别有可独立检查的证据。",
    "Variable lengths test both compilation reuse and projection correctness. Cache keys, metadata nibbles and row scales each leave independent evidence.",
  ],
  diagram: `\`\`\`text
length 5,6,7 -> bucket 8 -> rotate X,W -> pack 2:4
               compile once      norm      low/high nibble
int product -> activation scale * weight scale -> real rows
\`\`\``,
  paragraphs: [
    [
      "压测有两个看起来无关的现象：提示长度稍变就出现新的编译记录，恢复后的输出向量方向也有偏差。若只扩大编译缓存，第二个现象仍会留下；若只修复乘法，每种请求长度仍可能新分配一块元数据缓冲。本题给三个可编辑模块和一个调用它们的固定入口。先保存一串长度相邻的请求，逐个核对形状桶数、行范数、元数据字节和最终投影，而不是把所有异常都归到一个算子的误差上。",
      "A load trace shows two symptoms. Small prompt-length changes compile new kernels, and reconstructed projections point in the wrong direction. A larger compile cache would leave the numerical error. Fixing the multiply alone could still allocate another metadata buffer on each request. Three editable modules sit behind a fixed driver. Replay a sequence of neighboring lengths and inspect shape buckets, row norms, packed bytes and final projections independently.",
    ],
    [
      "第一层要把变长行数提升到可共享的容量，记住真实行数，补齐的行只供计算形状使用。输入与权重沿特征做配对的正交旋转，两个分支都要除以相同的归一化因子。第二层每四个位置选两个，位置指示符只能写入自己的半字节。第三层把整数乘加变回真实幅值，需要同时认识输入行刻度和输出通道刻度。三个局部结果的单位各不相同，观察一个最终相似度数字不能替代这些接口检查。",
      "The first layer rounds the row count up to a reusable capacity while retaining the original count. Padded rows are for computation shape only. Input and weight features undergo paired orthogonal rotations with the same normalization. The next layer keeps two positions per four, with each pair of indices confined to its own nibble. The last layer restores integer sums to real units using both input-row and output-channel scales. Each interface has its own units, so one final similarity number cannot substitute for these checks.",
    ],
    [
      "以宽度八为例，未经归一化的蝶形会把一行的范数放大为原先的根号八倍。每两个四元组若分别保留列零、二和一、三，低组编码八，高组编码十三，正确合并是一字节十六进制 D8。错误的左移两位会让两个字段相互覆盖。再看尾声，累加值一百、输入刻度零点二、权重刻度零点一，还原应为二；漏掉输入刻度会得到十。把这个例子换成两行不同输入刻度，单个全局系数就再也无法掩盖差异。",
      "At width eight an unnormalized butterfly multiplies each row norm by the square root of eight. Suppose neighboring groups keep columns zero and two, then one and three. Their nibbles are eight and thirteen, giving byte 0xD8. A shift by two makes the groups overlap. For an integer sum of 100 with input scale 0.2 and weight scale 0.1, the reconstructed value is two. Omitting the input scale gives ten. With different scales on two rows, one global correction cannot repair both.",
    ],
    [
      "先预测行数五、六、七、九依次到达时应产生多少种可执行形状，哪些请求能共用同一个六十四字节对齐的元数据池。再让一行输入全零，观察备用刻度是否会制造非零输出。最后用已经在旋转基下满足二比四结构的权重做整链核对，这样权重剪枝本身不会引入额外失真。余弦能发现方向错位，行范数和逐项误差则能揪出方向正确但幅值成倍错误的投影。",
      "Predict how many kernel shapes lengths five, six, seven and nine need, and which requests reuse one 64-byte-rounded metadata pool. Add a zero input row and check that a fallback quantization scale cannot create a nonzero result. For the end-to-end comparison use weights already two-out-of-four sparse in the rotated basis, removing pruning loss as a confounder. Cosine detects direction changes. Row norms and elementwise error also catch outputs pointing the right way at the wrong magnitude.",
    ],
    [
      "按容量编译并按真实长度交付，使长度变化与数值契约彼此独立。",
      "Compile by capacity and deliver by actual length so shape changes do not alter the numerical contract.",
    ],
    [
      "归一化、列号和行列刻度各自检查，才能确定三段修复都生效。",
      "Verify normalization, column positions and both scale axes to establish that all three repairs work.",
    ],
  ],
  terms: [
    [
      "unnormalized-hadamard-gain",
      ["未归一化蝶形增益", "Unnormalized Hadamard gain"],
      [
        "未除根号维度使正交蝶形的输出范数增加根号维度倍。",
        "Omitting the square-root normalization multiplies the output norm by the square root of dimension.",
      ],
      [
        "音响调音台换了声道组合却漏调总增益，旋钮位置没动而电平变大了。",
        "A mixer changes its channel matrix without compensating the gain, raising levels with all faders untouched.",
      ],
    ],
  ],
  activity: {
    title: ["区分方向与幅值错误", "Distinguish direction from magnitude error"],
    prompt: ["每个输出都变成正确结果的两倍，哪一个检查可以直接检出？", "Every output is twice the correct result. Which check directly detects it?"],
    quiz: {
      correctOptionId: "norm",
      options: [
        {
          id: "cos",
          label: {
            zh: "仅看非零行的余弦",
            en: "Only cosine on nonzero rows",
          },
        },
        {
          id: "norm",
          label: {
            zh: "逐行比较范数",
            en: "Compare row norms",
          },
        },
        {
          id: "shape",
          label: {
            zh: "仅核对行列数",
            en: "Compare shape only",
          },
        },
      ],
    },
    hints: [
      ["先画一个向量，再沿同一方向延长到两倍。", "Draw one vector and extend it to twice its length."],
      ["行列数只描述数组的形状，与坐标大小无关。", "Row and column counts describe shape independently of numerical coordinates."],
      ["同向的正倍数向量夹角为零，余弦仍接近一。", "Positive multiples have zero angle and cosine still approaches one."],
      ["比较平方和或开根后的长度，就能测出这次放大。", "Compare squared energy or its square root to observe this amplification."],
    ],
  },
  code: {
    key: "z01-rot-sparse-epilogue-v1",
    dataSource: "cpu_measured",
    title: ["修复三段变长量化内核", "Repair the variable-length quantized kernel"],
    prompt: [
      "修复形状分桶及配对归一化、共用元数据池的两组打包和整数尾声。按只读驱动的契约核对有效输出，保留原有函数签名。",
      "Repair bucketed paired normalization, two-group packing in a shared arena and the integer epilogue. Preserve the driver interfaces and check the valid output rows.",
    ],
    hints: [
      [
        "用行范数分辨变换增益，用新分配数定位长度变化引起的重复开销。",
        "Use row norms to isolate transform gain and allocation counts to identify repeated setup.",
      ],
      [
        "将元数据打印成高低两个十六进制字符，各自反查一组保留列。",
        "Read the two hexadecimal digits separately and decode the retained columns for each group.",
      ],
      [
        "为输入的每行和权重的每行各保存一份量化比例，恢复时沿相应轴广播。",
        "Keep scales for input rows and weight rows separately and broadcast along their respective axes.",
      ],
      [
        `# 把两组定位信息写入同一字节
low = first_a | (first_b << 2)
high = next_a | (next_b << 2)
metadata = low | (high << 4)`,
        `# Store two position groups in one byte
low = first_a | (first_b << 2)
high = next_a | (next_b << 2)
metadata = low | (high << 4)`,
      ],
    ],
    steps: [
      {
        signature: "prepare_rotated_tile(x, w, compiled)",
        input: [
          "x 为 [T,D]、w 为 [M,D]，D 是二的幂，compiled 是本次流量的形状集合。",
          "x is [T,D], w is [M,D], D is a power of two and compiled tracks shapes across arrivals.",
        ],
        edge: ["填充行必须是零；旋转前后的实数行范数应相同。", "Padding rows are zero and rotation must preserve each real row norm."],
        guide: [
          "将 T 提升到不小于八的二次幂桶，成对蝶形后按根号 D 归一化。",
          "Bucket T to a power of two of at least eight, then normalize both butterfly transforms by sqrt(D).",
        ],
        implementation: `rows, width = x.shape
bucket = max(8, 1 << (max(1, rows) - 1).bit_length())
compiled.add((bucket, width))
def rotate(matrix):
    out = np.array(matrix, dtype=np.float64, copy=True, order="C")
    half = 1
    while half < width:
        groups = out.reshape(-1, half * 2)
        a, b = groups[:, :half].copy(), groups[:, half:].copy()
        groups[:, :half], groups[:, half:] = a + b, a - b
        half *= 2
    return out / np.sqrt(width)
return rotate(np.pad(x, ((0, bucket - rows), (0, 0)))), rotate(w), rows`,
        initial: `compiled.add(tuple(x.shape))
def unchecked(a):
    out = a.copy()
    half = 1
    while half < a.shape[1]:
        group = out.reshape(-1, 2 * half)
        left, right = group[:, :half].copy(), group[:, half:].copy()
        group[:, :half], group[:, half:] = left + right, left - right
        half *= 2
    return out
return unchecked(x), unchecked(w), len(x)`,
      },
      {
        signature: "pack_sparse_nibbles(groups, arena)",
        input: [
          "每行由连续的八个权重构成两组，arena 跨请求复用元数据空间。",
          "Each eight adjacent weights form two groups. The arena persists across requests.",
        ],
        edge: [
          "每组按幅值选两列，同幅取小下标；高半字节不能覆盖低组。",
          "Keep two columns by magnitude, breaking ties by lower index. The high nibble must not overwrite the low group.",
        ],
        guide: [
          "每组四位，后一组移四位；缓冲按六十四字节向上取整，只在容量不足时扩容。",
          "Use four bits per group. Shift the later group by four and grow the reusable buffer in 64-byte units.",
        ],
        implementation: `m, d = groups.shape
g = groups.reshape(m, -1, 4)
keep = np.sort(np.argsort(-np.abs(g), axis=2, kind="stable")[:, :, :2], axis=2)
values = np.take_along_axis(g, keep, axis=2).reshape(m, d // 2)
code = (keep[:, :, 0] | (keep[:, :, 1] << 2)).astype(np.uint8)
needed = m * d // 8
if arena.get("buffer") is None or arena["buffer"].size < needed:
    arena["buffer"] = np.empty(((needed + 63) // 64) * 64, dtype=np.uint8)
    arena["allocations"] = arena.get("allocations", 0) + 1
meta = arena["buffer"][:needed].reshape(m, d // 8)
meta[:] = code[:, ::2] | (code[:, 1::2] << 4)
return values, meta`,
        initial: `g = groups.reshape(groups.shape[0], -1, 4)
idx = np.sort(np.argsort(-abs(g), axis=2, kind="stable")[:, :, :2], axis=2)
val = np.take_along_axis(g, idx, axis=2).reshape(len(groups), -1)
code = (idx[:, :, 0] | (idx[:, :, 1] << 2)).astype(np.uint8)
meta = code[:, ::2] | (code[:, 1::2] << 2)
arena["buffer"] = meta.ravel().copy()
arena["allocations"] = arena.get("allocations", 0) + 1
return val, meta`,
      },
      {
        signature: "scaled_valid_rows(accum, x_scale, w_scale, valid_rows)",
        input: [
          "整数累加为 [T桶,M]，两条正比例向量分别对应输入行和输出通道。",
          "Integer sums are [bucket T,M] and the two positive scale vectors index input rows and output channels.",
        ],
        edge: ["输出只能包含真实输入行；输入与权重的刻度都要参与还原。", "Return only the real input rows and apply both activation and weight scales."],
        guide: ["在不同行列轴广播两组刻度后裁掉无效的尾部行。", "Broadcast the two scales on different axes and discard padded trailing rows."],
        implementation: "return accum[:valid_rows] * x_scale[:valid_rows, None] * w_scale[None, :]",
        initial: "return accum[:valid_rows] * w_scale[None, :]",
      },
    ],
  },
  project: {
    modules: [
      {
        name: "hadamard_prep.py",
        imports: "import numpy as np",
      },
      {
        name: "sparse_pack.py",
        imports: "import numpy as np",
      },
      {
        name: "epilogue_scale.py",
        imports: "import numpy as np",
      },
    ],
    driver: {
      name: "quant_driver.py",
      source: `import numpy as np
from hadamard_prep import prepare_rotated_tile
from sparse_pack import pack_sparse_nibbles
from epilogue_scale import scaled_valid_rows

def serve_projection(x, w, compiled, arena):
    xr, wr, count = prepare_rotated_tile(x, w, compiled)
    values, meta = pack_sparse_nibbles(wr, arena)
    sx = np.maximum(np.max(abs(xr), axis=1), 1e-9) / 127
    sw = np.maximum(np.max(abs(values), axis=1), 1e-9) / 127
    xq = np.rint(xr / sx[:, None]).astype(np.int32)
    wq = np.rint(values / sw[:, None]).astype(np.int32)
    accum = np.zeros((len(xq), len(values)), dtype=np.int32)
    for g in range(w.shape[1] // 4):
        nibble = (meta[:, g // 2] >> (4 * (g % 2))) & 15
        for j in range(2):
            pos = 4 * g + ((nibble >> (2*j)) & 3).astype(int)
            accum += xq[:, pos] * wq[:, 2*g+j]
    out = scaled_valid_rows(accum, sx, sw, count)
    assert out.shape == (len(x), len(w)), "输出形状 / output shape"
    return out
`,
    },
    incident: {
      severity: "P0",
      symptoms: {
        zh: "连续提示长度引发编译重特化，稀疏投影的范数和余弦同时失真。",
        en: "Consecutive prompt lengths cause recompilation, with distorted sparse projection norms and cosine.",
      },
      telemetry: [
        {
          label: {
            zh: "三种短长度编译数",
            en: "Compiled shapes for three short lengths",
          },
          value: "3",
          bad: true,
        },
        {
          label: {
            zh: "旋转范数比",
            en: "Rotated norm ratio",
          },
          value: "2.828",
          bad: true,
        },
        {
          label: {
            zh: "预期元数据 D8",
            en: "Expected metadata D8",
          },
          value: "3C",
          bad: true,
        },
      ],
      rootCauseQuiz: {
        correctOptionId: "chain",
        options: [
          {
            id: "band",
            label: {
              zh: "外部链路带宽过低",
              en: "Insufficient external link bandwidth",
            },
          },
          {
            id: "chain",
            label: {
              zh: "未分桶和未归一化、索引重叠、行刻度缺失",
              en: "Unbucketed unnormalized inputs, overlapping indices and missing row scales",
            },
          },
          {
            id: "rate",
            label: {
              zh: "学习率更新过快",
              en: "Learning rate updated too quickly",
            },
          },
        ],
      },
    },
  },
})

export const z02 = defineUnit({
  id: "Z02",
  prerequisites: ["M03", "V02", "V04"],
  title: ["四卡量化投影从哪一步开始漂移", "Locating drift in a four-rank quantized projection"],
  objective: [
    "把乱码拆成精度、异步所有权与梯度平均三项契约，逐步比对四轮更新。",
    "Separate precision, asynchronous ownership and gradient averaging, then compare four successive updates.",
  ],
  summary: [
    "跨卡数据经过旋转、收发和参数重建后才参与梯度。一次错误的缓冲读取可以在后续同步中传播到所有分片。",
    "Across ranks, rotation, transfers and parameter reconstruction all precede the gradient. One premature buffer read can propagate to every shard at synchronization.",
  ],
  diagram: `\`\`\`text
scale -> cast -> receive posted -> wait -> consume by owner
shard snapshot -> gather(forward) -> recycle -> gather(backward)
local mean -> reduce-scatter SUM -> divide by ranks
\`\`\``,
  paragraphs: [
    [
      "同一推理请求在单卡运行正常，换成四卡后输出的行序不稳，随后的微调会把误差进一步放大。日志给出三个线索：尖峰有时超过低位格式的范围，接收缓冲中的若干行在请求返回前仍为零，反向阶段使用的权重版本与前向不一致。要区分这些问题，应先检查单个输入行如何量化，再追踪它经过环形通信时的源编号，最后用数步完全相同的输入验证权重更新轨迹。",
      "A request produces sensible rows on one device but unstable ordering on four. Subsequent fine-tuning magnifies the discrepancy. Three clues appear in the trace: peaks can exceed a low-bit format, some receive rows remain zero before completion, and backward sees a different weight from forward. Inspect how one input row is quantized, follow its owner around the ring, then compare a sequence of updates under identical inputs.",
    ],
    [
      "每个进程都拿到一个可能带步幅的本地视图。先整理行顺序并做归一化旋转，按行峰值建立比例，再映射到所选格式；若先转低位再缩放，大值已经失去信息。环上的发送和接收请求发起后，返回的是句柄，不能把句柄的出现等同于数据到达。保留稳定的发送输入，等到接收完成再读取下一块。写入输出时用源编号决定行偏移，而非依照到达先后简单追加。",
      "Each process starts with a possibly strided local view. Preserve logical row order, apply normalized rotation and establish a per-row scale before conversion to the chosen format. Casting first loses out-of-range values before a scale can help. A nonblocking ring call returns a handle. That return does not establish data arrival. Keep the outgoing storage stable and wait before reading the incoming block. Place the block by its source rank rather than by arrival order.",
    ],
    [
      "设四个进程各自产生同一位置的局部均值梯度一、三、五、七。归约散射把十六交给该位置的所有者；等长批次的全局均值却是四。若学习率零点一，不做平均会让一次更新比预期多移动一点二。这个误差与重算生命周期不同：在前向结束后清零完整权重区，再调用反向重建，应该从冻结的小分片重新取到原始权重。如果回调只返回刚被清空的视图，输入梯度的一条路径会整个消失。",
      "Suppose four ranks produce local mean gradients of one, three, five and seven at one coordinate. Reduce-scatter delivers sixteen to its owner, although the equal-batch global mean is four. At learning rate 0.1, omitting averaging moves that coordinate an extra 1.2 in one update. Parameter lifetime is a separate issue. Clear the full forward workspace, then invoke reconstruction for backward. A callback returning the cleared view loses a complete input-gradient path. A frozen local shard can regenerate the correct full matrix.",
    ],
    [
      "先预测把所有输入都设成相同的常数会掩盖哪个问题，再用每卡不同且带步幅的行片段检查归位。取两种低位格式交替运行，注意每行刻度和每层权重恢复是不同的状态。比较第一个和第四个更新后的分片，第一步的偏差很小也可能在连续训练中变得明显。只有四个进程都参与相同次序的原语且更新与单卡基准一致，才同时验证了协议顺序和数值闭环。",
      "Predict what using identical constant inputs would hide, then test placement with distinct strided rows on every rank. Alternate two low-bit formats and keep per-row scaling distinct from layer reconstruction. Compare shard values at the first and fourth update: a small first-step error can accumulate during training. Matching a single-rank baseline across all steps while every process joins the same primitive order establishes both protocol and numerical behavior.",
    ],
    [
      "接收完成、行主序恢复和低位比例都属于消费数据前的必要条件。",
      "Receive completion, logical row ordering and low-bit scaling are prerequisites for consuming the shard.",
    ],
    [
      "反向应能重新得到原权重，局部均值求和后还要按实际进程数还原全局均值。",
      "Backward needs the original weights, and a sum of local means must be normalized by the participating ranks.",
    ],
  ],
  terms: [
    [
      "premature-buffer-reuse",
      ["缓冲区提前复用", "Premature buffer reuse"],
      [
        "数据使用或通信尚未结束就读取、清零或覆盖其存储。",
        "Reading, clearing or overwriting storage before an active consumer or transfer has finished.",
      ],
      [
        "晒相纸还在显影时挪去装下一张，后来洗出的图案就混入了上一张的残影。",
        "Reusing a developing tray before the previous exposure is finished mixes residue into the next print.",
      ],
    ],
  ],
  activity: {
    title: ["核算更新方向的比例", "Check the gradient update scale"],
    prompt: [
      "四个等长本地批的梯度均值均为二，求和归约散射给拥有者八。实际用于更新的梯度应为多少？",
      "Four equal local batches each have mean gradient two. A sum reduce-scatter returns eight to the owner. What gradient belongs in the update?",
    ],
    quiz: {
      correctOptionId: "mean",
      options: [
        {
          id: "sum",
          label: {
            zh: "八",
            en: "Eight",
          },
        },
        {
          id: "mean",
          label: {
            zh: "二",
            en: "Two",
          },
        },
        {
          id: "quarter",
          label: {
            zh: "零点五",
            en: "One half",
          },
        },
      ],
    },
    hints: [
      ["每个数已经先在自己的本地样本上取过均值。", "Each value has already been averaged over its local samples."],
      ["拼接四个等长批次时，它们的平均权重都应是四分之一。", "Equal-sized batches each receive one quarter of the combined weight."],
      ["分片归属决定收到哪一段，不会自动改变求和操作的含义。", "Shard ownership determines the returned slice without changing a sum into a mean."],
      ["将该位置收到的八除以参与的四个进程。", "Divide the received eight by the four participating ranks."],
    ],
  },
  code: {
    key: "z02-async-zero3-race-v1",
    dataSource: "cpu_measured",
    profile: "distributed-gloo",
    title: ["修复精度转换、权重回调与梯度归约", "Repair conversion, parameter recovery and gradient reduction"],
    prompt: [
      "修复三个文件，让 E2M1/E4M3FN 行量化、四卡环传、前反向重建和四步更新满足只读驱动契约。E2M1 的绝对档为 0,.5,1,1.5,2,3,4,6，平局向较小幅值取舍。",
      "Repair the three modules so E2M1/E4M3FN row quantization, four-rank circulation, forward/backward reconstruction and four updates satisfy the driver. E2M1 magnitudes are 0,.5,1,1.5,2,3,4,6 with ties to the smaller magnitude.",
    ],
    hints: [
      [
        "把非连续行复制到通信缓冲前，保留原来的逻辑行序与源编号。",
        "Keep logical rows and original ownership intact when preparing contiguous communication buffers.",
      ],
      [
        "为前向缓冲清零之后的反向计算保留一份小而独立的重建依据。",
        "Keep an independent small reconstruction source for backward after forward scratch space is cleared.",
      ],
      [
        "求和归约完成时查看本地损失使用的是均值还是总和，再决定更新尺度。",
        "Inspect whether the local loss is a mean or a sum before scaling the reduced slice.",
      ],
      [
        `# 使用已经完成的接收块
handle = receive(next_block, previous_rank)
send_handle = send(current_block, next_rank)
handle.wait()
send_handle.wait()
current_block = next_block`,
        `# Consume a completed receive buffer
handle = receive(next_block, previous_rank)
send_handle = send(current_block, next_rank)
handle.wait()
send_handle.wait()
current_block = next_block`,
      ],
    ],
    steps: [
      {
        signature: "exchange_rotated_rows(x_local, format_kind)",
        input: [
          "四卡各持有可非连续的 [R,D] 行视图，D 是二的幂，格式为 fp4 或 fp8。",
          "Four ranks hold possibly strided [R,D] views. Width is a power of two and the format is fp4 or fp8.",
        ],
        edge: ["缩放要在类型转换前；接收存储在等待完成以前不能读。", "Scale before conversion and keep incoming storage unread until receive completion."],
        guide: [
          "对行做归一化蝶形，用 E2M1 或 E4M3FN 逐行量化反量化，再沿环按源号收集。",
          "Rotate rows orthogonally, quantize and restore rowwise with E2M1 or E4M3FN, then gather by source rank.",
        ],
        implementation: `rows = x_local.contiguous()
d = rows.shape[1]
rot = rows.clone()
half = 1
while half < d:
    g = rot.reshape(-1, 2 * half)
    a, b = g[:, :half].clone(), g[:, half:].clone()
    g[:, :half], g[:, half:] = a + b, a - b
    half *= 2
rot /= d ** .5
limit = 6. if format_kind == "fp4" else 448.
scale = rot.abs().amax(dim=1, keepdim=True).clamp_min(1e-12) / limit
unit = (rot / scale).clamp(-limit, limit)
if format_kind == "fp4":
    levels = torch.tensor([0., .5, 1., 1.5, 2., 3., 4., 6.])
    idx = (unit.abs().unsqueeze(-1) - levels).abs().argmin(-1)
    current = unit.sign() * levels[idx] * scale
else:
    current = unit.to(torch.float8_e4m3fn).float() * scale
rank, size = dist.get_rank(), dist.get_world_size()
chunks = [None] * size
owner = rank
for hop in range(size):
    chunks[owner] = current
    if hop == size - 1:
        break
    incoming = torch.zeros_like(current)
    recv = dist.irecv(incoming, src=(rank - 1) % size)
    send = dist.isend(current.contiguous(), dst=(rank + 1) % size)
    recv.wait()
    send.wait()
    current = incoming
    owner = (owner - 1) % size
return torch.cat(chunks)`,
        initial: `rank, size = dist.get_rank(), dist.get_world_size()
current = x_local.contiguous().clamp(-6, 6)
blocks = [current]
for hop in range(size - 1):
    incoming = torch.zeros_like(current)
    premature = incoming.clone()
    recv = dist.irecv(incoming, src=(rank - 1) % size)
    send = dist.isend(current, dst=(rank + 1) % size)
    recv.wait()
    send.wait()
    blocks.append(premature)
    current = incoming
return torch.cat(blocks)`,
      },
      {
        signature: "retain_parameter_view(shard, width)",
        input: [
          "本地连续权重分片与整层方阵宽度，返回无参整层重建回调。",
          "A contiguous local weight shard and square layer width. Return a zero-argument full-weight reconstruction callback.",
        ],
        edge: [
          "前向工作区可被清零，之后的回调仍必须恢复相同参数。",
          "Forward scratch space may be zeroed. A later callback must still recover the original weights.",
        ],
        guide: ["先冻结小分片，在每次调用回调时重新聚集到独立的整层空间。", "Freeze a small local shard and reconstruct fresh full storage on each callback."],
        implementation: `frozen = shard.clone().contiguous()
def restore():
    result = shard.new_empty(width * width)
    dist.all_gather_into_tensor(result, frozen)
    return result.view(width, width)
return restore`,
        initial: `buf = shard.new_empty(width * width)
dist.all_gather_into_tensor(buf, shard.contiguous())
return lambda: buf.view(width, width)`,
      },
      {
        signature: "mean_gradient_shard(local_gradient)",
        input: [
          "输入为本卡等长批次的均值梯度 [D,D]，返回本卡拥有的展平区间。",
          "Input is the mean gradient [D,D] of an equal-sized local batch. Return the owned flat slice.",
        ],
        edge: [
          "归约散射默认求和；四卡使用局部均值时还须除以四。",
          "Reduce-scatter sums by default. Four equal-sized local means require one division by four.",
        ],
        guide: [
          "将梯度按全局行主序展平，归约散射后按进程数平均。",
          "Flatten the gradient in global row-major order, reduce-scatter and divide by the group size.",
        ],
        implementation: `flat = local_gradient.contiguous().flatten()
world = dist.get_world_size()
out = flat.new_empty(flat.numel() // world)
dist.reduce_scatter_tensor(out, flat)
return out / world`,
        initial: `flat = local_gradient.contiguous().flatten()
out = flat.new_empty(flat.numel() // dist.get_world_size())
dist.reduce_scatter_tensor(out, flat)
return out`,
      },
    ],
  },
  project: {
    modules: [
      {
        name: "ring_pipe.py",
        imports: `import torch
import torch.distributed as dist`,
      },
      {
        name: "param_lifecycle.py",
        imports: `import torch
import torch.distributed as dist`,
      },
      {
        name: "grad_shard.py",
        imports: `import torch
import torch.distributed as dist`,
      },
    ],
    driver: {
      name: "dist_engine.py",
      source: `import torch
from ring_pipe import exchange_rotated_rows
from param_lifecycle import retain_parameter_view
from grad_shard import mean_gradient_shard

def run_four_updates(inputs, targets, shard, width, lr):
    for i, (inputs_i, target) in enumerate(zip(inputs, targets)):
        x = exchange_rotated_rows(inputs_i, "fp4" if i % 2 == 0 else "fp8")
        restore = retain_parameter_view(shard, width)
        full = restore()
        h = x @ full
        diff = (h @ full - target) / len(x)
        full.zero_()
        recovered = restore()
        gradient = h.T @ diff + x.T @ (diff @ recovered.T)
        shard = shard - lr * mean_gradient_shard(gradient)
    assert torch.isfinite(shard).all(), "参数含非有限值 / Nonfinite parameter"
    return shard
`,
    },
    incident: {
      severity: "P0",
      symptoms: {
        zh: "尖峰行经过四卡低位环传后出现乱码，重建参数与单卡连续更新逐步偏离。",
        en: "Outlier rows are corrupted after low-bit ring exchange and recovered parameters drift from single-rank training.",
      },
      telemetry: [
        {
          label: {
            zh: "异常接收行",
            en: "Premature zero rows",
          },
          value: "3/4",
          bad: true,
        },
        {
          label: {
            zh: "回收后权重范数",
            en: "Weight norm after recycle",
          },
          value: "0",
          bad: true,
        },
        {
          label: {
            zh: "梯度倍率",
            en: "Gradient ratio",
          },
          value: "4×",
          bad: true,
        },
      ],
      rootCauseQuiz: {
        correctOptionId: "chain",
        options: [
          {
            id: "p",
            label: {
              zh: "模型深度太大",
              en: "Excessive model depth",
            },
          },
          {
            id: "chain",
            label: {
              zh: "转换与收发顺序、缓冲寿命及均值缩放错位",
              en: "Conversion and exchange order, buffer lifetime and mean scaling disagree",
            },
          },
          {
            id: "q",
            label: {
              zh: "候选文档重复",
              en: "Repeated retrieved documents",
            },
          },
        ],
      },
    },
  },
})

export const z03 = defineUnit({
  id: "Z03",
  prerequisites: ["M02", "J02", "W01", "W02"],
  title: ["检索热桶、重排队列与过期前缀", "Hot lists, rerank queues and stale prefixes"],
  objective: [
    "在同一查询轨迹中恢复残差召回、限制实际重排批量，并验证文档变化立即令旧前缀失效。",
    "Recover residual-query recall, cap actual rerank batches and verify immediate prefix invalidation after document revisions.",
  ],
  summary: [
    "检索距离、掩码和缓存身份分别决定选中了谁、怎样排序以及复用了哪个上下文。热词会让这三类缺陷同时显现。",
    "Retrieval coordinates, score masks and cache identity determine which documents enter, their order and the context reused. Hot queries expose all three defects.",
  ],
  diagram: `\`\`\`text
q - centroid -> bounded posting scan -> candidate IDs
true lengths -> masked means -> ordered context
(question, ordered IDs and revisions) -> prefix page
\`\`\``,
  paragraphs: [
    [
      "一次知识库更新后，热门问题仍回答旧价格。与此同时，检索节点报告读取了远超上限的倒排条目，重排服务的单批候选数也变大。只清空缓存能让旧回答暂时消失，却无法解释为什么同一个查询会漏掉相关文档，也无法解决热门桶带来的工作队列积压。本题把一次请求从向量检索跟到前缀页：记录候选的全局编号、每个重排批的行数，以及构造缓存键时使用的文档版本。",
      "After a knowledge-base update, a popular question still receives the old price. Retrieval reports more postings than its cap and reranking shows oversized batches. Flushing the cache may temporarily remove a stale answer but cannot explain missing neighbors or the queue produced by a hot list. Follow one request from vector search to its prefix page, recording global candidate IDs, row counts in each rerank batch and document revisions used for the cache key.",
    ],
    [
      "检索库存放的是向量相对本桶中心的偏移；请求的查询却使用原始坐标。只有把查询也移到同一原点，距离才有可比性。桶内候选经过预先安排的页顺序送入，在本题中每桶必须至多读规定条数。选好候选后，把不同长度的行补到统一形状，补齐项只是占位。若把补齐也算入平均，短文档会因占位长度发生不该有的排名变化。排名决定下一站看到的上下文顺序。",
      "The index stores vectors as displacements from a coarse centroid, but the query arrives in global coordinates. Move both operands to the same origin before computing distances. The incident supplies page-ordered postings and enforces a per-list scan bound. The next stage pads candidate rows to a common width. Padding is a placeholder, so a mean over the padded width can change a short document's rank without any change to its content. Reranking determines the context order passed downstream.",
    ],
    [
      "若质心是一百，文档向量是一百零一，库存残差是一。查询一百零二与它的距离平方应为一，直接拿一百零二减一却得到一万零二百零一。再看重排：三项槽位只含两个真实分数二与四，真实均值三；最后一项故意填入九十九可以暴露越界评分。假设最后选入文档七的版本三，明天更新为版本四，即使问题完全相同，生成时看到的材料已经改变，旧键必须失效。",
      "With centroid 100 and document 101, the stored residual is one. Query 102 is one squared unit away. Subtracting residual one from global 102 instead gives 10,201. At reranking, two true scores two and four have mean three. Placing 99 in the third padding position exposes a mask error. If the selected document seven changes from revision three to four, identical question text still leads to different generation context, so the old cache key must miss.",
    ],
    [
      "先预测同一个问题在相同文档版本下连续请求两次应该命中几次，然后只改变其中一份文档的版本。再把候选次序倒过来，检查当重排分数相同时文档号如何打破平局。压测中同时记录精确搜索对照的前五召回、实际检查数、重排批量上界与有限容量缓存的内容。旧键在物理缓存中可能尚未被淘汰，新请求也绝不能把那一页当成新上下文。",
      "Predict the hit count for two identical questions with unchanged document versions, then change one revision only. Reverse candidate arrival order and inspect how IDs break ties after scoring. Record exact top-five recall, real posting reads, maximum rerank batch size and the contents of the bounded cache. An old key may still reside physically in cache, but a new request must never treat its page as the revised context.",
    ],
    [
      "热桶需要有界扫描，相关文档的实际召回仍要独立对照精确排序。",
      "Bound scans of a hot list and independently measure recall against exact neighbors.",
    ],
    [
      "缓存键包含有序文档及版本，重排掩码决定进入该有序列表的分数。",
      "Include ordered document identities and revisions in the key and use real-token masks when computing their ranks.",
    ],
  ],
  terms: [
    [
      "query-residual-mismatch",
      ["查询残差原点错位", "Query residual mismatch"],
      [
        "比较局部文档残差时没有减掉查询对应的粗质心。",
        "Scoring stored document residuals against a query that was not shifted by the same centroid.",
      ],
      [
        "把门牌到路口的距离拿来减全市里程桩，会把近邻误算到远处。",
        "Subtracting a distance from a local intersection from a citywide milepost can send a nearby address far away.",
      ],
    ],
    [
      "stale-context-cache-key",
      ["过期上下文缓存键", "Stale context-cache key"],
      [
        "缓存身份漏掉影响上下文的文档或版本，使不同材料共用旧页。",
        "Omitting document identity or revision from a cache key lets changed context reuse an old page.",
      ],
      [
        "图书馆只按书名取印版而忽略版次，新版勘误就不会出现在复印件上。",
        "A print room fetching plates by title alone misses corrections introduced in a new edition.",
      ],
    ],
  ],
  activity: {
    title: ["判断版本更新后的命中", "Predict a hit after a document update"],
    prompt: [
      "问题文字和文档号都相同，仅文档版本增加一。下一次上下文是否应命中旧前缀？",
      "Question text and document IDs stay fixed, but one revision increments. Should the next context hit the previous prefix?",
    ],
    quiz: {
      correctOptionId: "new",
      options: [
        {
          id: "old",
          label: {
            zh: "应继续命中",
            en: "Reuse the old prefix",
          },
        },
        {
          id: "new",
          label: {
            zh: "应生成新键并未命中",
            en: "Build a new key and miss",
          },
        },
        {
          id: "drop",
          label: {
            zh: "删除所有其他问题的缓存",
            en: "Delete all other cached questions",
          },
        },
      ],
    },
    hints: [
      ["想一想模型实际会读取哪些文本，而不只看用户输入框。", "Consider everything the model reads in addition to what the user typed."],
      ["同一编号的材料可以先后包含两个不同价格。", "A single document ID can contain different prices in successive revisions."],
      ["缓存的复用条件应覆盖完整前缀内容及其顺序。", "Reuse must respect the full ordered prefix context."],
      [
        "把修订号写入参与哈希的字节，版本改变就会进入另一条查找路径。",
        "Include revisions in the hashed bytes so a changed revision selects another lookup key.",
      ],
    ],
  },
  code: {
    key: "z03-rag-cache-cascade-v1",
    dataSource: "cpu_measured",
    profile: "multicore-cpu",
    title: ["修复热查询跨层服务链", "Repair the hot-query serving chain"],
    prompt: [
      "沿四文件驱动修复有限页扫描、变长掩码与版本键。跟踪读数、重排微批和缓存命中，保留真实前五近邻。",
      "Repair bounded page scans, variable-length masking and version-aware keys behind the four-file driver. Track posting reads, rerank microbatches and cache hits while preserving the true top five.",
    ],
    hints: [
      [
        "先让查询与每个桶内的文档处于相同坐标系，再看召回。",
        "Place the query and each list's documents in one coordinate system before measuring recall.",
      ],
      [
        "故意改变补齐值，真实内容未变的行分数也应保持原样。",
        "Change padding deliberately and verify that scores of unchanged content stay fixed.",
      ],
      [
        "把文档顺序和修订一并序列化，消除简单拼接带来的边界歧义。",
        "Serialize document order and revisions together, avoiding the ambiguous boundaries of raw concatenation.",
      ],
      [
        `# 核对每行有效区间
valid = length[row]
if valid:
    score = sum(values[row][:valid]) / valid
else:
    score = 0`,
        `# Score only valid entries per row
valid = length[row]
if valid:
    score = sum(values[row][:valid]) / valid
else:
    score = 0`,
      ],
    ],
    steps: [
      {
        signature: "probe_query_residuals(query, centroids, lists, nprobe, top_k, scan_cap)",
        input: [
          "每桶按已排定的候选页顺序提供 [文档号,残差]，scan_cap 限单桶检查数。",
          "Each list supplies page-ordered [document ID,residual] records. scan_cap bounds scans per list.",
        ],
        edge: ["热桶也须遵守扫描上限，相同距离按全局文档号升序。", "Bound work even on a hot list, breaking distance ties by global ID."],
        guide: [
          "对每个探测桶先减去对应质心，然后在预算内合并局部平方距离。",
          "Subtract the selected centroid from the query before merging bounded squared residual distances.",
        ],
        implementation: `distance = np.sum((centroids - query) ** 2, axis=1)
ranked = []
for bucket in np.argsort(distance, kind="stable")[:nprobe]:
    relative = query - centroids[bucket]
    for ident, residual in lists[bucket][:scan_cap]:
        ranked.append((float(np.sum((relative - residual) ** 2)), ident))
return [i for _, i in sorted(ranked)[:top_k]], len(ranked)`,
        initial: `ranked = []
for bucket in np.argsort(((centroids - query) ** 2).sum(1))[:nprobe]:
    for ident, residual in lists[bucket]:
        ranked.append((float(np.sum((query - residual) ** 2)), ident))
return [i for _, i in sorted(ranked)[:top_k]], len(ranked)`,
      },
      {
        signature: "masked_rerank_batch(rows, lengths, batch_cap)",
        input: ["每行是补齐到统一长度的相关性分量，lengths 保存真实长度。", "Rows contain padded relevance features with a true length for each row."],
        edge: ["空文档得零，补齐区即使放置大值也不能影响分数。", "An empty document scores zero, even when large values occupy its padding."],
        guide: [
          "每次最多处理 batch_cap 行，按真实长度取均值并返回各微批行数。",
          "Score at most batch_cap rows at once, take means on true prefixes and return microbatch sizes.",
        ],
        implementation: `scores, sizes = [], []
for first in range(0, len(rows), batch_cap):
    stop = min(len(rows), first + batch_cap)
    sizes.append(stop - first)
    for i in range(first, stop):
        count = lengths[i]
        scores.append(float(sum(rows[i][:count]) / count) if count else 0.)
return scores, sizes`,
        initial: "return [float(np.mean(row)) for row in rows], [len(rows)] if rows else []",
      },
      {
        signature: "versioned_prefix_key(question, documents)",
        input: [
          "字符串问题和有序的 [文档标识,版本] 列表，生成十六进制摘要。",
          "A question string and ordered [document ID,revision] pairs yield a hexadecimal digest.",
        ],
        edge: [
          "顺序、版本和非 ASCII 字符均参与键；含分隔符的内容不能引起碰撞。",
          "Order, revisions and Unicode text belong in the key, including text containing delimiters.",
        ],
        guide: [
          "对 [问题,文档列表] 用紧凑 UTF-8 JSON 编码，再计算 SHA-256。",
          "Encode [question,document list] as compact UTF-8 JSON and compute its SHA-256.",
        ],
        implementation: `raw = json.dumps([question, documents], ensure_ascii=False, separators=(",", ":")).encode("utf-8")
return hashlib.sha256(raw).hexdigest()`,
        initial: "return hashlib.sha256(question.encode(\"utf-8\")).hexdigest()",
      },
    ],
  },
  project: {
    modules: [
      {
        name: "ivf_residual.py",
        imports: "import numpy as np",
      },
      {
        name: "rerank_batch.py",
        imports: "import numpy as np",
      },
      {
        name: "doc_prefix_key.py",
        imports: `import hashlib
import json`,
      },
    ],
    driver: {
      name: "rag_harness.py",
      source: `from ivf_residual import probe_query_residuals
from rerank_batch import masked_rerank_batch
from doc_prefix_key import versioned_prefix_key

def serve_context(requests, centroids, lists, docs, cache, capacity, scan_cap, batch_cap):
    trace = []
    for question, query, revisions in requests:
        ids, reads = probe_query_residuals(query, centroids, lists, 2, 5, scan_cap)
        rows = [docs[i][0] for i in ids]
        lengths = [docs[i][1] for i in ids]
        scores, batches = masked_rerank_batch(rows, lengths, batch_cap)
        ids = [i for _, i in sorted(zip(scores, ids), key=lambda v: (-v[0], v[1]))]
        versions = [[str(i), revisions[i]] for i in ids]
        key = versioned_prefix_key(question, versions)
        hit = key in cache
        if hit:
            cache.move_to_end(key)
        else:
            cache[key] = versions
            while len(cache) > capacity:
                cache.popitem(last=False)
        assert len(cache) <= capacity, "前缀页超限 / Prefix-page cap exceeded"
        trace.append([ids, reads, batches, key, hit, list(cache)])
    return trace
`,
    },
    incident: {
      severity: "P1",
      symptoms: {
        zh: "热桶扫描突破预算，短文档排名随补齐内容变化，推理前缀在知识库更新后仍命中。",
        en: "A hot list overruns budget, padding changes short-document ranks and revised knowledge still hits an old prefix.",
      },
      telemetry: [
        {
          label: {
            zh: "热桶扫描行数",
            en: "Hot-list rows read",
          },
          value: "64/8",
          bad: true,
        },
        {
          label: {
            zh: "重排批量",
            en: "Rerank batch",
          },
          value: "5/2",
          bad: true,
        },
        {
          label: {
            zh: "版本变化后命中",
            en: "Hit after revision",
          },
          value: "1",
          bad: true,
        },
      ],
      rootCauseQuiz: {
        correctOptionId: "chain",
        options: [
          {
            id: "a",
            label: {
              zh: "磁盘空闲空间变大",
              en: "More free disk space",
            },
          },
          {
            id: "chain",
            label: {
              zh: "查询坐标、补齐掩码、上下文键分别失配",
              en: "Mismatched query origin, padding mask and context identity",
            },
          },
          {
            id: "b",
            label: {
              zh: "所有文档长度相同",
              en: "Every document has the same length",
            },
          },
        ],
      },
    },
  },
})

export const z04 = defineUnit({
  id: "Z04",
  prerequisites: ["S03", "Q04", "Y01", "Y02"],
  widget: "cascade-timeline",
  title: ["从机柜降频追到重试放大", "Tracing rack throttling into retry amplification"],
  objective: [
    "在对向流水和长上下文请求混合时恢复退避、正频率与完整分片，量出原请求期限内的有效产出。",
    "Restore deadline-aware backoff, positive clocks and complete shards in a mixed counterflow trace, measuring useful completions by original deadline.",
  ],
  summary: [
    "降频使一个阶段变慢，后续排队和重试会消耗其他阶段的余量。只有原始请求按时完成且缩容后参数守恒，服务才恢复。",
    "Throttling one stage consumes capacity farther downstream through queues and retries. Recovery requires on-time original requests and conserved parameters after resharding.",
  ],
  diagram: `\`\`\`text
power cap -> slow stage -> upstream wait -> expired attempt
                 ^                            |
                 +---- extra queue <- retry --+
stop: deadline / capacity / retry budget
\`\`\``,
  paragraphs: [
    [
      "机柜短时超出功率限额，一个调节器无意中把所有工作频率设成零。长提示的预填充无法完成，等待首词的请求相继超时。客户端重试把相同工作再次塞回队列，日志中的尝试量上涨，真正按时收到响应的用户却越来越少。扩缩容同时改变了参数分片边界，余数没有搬走会让恢复后的模型不完整。逐层确认时应先保证已有任务可以向前走，再核对新的工作是否值得接纳。",
      "A rack exceeds its power limit briefly and a governor mistakenly chooses a zero clock. Long prompts stop progressing through prefill and waiting users time out before the first token. Retries push the same work back into the queue, raising the number of attempts while fewer original users finish on time. Resizing also changes parameter ownership, where omitting a remainder quietly loses model state. Restore progress for accepted work, then determine which new work can still finish.",
    ],
    [
      "热端可以看成三道服务的连续队列。变慢的一站会延迟其后的数据到达，在双向馈入的流水上，两个方向共享相同的物理阶段。空白的设备拍未必表示可以接纳任意请求，它也可能是在等待某个上游分片。只要记录的是用户的原始期限，已经没有足够时间执行的工作就应停止重试。最低频档仍超出预算时，此题关闭新准入，让先前任务以最低正档排空，避免整个队列因零频率永久停顿。",
      "Treat the hot path as three service queues. A slower stage delays downstream inputs, and opposing microbatches share physical stages. An empty slot can represent a stage waiting for a particular upstream result rather than an opportunity to admit arbitrary work. Keep each user's original deadline across retries. Stop when the remaining time cannot cover service. If even the floor clock exceeds budget, this incident closes new admission but lets existing work drain at the lowest positive clock.",
    ],
    [
      "例如当前第五拍，第一次尝试失败，原始期限第九拍，最短服务三拍。一拍退避后第六拍可重新开工，恰能在第九拍完成。若这是第二次失败，退避已变两拍，预计结束要到第十拍，就不该再加入队列。另看缩容，把十一个参数放到三个进程，分片长度应该四、四、三。只用整数除法给每卡三个就会漏掉两个参数。恢复记录要同时保存限期内成功数、追加尝试数和最后一个分片端点。",
      "At cycle five, a first attempt fails with deadline nine and minimum service three. A one-cycle backoff permits a restart at six and completion exactly at nine. A second failure needs two cycles of backoff, moving completion to ten and making another admission wasteful. Separately, eleven parameters on three ranks split into lengths four, four and three. Assigning three to each rank loses two parameters. Retain the on-time success count, retry attempts and final shard endpoint in the recovery record.",
    ],
    [
      "先在传播图中固定原始到达、连接数和期限，切换立即重试与受限策略，比较放大倍数和恢复所需时间。注意有些超长请求即使没有排队也会违约，应当把它们计入原始分母，而不能把拒绝记录从统计表里删掉。再给某一阶段连续两拍降频，看对向到达的请求如何争用同一资源。实际压测的目标是至少百分之八十五的原请求按时完成，同时每个参数恰好由一个恢复后的进程负责。",
      "Hold original arrivals, connection count and deadlines fixed in the propagation chart, then compare immediate retries with bounded admission. Some long requests cannot finish even on an empty pipeline. Keep them in the original denominator instead of deleting rejections from the report. Throttle one stage on consecutive ticks and track the two directions contending for it. The replay target is at least 85 percent of original requests completing on time, with every parameter owned by exactly one recovered rank.",
    ],
    [
      "一次请求可以有多次尝试，有效产出的分母和期限始终归属于原请求。",
      "One request may generate many attempts. Its denominator and deadline always belong to the original request.",
    ],
    [
      "封顶、准入和分片是三项独立不变量，应分别核对进展、截止与覆盖。",
      "Power control, admission and resharding have distinct invariants: progress, deadline and coverage.",
    ],
  ],
  terms: [
    [
      "unbounded-retry-storm",
      ["无界重试风暴", "Unbounded retry storm"],
      [
        "失败操作立即重复进入队列，使尝试量远大于原始请求数。",
        "Failed operations reenter the queue immediately, multiplying attempts beyond original demand.",
      ],
      [
        "电话总机忙时反复重拨会占用更多线路，却没有增加需要办事的人数。",
        "Repeated redials consume switchboard capacity without adding any new callers.",
      ],
    ],
    [
      "circuit-breaker-budget",
      ["熔断准入预算", "Circuit-breaker budget"],
      ["依据容量、期限与剩余尝试数决定是否再允许一次执行。", "Admit another attempt only within capacity, deadline and retry limits."],
      [
        "急诊分流台必须留出能在到达时限内真正完成处理的床位。",
        "A triage desk reserves beds for work that can actually finish within the remaining time.",
      ],
    ],
    [
      "remainder-shard-truncation",
      ["分片尾数截断", "Remainder shard truncation"],
      ["等宽整除切分时忘记分配余数元素，尾部状态因此缺失。", "Using floor-sized shards without assigning the remainder drops trailing state."],
      [
        "将十一张票平均发给三桌只发三轮，手里剩下的两张仍属于原订单。",
        "Dealing three rounds from eleven tickets to three tables leaves two tickets still owed.",
      ],
    ],
    [
      "cascade-amplification-factor",
      ["级联放大系数", "Cascade amplification factor"],
      ["原始请求连同后续额外尝试的总数除以初始请求数。", "Total attempts including retries divided by the original request count."],
      [
        "一张维修单转派后产生三张催办单，收件箱的增长不等于多了三处故障。",
        "Three chasers on a repair ticket inflate the inbox without creating three more faults.",
      ],
    ],
  ],
  activity: {
    title: ["追踪同一负载的重试放大", "Trace retry amplification under identical load"],
    prompt: [
      "固定到达轨迹与资源，只改变重试和熔断策略。记录限制追加尝试后队列、连接占用与达标请求的变化。",
      "Hold arrivals and resources fixed while changing retry and breaker policy. Record how bounding repeated attempts changes queues, connection use and on-time completions.",
    ],
    simulator: {
      widget: "cascade-timeline",
      goalDescription: {
        zh: "在相同峰值下分别采集立即重试与受控策略，使后者减少额外尝试。",
        en: "Record immediate and bounded policies on the same burst and observe fewer retries in the bounded case.",
      },
    },
    hints: [
      ["先找出降频发生的时段，并识别哪条曲线表示排队。", "Locate the throttling interval and identify the waiting-attempt curve."],
      ["尝试量包含新到达和重试两部分，原始用户计数固定。", "Total attempts include arrivals and retries while original user count stays fixed."],
      [
        "有界策略会根据连接池占用和剩余期限阻止无望的重试。",
        "A bounded policy suppresses futile retries using pool occupancy and remaining time.",
      ],
      [
        "在两种策略预设之间切换，分别核对追加次数和原始期限内完成比例。",
        "Switch between both policy presets and compare additional attempts with completion by original deadline.",
      ],
    ],
  },
  code: {
    key: "z04-overload-cascade-v1",
    dataSource: "simulated",
    title: ["修复机柜过载后的服务闭环", "Repair the overload-recovery loop"],
    prompt: [
      "补全重试退避与期限、可用的最低频档以及带余数分片。只读回放让长短提示共享物理阶段，并按原始期限统计 Goodput。",
      "Repair backoff and deadline handling, the live clock floor and remainder-safe shards. The fixed replay interleaves long and short prompts on shared stages and counts goodput by original deadline.",
    ],
    hints: [
      [
        "将尝试号与请求号分开，超时重发不能换来全新的期限。",
        "Keep attempt identifiers distinct from request identity. A retry must not receive a fresh deadline.",
      ],
      [
        "机柜连最低频也承受不住时，停止接纳与已有工作排空是两种动作。",
        "When the rack cannot afford the floor clock, close admission separately from draining existing work.",
      ],
      [
        "缩容后逐段核对首尾是否相接，最后一个右端点应与原总长一致。",
        "After shrinking, check adjacent shard endpoints and match the final exclusive endpoint to the original length.",
      ],
      [
        `# 在发布重试前检查原始期限
next_tick = now + backoff(attempt)
if next_tick + service > original_deadline:
    stop()
else:
    apply_capacity_and_attempt_limits()`,
        `# Check the original deadline before enqueuing a retry
next_tick = now + backoff(attempt)
if next_tick + service > original_deadline:
    stop()
else:
    apply_capacity_and_attempt_limits()`,
      ],
    ],
    steps: [
      {
        signature: "schedule_retry(attempt, now, deadline, capacity, occupied, min_service)",
        input: [
          "attempt 从一计数，所有时间按拍，容量是有界连接数。",
          "Attempt numbers start at one, times use ticks and capacity counts bounded connections.",
        ],
        edge: [
          "池已满、尝试数已达三或下一次无法按时交付时终止。",
          "Stop when the pool is full, three attempts have been made or the next attempt cannot meet the deadline.",
        ],
        guide: [
          "用二的幂次退避，下一次开工与最短服务之和不能晚于原期限。",
          "Use exponential backoff and require the next start plus minimum service to fit the original deadline.",
        ],
        implementation: `delay = 2 ** (attempt - 1)
due = now + delay
if attempt >= 3 or occupied >= capacity or due + min_service > deadline:
    return None
return due`,
        initial: "return now",
      },
      {
        signature: "select_live_clock(requested, cap, static, coeff, grid)",
        input: [
          "正频率档、请求频率及 P=static+coeff*f³ 的参数和瞬时功率上限。",
          "Positive clock levels, requested GHz, a cap and coefficients in P=static+coeff*f³.",
        ],
        edge: [
          "最低档也超预算时限制新准入，但为已接纳的工作保留最低运行档。",
          "When even the floor exceeds budget, close new admission and keep the floor clock for already accepted work.",
        ],
        guide: [
          "从不超过请求的档位中找最大可承受者，同时返回是否可接收新请求。",
          "Choose the highest affordable level at or below the request and return whether new work may enter.",
        ],
        implementation: `levels = sorted(grid)
wanted = max(requested, levels[0])
valid = [f for f in levels if f <= wanted and static + coeff * f ** 3 <= cap]
return (max(valid), True) if valid else (levels[0], False)`,
        initial: `if static + coeff * requested ** 3 > cap:
    return 0., True
return requested, True`,
      },
      {
        signature: "remap_balanced_shards(total, world)",
        input: [
          "全局参数元素数和正进程数，返回各进程有序的半开区间。",
          "Global element count and positive world size. Return one ordered half-open range per rank.",
        ],
        edge: [
          "尾数分给靠前进程；进程多于元素时仍要保留空分片。",
          "Give the remainder to the first ranks and keep empty intervals when ranks outnumber elements.",
        ],
        guide: [
          "每段长度是商或商加一，下一段起点与之前的终点一致。",
          "Use quotient or quotient-plus-one lengths, starting each interval exactly at the previous end.",
        ],
        implementation: `width, extra = divmod(total, world)
bounds = []
start = 0
for rank in range(world):
    end = start + width + (rank < extra)
    bounds.append([start, end])
    start = end
return bounds`,
        initial: `width = total // world
return [[rank * width, (rank + 1) * width] for rank in range(world)]`,
      },
    ],
  },
  project: {
    modules: [
      {
        name: "retry_guard.py",
        imports: "",
      },
      {
        name: "power_governor.py",
        imports: "",
      },
      {
        name: "shard_remap.py",
        imports: "",
      },
    ],
    driver: {
      name: "cluster_sim.py",
      source: `from retry_guard import schedule_retry
from power_governor import select_live_clock
from shard_remap import remap_balanced_shards
import heapq
import math

def replay_cluster(requests, caps, world, elements):
    shards = remap_balanced_shards(elements, world)
    queue = [(arrival, ident, 1, arrival, prompt, deadline) for ident, arrival, prompt, deadline in requests]
    heapq.heapify(queue)
    free = [0] * world
    good, retries, bubbles = 0, 0, 0
    while queue:
        now, ident, attempt, arrival, prompt, deadline = heapq.heappop(queue)
        clocks = [select_live_clock(2, caps[now % len(caps)][r], 40, 20, [1, 2]) for r in range(world)]
        occupied = sum(t > now for t in free)
        route = list(range(world)) if ident % 2 == 0 else list(reversed(range(world)))
        # Opposing prefill microbatches share physical stages. The head may not
        # commit any stage reservation until the predicted first token is on time.
        projected = list(free)
        arrival_at_stage, idle_wait = now, 0
        duration = 0
        for r in route:
            clock = clocks[r][0]
            stage_work = max(1, math.ceil(prompt / (world * max(.01, clock))))
            start = max(projected[r], arrival_at_stage)
            idle_wait += max(0, arrival_at_stage - max(now, projected[r]))
            projected[r] = start + stage_work
            arrival_at_stage = projected[r]
            duration += stage_work
        if all(admit for _, admit in clocks) and arrival_at_stage <= deadline:
            bubbles += idle_wait
            free = projected
            good += 1
        elif attempt < 4:
            due = schedule_retry(attempt, now, deadline, world, occupied, max(1, duration))
            if due is not None:
                heapq.heappush(queue, (due, ident, attempt + 1, arrival, prompt, deadline))
                retries += 1
    return good, retries, bubbles, shards
`,
    },
    incident: {
      severity: "P0",
      symptoms: {
        zh: "降频后对向流水持续空等，长提示反复排队，缩容重启时尾部参数缺失。",
        en: "After throttling, counterflow stages stall, long prompts requeue and trailing parameters disappear on resize.",
      },
      telemetry: [
        {
          label: {
            zh: "追加尝试倍率",
            en: "Attempt amplification",
          },
          value: "4×",
          bad: true,
        },
        {
          label: {
            zh: "最低实测频率",
            en: "Observed floor clock",
          },
          value: "0 GHz",
          bad: true,
        },
        {
          label: {
            zh: "恢复覆盖",
            en: "Recovered coverage",
          },
          value: "9/11",
          bad: true,
        },
      ],
      rootCauseQuiz: {
        correctOptionId: "chain",
        options: [
          {
            id: "a",
            label: {
              zh: "显存型号不同",
              en: "Different memory model numbers",
            },
          },
          {
            id: "chain",
            label: {
              zh: "无退避、频率归零、余数未分配",
              en: "Immediate retries, a zero clock and an unassigned remainder",
            },
          },
          {
            id: "b",
            label: {
              zh: "所有请求都是短提示",
              en: "All prompts are short",
            },
          },
        ],
      },
    },
  },
})

export const lessonsZ = [z01, z02, z03, z04]
