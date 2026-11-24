import { defineUnit } from './authoring.ts'

export const t01 = defineUnit({
  id: "T01",
  prerequisites: ["B03", "F01"],
  title: ["把二维块坐标降为线性地址", "Lowering a two-dimensional tile to linear addresses"],
  summary: [
    "矩形张量的逻辑边界来自形状，物理地址来自起点和步幅。把两本账分开就能安全处理边缘块。",
    "A tensor's shape determines which lanes exist. Its base and strides determine which memory cells those lanes visit.",
  ],
  objective: [
    "为带行填充和转置布局的输入生成逐格指针与读写谓词。",
    "Generate pointer tiles and load/store predicates for padded rows and transposed layouts.",
  ],
  diagram: `\`\`\`text
M=3 N=5    stride=(8,1)    base=2
row 2  ->  [18 19 20 21 22]  [23 24 25: padding]
row 3  ->  [26 27 28 29 30]  masked
\`\`\``,
  paragraphs: [
    [
      "内存只给每个元素一个门牌号。形状为三行五列的张量却可能每行占八个元素位，原因是下一行要从特定边界开始，或一行只是较大数组的一段。假设程序发现地址二十三仍在已分配空间，就认为第三行第六列可以读，它会拿到填充区的数据。换成转置视图后沿列走一步甚至会跨过整行存储。编译器既要为每个线程找地址，也要为每个线程决定是否允许访问。",
      "A buffer gives every element one address. A three-row tensor with five columns may reserve eight element slots per row so that the next row starts on a convenient boundary. Address 23 can be inside the allocation and still point into padding. In a transposed view a step across columns can jump by an entire original row. A compiler needs two products from a tile description: candidate addresses and permission to use each address.",
    ],
    [
      "在一张有留白的座位图上，行距相当于两排起点之间的距离，列距相当于同排两个有效座位之间的距离。票面上的排数和座数才决定能坐到哪里。先用块编号乘以块形状找到左上角，把块首地址在外层算一次。在块内移动时加固定增量，横着走加列距，另起一行加行距。一行中所有列共用这行的起点，重复计算它会让地址算术挤占发射位置。",
      "Think of a seating plan with a service aisle after each row. Row stride measures the gap between row starts, column stride the gap between neighboring seats. Only the printed seating plan says whether a ticket is valid. Multiply each tile index by its tile extent once to find the upper left corner. Every column in one row shares a row origin. Advance by a fixed stride from there, removing a repeated multiplication from the inner loop.",
    ],
    [
      "以图中的布局执行一个两行三列的小块，块编号为行一、列一。块从逻辑位置第二行第三列开始，两轴编号从零计。左上角地址是二加二乘八再加三，等于二十一。第一排候选地址是二十一、二十二、二十三，只有前两个有效。第二排的行号为三，已经达到行数上限，所以整排关闭。读两个有效的四字节元素需要八字节有效载荷，复制到目标平面还要写八字节。其余四格只在返回的块内填入约定常数。",
      "Issue a two-by-three tile at tile index (1,1). Its upper left logical coordinate is (2,3), counted from zero. The first address is 2 + 2 × 8 + 3 = 21. Addresses 21 and 22 are active, but 23 points into padding. Row index 3 disables the entire second tile row. Two four-byte reads carry eight bytes of useful input and the two matching destination stores add eight bytes. Fill the other four positions in the returned tile with the agreed constant.",
    ],
    [
      "先写下列距从一变成七后，起点、跨列增量与有效格数各会怎样变化。再把有效行数设为零，猜一猜是否需要哪怕一次内存读取才能把返回块填满。判题器会记录读取和写入的地址，先整块读取再用掩码清空无效值也会留下额外记录。这里按元素计偏移，只有把结果换算为流量时才乘元素字节宽度。",
      "Predict which of the starting address, column increment and active-lane count changes when column stride changes from one to seven. Then set the logical row count to zero. Can you fill the returned tile without a single memory access? The lab records each read and write, so loading first and clearing inactive values afterward leaves a visible trace. Offsets are in elements. Multiply by element width only when converting to bytes.",
    ],
    [
      "形状比较必须分别沿行、列进行，地址落在分配范围内仍可能踩到填充。",
      "Compare row and column bounds separately. An address within the allocation can still refer to padding.",
    ],
    [
      "将块首地址、行首地址逐层外提，最后只在有效格执行读写。",
      "Hoist the tile and row origins, then issue memory operations only for active lanes.",
    ],
  ],
  terms: [
    [
      "affine-pointer-lowering",
      ["仿射指针降级", "Affine pointer lowering"],
      [
        "用块起点和固定元素步幅把多维坐标变为一维地址。",
        "Express multidimensional coordinates as one linear address using a base and fixed strides.",
      ],
      [
        "车厢起点加排距再加座位间距，三段距离合起来定位一张车票。",
        "A carriage origin, a row pitch and a seat offset together locate one ticket holder.",
      ],
    ],
    [
      "predicated-load-mask",
      ["谓词加载掩码", "Predicated load mask"],
      ["每条通道先判断是否合法，仅启用的通道发起内存事务。", "A per-lane Boolean guard permits only valid lanes to start a memory operation."],
      [
        "邮差手里的投递清单划掉空屋后才出发，经过那扇门也不用伸手。",
        "A delivery list crosses out empty houses before the carrier sets out, so their doors are never opened.",
      ],
    ],
  ],
  activity: {
    title: ["统计边缘块读写的有效字节", "Count useful bytes in an edge-tile copy"],
    prompt: [
      "一块有八个 FP32 格子，其中三个有效。从源读有效元素并各写一次到目标，两个平面合计多少字节？",
      "A tile holds eight FP32 lanes, three active. How many bytes cross the source and destination interfaces if each active element is read and copied once?",
    ],
    estimate: {
      dimension: "bytes",
      expectedBase: 24,
      canonicalDisplay: "24 B",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先把关闭的格子从内存清单上划掉。", "Cross disabled lanes off the memory access list first."],
      ["单精度浮点数占四字节，每个有效门牌只涉及一个元素。", "A single-precision float occupies four bytes at each active address."],
      ["把输入平面的搬运与目标平面的写入分别记账。", "Give the incoming load stream and the outgoing store stream separate totals."],
      [
        "三次取数产生十二字节的读取，复制还要同样多的写入。",
        "Three loads contribute twelve bytes, then the copies contribute the same amount again.",
      ],
    ],
  },
  code: {
    key: "t01-pointer-lowering-v1",
    dataSource: "simulated",
    title: ["生成块指针与掩码复制", "Generate tile pointers and perform a guarded copy"],
    prompt: [
      "运行时提供逻辑形状常量 M、N。返回同形的二维地址与布尔掩码。随后用 mem[p] 取值、mem[p] = value 写到目标平面，返回每格值；关闭格返回 other。",
      "The launch supplies logical shape constants M and N. Return two equally shaped grids of addresses and Boolean predicates. Read mem[p] and assign mem[p] = value to copy an active element to the destination plane. Return the tile with other in disabled lanes.",
    ],
    hints: [
      [
        "把块编号看作方格纸上整页的编号，尚未换成页内元素号。",
        "A tile index numbers whole sheets of graph paper before any cell on the sheet is addressed.",
      ],
      [
        "列步幅不是恒等于一，转置后最内层仍要按给定间距走。",
        "Do not assume adjacent logical columns are adjacent in storage after transposing a view.",
      ],
      [
        "同一排的行首项在内层循环之外；边缘判断使用原始的行列下标。",
        "Keep the row origin outside the inner loop. Compare bounds against the original logical coordinates.",
      ],
      [
        `# 只有打开的格子访问两个平面
value = fill
if enabled:
    value = source[address]
    destination[address] = value`,
        `# Access the two planes only through enabled lanes
value = fill
if enabled:
    value = source[address]
    destination[address] = value`,
      ],
    ],
    steps: [
      {
        signature: "lower_2d_tile_ptrs(base_offset, row_stride, col_stride, pid_m, pid_n, block_m, block_n)",
        input: [
          "整数基址与元素步幅，块编号和大小各占两轴，形状使用全局 M、N。",
          "Integer base and strides in elements, two tile indices and two extents. Globals M and N hold the shape.",
        ],
        edge: ["即使整行关闭，也保留每个候选地址和对应的布尔值。", "Retain the address grid and a Boolean entry even for a fully disabled row."],
        guide: ["先求块首地址，再分别复用各行和各列的固定增量。", "Compute the tile origin once and reuse row and column displacements."],
        implementation: `r0, c0 = pid_m * block_m, pid_n * block_n
origin = base_offset + r0 * row_stride + c0 * col_stride
col_offsets = range(0, block_n)
columns = [j * col_stride for j in col_offsets]
ptrs, mask = [], []
for i in range(block_m):
    row_origin = origin + i * row_stride
    ptrs.append([row_origin + delta for delta in columns])
    mask.append([r0 + i < M and c0 + j < N for j in col_offsets])
return ptrs, mask`,
      },
      {
        signature: "masked_tile_load_store(mem, ptrs, mask, other)",
        input: [
          "mem 提供按地址读和写的两个平面，ptrs 与 mask 均为矩形列表。",
          "mem exposes source reads and destination writes by index. ptrs and mask are rectangular nested lists.",
        ],
        edge: [
          "关闭格的地址可为负数或远超分配长度，连读取后丢弃也会报错。",
          "Disabled addresses may be negative or far beyond the allocation. Even a discarded load is an error.",
        ],
        guide: ["把保护条件放在源读取与目标写入的外层。", "Guard both the source load and destination store with the same predicate."],
        implementation: `result = []
for row, flags in zip(ptrs, mask):
    copied = []
    for address, enabled in zip(row, flags):
        value = other
        if enabled:
            value = mem[address]
            mem[address] = value
        copied.append(value)
    result.append(copied)
return result`,
      },
    ],
  },
})

export const t02 = defineUnit({
  id: "T02",
  prerequisites: ["B04", "T01"],
  title: ["十六字节对齐与向量主体", "Sixteen-byte alignment and the vector body"],
  objective: [
    "求整行可用的最大加载宽度，并为错位切片算出三个半开区间。",
    "Choose a uniform legal load width and partition a misaligned slice into three half-open intervals.",
  ],
  summary: [
    "扩大读取宽度同时约束第一行起点、后续行距和剩余长度。标量前导段可以把错位切片送回对齐边界。",
    "A wide transaction constrains the base, pitch and remaining extent. A scalar peel can align the interior of a misaligned slice.",
  ],
  diagram: `\`\`\`text
index   1  2  3 | 4 5 6 7 | 8 9 10 11 | 12
access  s  s  s |  float4 |   float4  | s
range   [1,4)   |       [4,12)        | [12,13)
\`\`\``,
  paragraphs: [
    [
      "一条十六字节加载指令可以搬四个相邻的单精度值。只知道一行有四个以上的数还不够。若起点距十六字节边界差四个字节，把这个地址直接当成四宽指针会违反对齐要求。另一种常见错误只检查第一行。矩阵从对齐地址开始，行距却是六个浮点数；第一行能整组读取，第二行首地址已经偏移二十四字节。为整张矩阵选同一条宽指令时，后续每行也必须成立。",
      "One sixteen-byte instruction can carry four adjacent single-precision values. Having at least four numbers in a row does not by itself make the instruction legal. An address four bytes past an aligned boundary violates the alignment promise of a four-wide pointer. Checking only the first row also fails: a pitch of six floats moves the next row by 24 bytes. The same uniform vector path must work at the start of every row.",
    ],
    [
      "把每个整向量看作占连续四格的托盘。托盘左沿只能放在编号为四的倍数的位置。切片从一号格起，先用小勺搬一、二、三号格，再用两个托盘搬中段。结束位置前若只剩一格，用标量收尾。不允许为了凑整托盘跨进下一个人拥有的切片。图中的右端点都指向下一段的第一个格子，因此两个相邻端点相等不会重复搬运。",
      "Treat a vector as a tray covering four numbered slots. Its left edge can sit only on a multiple of four. Starting in slot one, serve slots one through three individually. Two full trays then cover the middle, followed by one scalar slot. Borrowing a value from a neighboring slice to fill the last tray breaks the access contract. In the diagram each right endpoint denotes the next unprocessed index, so adjoining intervals can share an endpoint safely.",
    ],
    [
      "现在把基址改成三十二字节、行距改为十二个元素、每行有效长度设为十个 FP32。四宽要求基址能被十六整除，行距和长度都能被四整除。前两关通过，十个有效值却留下两个，所以整个不带尾掩码的循环只能使用二宽指令。二宽每个向量八字节，十个元素正好搬五次。另一种实现可以单独划出有掩码的尾段，此时中段仍能用四宽。两种接口回答的问题不同，一个选统一宽度，另一个允许混合宽度。",
      "Take base address 32 bytes, row pitch 12 elements and valid length ten FP32 values. Four-wide access requires a base divisible by sixteen and both pitch and length divisible by four. Length ten fails the last condition. The uniform, unmasked path can use two-wide instructions, five per row. A kernel with a separate scalar tail could still use four-wide loads for the middle. The uniform-width selector and the slice splitter answer different questions.",
    ],
    [
      "切片从三号位置开始且长度只有一时，先预测中段能装几次向量。再把起点改为四但长度设为零，写下三个范围的左右边界。观察元素宽度换成八字节以后的上限：如果仍按四元素凑组，每指令要三十二字节，已经超出本题的十六字节上限。比较两种宽度的循环次数时，保持实际搬运的元素不变，避免把少读尾部错认成性能改善。",
      "Predict the body length for a single element starting at index three. Then start at index four with an empty slice and write down all six endpoints. If an element grows to eight bytes, four elements would occupy 32 bytes and exceed this exercise's transaction limit. Keep the number of copied elements fixed when comparing instruction counts, otherwise dropping the tail can look like an improvement.",
    ],
    [
      "整行统一向量化要同时检查字节对齐、行距整除和长度整除。",
      "Uniform vectorization checks byte alignment as well as divisibility of pitch and extent.",
    ],
    [
      "前导段与尾段允许为空，三个半开区间拼接后恰好覆盖输入。",
      "Either scalar fragment may be empty. The three half-open intervals must reconstruct the input exactly.",
    ],
  ],
  terms: [
    [
      "vector-alignment-peeling",
      ["对齐前导剥离", "Alignment peeling"],
      ["先执行少量标量迭代，把剩余循环的起点移到向量边界。", "Run early iterations as scalars so the remaining loop starts on a vector boundary."],
      ["贴瓷砖时先补墙角的窄条，下一块整砖才能对上格线。", "A narrow tile cut for the corner lets the next full floor tile start on the grid."],
    ],
  ],
  activity: {
    title: ["选一条每行都合法的加载指令", "Choose a load valid for every row"],
    prompt: [
      "FP32 矩阵起始地址为 64 B，每行有效长度八个元素，行距十个元素。所有行共同可用的最大宽度是多少？",
      "An FP32 matrix starts at byte 64. Each row has eight valid elements and a pitch of ten elements. What is the largest uniform load width?",
    ],
    quiz: {
      options: [
        {
          id: "one",
          label: {
            zh: "每次一个元素",
            en: "One element",
          },
        },
        {
          id: "two",
          label: {
            zh: "每次两个元素",
            en: "Two elements",
          },
        },
        {
          id: "four",
          label: {
            zh: "每次四个元素",
            en: "Four elements",
          },
        },
      ],
      correctOptionId: "two",
    },
    hints: [
      ["把第二行起点也标到第一行下面。", "Mark the start of row two directly below the first row."],
      ["每跨过一排会前进四十个字节。", "Each step to the next row advances forty bytes in memory."],
      ["八字节的边界经过四十字节平移后仍然对齐。", "An eight-byte boundary stays aligned after a displacement of forty bytes."],
      [
        "检查地址一百零四能否被十六或八整除，再看每行八项能否成组。",
        "Test divisibility of address 104 by sixteen and eight, then check that eight entries form complete groups.",
      ],
    ],
  },
  code: {
    key: "t02-vectorized-ldst-v1",
    dataSource: "simulated",
    title: ["选择宽度并剥离切片首尾", "Choose a transaction width and peel a slice"],
    prompt: [
      "为不允许尾部越界的整行循环返回宽度 1、2 或 4，单次最多十六字节；空行返回 1。再返回一维切片的前导、主体、尾部三个半开区间，空段也保留。",
      "Return a uniform row width of 1, 2 or 4 elements with at most sixteen bytes per transaction. An empty row uses width 1. For a one-dimensional slice return three half-open intervals for the peel, vector body and tail, retaining empty ranges.",
    ],
    hints: [
      [
        "十六字节事务能容纳多少个值取决于单个值的存储宽度。",
        "The available elements per sixteen-byte transaction depend on the storage width of each value.",
      ],
      [
        "按四、二、一逐档尝试，比较地址以前先将宽度乘以每元素字节数。",
        "Try candidate widths in descending order, converting each to bytes before testing the address.",
      ],
      [
        "从起点到最近对齐位置的距离是负起点对向量宽度取模，且不能超过切片长度。",
        "The distance to alignment is the negative starting index modulo vector width, clipped to the slice extent.",
      ],
      [
        `# 先补齐左端，再求整向量数
peel = min(count, (-first) % lanes)
aligned = first + peel
last = aligned + ((count - peel) // lanes) * lanes`,
        `# Peel the left edge before counting complete vectors
peel = min(count, (-first) % lanes)
aligned = first + peel
last = aligned + ((count - peel) // lanes) * lanes`,
      ],
    ],
    steps: [
      {
        signature: "max_vector_width_elems(base_byte_addr, leading_stride_elems, contig_len, elem_bytes)",
        input: [
          "基址单位 B，行距和长度按元素，元素数组以自然边界存放。",
          "Base address in bytes, pitch and extent in elements, with natural element alignment.",
        ],
        edge: [
          "空行使用一宽；八字节元素即使完全对齐也最多使用二宽。",
          "An empty row uses width one. An eight-byte element limits a transaction to two lanes.",
        ],
        guide: [
          "宽度须同时整除元素长度、行距，并满足首地址字节对齐。",
          "Require a width that divides the extent and pitch and whose byte width divides the base address.",
        ],
        implementation: `if contig_len == 0:
    return 1
for width in (4, 2, 1):
    size = width * elem_bytes
    if size <= 16 and base_byte_addr % size == 0 and leading_stride_elems % width == 0 and contig_len % width == 0:
        return width
return 1`,
      },
      {
        signature: "split_prologue_body_epilogue(start_idx, length, vec_width)",
        input: [
          "输入为起始元素号、有效元素数、向量宽度，返回三对整数端点。",
          "Inputs are the first element index, valid element count and vector width. Return three integer endpoint pairs.",
        ],
        edge: [
          "若前导已耗尽全部元素，主体和尾部都为空且端点相等。",
          "If peeling consumes the whole slice, both the body and tail are empty at the same endpoint.",
        ],
        guide: [
          "将未处理长度按宽度向下取整，剩余元素独占尾段。",
          "Round the remaining extent down to a multiple of width and leave the remainder in its own tail.",
        ],
        implementation: `end = start_idx + length
aligned = start_idx + min(length, (-start_idx) % vec_width)
body_end = aligned + (end - aligned) // vec_width * vec_width
return [(start_idx, aligned), (aligned, body_end), (body_end, end)]`,
      },
    ],
  },
})

export const t03 = defineUnit({
  id: "T03",
  prerequisites: ["F03", "L04"],
  title: ["哪些值能共用一个寄存器", "Which values can share a register?"],
  objective: [
    "按闭区间构建线性扫描分配，指出发生溢出时的变量、栈槽与搬运量。",
    "Allocate registers to closed live intervals and identify the value, stack slot and transfer cost of each spill.",
  ],
  summary: [
    "变量末次读取之前，其寄存器仍有主人。沿起点扫描可以找到能复用的位置，也能解释为何展开循环会减少驻留线程束。",
    "A register belongs to its current value through the last read. Sweeping interval starts reveals legal reuse and the occupancy cost of unrolling.",
  ],
  diagram: `\`\`\`text
tick   0 1 2 3 4 5 6 7
alpha  [-----------]       [0,5]
beta     [---]             [1,2]
gamma      [---------]     [2,7]
\`\`\``,
  paragraphs: [
    [
      "一个编译器可以给每次计算都起新名字，芯片却不会为每个名字焊一只新寄存器。编译时要回答的问题很具体：一条指令写下的结果最晚在哪一拍还会被使用？将定义和末次读取之间的拍号连起来便得到活跃区间。两个区间如果相交，就不能把它们固定放进同一只寄存器。即使两个名字对应的数在本次样例里恰好相等，换一组输入也可能是不同的值。",
      "A compiler can give every arithmetic result a fresh name. The chip has a fixed register file. For each name, find the cycle when it first holds a value and the cycle of its last use. The interval between them is its lifetime. Intersecting lifetimes cannot be assigned to the same physical register. This rule holds even if the two values happen to match on one example, since another input can give them different contents.",
    ],
    [
      "用领取和归还储物柜来读时间图。某人到第五拍结束时才把物品拿走，第五拍抵达的下一位仍不能选他的柜子。按抵达顺序处理各人，可以把结束拍小于当前起点的柜子全部归还。柜子已满时，比较新来者与现有使用者的离开时间，把最晚离开者的物品转到另一个存放点。本实验按整个区间记一次溢出，不模拟区间拆分。",
      "Read the diagram as a locker reservation book. If a guest collects their bag at the end of cycle five, another guest arriving in cycle five cannot use that locker. Process arrivals in start order and release lockers whose end is strictly earlier. When all lockers are occupied, compare the new guest with the existing occupants and move the latest departure to secondary storage. This model spills whole intervals, without splitting them midway.",
    ],
    [
      "给图中三个值配两个寄存器。零拍的甲和一拍的乙先拿到位置，二拍丙抵达时乙仍要使用寄存器。丙的结束拍七晚于甲的五和乙的二，因此丙进入栈槽。若把丙的末次使用改为第三拍，则改为溢出甲，丙取得甲原先的位置。每个栈槽存一个四字节数，以一次写出和一次载回计，账本增加八字节。验证器要检查所有使用同号寄存器的值对，跳过两个都在栈中的比较。",
      "Give the three values two registers. Alpha and beta take them at cycles zero and one. At cycle two beta is still needed. Gamma ends at seven, later than either resident, so gamma goes to a stack slot. If gamma ended at three instead, alpha would spill and gamma would take its register. One store and one reload of a four-byte scalar add eight bytes per spilled value. A coloring checker compares every pair assigned to the same register and excludes spilled values from those comparisons.",
    ],
    [
      "固定分块边长、向量宽度与流水级数，只提高每线程寄存器上限，先记录你预期能省掉多少读写。再看模拟器中每个计算单元能装下多少完整线程块。物理寄存器按线程束成组预留，驻留数可能在越过某一档时突然下降，也可能暂时不变。把只有三四个变量的手算例与一整个线程块的字节账本分开，后者还需要乘线程数。",
      "Hold the tile size, vector width and pipeline depth fixed. Predict the spill traffic saved by raising the per-thread limit. Then examine how many whole thread blocks fit on one multiprocessor. Register reservations are rounded per warp, so residency may drop abruptly or stay unchanged over several settings. Keep the three-variable hand calculation separate from traffic for a whole thread block, which includes a multiplier for the number of threads.",
    ],
    [
      "相邻区间只有在前者的结束严格早于后者起点时才能复用同一寄存器。",
      "A register can be reused only after the previous interval has ended strictly before the incoming start.",
    ],
    [
      "最晚结束的活跃值与新值一同参与溢出选择，栈流量以实际读写字节计。",
      "Include the incoming interval among the spill candidates and account for both the stack write and reload.",
    ],
  ],
  widget: "register-pressure",
  terms: [
    [
      "linear-scan-allocation",
      ["线性扫描分配", "Linear-scan allocation"],
      ["依次处理区间起点，过期后归还物理寄存器。", "Process interval starts in order and recycle physical registers after expiry."],
      [
        "车站按到达顺序分配站台，离站记录决定下一趟能否靠站。",
        "A platform dispatcher handles arrivals in order and checks the departure log before reusing a platform.",
      ],
    ],
    [
      "register-spill-slot",
      ["寄存器溢出栈槽", "Register spill slot"],
      [
        "在局部内存中为未获得寄存器的值分配的存储位置。",
        "A local-memory location reserved for a value that cannot stay in a physical register.",
      ],
      [
        "桌面放不下的文件移到编号抽屉，下次查阅还要再取出一次。",
        "A folder moved from a full desk to a numbered drawer costs a second trip when it is needed again.",
      ],
    ],
    [
      "occupancy-cliff",
      ["驻留数台阶", "Occupancy cliff"],
      [
        "单块资源增加越过分配粒度后，能同时驻留的完整线程块数骤减。",
        "A resource threshold reduces the integer number of whole blocks that can reside together.",
      ],
      [
        "渡船多装一只箱子可能放不下整辆货车，空出的长度不足以补上一辆。",
        "One extra crate on each truck can force an entire truck off the ferry at the loading limit.",
      ],
    ],
  ],
  activity: {
    title: ["对照寄存器限制与溢出流量", "Compare register limits and spill traffic"],
    prompt: [
      "保持块形状和预取计划相同，采集两个寄存器上限下的观察，找到一个能减少本地内存往返的配置。",
      "Keep the tile shape and prefetch plan fixed. Collect observations at two register caps and find a setting that reduces local-memory round trips.",
    ],
    simulator: {
      widget: "register-pressure",
      goalDescription: {
        zh: "只改变寄存器上限，让两次观察的溢出字节出现差异。",
        en: "Change only the register cap and record two settings with different spill traffic.",
      },
    },
    hints: [
      ["先用大块和两路展开，让在途的标量有机会挤满寄存器。", "Begin with a large tile and two-way unrolling to put live scalars under pressure."],
      ["在账本中找到峰值活跃数与允许分配的数之间的差。", "Read the gap between peak live scalars and the permitted allocation in the ledger."],
      [
        "选择三十二和一百二十八两档，其余选择维持原值。",
        "Compare the presets for thirty-two and one hundred twenty-eight with all other controls fixed.",
      ],
      [
        "同一块中的超额标量每线程先存再取，核对字节下降后记录这对设置。",
        "Each excess scalar is stored and reloaded per thread. Check the byte reduction and record the pair.",
      ],
    ],
  },
  code: {
    key: "t03-linear-scan-regalloc-v1",
    dataSource: "simulated",
    prediction: true,
    title: ["实现线性扫描和独立着色校验", "Implement linear scan and verify the coloring"],
    prompt: [
      "输入为 [名字, 起点, 终点] 闭区间。返回 (寄存器字典, 栈槽字典, 溢出字节)。两个字典分别收录驻留和溢出变量，编号从零开始。同拍排序按名字升序，溢出结束最晚者，并对同寄存器冲突做独立验证。",
      "Use closed intervals [name,start,end]. Return (register map, stack-slot map, spill bytes), with disjoint name sets and zero-based locations. Break start ties by name, spill the latest-ending value, and separately check for conflicting assignments.",
    ],
    hints: [
      ["在纸上画出每个变量最后一次被读取的那一拍。", "Draw the last use of each value before assigning any register numbers."],
      [
        "从活跃集合移除过期值时，保留历史分配字典供验证器查询。",
        "When expiring an active value, keep its historical assignment in the output coloring.",
      ],
      [
        "如果新值活得更短，可让前任转到独立栈槽并继承其寄存器号。",
        "A shorter incoming value can inherit a register while the former occupant moves to its own stack slot.",
      ],
      [
        `# 在拥挤的起点选择最晚结束者
candidates = live + [incoming]
victim = max(candidates, key=end_then_name)
assign_stack_slot(victim)
if victim != incoming:
    inherit_register(incoming, victim)`,
        `# Choose the latest end at a crowded start
candidates = live + [incoming]
victim = max(candidates, key=end_then_name)
assign_stack_slot(victim)
if victim != incoming:
    inherit_register(incoming, victim)`,
      ],
    ],
    steps: [
      {
        signature: "linear_scan_allocate(intervals, num_regs)",
        input: [
          "名字唯一，起止拍为非负整数，num_regs 为可用物理编号数。",
          "Each name is unique, endpoints are nonnegative integers and num_regs is the physical register count.",
        ],
        edge: [
          "末拍等于当前起点也发生冲突；已结束的历史映射仍需返回。",
          "A last use on the incoming start still conflicts. Return the mapping even for intervals that have expired.",
        ],
        guide: [
          "释放过期占用；无空位时在所有候选中挑最大结束拍，栈槽按溢出顺序编号。",
          "Release expired occupants. When full, spill the greatest end and number stack slots in spill order.",
        ],
        implementation: `registers, slots, active = {}, {}, {}
for name, start, end in sorted(intervals, key=lambda item: (item[1], item[0])):
    active = {n: stop for n, stop in active.items() if stop >= start}
    available = set(range(num_regs)) - {registers[n] for n in active}
    if available:
        reg = min(available)
    else:
        candidates = dict(active)
        candidates[name] = end
        victim = max(candidates, key=lambda n: (candidates[n], n))
        slots[victim] = len(slots)
        if victim == name:
            continue
        reg = registers.pop(victim)
        del active[victim]
    registers[name] = reg
    active[name] = end
return registers, slots, 8 * len(slots)`,
      },
      {
        signature: "verify_register_coloring(intervals, reg_map)",
        input: [
          "闭区间列表配以驻留变量字典，缺席的变量存于栈中。",
          "Closed interval triples plus a map for resident values. An absent name lives on the stack.",
        ],
        edge: [
          "同一拍开始并结束的值仍占用一拍；空寄存器映射本身无冲突。",
          "A point interval occupies one cycle. An empty register map has no coloring conflict.",
        ],
        guide: [
          "若同色区间中较晚的起点不晚于较早的终点，就发生重叠。",
          "For a shared color, overlap occurs if the later start is no later than the earlier end.",
        ],
        implementation: `for i, (a, start, end) in enumerate(intervals):
    if a not in reg_map:
        continue
    for b, other_start, other_end in intervals[i + 1:]:
        if reg_map.get(b) == reg_map[a] and max(start, other_start) <= min(end, other_end):
            return False
return True`,
      },
    ],
  },
})

export const t04 = defineUnit({
  id: "T04",
  prerequisites: ["A04", "P02"],
  title: ["让独立加载先出发", "Issue independent loads early"],
  objective: [
    "从依赖图算出指令高度，生成带发射拍和完成拍的合法列表调度。",
    "Compute latency-weighted heights and produce a legal list schedule with issue and completion cycles.",
  ],
  summary: [
    "提早发射另一条可执行加载，能让两段等待重叠。剩余依赖链的长度给就绪指令排出优先次序。",
    "Issuing an independent load early lets waits overlap. The latency of the remaining dependency chain sets the ready-queue priority.",
  ],
  diagram: `\`\`\`text
LD x (24) -> FMA x (4) --+
                         +-> ADD (1)
LD y (24) -> FMA y (4) --+
\`\`\``,
  paragraphs: [
    [
      "处理器接受一条读取指令后，数据可能还要等二十四拍才回来。在这段时间里，另一条读不同地址的指令可以先发出。如果程序把依赖第一条加载的乘法紧跟在它后面，并坚持逐行等结果，第二次加载就一直躺在队头后面。本节把基本块表示为一组指令和有向依赖边。每拍只有一个发射位置，已经发出的指令可以同时在路上；这个简化模型足以区分发射带宽和执行延迟。",
      "A processor may accept a load long before its data arrives. During its 24-cycle wait a second load from a different address could already be on its way. If program order places a dependent multiply immediately after the first load and stalls there, the second load remains trapped behind it. Represent a basic block as instructions connected by directed dependencies. The model has one issue slot per cycle and permits previously issued instructions to remain in flight together.",
    ],
    [
      "沿图上的箭头从消费者往回看，最后一个加法只剩自身的一拍。一条乘加还要算自己的四拍，再等它的使用者完成一拍，剩余高度为五。若一条指令有两个消费者，取两条剩余链中较长者，因为最后交付要等耗时更长的那条路径。所有直接前驱的结果均已到达才能进入就绪集合，只有入选集合的指令才按高度排队。重要的工作即使很长，也不能在操作数就绪之前开始。",
      "Read the arrows backward from the consumers. The final add has one cycle left. A fused multiply-add has four cycles of its own plus the add, giving height five. If a result has two consumers, use the longer remaining chain because it determines when the block can finish. Only instructions whose predecessors have all completed enter the ready set. Priority by height applies inside that set and never permits a long operation to read an unavailable operand.",
    ],
    [
      "图中两条加载在第零拍和第一拍发射，分别在第二十四拍与第二十五拍完成。两条乘加各自在数据到达当拍发射，完成拍是二十八和二十九。最后加法到第二十九拍才同时拿到两个操作数，第三十拍交付结果。如果按第一条加载、第一条乘加、第二条加载、第二条乘加的顺序发射，第二条加载只能到第二十五拍出发，其依赖链延伸到第五十四拍。减少的是两条链之间的空等，并没有把一次内存读取的延迟改短。",
      "Issue the loads at cycles zero and one. They complete at 24 and 25. The multiply-adds issue on those respective completion cycles and finish at 28 and 29. Both operands reach the final add at cycle 29 and the answer is available at cycle 30. Forcing load-x, multiply-x, load-y, multiply-y would delay load-y until cycle 25 and finish the block at 54. Overlap removes idle gaps between independent chains while preserving the latency of each load.",
    ],
    [
      "先从图中去掉一条独立加载，预测调度器还剩多少隐藏延迟的机会。再考虑两个节点高度相同的情形，两者同时就绪时用输入列表顺序打破平局。尝试把节点列表倒过来，边关系依旧正确，最长路径也不应改变。核对总拍数要读最后一条指令的完成时间，最后发射时间会少算它自己的执行时长。若没有任何指令，整个块从开始到结束经过零拍。",
      "Remove one independent load and predict how much latency can still be hidden. For equal-height ready nodes, use their input order as a stable tie breaker. Reorder the input list without changing the edges: the graph's longest paths must remain the same. Read elapsed time at the final completion, not at the final issue, which would omit the last instruction's latency. An empty block takes zero cycles.",
    ],
    [
      "高度来自后继的最长延迟路径，就绪来自前驱的实际完成拍。",
      "Height describes the longest remaining consumer chain. Readiness depends on actual predecessor completion.",
    ],
    [
      "单发射流水也能保有多个未完成操作，发射间隔和结果到达时间要分开计。",
      "A single-issue pipeline can have multiple operations in flight. Count issue intervals separately from delivery latency.",
    ],
  ],
  terms: [
    [
      "latency-weighted-height",
      ["延迟加权高度", "Latency-weighted height"],
      ["从节点到任一出口，路径上指令延迟和的最大值。", "The maximum sum of instruction latencies along a path from a node to an exit."],
      [
        "一张订单要多道工序时，最久的后续工序链决定还能提前多少交货。",
        "For a job with several finishing routes, the longest remaining chain sets the earliest delivery.",
      ],
    ],
    [
      "instruction-list-scheduling",
      ["指令列表调度", "Instruction list scheduling"],
      ["逐个发射槽从就绪指令中按优先级选择一个。", "Select one ready instruction per issue slot using a priority order."],
      [
        "厨房排菜时从备料已齐的单子中先做后续工序多的一道。",
        "A cook chooses from dishes with all ingredients ready, favoring one with a longer finishing sequence.",
      ],
    ],
  ],
  activity: {
    title: ["推算两路加载的完成拍", "Predict completion of two load chains"],
    prompt: [
      "两条独立加载各耗八拍，零拍起每拍最多发一条。最后一条加法耗两拍且要等两个值，总耗时几拍？",
      "Two independent loads each take eight cycles. Issue at most one instruction per cycle from zero. A final two-cycle add consumes both loads. When is its result available?",
    ],
    estimate: {
      dimension: "scalar",
      expectedBase: 11,
      canonicalDisplay: "11",
      relativeTolerance: 0.01,
    },
    hints: [
      ["在两条横线上分别标记加载的出发点。", "Give each load its own horizontal line and mark its departure."],
      ["第二项比第一项晚出发一拍，延迟并不因排在后面而变长。", "The second starts one cycle later with exactly the same travel time."],
      ["汇合处得等较晚到达的那一个操作数。", "The joining operation waits for the later of the two arrivals."],
      ["把一加八得到的到达拍，加上末端的两个执行周期。", "Add the two execution cycles at the end to the arrival time given by one plus eight."],
    ],
  },
  code: {
    key: "t04-instruction-sched-v1",
    dataSource: "simulated",
    title: ["给基本块排发射表", "Schedule the issue slots of a basic block"],
    prompt: [
      "nodes 给出平局顺序，deps 按消费者列出前驱，latencies 是正整数。返回各节点最长剩余高度；第二步返回 (发射拍字典, 最终完成拍)。同拍只能发射一个就绪节点。",
      "nodes defines tie order, deps maps a consumer to its predecessors and latencies are positive integers. Return the longest remaining height per node. Then return (issue cycles by node, final completion cycle), issuing at most one ready instruction in each slot.",
    ],
    hints: [
      ["从出口倒着走，给每条分叉的下游路线记一笔耗时。", "Walk backward from each exit and keep a duration for each downstream branch."],
      ["叶子节点的高度等于自己的延迟，遇到分支时只累加最长分支。", "A leaf's height is its own latency. Add only the longest suffix at a branch."],
      [
        "用发射拍加指令耗时计算每个结果首次可读的时刻。",
        "Record the first readable cycle for each result by adding its duration to its issue time.",
      ],
      [
        `# 在当前拍只考虑全部操作数已到达的节点
ready = [n for n in waiting if operands_arrived(n, tick)]
if ready:
    issue(highest_priority(ready), tick)
else:
    advance_to_completion()`,
        `# At this cycle consider only nodes whose operands have arrived
ready = [n for n in waiting if operands_arrived(n, tick)]
if ready:
    issue(highest_priority(ready), tick)
else:
    advance_to_completion()`,
      ],
    ],
    steps: [
      {
        signature: "critical_path_heights(nodes, deps, latencies)",
        input: [
          "节点名列表、以前驱为值的字典与每条指令的拍数，输入保证无环。",
          "A node list, predecessor lists and per-instruction cycle counts describe an acyclic graph.",
        ],
        edge: [
          "输入顺序未必是拓扑序，依赖表中缺少的键表示该节点无前驱。",
          "Input need not be topologically ordered. An absent dependency key means no predecessors.",
        ],
        guide: ["建好消费者列表后，记忆化计算自身延迟加最大后继高度。", "Build consumer lists and memoize local latency plus the maximum successor height."],
        implementation: `successors = {n: [] for n in nodes}
for child in nodes:
    for parent in deps.get(child, []):
        successors[parent].append(child)
heights = {}
def height(node):
    if node not in heights:
        heights[node] = latencies[node] + max((height(s) for s in successors[node]), default=0)
    return heights[node]
return {n: height(n) for n in nodes}`,
      },
      {
        signature: "list_schedule_cycles(nodes, deps, latencies)",
        input: [
          "同一张延迟图，返回按节点索引的发射时刻与整个块交付的拍数。",
          "Use the same latency graph and return issue times indexed by node plus the block completion cycle.",
        ],
        edge: [
          "空块返回空字典和零拍；高度相同的候选按给定列表顺序选择。",
          "An empty block returns an empty map and zero cycles. Equal priority follows the given node order.",
        ],
        guide: [
          "每拍选最高的就绪指令；若没有可发射指令则跳至最近的未来完成时间。",
          "Choose the highest ready instruction. When none can issue, jump to the nearest future completion.",
        ],
        implementation: `heights = critical_path_heights(nodes, deps, latencies)
issued, finish = {}, {}
cycle = 0
while len(issued) < len(nodes):
    ready = [n for n in nodes if n not in issued and all(p in finish and finish[p] <= cycle for p in deps.get(n, []))]
    if not ready:
        cycle = min(t for t in finish.values() if t > cycle)
        continue
    best = max(ready, key=heights.get)
    issued[best] = cycle
    finish[best] = cycle + latencies[best]
    cycle += 1
return issued, max(finish.values(), default=0)`,
      },
    ],
  },
})

export const lessonsT = [t01, t02, t03, t04]
