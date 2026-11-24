import { defineUnit } from './authoring.ts'

export const v01 = defineUnit({
  id: "V01",
  prerequisites: ["D01", "D03", "F04"],
  title: ["为传输和乘法选择分块数", "Choosing a chunk count for transfer and multiplication"],
  summary: [
    "细分通信可以提早开算，也会增加启动次数和执行资源竞争。总时间由两条时间线的最后完成点决定。",
    "Smaller transfers let compute start early, at the price of more launches and contention. Elapsed time ends at the last completion on either lane.",
  ],
  objective: [
    "推算分块传输和计算的精确跨度，并选出候选集合中耗时最低的切分。",
    "Compute the makespan of two pipelined resources and select a minimum-time partition from a finite set.",
  ],
  diagram: `\`\`\`text
link      [chunk 0][chunk 1][chunk 2]
compute            [ work 0  ][ work 1  ][ work 2  ]
                   ^ a chunk needs both data and a free compute slot
\`\`\``,
  paragraphs: [
    [
      "一笔大传输开始后，通常要等到数据可见才能让矩阵乘读取。若把输入切成数块，第一块到达时就能开始计算，下一块同时经过链路。这里有两个不同的资源：同一条链路一次只能搬一块，而同一个计算轨一次只能处理一块。两条轨之间允许重叠，同轨上的工作仍要排队。只比较各自耗时的总和会漏掉第一块传输和最后一块计算的首尾空隙。",
      "A matrix product cannot consume a transfer before its data is ready. Split the input so the first piece can be computed while the next piece is moving. One link serializes transfers and one compute lane serializes multiplies. Work may overlap between lanes, but pieces still queue on each individual lane. Comparing only total network and compute durations misses the first transfer and the final computation at the edges of the pipeline.",
    ],
    [
      "设想一条包装线，推车运来一箱原料后工人才能开箱。箱子到达太快时，它要等上一个箱子加工完；工人做得太快时，则要等下一箱到门口。把每块的可用时刻写在纸上，计算开工时间取到货和上一次完工两者中的较晚者，再加本块的工作量。每叫一次推车都有固定启动时间，装零件多少只改变搬运部分。将字节除以每秒十亿字节的带宽后，记得换成微秒。",
      "Picture a packing line supplied by a cart. A box arriving early waits until the worker finishes the previous box. A fast worker waits at the door for the next delivery. Write down the arrival time of each box. Compute starts at the later of that arrival and the previous compute completion. Calling a cart costs the same startup time for a small or large box. Dividing bytes by decimal gigabytes per second yields seconds after accounting for the billion-byte multiplier.",
    ],
    [
      "例如共搬八万字节，带宽二十 GB/s，纯搬运需要四微秒，每次启动另花一微秒。整块传输是五微秒，计算本需八微秒，串行合计十三微秒。切成两块后每块通信为三微秒。本实验规定每增加一个活跃分块让计算时间增加百分之二，最多增加百分之十六；这是可复算的资源竞争假设。因此每半块计算四点零八微秒，第一块第七点零八微秒完成，第二块虽然在第六微秒到达，也要等到前一块完工。最终总耗时十一点一六微秒。",
      "At 20 GB/s, 80,000 bytes take four microseconds on the wire. A one-microsecond startup makes one transfer cost five microseconds. Eight more for compute give thirteen overall. With two chunks each transfer takes three microseconds. This model charges two percent additional compute time per extra chunk, capped at sixteen percent, to represent resource contention. Each compute half takes 4.08 microseconds. The first ends at 7.08, later than the second transfer's arrival at six. The final result is available at 11.16 microseconds.",
    ],
    [
      "固定总字节、总运算量和带宽，先猜八块会不会比四块快。把每块固定启动时间放大，观察最优切分向哪一侧移动。再把计算量降到零，说明为什么此时分块本身不能降低启动开销。两种候选切分结果相同的情况下优先选择较小的数，便于复现实验。模型能比较给定假设下的方案，实机上的启动时延和计算竞争幅度还得从时间戳测得。",
      "Hold total bytes, work and bandwidth fixed and predict whether eight chunks beat four. Increase startup time and examine which way the best count moves. Then set compute to zero and explain why splitting does not erase launch costs. If two candidates tie, choose the smaller count to make the comparison reproducible. The model ranks alternatives under its stated assumptions. Real startup and contention costs require timestamps from the target device.",
    ],
    [
      "每块第一次可算的时刻是数据就绪与计算轨空闲两者的最大值。",
      "The earliest compute start for a chunk is the maximum of data readiness and compute-lane availability.",
    ],
    [
      "最优分块须把重复启动、资源竞争和首尾不能重叠的时间都算进去。",
      "Include repeated launches, resource contention and the exposed pipeline ends when selecting a chunk count.",
    ],
  ],
  terms: [
    [
      "fine-grained-comm-overlap",
      ["细粒度通算重叠", "Fine-grained compute/communication overlap"],
      [
        "按数据依赖拆解工作，使一块的传输和另一块的计算并行。",
        "Partition work at data boundaries so one transfer can overlap another piece's computation.",
      ],
      [
        "洗衣和晾衣可以分批衔接，第一篮晾晒时洗衣机已装入下一篮。",
        "Laundry can be washed in batches, with the first load drying while the washer runs the second.",
      ],
    ],
  ],
  activity: {
    title: ["计算单块链路服务时间", "Calculate one chunk's link service time"],
    prompt: [
      "每次通信固定启动 3 µs。一块 120,000 B 数据以 40 GB/s 传输，含启动共需多久？",
      "A transfer has a fixed launch cost of 3 µs. How long does one 120,000-byte chunk occupy a 40 GB/s link including startup?",
    ],
    estimate: {
      dimension: "time",
      expectedBase: 0.000006,
      canonicalDisplay: "6 µs",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先把链路占用拆成与长度无关和随长度变化的两笔。", "Separate the length-independent part from the time proportional to bytes."],
      ["十进制带宽下，每微秒可搬四万个字节。", "At this decimal bandwidth the link moves forty thousand bytes per microsecond."],
      ["十二万除以四万给出线路传输所需的微秒数。", "Divide the payload by bytes per microsecond to find the wire time."],
      ["数据搬运的三微秒之外，还要付一次三微秒启动。", "The three microseconds on the wire follow one three-microsecond launch."],
    ],
  },
  code: {
    key: "v01-chunked-overlap-v1",
    dataSource: "simulated",
    title: ["推进双轨时钟并选出最佳粒度", "Advance two clocks and select the best granularity"],
    prompt: [
      "带宽参数按十进制 GB/s，返回微秒。k 块的总计算时间为给定时间乘 (1 + 0.02 × min(8,k−1))。枚举正整数候选，返回跨度最小的块数；等时取较小块数。",
      "Bandwidth is decimal GB/s and the result is in microseconds. For k chunks multiply total compute by (1 + 0.02 × min(8,k−1)). Search the positive candidate counts and return the lowest makespan, breaking ties by smaller count.",
    ],
    hints: [
      [
        "两台机器各保留一个可用时刻，遇到慢机器时空闲只发生在另一台。",
        "Keep one availability timestamp for each of two machines so waiting appears on the appropriate lane.",
      ],
      [
        "每块服务时长含一次固定启动，链路传输时间与分块数成反比。",
        "Each chunk pays a full startup, while its wire duration shrinks with chunk count.",
      ],
      [
        "为每个候选单独调整计算时长，再从空流水开始模拟到完全排空。",
        "Apply the compute penalty separately to each candidate and model each pipeline from empty to drained.",
      ],
      [
        `# 在最后到达的资源上等待
network_end += transfer_duration
start = max(network_end, previous_finish)
previous_finish = start + compute_duration`,
        `# Wait for the later resource
network_end += transfer_duration
start = max(network_end, previous_finish)
previous_finish = start + compute_duration`,
      ],
    ],
    steps: [
      {
        signature: "pipelined_gemm_comm_makespan(total_compute_us, total_comm_bytes, bw_gbps, alpha_us, num_chunks)",
        input: [
          "给定总计算微秒、字节、十进制 GB/s、启动微秒和正的分块数。",
          "Total compute microseconds, bytes, decimal GB/s, launch microseconds and a positive chunk count.",
        ],
        edge: [
          "零字节也有每块启动成本；最后一块计算结束才能交付。",
          "A zero-byte transfer still pays startup for each chunk. Wait for the final compute completion.",
        ],
        guide: [
          "维护传输结束和计算结束两个时刻，每块先推进通信轨，再按最大值推进计算轨。",
          "Advance the transfer clock first for each chunk, then update compute completion from the later readiness time.",
        ],
        implementation: `transfer = alpha_us + total_comm_bytes / (1000 * bw_gbps * num_chunks)
work = total_compute_us * (1 + .02 * min(8, num_chunks - 1)) / num_chunks
network_end = compute_end = 0.
for _ in range(num_chunks):
    network_end += transfer
    compute_end = max(compute_end, network_end) + work
return compute_end`,
      },
      {
        signature: "optimal_overlap_chunk_count(total_compute_us, total_comm_bytes, bw_gbps, alpha_us, candidates)",
        input: ["候选列表非空，元素为正整数，次序不保证递增。", "A nonempty collection of positive counts, not necessarily in ascending order."],
        edge: ["同耗时应选较小块数，不能依赖候选的原始排列。", "Tied durations favor a smaller count regardless of the input ordering."],
        guide: [
          "以完整跨度和块数组成有序二元组，选字典序最小者。",
          "Rank each option by the pair of makespan and chunk count and take the smallest pair.",
        ],
        implementation: `times = [(pipelined_gemm_comm_makespan(total_compute_us, total_comm_bytes, bw_gbps, alpha_us, n), n)
         for n in candidates]
return min(times)[1]`,
      },
    ],
  },
})

export const v02 = defineUnit({
  id: "V02",
  prerequisites: ["D02", "D05"],
  title: ["环上传行分片，边收边乘", "Circulating row shards while multiplying"],
  objective: [
    "让四个进程在发送和接收进行期间计算已就绪行块，按原始拥有者归位。",
    "Compute ready row blocks during four-rank communication and place each block by original ownership.",
  ],
  summary: [
    "列并行投影只需本地权重列，却要访问每一段输入行。输入沿环移动时可以逐段产生结果。",
    "A column-parallel projection keeps local weight columns but consumes all input row shards. A ring makes those rows available one shard at a time.",
  ],
  diagram: `\`\`\`text
rank 2: current owner 2 -> 1 -> 0 -> 3
round 0: recv from 1 | send to 3 | multiply owner 2
round 1: recv from 1 | send to 3 | multiply owner 1
\`\`\``,
  paragraphs: [
    [
      "假设四张卡把一批输入按行平分，而权重按输出列平分。每张卡只负责本地那几列输出，求这些列却要用到全部输入行。直接做全聚集，再调用一次矩阵乘，是最容易核对的基准。也可以让每张卡把手中的行分片交给右邻，同时从左邻接收另一个分片。当前分片还在本地时就足以计算它与本地权重的乘积，因此不必等最后一块也到了才开始计算。",
      "Suppose four ranks split a batch along rows and split the weights along output columns. Each rank owns only some output columns but needs every input row. A full gather followed by one matrix multiply is a straightforward numerical baseline. Alternatively each rank sends its row block to the right while receiving a different one from the left. The current block is already a complete operand for a local multiply, so computation can begin before the final block arrives.",
    ],
    [
      "把环看成四人传递的文件夹。坐在二号位置的人先算自己标为二的文件夹，下轮收到一号，再收到零号，最后收到三号。座位号固定，手里的文件夹标签在变。结果必须写进标签对应的行段，若每轮只按收到的先后顺序追加，看起来行数完全正确，数值却分配到别的样本。发送缓冲在请求完成以前仍由通信层使用，接收缓冲则要等完成后才能读取。",
      "Picture four desks passing folders. Desk two starts with folder two, then sees one, zero and finally three. The desk number stays fixed while the folder owner changes. Output rows are addressed by the owner label. Appending results in arrival order gives the right number of rows assigned to the wrong samples. The communication layer still owns an outgoing buffer until its send completes. A receive buffer becomes readable only when its receive has completed.",
    ],
    [
      "每卡两行输入、每行三个特征，本地权重有两个输出列。每收到一个二乘三的小块，可计算二乘二的局部结果。完整输出为八行两列，二号卡的局部行在第四和第五行，编号从零计。第一轮发布非阻塞接收和发送后，立刻算这一块，再等待两个句柄完成，下一轮把刚接到的分片转发。走三跳已经看过四个拥有者，最后一块只计算，不须再传回起点。重复发第四次会增加链路工作却不增加有效结果。",
      "With two local rows, three features and two local output columns, each incoming two-by-three shard yields a two-by-two result. The complete local output is eight by two. Rank two's own values occupy rows four and five, using zero-based indexing. Post the first receive and send, compute this block, then wait for both handles before forwarding the new block. Three hops expose all four owners. The last block needs a multiply but no return transfer. An extra hop spends link time without producing another result.",
    ],
    [
      "先列出零号卡每轮的源标签，并预测把环的两个方向写反以后，哪一段输出会先错。用不同的行内容和不同的本地权重列验证，不能用全一矩阵掩盖行置换。读实验时间线时，发起非阻塞调用的时间只说明请求已经提交，不能当作数据已经到达的时刻。此处还观察乘法发射时是否有尚未等待的通信请求，数值对齐和协议重叠需要分别成立。",
      "List the owner sequence at rank zero and predict the first misplaced block if the circulation direction is reversed. Use distinct inputs and distinct local weight columns, since ones would hide a row permutation. A nonblocking call's return time records submission, not data arrival. The experiment also checks that matrix multiplication runs while communication requests remain outstanding. Correct placement and protocol overlap are separate properties.",
    ],
    [
      "以原分片拥有者计算输出行偏移，进程自己的编号只用于确定邻居。",
      "Use original shard ownership for output offsets and local rank for choosing peers.",
    ],
    [
      "最后一轮已有全部输入时只做计算，之前的每次缓冲轮换都要完成相关请求。",
      "The final shard needs computation only. Complete the outstanding requests before each earlier buffer rotation.",
    ],
  ],
  terms: [
    [
      "ring-ag-gemm-pipelining",
      ["环形聚集乘法流水", "Ring all-gather GEMM pipeline"],
      [
        "输入分片沿邻居交换，本地权重与已到达的块逐块相乘。",
        "Exchange input shards with neighboring ranks and multiply ready blocks against local weights.",
      ],
      [
        "传阅校样时先批注手中这一页，旁边的传递员正在送来下一页。",
        "An editor marks the page already on the desk while a courier brings the next proof.",
      ],
    ],
  ],
  activity: {
    title: ["追踪已收到的分片", "Track the shard owner"],
    prompt: [
      "四卡环上每卡向编号加一的邻居发送。三号卡从自己的分片开始，经过两次交换后手里是哪一号分片？",
      "In a ring of four ranks each sends to the next higher number modulo four. Rank three starts with its own shard. Which owner does it hold after two exchanges?",
    ],
    quiz: {
      correctOptionId: "one",
      options: [
        {
          id: "zero",
          label: {
            zh: "零号",
            en: "Rank zero",
          },
        },
        {
          id: "one",
          label: {
            zh: "一号",
            en: "Rank one",
          },
        },
        {
          id: "two",
          label: {
            zh: "二号",
            en: "Rank two",
          },
        },
      ],
    },
    hints: [
      ["先画出文件夹向哪个座位移动，不要转动座位编号。", "Draw the motion of the folders while leaving desk numbers fixed."],
      ["三号座位的直接上游是二号座位。", "The immediate upstream neighbor of desk three is desk two."],
      [
        "进入第二跳时，上游手中已经换成它刚刚收到的文件夹。",
        "By hop two the upstream neighbor holds the folder that it received on the first hop.",
      ],
      [
        "从当前接收者编号连续减去两次一，再对四取模。",
        "Subtract two one-hop predecessor steps from the receiving rank and reduce modulo four.",
      ],
    ],
  },
  code: {
    key: "v02-async-tp-ag-gemm-v1",
    dataSource: "cpu_measured",
    profile: "distributed-gloo",
    imports: `import torch
import torch.distributed as dist`,
    title: ["运行四进程异步环形矩阵乘", "Run a four-rank asynchronous ring multiply"],
    prompt: [
      "返回环上 (前驱, 后继)。计算函数接收本地 [R,K] 行和 [K,Nlocal] 权重，使用 irecv 与 isend 环传，输出按全局行顺序排列的 [4R,Nlocal]。三个通信轮次均应在等待前计算当前块。",
      "Return (predecessor, successor). The kernel receives local rows [R,K] and weights [K,Nlocal]. Circulate with irecv and isend and produce [4R,Nlocal] in global row order. Multiply the current block before waiting in each of the three communication rounds.",
    ],
    hints: [
      [
        "右邻接收的是自己手里的旧块，左邻送来的是下一轮要用的新块。",
        "Your right neighbor consumes the old block while the left neighbor supplies the one for the next round.",
      ],
      [
        "给接收专门分配一块缓冲，切勿让网络在当前乘法输入上写入。",
        "Reserve a distinct incoming buffer so the network cannot overwrite the operand of the current multiply.",
      ],
      [
        "用原拥有者乘以每块行数分配输出区，并在最后一块跳过发收。",
        "Multiply original owner by rows per shard to place results, skipping communication on the last block.",
      ],
      [
        `# 先发请求再用已就绪的数据
recv = post_receive(next_buffer, left)
send = post_send(current, right)
place(owner, current @ local_columns)
recv.wait()
send.wait()`,
        `# Post requests before using the ready shard
recv = post_receive(next_buffer, left)
send = post_send(current, right)
place(owner, current @ local_columns)
recv.wait()
send.wait()`,
      ],
    ],
    steps: [
      {
        signature: "ring_step_partner_ranks(rank, world_size)",
        input: [
          "rank 是零起始整数，进程组大小至少二，返回前驱与后继编号。",
          "Rank is zero-based and group size is at least two. Return the preceding and following ranks.",
        ],
        edge: ["首尾相连，两卡时前驱与后继恰好是同一个进程。", "Endpoints wrap and both neighbors coincide for a two-rank ring."],
        guide: ["给本地编号减一和加一，各自对进程数取模。", "Subtract and add one to the local rank and reduce each result modulo group size."],
        implementation: "return (rank - 1) % world_size, (rank + 1) % world_size",
      },
      {
        signature: "overlapped_ring_ag_matmul(x_shard, w_local)",
        input: [
          "Gloo 已初始化，每个进程只取得本地行块和本地输出列权重。",
          "Gloo is initialized and each process receives only its local rows and output-column weights.",
        ],
        edge: [
          "除最后一轮外，不能提前覆盖仍在发送的存储或读取尚未完成的接收。",
          "Until the last round, preserve outgoing storage and do not use incomplete incoming data.",
        ],
        guide: [
          "下一跳收发在前，当前块乘法在中，等待请求与切换拥有者在后。",
          "Post the next hop, multiply the current shard and only then wait and advance ownership.",
        ],
        implementation: `rank, size = dist.get_rank(), dist.get_world_size()
left, right = ring_step_partner_ranks(rank, size)
rows = x_shard.shape[0]
result = x_shard.new_empty((rows * size, w_local.shape[1]))
current, owner = x_shard.contiguous(), rank
for hop in range(size):
    if hop < size - 1:
        incoming = torch.empty_like(current)
        recv = dist.irecv(incoming, src=left)
        send = dist.isend(current, dst=right)
    result[owner * rows:(owner + 1) * rows] = current @ w_local
    if hop < size - 1:
        recv.wait()
        send.wait()
        current = incoming
        owner = (owner - 1) % size
return result`,
      },
    ],
  },
})

export const v03 = defineUnit({
  id: "V03",
  prerequisites: ["D05", "G02"],
  widget: "dualpipe-overlap",
  title: ["把输入梯度和权重梯度分开发射", "Scheduling input and weight gradients separately"],
  objective: [
    "建立对向微批的依赖图，把本地权重梯度放进合法空闲拍并核算激活峰值。",
    "Build dependencies for counterflow microbatches, fill legal idle slots with weight gradients and track peak activations.",
  ],
  summary: [
    "输入梯度控制反向链何时能继续，权重梯度可在本地稍后执行。推迟它会改变流水空闲与激活占用。",
    "Input gradients advance the backward chain. Local weight gradients may run later, changing both idle cycles and activation residency.",
  ],
  diagram: `\`\`\`text
rank 0  F0 --->               <--- Bx0    Bw0
rank 1          F0  Bx0  Bw0
                ^ local saved activation survives until Bw
\`\`\``,
  paragraphs: [
    [
      "一层线性变换在反向阶段要回答两个问题：损失对输入的梯度是什么，以及损失对本层权重的梯度是什么。前者要送到前一个阶段，后者只在本地累积。把两项绑成一个大反向任务，会让前一阶段为了本不需要的权重梯度多等一段时间。若将它拆开，先交付输入梯度，然后在本地空拍补算权重梯度，可以减少某些流水空隙，但激活要保存到最后一个使用者结束。",
      "Backward through a linear layer produces two results: a gradient for the input and a gradient for the local weights. The first travels to the preceding pipeline stage. The second is accumulated locally. Binding them into a single backward operation makes the upstream stage wait for work it does not consume. Splitting them allows earlier delivery of input gradients and later use of spare local cycles for weight gradients. The saved activation must survive through its final consumer.",
    ],
    [
      "把微批想成需要不同方向盖章的单据：偶数编号从零号卡向高号卡递交前向结果，奇数编号反向进入流水。每一份单据的返程都与自己的去程相反。判断前驱时要先知道当前微批的方向。一个阶段不能在同一拍做两项计算，所以两份单据即使同时就绪也要排开。图中的本地权重梯度没有跨卡箭头；它依赖该微批在该设备上的输入反传完成，调度器可以在这个条件之后为它挑位置。",
      "Picture forms moving through a sequence of desks in opposite directions. Even microbatches start at the low-numbered stage and odd ones at the high-numbered stage. Each backward path reverses its own forward route. Determine predecessors from the route of the particular microbatch. A stage has only one compute slot per cycle even when two forms are ready. The local weight gradient has no cross-device arrow. In this schedule it becomes eligible after that stage finishes the input-gradient task for the same microbatch.",
    ],
    [
      "若一号设备在第一拍执行零号微批的前向，第二拍执行其输入反传，下次预定前向要到第五拍才开始，第三拍便可以计算这个微批的权重梯度。反之若第三拍已经有另一份输入反传，就要寻找下一个空拍。用占用集合记录每个设备的拍号，比只检查全局时间有没有任务更准确。两台设备同时工作完全合法。核算峰值时从每次前向分配一份激活，在对应权重梯度完成时释放，而不是在输入梯度送出时提前扣除。",
      "Suppose stage one runs forward for microbatch zero in cycle one and its input backward in cycle two. If the next fixed forward slot starts at five, cycle three can hold this microbatch's weight gradient. If cycle three already serves another input gradient, search for the next opening. Track occupied times separately per device: simultaneous work on different devices is legal. Charge one saved activation per forward and release it at the corresponding weight gradient, not when the input gradient leaves the stage.",
    ],
    [
      "固定设备数、链路拍数和微批数，对比单向与双向时间图，先判断哪些空格确实有就绪的本地工作可填。设备多、微批少时，开头填充和末尾排空仍会存在。增加微批并不会免费消除它们，峰值激活也可能随之上升。记录改善时既要给出节省的设备拍，也要给出新增驻留量。把图上淡色的权重梯度一路向右推，可以直接看见空闲时间与激活生存期之间的交换。",
      "Hold stage count, link latency and microbatch count fixed. Inspect the two timelines and predict which gaps have eligible local work available. With many stages and few microbatches, filling and draining are still visible. A larger batch can also increase the number of live activations. Record both saved stage cycles and peak residency. Moving the pale weight-gradient slots to the right makes the trade between idle time and activation lifetime visible.",
    ],
    [
      "对向馈入改变邻居关系，前向与反向的跨设备边必须逐微批建立。",
      "Counterflow changes neighbors. Construct cross-stage edges for each individual microbatch.",
    ],
    [
      "只有已满足数据依赖的空拍才能放权重梯度，延后执行会延长激活寿命。",
      "A free slot can host a weight gradient only after its dependencies are met. Delay extends the activation lifetime.",
    ],
  ],
  terms: [
    [
      "bidirectional-dualpipe",
      ["双向 DualPipe 流水", "Bidirectional DualPipe"],
      [
        "微批从两个端点进入，用拆分反传与阶段间重叠安排计算。",
        "Feed microbatches from opposite ends and coordinate split backward work across stages.",
      ],
      [
        "两端各进一辆巡检车，站台调度员须看清每辆车自己的返程方向。",
        "Inspection cars enter from opposite ends and each station must respect the return route of the particular car.",
      ],
    ],
    [
      "activation-weight-grad-split",
      ["输入与权重梯度拆分", "Input and weight gradient split"],
      [
        "把需送给上游的输入梯度与可在本地延迟计算的权重梯度分开。",
        "Separate the input gradient needed upstream from the local weight gradient that can be deferred.",
      ],
      [
        "验收员先回电话通知上一站放行，再利用柜台空闲时间填自己的账簿。",
        "An inspector phones the previous station to release its queue before writing the local ledger in a spare slot.",
      ],
    ],
  ],
  activity: {
    title: ["观察对向流水里的反传槽", "Inspect backward slots on counterflow stages"],
    prompt: [
      "在相同物理阶段、微批和链路条件下，记录单向调度与双向拆分调度。比较空闲设备拍与单阶段激活峰值。",
      "Record a unidirectional schedule and a bidirectional split schedule at the same stage, microbatch and link settings. Compare idle stage cycles and peak live activations.",
    ],
    simulator: {
      widget: "dualpipe-overlap",
      goalDescription: {
        zh: "固定规模与链路，一次观察 1F1B，一次观察拆分反传的 DualPipe。",
        en: "Hold problem size and link fixed and observe both 1F1B and split-backward DualPipe.",
      },
    },
    hints: [
      ["用同一行的深色前向块作为观察某个微批的起点。", "Start tracing a microbatch from a dark forward block on one row."],
      ["普通反传在图中占连续时段，不区分输入和权重两个输出。", "A conventional backward span combines the input and weight results."],
      [
        "双向模式中较浅的小块可以与别处已发出的传输同时出现。",
        "Pale weight blocks in the counterflow mode may coincide with transfers already issued elsewhere.",
      ],
      [
        "依次选单向基线和双向拆分预设，保留两组结果以便按设备拍对照。",
        "Select the baseline and split-backward presets in turn and retain both observations for the stage-cycle comparison.",
      ],
    ],
  },
  code: {
    key: "v03-dualpipe-schedule-v1",
    dataSource: "simulated",
    prediction: true,
    title: ["生成双向依赖与权重梯度填槽表", "Build the counterflow graph and fill weight-gradient slots"],
    prompt: [
      "用键 '微批/阶段/F|Bx|Bw' 映射到前驱键列表。偶数微批从阶段零出发。第二步的输入事件为 [操作,微批,阶段,拍]，F/Bx 占一拍，返回 (含 Bw 的事件表, 单阶段激活峰值, 相对统一末尾追加节省的设备拍)。",
      "Map each 'batch/stage/F|Bx|Bw' key to its predecessor keys. Even batches start at stage zero. Input events [op,batch,stage,tick] reserve one cycle for F or Bx. Return (events including Bw, peak live activations on one stage, stage cycles saved versus appending all Bw after the fixed trace).",
    ],
    hints: [
      ["先给每份微批单独列出去程站点和完全相反的返程站点。", "Write the outward stops and reversed return stops separately for each microbatch."],
      [
        "输入反传必须等待本地前向，也必须等待下游已经送回的梯度。",
        "An input backward waits for local forward and for the downstream gradient on that microbatch's path.",
      ],
      [
        "每台设备单独维护占用集合，以输入反传的结束时刻为填槽搜索起点。",
        "Maintain one occupancy set per device and begin the slot search at input-backward completion.",
      ],
      [
        `# 找到本地第一个可用权重梯度拍
tick = input_backward_tick + 1
while (stage, tick) in occupied:
    tick += 1
reserve(stage, tick, weight_gradient)`,
        `# Find the first local weight-gradient slot
tick = input_backward_tick + 1
while (stage, tick) in occupied:
    tick += 1
reserve(stage, tick, weight_gradient)`,
      ],
    ],
    steps: [
      {
        signature: "split_backward_dependency_dag(stages, microbatches)",
        input: [
          "阶段数为正，微批编号从零起，返回任务名到直接前驱的字典。",
          "Positive stage count and zero-based microbatch indices. Return direct predecessor names per task.",
        ],
        edge: [
          "单个阶段也需要本地前后向依赖；没有微批时结果为空图。",
          "One stage still has local forward/backward dependencies. With no microbatches the graph is empty.",
        ],
        guide: [
          "F 接本微批上一站，Bx 接本地 F 和返程上一站，Bw 接本地 Bx。",
          "F follows the outward neighbor, Bx follows local F and the returning neighbor, and Bw follows local Bx.",
        ],
        implementation: `edges = {}
for m in range(microbatches):
    route = list(range(stages))
    if m % 2:
        route.reverse()
    for i, r in enumerate(route):
        f, bx, bw = [f"{m}/{r}/{op}" for op in ("F", "Bx", "Bw")]
        edges[f] = [] if i == 0 else [f"{m}/{route[i - 1]}/F"]
        edges[bx] = [f]
        if i + 1 < stages:
            edges[bx].append(f"{m}/{route[i + 1]}/Bx")
        edges[bw] = [bx]
return edges`,
      },
      {
        signature: "schedule_zb_weight_grad_fill(events, stages)",
        input: [
          "固定前向与输入反传事件，拍号从零起，输入保证满足已有依赖。",
          "Fixed legal forward and input-backward slots with cycle numbers starting at zero.",
        ],
        edge: [
          "权重梯度不能抢占原槽，空输入峰值和节省拍数都为零。",
          "Do not displace fixed slots. Empty input has zero peak residency and zero saved cycles.",
        ],
        guide: [
          "按输入反传就绪顺序寻找该设备第一个空拍；用 F 分配、Bw 释放激活。",
          "Process input-gradient completions in order and find the first free local slot. Allocate on F and release on Bw.",
        ],
        implementation: `filled = list(events)
occupied = {(r, t) for _, _, r, t in events}
counts = [0] * stages
for op, m, r, t in sorted(events, key=lambda e: e[3]):
    if op != "Bx":
        continue
    counts[r] += 1
    slot = t + 1
    while (r, slot) in occupied:
        slot += 1
    occupied.add((r, slot))
    filled.append(["Bw", m, r, slot])
filled.sort(key=lambda e: (e[3], e[2]))
live = [0] * stages
peak = 0
for op, m, r, t in filled:
    live[r] += (op == "F") - (op == "Bw")
    peak = max(peak, live[r])
baseline = max((t + 1 for _, _, _, t in events), default=0) + max(counts)
end = max((t + 1 for _, _, _, t in filled), default=0)
return filled, peak, stages * (baseline - end)`,
      },
    ],
  },
})

export const v04 = defineUnit({
  id: "V04",
  prerequisites: ["D04", "K04"],
  title: ["只让两层完整参数同时驻留", "Keeping at most two full layers resident"],
  objective: [
    "在四卡上重建当前层、异步预取下一层，并将反向梯度平均后写回分片。",
    "Reconstruct the current layer on four ranks, prefetch its successor and apply averaged gradient shards.",
  ],
  summary: [
    "分片参数长期驻留，完整权重只在层计算期间借用。双缓冲把通信与本层乘法交叠，同时限制峰值。",
    "Persistent shards stay local while full weights are borrowed for each layer. Two reusable buffers overlap transfer with multiplication at bounded peak residency.",
  ],
  diagram: `\`\`\`text
forward    gather W0 -> [compute W0 | gather W1] -> [compute W1 | gather W2]
backward   gather W2 -> [dX2,dW2    | gather W1] -> reduce-scatter dW2
resident   permanent local shards + reusable full buffers A and B
\`\`\``,
  paragraphs: [
    [
      "三层模型若每卡都放完整权重，需要同时容纳全部三层。全分片训练把每层的连续参数切成四片，一张卡长期保存其中一片。计算时某一层的矩阵乘仍需要整层权重，于是临时把四片聚回来。若聚回后一直留着，到最后一层时又会接近全复制。控制显存的动作是在正确的时刻复用完整参数缓冲，控制吞吐的动作是在上一层还在计算时提前开始下一次聚集。",
      "Replicating a three-layer model places all three full layers on every rank. Fully sharded training keeps only one contiguous quarter of each layer's parameters per rank. A matrix multiply still needs the complete current weight, so the ranks gather it temporarily. Keeping every gathered layer until the end would approach replication again. Buffer reuse bounds memory, while issuing the next gather before the current multiply finishes helps hide communication.",
    ],
    [
      "把两个临时区标成甲乙。第一层先聚到甲区，等它完成再读。第一层乘法之前，提前把第二层的聚集请求发向乙区。下一步交换两个区域的用途。最后一次乘法结束后，这两个区域仍可用在反向遍历中。保存的是计算梯度所需的层输入激活，而不是每层的一份完整权重。反向从末层往回，再次用两块临时区提取权重，这次还要把不同进程的局部梯度合并并送回各自的分片所有者。",
      "Call the two temporary buffers A and B. Gather layer zero into A and wait before reading it. Before multiplying that layer, issue the gather of layer one into B. Exchange the roles for the next step. Both buffers are available again for the backward traversal. Retain the layer input activations needed for gradients, without retaining a full parameter matrix per layer. Backward walks in reverse, regathers weights and reduces the ranks' local gradient contributions into the owning shards.",
    ],
    [
      "假设每层十六个 FP32 数，三层四卡。每卡持有三层各四个数，持久部分共十二个数。双缓冲前向第一步要暂存当前层和下一层，共三十二个数；最后一步只需一层的有效内容。这份账本只记参数，激活、通信工作区与优化器另外统计。反向时每卡对自己的小批量先求均值梯度，归约散射给出的结果是四卡局部均值之和，再除四才等于等长全局批次的均值。所有权重必须用同一训练步开始时的值来计算输入梯度。",
      "Take three layers of sixteen FP32 values on four ranks. Each rank keeps four values per layer permanently, twelve in all. At the start, two active reconstruction buffers hold 32 values. At the last layer only one still contains needed work. This ledger covers parameters. Activations, communication workspaces and optimizer state have separate costs. During backward each rank first averages over its local batch. Reduce-scatter sums the four local means, so divide by four to recover the global mean for equal batch sizes. Propagate input gradients with the original step's weights.",
    ],
    [
      "把层数改为一，预测提前取下一层是否有用。再把预取深度从一改为二，观察驻留峰值是否与层数成正比。真实四进程实验会分别检查完整参数缓冲的生存期、异步调用中的乘法以及更新后各分片的数值。只在末尾拼出与单卡相同的形状不能证明各层都已正确归约。使用各卡不同的样本让漏除进程数、漏算某个进程的贡献都能体现在权重误差中。",
      "Set the layer count to one and predict whether a next-layer prefetch can help. Then change prefetch depth from one to two and compare active buffer counts as depth grows. The four-process lab checks live full-parameter storage, matrix multiplies with pending communication and the updated values on each rank. A final tensor of the correct shape cannot establish that every gradient was reduced properly. Different samples on different ranks expose missing factors or missing rank contributions.",
    ],
    [
      "持久分片按层数累加，完整参数的临时工作集由预取深度限制。",
      "Persistent shards scale with layer count while prefetch depth bounds the temporary full-weight working set.",
    ],
    [
      "反向重聚集恢复旧权重，梯度归约散射将同一步的更新送回各自所有者。",
      "Backward regathers the original weights, then reduce-scatter delivers each owner its update for that step.",
    ],
  ],
  terms: [
    [
      "zero3-parameter-sharding",
      ["全分片参数", "Fully sharded parameters"],
      ["每个进程长期只拥有完整参数的一个子区间。", "Each process retains a proper slice of the full parameters between layer computations."],
      [
        "四家档案馆分别保管同册档案的四段，需要整册时才临时调阅。",
        "Four archives retain different sections of a volume and assemble the full volume only for a reading.",
      ],
    ],
    [
      "double-buffered-param-prefetch",
      ["参数双缓冲预取", "Double-buffered parameter prefetch"],
      ["一个缓冲供当前计算读取，另一个接收下一层参数。", "One buffer feeds current compute while a second receives the next layer's weights."],
      ["一只放映盘播放时，场务员把下一场的胶卷装上另一只盘。", "One reel plays while a projectionist threads the next scene onto the other reel."],
    ],
    [
      "reduce-scatter-grad-sync",
      ["归约散射梯度同步", "Reduce-scatter gradient synchronization"],
      ["对各进程梯度求和后按所有者交付各区间。", "Sum contributions across ranks and deliver each reduced gradient slice to its owner."],
      [
        "各分店的明细按商品汇总后，采购员各自只领取自己负责品类的小计。",
        "After receipts from all stores are totaled, each buyer receives only the subtotal for their own categories.",
      ],
    ],
    [
      "transient-full-weight-cap",
      ["完整参数临时驻留上限", "Transient full-weight cap"],
      [
        "某一时刻仍为当前或预取层服务的完整参数容量上限。",
        "An upper bound on full-weight storage serving current or prefetched layers at one instant.",
      ],
      [
        "配药台只给正在核对和下一张处方各留一只托盘，多余处方留在架上。",
        "A dispensary bench has one tray for the prescription under review and one for the next, with the rest on the shelf.",
      ],
    ],
  ],
  activity: {
    title: ["分开累计分片和临时整层", "Separate persistent shards from full-weight buffers"],
    prompt: [
      "四层模型每层 1024 个 FP32，四卡均分。每卡长期保有本地分片，同时最多驻留两层完整临时参数。只计这两部分，峰值多少字节？",
      "Four layers each contain 1,024 FP32 weights across four ranks. Each rank retains its shards plus at most two temporary full layers. What is the peak byte count for these two parts?",
    ],
    estimate: {
      dimension: "bytes",
      expectedBase: 12288,
      canonicalDisplay: "12 KiB",
      relativeTolerance: 0.01,
    },
    hints: [
      [
        "先算每层归自己所有的元素数，不能直接除临时缓冲的大小。",
        "Count the locally owned elements of each layer before sizing the transient buffers.",
      ],
      ["四个持久分片合起来恰与一整层的元素数相等。", "The four persistent slices at one rank add up to one whole layer in element count."],
      ["再单独加上两个完整重建矩阵的容量。", "Add the capacity of two completely reconstructed matrices separately."],
      ["合计三千零七十二个单精度数，按每项四字节换算。", "The total is 3,072 single-precision values, each occupying four bytes."],
    ],
  },
  code: {
    key: "v04-zero3-prefetch-v1",
    dataSource: "cpu_measured",
    profile: "distributed-gloo",
    imports: `import torch
import torch.distributed as dist`,
    title: ["运行分层聚集与梯度归约散射", "Run layerwise gathers and gradient reduce-scatter"],
    prompt: [
      "先返回 (持久分片元素数, 每层活跃完整参数元素数列表)。再用两个交替缓冲训练三层无偏置线性网络，损失为每样本平方误差和的一半再对样本取均值。输入为本地 x、target、展平权重分片列表、方阵宽度和学习率，返回更新后的本地分片列表。",
      "First return (persistent shard element count, active full-weight elements at each layer). Train three square bias-free linear layers using two alternating buffers. Loss is half the sum of squared errors per sample, averaged over samples. Given local x, targets, flat weight shards, matrix width and learning rate, return the updated local shards.",
    ],
    hints: [
      [
        "沿着层顺序写下两张清单，一张是分片的常驻量，一张是聚集的临时量。",
        "Write separate layer ledgers for permanent shards and transient reconstructed parameters.",
      ],
      [
        "向前走时保存每层输入，向后走时可以依靠同一对缓冲重新获得权重。",
        "Save layer inputs on the forward pass and recover weights into the same buffers on the reverse pass.",
      ],
      [
        "本地梯度按样本数缩放，下一层计算期间让梯度分片求和请求继续工作。",
        "Scale local gradients by local sample count and let shard reduction remain in flight during another layer's computation.",
      ],
      [
        `# 在当前层计算前提交预取
current_work.wait()
if next_layer_exists:
    next_work = gather_async(other_buffer, next_shard)
output = activation @ current_buffer.view(width, width)`,
        `# Issue the prefetch before computing the current layer
current_work.wait()
if next_layer_exists:
    next_work = gather_async(other_buffer, next_shard)
output = activation @ current_buffer.view(width, width)`,
      ],
    ],
    steps: [
      {
        signature: "zero3_layer_memory_trace(layer_numel, world_size, num_layers, prefetch_depth)",
        input: [
          "每层相同元素数可被进程数整除，深度一或二，返回元素数量。",
          "Equal layer sizes are divisible by world size. Depth is one or two. Return counts of elements.",
        ],
        edge: [
          "层数为零时持久量为零；尾层以后没有值得预取的层。",
          "With no layers, persistent volume is zero. No layer beyond the tail can be prefetched.",
        ],
        guide: [
          "每步存活层数取剩余层数与深度的较小者，再乘每层元素数。",
          "Multiply layer size by the smaller of remaining layers and prefetch depth at each step.",
        ],
        implementation: `persistent = layer_numel // world_size * num_layers
active = [min(prefetch_depth, num_layers - i) * layer_numel for i in range(num_layers)]
return persistent, active`,
      },
      {
        signature: "zero3_allgather_forward_reducescatter_step(x, target, local_shards, width, lr)",
        input: [
          "四个进程各有等长本地批次、同层不重叠的展平参数区间，输出同布局。",
          "Four ranks own equal local batches and disjoint flat slices of each layer. Return shards in the same layout.",
        ],
        edge: [
          "读缓冲前要等聚集，减梯度前要等归约；临时完整权重最多两层。",
          "Wait for gather before reading and for reduction before updating. Keep at most two complete weight buffers.",
        ],
        guide: [
          "前后向都提前聚集下一层；反向按全局样本均值缩放后把梯度交给分片所有者。",
          "Prefetch on both traversals and apply globally averaged gradients on their owning shards.",
        ],
        implementation: `buffers = [x.new_empty(width * width) for _ in range(2)]
def weights_in_order(order):
    request = dist.all_gather_into_tensor(buffers[0], local_shards[order[0]], async_op=True)
    for j, layer in enumerate(order):
        request.wait()
        current = buffers[j % 2]
        if j + 1 < len(order):
            request = dist.all_gather_into_tensor(buffers[(j + 1) % 2], local_shards[order[j + 1]], async_op=True)
        yield layer, current.view(width, width)

order = list(range(len(local_shards)))
activations = [x]
for i, weight in weights_in_order(order):
    activations.append(activations[-1] @ weight)
grad = (activations[-1] - target) / len(x)
reductions = []
for i, weight in weights_in_order(order[::-1]):
    full_grad = (activations[i].T @ grad).flatten().contiguous()
    shard_grad = torch.empty_like(local_shards[i])
    request = dist.reduce_scatter_tensor(shard_grad, full_grad, async_op=True)
    reductions.append((i, request, full_grad, shard_grad))
    grad = grad @ weight.T
updated = list(local_shards)
for i, request, full_grad, shard_grad in reductions:
    request.wait()
    updated[i] = local_shards[i] - (lr / dist.get_world_size()) * shard_grad
return updated`,
      },
    ],
  },
})

export const lessonsV = [v01, v02, v03, v04]
