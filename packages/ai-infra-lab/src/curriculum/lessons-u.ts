import { defineUnit } from './authoring.ts'

export const u01 = defineUnit({
  id: "U01",
  prerequisites: ["I03", "P04"],
  title: ["每四个权重保留两个", "Keep two weights out of every four"],
  summary: [
    "半结构化稀疏同时交付非零权重与列号。每两个四元组正好把四条两位列号装满一个字节。",
    "Semi-structured weights need both values and positions. Two groups fill one metadata byte with four two-bit column offsets.",
  ],
  objective: [
    "打包同组两个保留位置并直接聚集输入，复算含索引的权重字节数。",
    "Pack both winning positions, gather the corresponding inputs and account for the index bytes.",
  ],
  diagram: `\`\`\`text
columns      0   1   2   3 | 4   5   6   7
weights     -3   1   3   0 | 0  -4   1   5
keep         0       2     |     1       3
metadata    (0 | 2<<2)     | (1 | 3<<2) << 4 = 0xd8
\`\`\``,
  paragraphs: [
    [
      "剪掉一半的权重以后，矩阵的逻辑形状仍然不变。若继续用稠密数组存放一排零，内存总线仍需要把它们搬过来。另一种做法是规定每四个连续位置只能留下两个，把两个值紧挨着存放，再记录它们原来位于哪两列。这样的固定分组让每个输出行有同样多的乘法，避免了不同列数的行各自寻找结束位置。压缩会改变模型权重；正确性基准应使用同样剪枝规则处理后的矩阵。",
      "Pruning half the weights does not change the logical matrix shape. A dense row of zeros still consumes a full transfer. With a two-out-of-four rule, each group stores just two values plus the columns from which they came. Every row has the same multiplication count, so a row does not need its own variable-length terminator. Pruning changes the weights. Compare the compressed result with a dense matrix pruned by the same rule.",
    ],
    [
      "把四列编号成零、一、二、三，每个编号需要两位。四元组里绝对值相同的列有可能争夺最后一个席位，要先约定选较小列号。选好两列后再按原列号从小到大存值，这时索引与对应的权重不能分别排序。每组两条索引共四位，若每组单独占一个八位元素，就会白白空掉高半字节。图中后一组整体左移四位后才和前一组合并。",
      "Number positions zero through three. Each position needs two bits. If magnitudes tie for the last slot, choose the lower column, then store the two winners in original column order. Reordering the packed values independently of the positions would pair them with the wrong activations. The two indices of a group occupy four bits. Store a second group in the high half of the byte instead of leaving that half unused.",
    ],
    [
      "取图中的一行八个 FP16 权重，原先占十六字节。保留的四个值占八字节，列号合计一字节，因此实存九字节，占原先的百分之五十六点二五。若输入激活为一至八，第一组取第一项和第三项，贡献负三乘一加三乘三，等于六。第二组取第六项和第八项，贡献负四乘六加五乘八，等于十六。该行点积二十二。读取索引时必须给第二组的局部编号加上四，才能找到正确的激活。",
      "Eight dense FP16 weights occupy sixteen bytes. Four retained values occupy eight bytes and their metadata adds one, for nine bytes or 56.25 percent of dense storage. With activations numbered one through eight, the first group's dot product is minus three times one plus three times three, giving six. The next group contributes minus four times six plus five times eight, giving sixteen. The output is 22. Add four to the second group's local offsets before gathering activations.",
    ],
    [
      "先把第一组换成四个相等的负数，预判哪些编号会写入低四位。然后把后一组全设为零，观察它仍占两条值和两条列号。这是固定结构的代价。把输入批次从一行换成三行时，打包的权重和索引可以共享，三个输入行各自生成结果。实验用 CPU 核对字节和乘积，图中的稀疏乘加次数用于解释硬件指令可省下的工作量。",
      "Replace the first group with four equal negative values and predict the low nibble. Make the second group all zeros. It still consumes two values and two positions because the storage contract fixes the shape. With three input rows the packed matrix is shared, while each row produces its own outputs. The CPU lab verifies bytes and products. The count of retained multiply-adds describes work a sparse hardware instruction could omit.",
    ],
    [
      "两个获胜列既要满足幅值规则，也要与存下的值保持配对。",
      "Apply the magnitude rule and preserve the pairing between each stored value and its winning column.",
    ],
    [
      "FP16 的二比四存储比例包含元数据，八个原始权重对应九字节压缩记录。",
      "Including metadata, every eight original FP16 weights occupy nine compressed bytes.",
    ],
  ],
  terms: [
    [
      "semi-structured-2to4-sparsity",
      ["二比四结构化稀疏", "Two-out-of-four sparsity"],
      ["每个连续四元组仅存放两个值及其位置。", "A fixed group of four stores exactly two values and their positions."],
      [
        "每排四个展位中固定开放两个，巡视员沿每排走相同的步数。",
        "A hall opens exactly two of every four booths, giving each aisle the same inspection workload.",
      ],
    ],
    [
      "sparse-index-metadata",
      ["稀疏索引元数据", "Sparse index metadata"],
      ["用少量位记录压缩值在原四元组中的局部列。", "Compact bit fields identify the original local column of each surviving weight."],
      [
        "两张票的座号都写在同一张存根上，不能只把票价加进账本。",
        "Two seat numbers fit on one ticket stub, and the stub still takes space beside the ticket prices.",
      ],
    ],
  ],
  activity: {
    title: ["把列号也记入账本", "Count the column metadata"],
    prompt: [
      "一层有 1024 个 FP16 权重，按每四留二压缩，每两个组共用一字节索引，总共占多少字节？",
      "A layer has 1,024 FP16 weights. After retaining two per four, two groups share one metadata byte. What is the total byte footprint?",
    ],
    estimate: {
      dimension: "bytes",
      expectedBase: 1152,
      canonicalDisplay: "1152 B",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先在值表和位置表下面各画一行小计。", "Keep one subtotal for payload and another for positions."],
      ["一千零二十四个原始元素会产生五百一十二个保留值。", "The original count leaves five hundred twelve retained values."],
      ["二百五十六个四元组分别需要半字节的定位信息。", "Each of the 256 groups consumes half a byte of position information."],
      ["一千零二十四字节数值后面加上一百二十八字节索引。", "Add 128 bytes of offsets to 1,024 bytes of stored values."],
    ],
  },
  code: {
    key: "u01-2to4-sparse-gemm-v1",
    dataSource: "cpu_measured",
    imports: "import numpy as np",
    title: ["压缩权重并执行稀疏点积", "Pack weights and evaluate sparse dot products"],
    prompt: [
      "对 FP16 的 [M,K] 权重（K 是八的倍数）返回 [M,K/2] 值和 [M,K/8] 的 uint8 元数据。较早四元组放低半字节，较小列号放低两位。用紧凑格式与 [B,K] 输入计算 FP32 的 [B,M] 输出。",
      "Pack FP16 weights [M,K], K divisible by eight, into values [M,K/2] and uint8 metadata [M,K/8]. Put the earlier group in the low nibble and the lower retained column in its low two bits. Multiply a [B,K] input directly against this format to produce FP32 [B,M].",
    ],
    hints: [
      ["绝对值排序只决定保留谁，装箱时再按实际列号重新排好。", "Ranking decides who survives. Restore the winners to column order for packing."],
      ["在一个字节中为四条两位字段预留互不相交的位置。", "Reserve disjoint two-bit fields for four columns within one byte."],
      [
        "解出组内偏移以后，还需要叠加组起点才能索引整个输入行。",
        "Once a local offset is decoded, add the group origin before indexing the full activation row.",
      ],
      [
        `# 取出一组的两个输入列
nibble = (packed >> (4 * half)) & 15
left = group_start + (nibble & 3)
right = group_start + ((nibble >> 2) & 3)
partial = x[left] * w0 + x[right] * w1`,
        `# Recover a pair of activation columns
nibble = (packed >> (4 * half)) & 15
left = group_start + (nibble & 3)
right = group_start + ((nibble >> 2) & 3)
partial = x[left] * w0 + x[right] * w1`,
      ],
    ],
    steps: [
      {
        signature: "compress_2to4_semi_structured(w)",
        input: ["二维 FP16 数组，列数可被八整除。", "A two-dimensional FP16 array with a column count divisible by eight."],
        edge: ["幅值相同优先保留较小下标；全零组也保留两个合法位置。", "Magnitude ties favor a lower index, including groups that contain only zeros."],
        guide: [
          "每组先取两列并排序，两个编号各占两位，两个组共用一个字节。",
          "Select and order two columns per group, then pack two bits per position and two groups per byte.",
        ],
        implementation: `rows, width = w.shape
groups = w.reshape(rows, -1, 4)
kept = np.sort(np.argsort(-np.abs(groups), axis=2, kind="stable")[:, :, :2], axis=2)
values = np.take_along_axis(groups, kept, axis=2).reshape(rows, width // 2)
nibbles = (kept[:, :, 0] | (kept[:, :, 1] << 2)).astype(np.uint8)
return values, nibbles[:, ::2] | (nibbles[:, 1::2] << 4)`,
      },
      {
        signature: "sparse_2to4_matmul(x, compressed_w, meta_uint8)",
        input: [
          "输入 [B,K]，紧凑权重两列一组，索引一字节记录相邻两组。",
          "Input [B,K], two packed weights per group and one byte of indices per adjacent pair of groups.",
        ],
        edge: ["同一字节高低两组使用不同的输入基址，累加用 FP32。", "The high and low groups have different activation origins. Accumulate in FP32."],
        guide: [
          "逐组拆出列号后直接聚集两条输入列，避免先构造稠密权重。",
          "Gather the two input columns of each group directly without materializing dense weights.",
        ],
        implementation: `rows, packed_width = compressed_w.shape
output = np.zeros((len(x), rows), dtype=np.float32)
for group in range(packed_width // 2):
    nibble = meta_uint8[:, group // 2] >> (4 * (group % 2))
    for lane in range(2):
        offsets = ((nibble >> (2 * lane)) & 3).astype(np.intp)
        output += x[:, group * 4 + offsets] * compressed_w[:, group * 2 + lane]
return output`,
      },
    ],
  },
})

export const u02 = defineUnit({
  id: "U02",
  prerequisites: ["I01", "I02"],
  widget: "sparsity-rotation",
  title: ["用正交蝶形摊开通道尖峰", "Spreading a channel spike with orthogonal butterflies"],
  objective: [
    "沿最后一维实现归一化蝶形变换，核对双侧旋转前后的点积以及四位舍入误差。",
    "Implement a normalized last-axis butterfly and compare dot products and four-bit rounding errors across bases.",
  ],
  summary: [
    "旋转在不改变长度与内积的前提下重新分配各通道幅值。低位宽的舍入格距由旋转后的行峰值决定。",
    "Rotation preserves lengths and dot products while redistributing magnitude. The new row maximum sets the low-bit rounding interval.",
  ],
  diagram: `\`\`\`text
[a,b,c,d] -> [a+b,a-b,c+d,c-d]
          -> [a+b+c+d,a-b+c-d,a+b-c-d,a-b-c+d] / 2
\`\`\``,
  paragraphs: [
    [
      "四位有符号量化在本实验里使用负七到正七的整数。如果一行激活里只有一个数极大，刻度由这个峰值决定，许多普通分量会被舍入到同一格。一个线性层计算输入行和权重行的点积，只要对两行使用同一个正交变换，它们的夹角和长度都保持。于是可以先换一组坐标轴再量化。本题在 CPU 上检查换基的精确等价性，再分别测量真正舍入后的误差。",
      "Signed four-bit quantization here uses integers from minus seven to seven. A single large activation can set such a coarse scale that many ordinary channels round to the same code. A linear layer takes dot products of activation and weight rows. The same orthogonal change of basis on both rows preserves their lengths and angle. This allows quantization in a different coordinate system. The lab checks the exact identity before examining the error introduced by rounding.",
    ],
    [
      "蝶形的一对输入同时生成和与差。把结果写回原位时，应先存下原来的两个值；如果先改了左半，再拿新左半去算差，输出就不再正交。第一层把相邻两项配对，第二层把距离为二的项配对，以后距离继续翻倍。一整轮以后除以通道数的平方根。图中四个输出都是原始输入的有符号组合，不需要在内存中放一张四乘四的系数表。",
      "A butterfly maps a pair into its sum and difference. Save both original operands before writing either result. Computing the difference from a newly overwritten sum destroys orthogonality. Pair neighbors first, then positions separated by two, doubling the separation on each pass. Divide the completed transform by the square root of its width. Each output in the diagram is a signed combination of the four original numbers, without a stored four-by-four matrix.",
    ],
    [
      "令输入为八、零、零、零。归一化后的四个通道都是四，平方和仍为六十四。原来峰值是均方根的两倍，现在两者相同。再取权重一、二、三、四，变换后为五、负一、负二、零，点积仍为八。若只旋转输入而沿用原权重，计算会变成四乘十，显然不是原线性层。量化时输入与权重的刻度要分别计算；整数乘加以后还原幅值时，两个刻度都进入乘积。",
      "Start with [8,0,0,0]. Rotation gives four values of four with the same squared norm of 64. The peak used to be twice the root mean square and now equals it. Rotate weights [1,2,3,4] into [5,-1,-2,0]. The dot product is eight in both bases. Rotating only the input would yield four times ten. Quantize the input and weight rows using their own scales, then include both scales when turning the integer product back into a physical value.",
    ],
    [
      "固定尖峰强度和通道数，预测旋转会让峰值下降多少，再观察信噪比是否和峰值按同一比例改善。旋转改变的是数据在舍入格中的位置，不能保证对每组输入都更准。尤其是有些行原来正好落在整数刻度上，换轴之后反而需要舍入。最后加一行全零激活，先预判它的输出。刻度分母为零时，应选可用的替代刻度，同时保留全零输出。",
      "Hold the spike and channel count fixed. Predict the peak reduction and check whether the signal-to-noise ratio changes by the same factor. Rotation shifts where values land relative to quantization thresholds, so a lower peak need not improve every row. Some original rows already lie exactly on their rounding grid. Finish with an all-zero activation row and predict its output. A safe scale for a zero row must still reconstruct zeros.",
    ],
    [
      "每级蝶形都要从同一对原输入计算和差，全部层结束后才进行整体归一化。",
      "Both butterfly outputs use the original pair. Normalize once after all stages.",
    ],
    [
      "使用同一正交基的两行保持点积；误差的来源是随后的低位舍入。",
      "Two rows transformed into the same orthogonal basis preserve their dot product until low-bit rounding.",
    ],
  ],
  terms: [
    [
      "walsh-hadamard-rotation",
      ["沃尔什–哈达玛旋转", "Walsh–Hadamard rotation"],
      ["通过多级加减蝶形实现的归一化正交变换。", "A normalized orthogonal transform implemented with stages of sums and differences."],
      [
        "两轨录音换成中置与侧置轨，按约定比例合回仍能听到原来的左右声道。",
        "A stereo mix can be stored as mid and side tracks and scaled back into the original left and right channels.",
      ],
    ],
    [
      "channel-crest-factor",
      ["通道峰值因子", "Channel crest factor"],
      ["某行最大绝对值除以该行的均方根幅值。", "A row's largest absolute value divided by its root mean square magnitude."],
      [
        "音量表的峰值针比持续响度高出多少，能看出一声短促的敲击。",
        "The gap between a peak meter and sustained loudness reveals a sharp tap in a recording.",
      ],
    ],
  ],
  activity: {
    title: ["观察换基前后的峰值因子", "Compare channel crest factors"],
    prompt: [
      "保留同一行输入，只切换正交旋转。读出两组峰均比，判断哪个坐标系更少依赖单一通道。",
      "Keep the input row fixed and toggle rotation. Compare the two peak-to-RMS values and identify the basis with less concentration in one channel.",
    ],
    simulator: {
      widget: "sparsity-rotation",
      goalDescription: {
        zh: "提交同一尖峰输入的直接与旋转观察，旋转设置应降低峰值因子。",
        en: "Record the same spike in the original and rotated bases with a lower crest factor in the rotated setting.",
      },
    },
    hints: [
      ["先找幅值图中独自高出其他点的通道。", "Locate the single channel that towers above its neighbors."],
      [
        "保持位宽和输入大小相同，免得同时改变两项观察条件。",
        "Keep bit width and input size constant so the comparison has one changing variable.",
      ],
      [
        "总能量在两次观察中保持，较低的最高点会让峰均比下降。",
        "Energy stays fixed between the observations, so a shorter highest peak lowers the ratio.",
      ],
      ["用直接四位与旋转四位两个预设，比较表中的第一项读数。", "Use the direct and rotated four-bit presets and compare the first ledger entry."],
    ],
  },
  code: {
    key: "u02-hadamard-quarot-v1",
    dataSource: "cpu_measured",
    prediction: true,
    imports: "import numpy as np",
    title: ["实现归一化旋转与 W4A4 投影", "Implement normalized rotation and W4A4 projection"],
    prompt: [
      "沿数组末维执行 FWHT，维度是一或二的幂。对 [B,D] 的激活与 [M,D] 的权重执行同基旋转，各行量化到 [-7,7] 再反量化，返回 [B,M] 乘积。",
      "Apply the FWHT along the last axis, whose size is one or a power of two. Rotate activations [B,D] and weights [M,D] in the same basis, round and dequantize each row on the [-7,7] grid, then return their [B,M] product.",
    ],
    hints: [
      ["一轮蝶形中同一对数字必须先分别读入，再写回两项结果。", "Within each butterfly, load both operands before overwriting either output."],
      [
        "让半组宽度从一开始翻倍，前面的批次维度保持原状。",
        "Double the butterfly half-width starting from one while preserving the leading batch axes.",
      ],
      [
        "除以根号通道数后为每一行独立计算绝对最大值，用它确定七个正刻度。",
        "After normalization, find separate absolute maxima for each row to span the seven positive quantization levels.",
      ],
      [
        `# 在蝶形内保留旧值
a = left.copy()
b = right.copy()
left[:] = a + b
right[:] = a - b`,
        `# Preserve original operands inside each butterfly
a = left.copy()
b = right.copy()
left[:] = a + b
right[:] = a - b`,
      ],
    ],
    steps: [
      {
        signature: "fast_walsh_hadamard_transform(x)",
        input: [
          "最后一维为二的幂，前面可有多维批次，返回同形数组。",
          "The last extent is a power of two. Preserve any leading batch dimensions and return the same shape.",
        ],
        edge: [
          "宽度一不用做蝶形；切片视图的两半不得读取已覆盖的值。",
          "Width one needs no butterflies. Avoid consuming overwritten values through a slice view.",
        ],
        guide: [
          "每轮把块宽翻倍并计算各半块的和与差，最后除以根号 D。",
          "Double block width at each stage, form half-block sums and differences, and divide by sqrt(D).",
        ],
        implementation: `out = np.array(x, dtype=np.float64, copy=True, order="C")
width = out.shape[-1]
half = 1
while half < width:
    blocks = out.reshape(-1, 2 * half)
    left, right = blocks[:, :half].copy(), blocks[:, half:].copy()
    blocks[:, :half] = left + right
    blocks[:, half:] = left - right
    half *= 2
return out / np.sqrt(width)`,
      },
      {
        signature: "rotated_w4a4_linear(x, w)",
        input: [
          "激活与权重的行长相同，各自量化后做行对行点积。",
          "Activation and weight rows share their width and use independent rowwise quantizers before dot products.",
        ],
        edge: [
          "零行用非零备用刻度以避免零除，所有还原值仍须为零。",
          "Use a nonzero fallback scale on a zero row and keep every reconstructed value zero.",
        ],
        guide: [
          "旋转后除行刻度、舍入并裁剪，恢复到浮点幅值再矩阵乘。",
          "Apply rotation, divide by row scales, round and clamp, then restore magnitudes before multiplying.",
        ],
        implementation: `def round_rows(a):
    rotated = fast_walsh_hadamard_transform(a)
    scale = np.max(np.abs(rotated), axis=1, keepdims=True) / 7
    scale = np.where(scale > 0, scale, 1.0)
    return np.clip(np.rint(rotated / scale), -7, 7) * scale
return round_rows(x) @ round_rows(w).T`,
      },
    ],
  },
})

export const u03 = defineUnit({
  id: "U03",
  prerequisites: ["I03", "U02"],
  title: ["用码本编号代替成对的权重", "Replacing weight pairs with codebook indices"],
  objective: [
    "选出与每个二维子向量最接近的码字，并用查询查表还原压缩矩阵的向量乘。",
    "Find each pair's nearest codeword and evaluate the compressed matrix–vector product with query-specific lookup tables.",
  ],
  summary: [
    "权重行可以用一串小整数引用共享向量。解码阶段把输入与候选向量的点积预先算好，再按编号求和。",
    "A weight row can refer to shared vectors by small integer indices. Decode precomputes query–codeword products and sums the selected entries.",
  ],
  diagram: `\`\`\`text
x         [1,2]       [3,4]
codes     row 0: 1    row 0: 0
book      0=(1,0)     1=(0,2)
lookup    [1,4]       [3,8]   -> 4 + 3 = 7
\`\`\``,
  paragraphs: [
    [
      "权重矩阵的一行可以有几千个浮点数。逐个元素用一个刻度舍入，会忽略相邻两个坐标经常一起出现的规律。若把每两个坐标看成平面上的一个点，就能用附近的代表点替换它。代表点组成码本，存下的权重行变成一串编号。多个输出行可以引用同一个代表点，因此码本的开销能摊到许多行。量化前要先区分代表点带来的近似误差和查询时算错表格带来的额外误差。",
      "A weight row can contain thousands of floats. Rounding one coordinate at a time ignores pairs of coordinates that frequently occur together. Treat each pair as a point in a plane and replace it by a nearby representative. A shared codebook holds those representatives, turning each row into a string of indices. Many output rows can reuse one codeword and share the storage cost. Distinguish approximation due to the representatives from any extra error introduced by looking up the wrong table entry.",
    ],
    [
      "码本像一组有编号的字模。确定某对权重该用哪枚字模时，要用两个坐标的误差平方和，不能只看其中一维。计算时却是另一回事：针对本次输入，把每个位置的输入片段与所有字模分别做点积，写在这个位置专用的小表里。即使两个位置引用同一枚字模，两处输入的数值可能不同，表里的分数也不一样。查询向量变化时，权重的编号保持，表格内容则要重算。",
      "A codebook works like a numbered set of type pieces. Choose the closest piece using squared errors on both coordinates. At evaluation time, multiply each query segment by every candidate and store the products in a table specific to that segment. Two positions can name the same piece but receive different scores because their query segments differ. A new query leaves all stored weight indices intact and requires a new table of products.",
    ],
    [
      "看图中的两个码字，零号是一、零，一号是零、二。第一段输入一、二与两个码字的点积依次为一和四；第二段三、四与它们的点积是三和八。如果第一行的编号为一、零，选出的分数是四与三，输出七。把紧凑权重显式解压成零、二、一、零，再用原输入计算，也会得到七。这里并未声称七等于未压缩模型的输出，检验的是同一套码字下两种计算方法等价。",
      "In the diagram, code zero is (1,0) and code one is (0,2). The first input pair (1,2) has dot products one and four. For (3,4) the products are three and eight. A row encoded as [1,0] selects four from the first table and three from the second, giving seven. Explicitly decoding the row into [0,2,1,0] also gives seven. This equality compares two implementations of the same compressed model. The original uncompressed row can have a different output.",
    ],
    [
      "试着交换两个输入片段，但不改权重编号，预测原来的查找表是否还有效。再把码本中的某一行完全复制成另一个编号，给恰好落在该位置的权重编码。用较小编号打破平局能让两次压缩结果一致。最后比较只有一个输出行和有上千个输出行时预计算的代价。建立整张表的工作量不会因多出一个输出行而增加，查表法的收益取决于一张表能被复用多少次。",
      "Swap the two input segments without changing any codes and predict whether the old tables still work. Duplicate a codeword under another index and encode a weight exactly at that point. Choosing the lower index on a tie makes compression reproducible. Finally compare one output row with a thousand: table construction costs the same for a fixed query, while the number of rows reusing it determines whether the initial work pays off.",
    ],
    [
      "编码依据的是子向量到码字的距离，推理读取的是输入到码字的内积。",
      "Encoding uses distances from weight segments. Inference looks up products with query segments.",
    ],
    [
      "计算误差时用显式解码作基准，编号相同也要查各自位置对应的表行。",
      "Use explicit decoding as the numerical baseline and select each lookup row by segment position.",
    ],
  ],
  terms: [
    [
      "vector-codebook-quantization",
      ["向量码本量化", "Vector codebook quantization"],
      [
        "用最近的代表向量和一个整数编号替代多个相邻权重。",
        "Represent several neighboring weights with one index into a table of representative vectors.",
      ],
      [
        "调色卡把一组三色颜料配比印成一个色号，画师只需记录色号。",
        "A paint swatch assigns one catalog number to a mixture, so a painter can log the number instead of each pigment.",
      ],
    ],
    [
      "precomputed-lut-gemv",
      ["查表矩阵向量乘", "Lookup-table GEMV"],
      [
        "预计算各段输入与码字的点积，再依据权重编号求和。",
        "Precompute products between input segments and codewords, then sum according to each weight row's indices.",
      ],
      [
        "柜台按本日汇率先印价目表，逐张订单只查编号并相加。",
        "A till prints today's converted prices once and then totals each order by looking up item numbers.",
      ],
    ],
  ],
  activity: {
    title: ["判断哪张表必须重算", "Identify which table needs rebuilding"],
    prompt: [
      "同一压缩权重收到新的输入向量，码本和权重编号固定。哪些数据要随查询刷新？",
      "A compressed layer receives a new input vector. Both codebook and weight indices are fixed. Which data must be refreshed?",
    ],
    quiz: {
      correctOptionId: "products",
      options: [
        {
          id: "codes",
          label: {
            zh: "各行的权重码字编号",
            en: "Weight code indices for every row",
          },
        },
        {
          id: "products",
          label: {
            zh: "各子空间的输入与码字点积表",
            en: "Input–codeword product tables for each subspace",
          },
        },
        {
          id: "book",
          label: {
            zh: "共享码本的浮点坐标",
            en: "Floating coordinates of the shared codebook",
          },
        },
      ],
    },
    hints: [
      ["先标出哪些数组在模型压缩时就已经生成。", "Mark the arrays that already exist when model compression finishes."],
      [
        "输入片段被换掉后，同一向量代表点与它的夹角可能改变。",
        "A replacement query segment can make a different angle with the same representative vector.",
      ],
      [
        "解码器读取整数地址时，地址和该地址上的分数各有不同的来源。",
        "The integer address and the score fetched at that address have different origins.",
      ],
      [
        "固定权重可缓存编号，但要用本次输入再算每张表的所有候选分数。",
        "Cached weight indices remain usable while every candidate score is recomputed from this input.",
      ],
    ],
  },
  code: {
    key: "u03-vector-codebook-vq-v1",
    dataSource: "cpu_measured",
    imports: "import numpy as np",
    title: ["编码二维子向量并执行 LUT-GEMV", "Encode pairs and execute lookup-table GEMV"],
    prompt: [
      "将 [M,2G] 权重与共享 [C,2] 码本配对，C≤256，返回 [M,G] uint8 编号。给定 [2G] 输入，生成 [G,C] 内积表，按行查表得到 [M]。",
      "Encode weights [M,2G] with a shared [C,2] book, C≤256, into [M,G] uint8 indices. For an input [2G], form a [G,C] product table and look up one score per group to return [M].",
    ],
    hints: [
      [
        "给相邻两列套上括号，任何码字只能同时替代括号中的两个坐标。",
        "Put parentheses around neighboring columns. Each codeword replaces both coordinates inside one pair.",
      ],
      ["比较平方和已经能确定最近点，无需先计算平方根。", "Squared errors preserve the nearest-codeword ordering without a square root."],
      [
        "把查询片段号放在表的行坐标，把每个权重编号放在列坐标。",
        "Address the table with the query segment as row and the stored weight index as column.",
      ],
      [
        `# 沿输入段累加各行的得分
table = segments @ book.T
score = zeros(output_rows)
for g in range(groups):
    score += table[g, codes[:, g]]`,
        `# Accumulate each row across input segments
table = segments @ book.T
score = zeros(output_rows)
for g in range(groups):
    score += table[g, codes[:, g]]`,
      ],
    ],
    steps: [
      {
        signature: "encode_subvectors_nearest_codebook(w, codebook)",
        input: [
          "权重按行每两列一组，码本至多二百五十六行，每行两个实数。",
          "Split each weight row into pairs. The codebook has up to 256 rows and two real coordinates per row.",
        ],
        edge: ["最末编号 255 也合法；并列最近时选最先出现的码字。", "Index 255 is valid. Select the first codeword among equally near candidates."],
        guide: [
          "将每段与所有代表点相减，按坐标求平方和再取最小编号。",
          "Subtract every representative from the segment, sum squared coordinate differences and take the first minimum.",
        ],
        implementation: `segments = w.reshape(w.shape[0], -1, codebook.shape[1])
distances = np.sum((segments[:, :, None, :] - codebook[None, None, :, :]) ** 2, axis=-1)
return np.argmin(distances, axis=-1).astype(np.uint8)`,
      },
      {
        signature: "vq_lookup_gemv(x_vec, codes, codebook)",
        input: [
          "输入一条向量与按输出行存放的无符号编码，码本在所有组共享。",
          "One query vector, unsigned codes by output row and a codebook shared by all segments.",
        ],
        edge: [
          "相同编号在不同段可能得到不同乘积，不能丢掉段坐标。",
          "The same code index can give different products at different segments, so retain the segment coordinate.",
        ],
        guide: [
          "先将输入片段与码本转置相乘，再取二维表的成对索引并按行求和。",
          "Multiply segments by the transposed codebook, gather paired table indices and sum within each output row.",
        ],
        implementation: `segments = x_vec.reshape(-1, codebook.shape[1])
table = segments @ codebook.T
return table[np.arange(len(segments))[None, :], codes].sum(axis=1)`,
      },
    ],
  },
})

export const u04 = defineUnit({
  id: "U04",
  prerequisites: ["G01", "I01"],
  title: ["键沿时间、值沿通道的两位缓存", "Two-bit history with different axes for keys and values"],
  objective: [
    "按两种方向量化 KV 并将满窗压缩，核对每步注意力对全部历史的单次归一化。",
    "Quantize K and V along different axes, flush a full residual window and verify joint normalization over history at each decode step.",
  ],
  summary: [
    "固定通道的键尖峰与随词元移动的值幅度适合不同的分组方向。未满的尾窗保留浮点值，写满后才变为两位历史块。",
    "Persistent key channels and token-dependent value ranges favor different scale axes. A floating tail turns into a two-bit history block when full.",
  ],
  diagram: `\`\`\`text
K[T,D]   time groups per channel -> min/scale[T/g,D]
V[T,D]   feature groups per row  -> min/scale[T,D/g]
history  [packed 0..7] [packed 8..15] [float 16,17]
\`\`\``,
  paragraphs: [
    [
      "生成下一个词时会再次读取之前各词留下的键和值。上下文越长，反复读取旧缓存的代价越高。若把每个元素压成两位，一个字节可以装四个编号，但这四种取值必须有合适的刻度才能还原。键张量中有些通道长期偏大，把它们和同一词元的小通道一起定刻度，会抹掉小通道的差异。值张量则可能在不同词元之间整体抬升或下降，沿每个词元内部取范围常有不同的效果。",
      "Decoding a new token reads keys and values left by earlier tokens. Longer contexts make repeated history reads more expensive. Two bits fit four codes into a byte, but only four representable levels remain per group. Some key channels stay large from token to token. Scaling them together with small channels in the same row loses differences among the small channels. Value ranges can instead shift between whole tokens, making a scale local to one token a better fit.",
    ],
    [
      "把键表的每一列当作一支独立的温度计，在连续若干次读数中记下最低值与最高值。对值表转过方向，在同一行的相邻特征上找范围。两种表都用零到三的整数表示当前位置落在哪一档。零码表示本组的最小实数，未必对应实际数值零。若整组都是常数，选一个正刻度并把编号全部设为零，解码后自然回到同一个最小值。",
      "Treat each column of the key table like a thermometer with its own range across several readings. For values, find the range across neighboring features within the same row. Both planes encode a sample as an integer from zero through three. Code zero stands for the group's minimum real value, which need not be zero. A constant group can use a positive scale and zero codes, reconstructing its single observed value through the minimum.",
    ],
    [
      "取同一通道的四次键读数二、四、六、八。最大减最小得到六，划成三段，步长为二。四个整数编号按时间为零、一、二、三。物理打包依然沿每行的特征顺序做，每四个特征把各自的两位编号写到同一字节；取刻度的方向与打包方向是两回事。八个词元各有十二个特征，键的编号区原有九十六个元素，压成二十四字节，值同样多。刻度、最小值和浮点尾窗还要单独记账。",
      "Take one key channel observed as 2, 4, 6 and 8 across time. Its range is six, divided into three intervals of size two, giving codes zero, one, two and three. Physical packing still runs across features within a row: every four adjacent features contribute their codes to one byte. The scale axis and the packing axis need not match. Eight tokens with twelve features have 96 key codes occupying 24 bytes, plus the same for values. Minima, scales and any floating tail have separate costs.",
    ],
    [
      "设尾窗容量为八，预测刚写入第七个、第八个和第九个词元后，各有几个压缩块和几个浮点项。计算注意力时不可把历史块和尾窗各自做一次归一化再直接相加，否则两个部分各自都分得总权重一。先按时间顺序恢复所有键并计算同一组分数，减去最大分数再取指数。比较不同压缩方向时固定查询和输入序列，检查误差来自哪段历史。",
      "For a residual capacity of eight, predict the number of packed blocks and floating entries immediately after tokens seven, eight and nine. Do not normalize attention for the archive and tail separately and then add the results: each half would receive total weight one. Restore keys in time order, score them together and subtract the largest score before exponentiation. Hold the query sequence fixed when comparing grouping directions and trace errors to a specific portion of history.",
    ],
    [
      "沿时间选键的刻度，沿同一词元的相邻特征选值的刻度，编号可使用相同位布局。",
      "Choose key scales across time and value scales within a token. Both code arrays can share one bit layout.",
    ],
    [
      "窗边界只改变存储格式，当前查询仍须对已见的每个词元分配注意力权重。",
      "A window boundary changes storage format. Every seen token still participates in the current attention distribution.",
    ],
  ],
  terms: [
    [
      "channel-wise-key-quantization",
      ["按通道量化键", "Channel-wise key quantization"],
      ["沿一段历史时间为每个键通道独立估计刻度和最小值。", "Estimate a separate scale and minimum for each key channel over a block of time."],
      [
        "车间按每台仪表各自的历史量程刻刻度，温度和压力不会挤在同一把尺上。",
        "A workshop calibrates each instrument against its own readings, keeping pressure and temperature off a shared scale.",
      ],
    ],
    [
      "fp16-residual-tail-window",
      ["浮点尾窗", "Floating residual tail window"],
      [
        "尚未凑满量化块的一段最新键值继续用浮点保存。",
        "Keep the newest keys and values in floating point until a complete quantization block is available.",
      ],
      [
        "装订工把未满一帖的新页留在桌面，凑齐才装成一册放上书架。",
        "A binder keeps loose pages on the desk until there are enough for a full signature on the shelf.",
      ],
    ],
  ],
  activity: {
    title: ["估算历史编号区的字节数", "Size the history code planes"],
    prompt: [
      "十六个已压缩词元，每个键和值各有三十二个特征。只算两位编号，排除刻度和尾窗，K 与 V 合计多少字节？",
      "Sixteen archived tokens have 32 features per key and per value. Counting only two-bit codes and excluding scales and the tail, how many bytes do K and V occupy together?",
    ],
    estimate: {
      dimension: "bytes",
      expectedBase: 256,
      canonicalDisplay: "256 B",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先单独数一张时间乘通道的矩形中有多少格。", "Count the cells of one time-by-feature rectangle first."],
      ["两位只能表达四个编号，一个字节恰好容纳四格。", "A two-bit field has four possible codes and four fields fit in a byte."],
      ["一张矩形的五百一十二个字段应先除以四。", "Divide the 512 fields in a single rectangle by four."],
      ["每个平面的编码是一百二十八字节，再合并两张同样大小的表。", "One encoded plane occupies 128 bytes. Combine both equally sized planes."],
    ],
  },
  code: {
    key: "u04-kivi-2bit-kv-v1",
    dataSource: "cpu_measured",
    imports: "import numpy as np",
    title: ["实现非对称分组缓存与增量注意力", "Implement asymmetric grouped storage and incremental attention"],
    prompt: [
      "对 [T,D] 的键和值编码，返回 (K字节,K刻度,K最小值,V字节,V刻度,V最小值)。沿特征每四码一字节，最左码在低位。逐词更新 state 的 blocks、k_tail、v_tail，group_len 来自 state；窗口填满即归档，返回新查询的注意力向量。",
      "Encode [T,D] keys and values as (K bytes,K scales,K minima,V bytes,V scales,V minima). Pack four consecutive feature codes per byte, earliest feature in the low bits. Update state's blocks, k_tail and v_tail in place using state['group_len']. Flush a full window and return attention for the new query.",
    ],
    hints: [
      [
        "先为一条通道画四次采样，再为一个词元画四个相邻特征。",
        "Sketch four samples of one key channel and four adjacent features of one value token.",
      ],
      [
        "对组内范围做三等分，常数组用一个安全刻度配合零码。",
        "Divide each observed range into three intervals. A constant group uses a safe scale and code zero.",
      ],
      [
        "读历史时先将编号还原为实数，然后把尾窗接在最后一个归档块之后。",
        "Restore packed codes to real values before appending the current tail after the last archived block.",
      ],
      [
        `# 提前合并历史与未满窗
keys = concatenate(decoded_keys + [tail_keys])
scores = keys @ query / sqrt(width)
mass = exp(scores - max(scores))
output = (mass / sum(mass)) @ values`,
        `# Combine the archive and incomplete window before normalization
keys = concatenate(decoded_keys + [tail_keys])
scores = keys @ query / sqrt(width)
mass = exp(scores - max(scores))
output = (mass / sum(mass)) @ values`,
      ],
    ],
    steps: [
      {
        signature: "kivi_quantize_kv_2bit(k_hist, v_hist, group_len)",
        input: [
          "键值同为浮点 [T,D]；T 和 D 可被分组长度整除，D 可被四整除。",
          "Floating K and V share shape [T,D]. Group length divides both extents and D is divisible by four.",
        ],
        edge: [
          "常数组刻度取一，min 保存常值；两个编号平面必须为 uint8。",
          "A constant group uses scale one and its constant minimum. Both packed planes use uint8.",
        ],
        guide: [
          "分别沿时间组和特征组求极值，把舍入后的编号按 0、2、4、6 位移写入字节。",
          "Reduce along time or feature groups, round codes and shift by 0, 2, 4 and 6 bits per byte.",
        ],
        implementation: `t, d = k_hist.shape
def compress(a, axis):
    groups = a.reshape(t // group_len, group_len, d) if axis == 1 else a.reshape(t, d // group_len, group_len)
    low = groups.min(axis=axis)
    scale = (groups.max(axis=axis) - low) / 3
    scale = np.where(scale == 0, 1.0, scale)
    code = np.rint((groups - np.expand_dims(low, axis)) / np.expand_dims(scale, axis))
    lanes = code.clip(0, 3).astype(np.uint8).reshape(t, d // 4, 4)
    packed = lanes[..., 0] | (lanes[..., 1] << 2) | (lanes[..., 2] << 4) | (lanes[..., 3] << 6)
    return packed, scale, low
return (*compress(k_hist, 1), *compress(v_hist, 2))`,
      },
      {
        signature: "streaming_kivi_append_and_attend(q_t, state, k_new, v_new, residual_window)",
        input: [
          "三个一维向量，新词追加到按时间排序的缓存；窗长是分组长度的倍数。",
          "Three one-dimensional vectors. Append the new token in chronological order. Window size is a multiple of group length.",
        ],
        edge: [
          "满窗当步就转换，空尾窗不参与拼接；当前词也在可见历史中。",
          "Flush on the filling step, avoid concatenating an empty tail and include the current token in attention.",
        ],
        guide: [
          "还原每个字节的四个编号，按原轴广播刻度，所有词元共用一次稳定 softmax。",
          "Unpack four codes per byte, broadcast scales on the original axes and run one stable softmax over all tokens.",
        ],
        implementation: `group = state["group_len"]
kt, vt = state["k_tail"], state["v_tail"]
kt.append(np.array(k_new, copy=True))
vt.append(np.array(v_new, copy=True))
if len(kt) == residual_window:
    state["blocks"].append(kivi_quantize_kv_2bit(np.stack(kt), np.stack(vt), group))
    kt.clear()
    vt.clear()
keys, values = [], []
for kp, ks, km, vp, vs, vm in state["blocks"]:
    t, d = len(kp), len(q_t)
    shifts = np.array([0, 2, 4, 6], dtype=np.uint8)
    kc = ((kp[..., None] >> shifts) & 3).reshape(t // group, group, d)
    vc = ((vp[..., None] >> shifts) & 3).reshape(t, d // group, group)
    keys.append((kc * ks[:, None, :] + km[:, None, :]).reshape(t, d))
    values.append((vc * vs[..., None] + vm[..., None]).reshape(t, d))
if kt:
    keys.append(np.stack(kt))
    values.append(np.stack(vt))
scores = np.concatenate(keys) @ q_t / np.sqrt(len(q_t))
mass = np.exp(scores - np.max(scores))
return (mass / mass.sum()) @ np.concatenate(values)`,
      },
    ],
  },
})

export const lessonsU = [u01, u02, u03, u04]
