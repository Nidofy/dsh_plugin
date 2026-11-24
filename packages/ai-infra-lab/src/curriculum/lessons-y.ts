import { defineUnit } from './authoring.ts'

export const y01 = defineUnit({
  id: "Y01",
  prerequisites: ["A07", "X01"],
  widget: "finops-power",
  title: ["机柜封顶后该给谁升频", "Allocating clock speed under a rack power cap"],
  summary: [
    "核心提频对计算吞吐的影响近似线性，对动态功率的影响却可呈立方增长。带宽受限的任务有时能在较低功率下保持原吞吐。",
    "Core throughput can scale linearly with frequency while dynamic power grows cubically. A bandwidth-limited job can sometimes keep its rate under a lower cap.",
  ],
  objective: [
    "从 Roofline 步时和功率积分算焦耳，在机柜总瓦数约束下为混合任务选离散频档。",
    "Calculate joules from roofline step time and power, then select discrete clocks for mixed workloads under a shared wattage limit.",
  ],
  diagram: `\`\`\`text
compute time    operations / peak(f)      decreases with f
memory time     bytes / bandwidth         fixed in this model
step time       max(compute, memory)
energy          step time * (idle + k*f^3)
\`\`\``,
  paragraphs: [
    [
      "电力部门给一个机柜的限制通常是同一时刻最多取多少瓦，而训练账单上的能量是瓦乘秒，两者不能混用。一张卡的时钟频率影响每秒可发射的运算数，显存带宽却可以大体独立于核心时钟。若每个输出主要在等显存读入，继续提高核心频率未必能让结果更早交付。本节用固定带宽与立方动态功率做一张可复算的表，区分功率上限、每步时长和做完一份工作消耗的焦耳。",
      "A rack limit usually caps simultaneous watts, while energy on a bill is watts times seconds. Core clock affects the arithmetic issued per second, but memory bandwidth can remain largely independent of that clock. If each output spends most of its time waiting for memory, a faster core may not deliver it any earlier. A fixed-bandwidth, cubic dynamic-power model separates the instantaneous limit, time per step and joules consumed to finish a job.",
    ],
    [
      "把一次任务的计算时间和访存时间画成两根并排的柱，较高者给出理想重叠下的运行时间。核心频率提高时，计算柱变短，访存柱保持。同一张图的另一侧画功率，它包括即使没有动态切换仍然存在的静态部分。频率的立方只作用在动态部分；不能把总瓦数直接乘频率之比的立方。不同卡并行工作时，要把当时所有卡的瓦数相加，再与机柜上限比较。",
      "Draw bars for compute and memory time. The taller bar gives ideal overlapped step time. Increasing core frequency shortens the compute bar but leaves the memory bar in place. Power includes a static component in addition to switching power. Apply the cubic law only to the dynamic term, not to total watts. When several cards run concurrently, add their individual watts at the selected clocks before comparing with the rack limit.",
    ],
    [
      "取静态五十瓦、动态系数每立方 GHz 二十瓦。频率一 GHz 时总功率七十瓦，二 GHz 时为二百一十瓦。一个带宽受限的任务在两个档位都要零点二秒，能耗分别十四焦耳和四十二焦耳。若另一个任务的计算时间能从零点四秒下降到零点二秒，则分给它更高的档位可能缩短整机柜完成时刻。选择方案时先剔除超出瓦数上限的组合，再比较各组合中最慢的任务；同样早完成时优先用较少瓦数。",
      "With 50 W static and a dynamic coefficient of 20 W per cubic GHz, one GHz draws 70 W and two GHz draws 210 W. A memory-bound task taking 0.2 seconds at both clocks consumes 14 versus 42 joules. Another task might cut compute time from 0.4 to 0.2 seconds, so assigning it the higher clock could shorten the whole rack's completion time. Reject combinations exceeding the cap and rank the remainder by their slowest job, then by lower watts for equal completion times.",
    ],
    [
      "先固定解码工作负载，把功耗上限从四百五十瓦降到三百瓦，预测有效频率、每秒词元和每焦耳词元分别朝哪边移动。再切到预填充，比较同一限额下两个任务的瓶颈。预设中的数字是设备模型参数，实机需要从功率计和完成时间读数确定自己的系数。最后把离散频率只剩最低一档，如果所有卡在这一档的静态与动态之和仍超限，就应报告没有可行方案。",
      "Keep the decode workload fixed and drop the cap from 450 W to 300 W. Predict changes in effective clock, tokens per second and tokens per joule. Switch to prefill to compare bottlenecks under the same cap. Preset coefficients describe a device model; estimating them on hardware requires power and completion measurements. If the lowest available clock on every card still exceeds the shared budget, the allocator should report an infeasible rack.",
    ],
    [
      "总功耗包含静态项，能量来自总功率与实际瓶颈耗时的乘积。",
      "Total watts include static power. Energy multiplies total power by the duration at the actual bottleneck.",
    ],
    [
      "机柜分配要考虑并发任务中最慢者及所有设备合计的瞬时功率。",
      "Rack allocation depends on the slowest concurrent job and the sum of instantaneous device powers.",
    ],
  ],
  terms: [
    [
      "dvfs-cubic-power",
      ["频率立方功率模型", "Cubic DVFS power model"],
      [
        "静态功率加上与核心频率立方成正比的动态功率近似。",
        "Approximate card power by a static offset plus a dynamic term proportional to core frequency cubed.",
      ],
      [
        "水泵提速后耗电涨得比流量快，待机控制器本身也一直耗电。",
        "A pump's electricity use can rise faster than its flow, while its control electronics draw power even at idle.",
      ],
    ],
    [
      "rack-power-capping",
      ["机柜功率封顶", "Rack power capping"],
      [
        "共同供电的各设备在同一时刻不能超过总瓦数限额。",
        "Devices sharing a rack circuit must stay within an aggregate instantaneous wattage limit.",
      ],
      [
        "同一插排上的机器同时开机要合算峰值，不能逐台只看各自的铭牌。",
        "Appliances on one circuit must fit together at peak draw, even if every individual nameplate fits alone.",
      ],
    ],
  ],
  activity: {
    title: ["降低解码功耗而保持吞吐", "Lower decode power while keeping throughput"],
    prompt: [
      "固定逐词解码的流量与频率请求，只降低功耗上限。找出吞吐持平但每焦耳产出提高的一组对照。",
      "Keep the decode traffic and requested clock fixed and lower only the card power cap. Record settings where throughput holds and tokens per joule increase.",
    ],
    simulator: {
      widget: "finops-power",
      goalDescription: {
        zh: "比较相同解码输入下两档功率，确认实际瓦数下降且吞吐持平。",
        en: "Compare two caps on the same decode input and verify lower active watts at unchanged throughput.",
      },
    },
    hints: [
      ["先看解码队列是不是一直被显存带宽限制。", "First inspect whether memory bandwidth limits the decode workload."],
      [
        "功率封顶会改变实际频率，即使请求频率控件一直没动。",
        "A cap can change the effective clock even when the requested clock control does not move.",
      ],
      ["每秒产出相同时，瓦数越低，每焦耳能分摊的词元就越多。", "If tokens per second stay fixed, fewer watts imply more tokens per joule."],
      [
        "依次采用两种解码功率预设，并把吞吐和卡瓦数分别记下。",
        "Use the two decode power presets and record operator throughput and active card watts separately.",
      ],
    ],
  },
  code: {
    key: "y01-dvfs-power-cap-v1",
    dataSource: "simulated",
    title: ["计算单步能量与全机柜频档", "Calculate step energy and allocate rack clocks"],
    prompt: [
      "本题设备每 GHz 提供 1 TFLOP/s，带宽用 GB/s，返回 (秒,焦耳,每焦耳步数)。任务行是 [运算数,字节数,带宽,静态瓦数,动态系数]。返回可行频率列表，先最小化并行完工时间，再最小化总功率，无解返回空列表。",
      "Each GHz supplies 1 TFLOP/s and bandwidth is in GB/s. Return (seconds,joules,steps per joule). Each job is [operations,bytes,bandwidth,static watts,dynamic coefficient]. Return a feasible clock list minimizing rack makespan, then total watts, or an empty list if none fits.",
    ],
    hints: [
      ["把任务要求的运算数和字节数分别放到两个速率分母上。", "Divide operations and bytes by their own throughput limits before comparing times."],
      [
        "焦耳等于瓦秒，空任务耗时为零时效率约定为零。",
        "Joules are watt-seconds and the efficiency of a zero-duration empty job is defined as zero.",
      ],
      [
        "枚举候选完成期限，对每个任务取能达到该期限的最低功耗频档。",
        "For each candidate completion deadline, select each job's least-power clock meeting that deadline.",
      ],
      [
        `# 检查一个整机柜期限
for job in jobs:
    feasible = clocks_finishing_before(job, deadline)
    choose_lowest_watts(feasible)
accept_if(sum_watts <= rack_cap)`,
        `# Check a proposed rack deadline
for job in jobs:
    feasible = clocks_finishing_before(job, deadline)
    choose_lowest_watts(feasible)
accept_if(sum_watts <= rack_cap)`,
      ],
    ],
    steps: [
      {
        signature: "dvfs_step_time_and_joules(flops, bytes_io, core_ghz, hbm_gbps, static_w, dyn_coeff)",
        input: [
          "非负工作量、正频率和带宽、静态功率与立方动态功率系数。",
          "Nonnegative work, positive clock and bandwidth, static watts and a cubic power coefficient.",
        ],
        edge: ["工作量与搬运量都为零时，不要用零能量做除数。", "When both work and traffic are zero, do not divide by zero energy."],
        guide: [
          "取运算与传输时间较大者，乘上静态功率和立方动态功率之和。",
          "Multiply the larger of compute and transfer times by static plus cubic dynamic power.",
        ],
        implementation: `elapsed = max(flops / (core_ghz * 1e12), bytes_io / (hbm_gbps * 1e9))
joules = elapsed * (static_w + dyn_coeff * core_ghz ** 3)
return elapsed, joules, 1 / joules if joules else 0`,
      },
      {
        signature: "allocate_rack_power_budget(workloads, freq_grid, rack_power_limit_w)",
        input: [
          "每个任务在独立设备上同时执行，有限频档未必排序。",
          "Jobs run concurrently on independent devices. The finite frequency grid may be unsorted.",
        ],
        edge: [
          "即使全选最低档也可能超限；带宽平台区有多个档位耗时相等。",
          "Even minimum clocks can exceed the cap. Several clocks can tie on a bandwidth plateau.",
        ],
        guide: [
          "候选期限只需来自真实任务时间；用能满足期限的最低瓦数评估组合。",
          "Consider deadlines at observed job times and test the least-power assignment meeting each deadline.",
        ],
        implementation: `options = []
for ops, volume, bw, static, dyn in workloads:
    options.append([(dvfs_step_time_and_joules(ops, volume, f, bw, static, dyn)[0],
                     static + dyn * f ** 3, f) for f in sorted(freq_grid)])
for deadline in sorted({t for row in options for t, _, _ in row}):
    selected = [min(((w, f) for t, w, f in row if t <= deadline), default=None) for row in options]
    if all(item is not None for item in selected) and sum(w for w, _ in selected) <= rack_power_limit_w:
        return [f for _, f in selected]
return []`,
      },
    ],
  },
})

export const y02 = defineUnit({
  id: "Y02",
  prerequisites: ["D04", "G04", "R03"],
  title: ["从三份检查点恢复到四个进程", "Resuming three checkpoint shards on four ranks"],
  objective: [
    "从新旧全局区间的交集构造发送表，跨进程恢复权重和 AdamW 两阶矩并延续一步更新。",
    "Build transfers from global interval intersections and resume weights and both AdamW moments through one distributed update.",
  ],
  summary: [
    "检查点中的文件序号属于旧进程组。恢复时用全局元素位置映射所有状态平面，扩容后也能接上原来的优化轨迹。",
    "Checkpoint file numbers belong to the old process group. Global element coordinates remap every state plane so the optimizer can continue after expansion.",
  ],
  diagram: `\`\`\`text
N=10, old=3    [0,4) [4,7) [7,10)
N=10, new=4    [0,3) [3,6) [6,8) [8,10)
new rank 1     old0[3:4] + old1[0:2]
\`\`\``,
  paragraphs: [
    [
      "训练进程数改变以后，同一个编号的进程未必继续拥有原来的参数范围。若直接让新一号进程读取旧一号文件，有些元素会缺失，有些会被分到错误位置。比对权重总数也不足以发现置换错误。恢复需要一个不随进程数改变的坐标系统，本节选用展平参数的全局元素号。权重、一阶动量和二阶动量必须沿这一轴做相同的搬运，否则第一步更新就会把别处累积的历史应用到当前参数。",
      "After a world-size change, a rank number no longer identifies the same parameter interval. Having new rank one load old file one can lose or misplace elements. A check of total element count will not detect a permutation. Recovery needs coordinates independent of process count, here the global index in a flattened parameter vector. Weights and both moment arrays must follow the same mapping or the first resumed update applies another parameter's optimizer history.",
    ],
    [
      "先把旧分片和新分片都画在同一根数轴上。采用带余数的连续切分，前几个编号比后面多一个元素。两段的左端取最大，右端取最小，若右端大于左端就有一段必须传输的交集。把交集起点分别减去旧片和新片的起点，就得到发送端与接收端各自的局部偏移。所有权在本机的片段可以直接复制，跨机片段则先张贴接收并保留发送缓冲到请求完成。",
      "Draw old and new partitions on a common number line. A balanced contiguous split gives one extra element to each of the first few ranks. The overlap starts at the larger lower endpoint and ends at the smaller upper endpoint. A positive length requires a transfer. Subtract the old start and the new start from the overlap origin to obtain local source and destination offsets. Copy locally owned ranges directly and retain remote send buffers until outstanding communications complete.",
    ],
    [
      "看十个元素的图。旧零号分片有四个元素，旧一号和二号各三个。新一号需要全局三、四、五，先从旧零号取最后一个，再从旧一号取最前两个，在新缓冲中的起点分别为零和一。若每个位置有三个 FP32 状态值，这个新进程总共恢复三十六字节。完成迁移后接续第六次 AdamW 更新，动量的偏差校正要使用第六步的幂次；把计数重置为一步会让权重偏离不中断训练的基准。",
      "For the ten-element example, old rank zero owns four elements and the other two own three each. New rank one needs global indices three, four and five. It takes the last entry of old rank zero and the first two entries of old rank one, writing at destination offsets zero and one. Three FP32 state values per position make 36 restored bytes. If the next AdamW update is step six, use six in the moment bias correction. Resetting the counter to one changes the uninterrupted training trajectory.",
    ],
    [
      "把元素总数改成三，旧组却有五个进程。先预测哪些旧分片完全为空，它们是否需要向新组广播占位数据。再给某个元素的二阶矩单独加一个容易辨认的小量，检查更新后偏差是否只影响对应位置。真实四进程实验中新增的三号进程最初没有旧分片，它仍要接收自己的新区间；收到的数据足够局部继续训练，不必把全量检查点复制给每个学习者函数。",
      "Reduce the total to three while the old group has five ranks. Predict which old slices are empty and whether they need placeholder messages. Perturb one element's second moment and verify that its effect follows that parameter alone. In the real four-rank experiment the joining rank has no old shard but still receives its new interval. Once assembled locally the interval suffices to continue training without handing a full checkpoint to the learner function on every rank.",
    ],
    [
      "源偏移与目标偏移都由同一段全局交集推导，非整除尾数不能丢弃。",
      "Derive source and destination offsets from the same global intersection, retaining all remainder elements.",
    ],
    [
      "恢复要延续权重、两阶矩和优化器步号，数值基准是不中断的下一步训练。",
      "Resume the parameters, both moments and the optimizer step. Use an uninterrupted next training step as the numerical baseline.",
    ],
  ],
  terms: [
    [
      "elastic-checkpoint-resharding",
      ["弹性检查点重分片", "Elastic checkpoint resharding"],
      [
        "在进程数量变化后按全局坐标把旧片段装入新的所有权区间。",
        "Reassemble old checkpoint slices into new ownership ranges after a process-count change.",
      ],
      [
        "档案从三只柜改放四只柜时，按连续卷号移交比照搬柜号更可靠。",
        "Moving records from three cabinets to four follows volume numbers rather than transferring cabinets with matching labels.",
      ],
    ],
    [
      "spot-preemption-recovery",
      ["抢占实例恢复", "Spot preemption recovery"],
      [
        "抢占发生后利用持久状态在可用进程组继续同一训练轨迹。",
        "Resume the training trajectory from durable state on the available ranks after preemption.",
      ],
      [
        "排班缺人时新班组接过在制品和加工记录，才能从上一道工序继续。",
        "A replacement shift needs both the workpieces and their processing records to pick up at the correct operation.",
      ],
    ],
  ],
  activity: {
    title: ["计算跨旧片区间数", "Count contributing old intervals"],
    prompt: [
      "总长 10，按前部多一项切分，从 3 个旧进程改到 4 个新进程。新二号进程的分片需要几个旧片段？",
      "Split ten elements with the remainder at the front. When going from three old ranks to four new ones, how many old slices contribute to new rank two?",
    ],
    estimate: {
      dimension: "scalar",
      expectedBase: 2,
      canonicalDisplay: "2",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先把旧三份的长度写成四、三、三。", "Write down the old slice lengths: four, three and three."],
      ["新组前两个进程各得三个，余下两个各得两个。", "The first two new ranks take three entries each, and the remaining ranks take two."],
      ["新二号要的是六号和七号元素，两者位于旧边界左右。", "New rank two needs indices six and seven on opposite sides of an old boundary."],
      [
        "旧一号负责六，旧二号负责七，各贡献一个非空片段。",
        "Old rank one supplies index six and old rank two supplies seven, each through a nonempty intersection.",
      ],
    ],
  },
  code: {
    key: "y02-elastic-reshard-v1",
    dataSource: "cpu_measured",
    profile: "distributed-gloo",
    imports: `import torch
import torch.distributed as dist`,
    title: ["迁移 AdamW 状态并恢复更新", "Migrate AdamW state and resume the update"],
    prompt: [
      "计划行格式 [旧rank,源偏移,目标偏移,长度]。四个进程中前三个各持一份 [3,旧片长] 的权重、m、v，第四个旧片为空。按计划发收并用本地梯度运行一步 AdamW（β 为 0.9/0.999，衰减 0.01，eps=1e−8），返回 [3,新片长]。",
      "Plan rows are [old rank,source offset,destination offset,length]. The first three ranks each hold weights, m and v in [3,old length]. Rank three starts empty. Exchange intersections and apply one AdamW update with the local gradient, betas 0.9/0.999, decay 0.01 and eps=1e−8. Return [3,new length].",
    ],
    hints: [
      [
        "先用总数除进程数求基础长度，再用编号决定是否获得余数中的一项。",
        "Divide by world size to get the common width, then use rank to assign each remainder element.",
      ],
      [
        "沿同一数轴相交；空交集无论在发送端还是接收端都不发布通信。",
        "Intersect global intervals. An empty overlap schedules neither a send nor a receive.",
      ],
      [
        "先准备所有跨卡接收，将三个状态平面一起传输，然后用原步号做偏差校正。",
        "Post incoming transfers and move the three state planes together before applying bias correction at the saved step.",
      ],
      [
        `# 同一交集生成两个局部偏移
lo = max(old_start, new_start)
hi = min(old_end, new_end)
if hi > lo:
    copy(old_rank, lo - old_start, lo - new_start, hi - lo)`,
        `# Translate one intersection into two offsets
lo = max(old_start, new_start)
hi = min(old_end, new_end)
if hi > lo:
    copy(old_rank, lo - old_start, lo - new_start, hi - lo)`,
      ],
    ],
    steps: [
      {
        signature: "compute_reshard_slice_plan(total_numel, old_world, new_world, new_rank)",
        input: [
          "总长、旧新进程数和目的编号，输出按旧编号排列的非空切片表。",
          "Total element count, old/new world sizes and destination rank. Return nonempty slices in old-rank order.",
        ],
        edge: [
          "比参数个数更多的进程可拥有空区间，不能生成负长度或零长消息。",
          "Some ranks can own empty intervals when ranks outnumber elements. Emit no negative or zero-length messages.",
        ],
        guide: [
          "用商余数确定各区间起点与长度，求交集并转换到两边局部坐标。",
          "Compute bounds from quotient and remainder, intersect them and translate to both local coordinate systems.",
        ],
        implementation: `def bounds(world, rank):
    q, extra = divmod(total_numel, world)
    start = rank * q + min(rank, extra)
    return start, start + q + (rank < extra)
lo, hi = bounds(new_world, new_rank)
plan = []
for old in range(old_world):
    a, b = bounds(old_world, old)
    start, end = max(a, lo), min(b, hi)
    if start < end:
        plan.append([old, start - a, start - lo, end - start])
return plan`,
      },
      {
        signature: "elastic_gloo_checkpoint_resume(old_state, total_numel, grad_new, step, lr)",
        input: [
          "旧片张量三行分别为权重、一阶矩和二阶矩，新梯度按本进程的目标区间给出。",
          "Old state rows contain weights, first moments and second moments. The new gradient already uses this rank's target interval.",
        ],
        edge: [
          "新增进程没有旧数据却要收完整新区间；本机交集直接复制不走通信。",
          "A joining rank owns no old entries but must receive its new interval. Copy local intersections without messaging.",
        ],
        guide: [
          "按进程对合并三个平面收发，等待完成再更新矩和带衰减的权重。",
          "Pack the three planes per communicating pair, wait for completion, then update moments and decayed weights.",
        ],
        implementation: `rank, size = dist.get_rank(), dist.get_world_size()
state = old_state.new_empty((3, len(grad_new)))
incoming, outgoing = [], []
for dst in range(size):
    for src, a, b, length in compute_reshard_slice_plan(total_numel, 3, size, dst):
        if src == dst == rank:
            state[:, b:b+length] = old_state[:, a:a+length]
        elif dst == rank:
            buf = state.new_empty((3, length))
            incoming.append((dist.irecv(buf, src=src), buf, b, length))
        elif src == rank:
            buf = old_state[:, a:a+length].contiguous()
            outgoing.append((dist.isend(buf, dst=dst), buf))
for work, buf, offset, length in incoming:
    work.wait()
    state[:, offset:offset+length] = buf
for work, buf in outgoing:
    work.wait()
weight, first, second = state
first = .9 * first + .1 * grad_new
second = .999 * second + .001 * grad_new.square()
bias_corrected = (first / (1 - .9 ** step)) / ((second / (1 - .999 ** step)).sqrt() + 1e-8)
return torch.stack([weight * (1 - lr * .01) - lr * bias_corrected, first, second])`,
      },
    ],
  },
})

export const y03 = defineUnit({
  id: "Y03",
  prerequisites: ["J02", "Q04"],
  title: ["一百万词元分摊了多少卡时", "How many card-hours fund a million tokens?"],
  summary: [
    "每小时支出要除以实际交付量。输入缓存会改变预填充工作量，解码价格则受有效输出吞吐与利用率约束。",
    "Divide hourly expense by delivered volume. Prefix hits change input processing work while output economics depend on effective decode rate and utilization.",
  ],
  objective: [
    "分算未命中、缓存命中和输出词元的成本，并求给定售价下最低可行利用率。",
    "Price uncached input, cached input and generated output separately and compute the utilization required to break even at a stated price.",
  ],
  diagram: `\`\`\`text
card-hour = capex / service hours + kW * PUE * USD/kWh
output/h  = peak decode tok/s * utilization * 3600
USD/Mtok  = hourly fleet expense / output per hour * 1,000,000
\`\`\``,
  paragraphs: [
    [
      "租来一组加速卡，每个小时都要结账，即使期间只有少量请求。公布的峰值词元速率通常是在足量合批下测得，不能直接拿它当全天交付量。另一种部署方式是买卡，把购置成本摊进可用小时，再加设施侧电费。无论采用哪种方式，先把分子统一为一小时内的美元支出，再把分母统一为同一小时内实际完成的词元，可以避免把每秒、每小时和每百万三种倍率混在一起。",
      "A rented group of accelerators accrues charges each hour even when only a few requests arrive. A published peak token rate generally assumes enough concurrent work to fill batches. Owned hardware instead spreads capital expense over service hours and adds facility electricity. In either case express the numerator as dollars spent in an hour and the denominator as tokens delivered in that same hour. Keeping these units explicit prevents mixing seconds, hours and the factor of one million.",
    ],
    [
      "把账单分成三列。未命中输入要执行完整预填充，命中前缀仍要定位缓存并处理少量尾部，本模型把这部分折算为未命中成本的十分之一。生成输出通常逐词执行，使用单独的解码速率。某类词元更便宜不表示另一类也会同比例降价。统计平均输入成本时用命中率为这两种输入加权，输出列则继续按实际输出吞吐计算。卡数属于账单分子，题中给出的峰值吞吐已经是整组卡的合计。",
      "Use three ledger columns. Uncached input pays full prefill. A prefix hit still has lookup, residency and tail processing, modeled as one tenth of the miss cost. Generated output uses a separate decode rate. A cheaper input class does not automatically make each generated token cheaper. Weight the two input costs by hit fraction and retain a separate output column. Card count multiplies the cost numerator. The specified peak rates already apply to the whole fleet.",
    ],
    [
      "两张卡每卡时一美元，整组峰值解码两千词元每秒，实际有效利用率一半。每小时产出三百六十万输出词元，支出两美元，因此每百万输出成本约零点五六美元。若售价为每百万零点四美元，即使硬件相同，也需要更高水位才不亏。对于自购卡，一台两万四千美元的卡在两万四千个服务小时内分摊，每小时折旧一美元；半千瓦的卡配一点四的 PUE，电价每千瓦时零点二美元，设施侧每小时再加零点一四美元。",
      "Two cards at one dollar per card-hour deliver 2,000 output tokens per second at peak as a fleet. At half utilization they produce 3.6 million per hour for two dollars, about 0.56 dollars per million. Selling at 0.40 per million requires higher utilization to break even. For an owned card costing 24,000 dollars over 24,000 service hours, depreciation is one dollar per hour. Half a kilowatt at PUE 1.4 and 0.20 dollars per kilowatt-hour adds 0.14 dollars per hour of facility electricity.",
    ],
    [
      "先预测前缀命中率从零升到百分之八十后，哪些价格列变化，哪些可以保持。再将有效利用率从一半降到四分之一，在其他条件固定时观察分母减半带来的成本变化。盈亏平衡计算若给出一点二这样的结果，表示即使满载也达不到该售价要求，不能把它截到一然后宣称刚好可行。这里的支出是指定硬件与电费账本，人员、网络交易费和服务质量罚款需要其他明细才能加入。",
      "Predict which columns change when prefix hits rise from zero to 80 percent. Then halve utilization from one half to one quarter at fixed peak rates and inspect the cost of halving the denominator. A break-even utilization of 1.2 means even full occupancy falls short of the specified selling price. Clamping it to one would falsely make the tariff appear viable. This ledger includes the stated hardware and electricity costs. Staffing, network charges and service penalties require separate inputs.",
    ],
    [
      "平均输入成本是命中与未命中的加权和，输出成本使用另一条吞吐分母。",
      "Average input cost weights hits and misses. Output cost has its own throughput denominator.",
    ],
    [
      "不可达的盈亏平衡利用率应保留原值，才能量出售价与成本之间的缺口。",
      "Preserve an infeasible break-even utilization to show the size of the pricing shortfall.",
    ],
  ],
  terms: [
    [
      "cost-per-million-tokens",
      ["百万词元成本", "Cost per million tokens"],
      [
        "将同一时段的服务支出除以实际交付词元数再乘一百万。",
        "Divide serving expenditure by tokens delivered in the same interval and scale to one million.",
      ],
      [
        "印厂把一天的固定开机费分摊到实际印出的册数上，空转也要付费。",
        "A print shop spreads a day's press rental over the books actually printed, including idle hours in its bill.",
      ],
    ],
  ],
  activity: {
    title: ["把卡时换成百万输出成本", "Convert card-hours to output unit cost"],
    prompt: [
      "整组每小时花费 3 美元，峰值解码 2000 tok/s，利用率 50%。每百万输出词元多少美元？用纯数值回答。",
      "A fleet costs three dollars per hour, peaks at 2,000 decode tokens per second and runs at 50 percent utilization. Give the numeric dollar cost per million output tokens.",
    ],
    estimate: {
      dimension: "scalar",
      expectedBase: 0.8333333333333333,
      canonicalDisplay: "0.83333",
      relativeTolerance: 0.01,
    },
    hints: [
      ["先求实际每秒交付的数量，不能把闲置的一半算入产出。", "Find delivered tokens per second before counting an hour of output."],
      ["一小时有三千六百秒，把有效速率换算为小时产量。", "Use 3,600 seconds to move from effective rate to hourly production."],
      [
        "该小时共交付三百六十万词元，每小时支出已经是整组总额。",
        "The hour delivers 3.6 million tokens and the quoted expense already covers the fleet.",
      ],
      ["用三美元除以三点六个百万单位，结果小于一美元。", "Divide three dollars by 3.6 million-token units to obtain a price below one dollar."],
    ],
  },
  code: {
    key: "y03-token-finops-ledger-v1",
    dataSource: "simulated",
    prediction: true,
    title: ["核算分类成本与盈亏平衡", "Build a token-class ledger and break-even test"],
    prompt: [
      "卡时单价可为现成 USD/h 数值或包含 capital_usd、lifetime_hours、power_kw、pue、electricity_usd_kwh 的折旧电费字典。返回 [未命中,命中,加权输入,输出] 四个百万词元成本。另用给定整组小时成本、售价和峰值解码速率求平衡利用率。",
      "Accept either a numeric USD/card-hour or a tariff with capital_usd, lifetime_hours, power_kw, pue and electricity_usd_kwh. Return per-million costs [miss,hit,weighted input,output]. Separately derive break-even utilization from total fleet hourly cost, selling price and peak decode speed.",
    ],
    hints: [
      [
        "先画单卡一小时的折旧与设施用电，再确定是否需要乘卡数。",
        "Lay out depreciation and facility power for one card-hour before multiplying by the card count.",
      ],
      ["命中输入仍有十分之一的预填成本，全命中时不会变成免费。", "Retain one tenth of miss cost for a hit, even when every input prefix is cached."],
      [
        "收入等于每百万售价乘交付的百万单位数，把利用率作为未知数移项。",
        "Express revenue as price times delivered million-token units and isolate utilization as the unknown.",
      ],
      [
        `# 为输入与输出分别做除法
hour = cards * card_hour
miss = 1e6 * hour / delivered_prefill_per_hour
hit = miss * 0.1
blended = (1 - hit_ratio) * miss + hit_ratio * hit`,
        `# Keep prefill and decode denominators separate
hour = cards * card_hour
miss = 1e6 * hour / delivered_prefill_per_hour
hit = miss * 0.1
blended = (1 - hit_ratio) * miss + hit_ratio * hit`,
      ],
    ],
    steps: [
      {
        signature: "unit_cost_per_million_tokens(gpu_hour_usd, num_gpus, prefill_tps, decode_tps, cache_hit_ratio, avg_utilization)",
        input: [
          "卡时费率或折旧字典、卡数、整组两种峰值、零到一命中率和正有效利用率。",
          "Card rental rate or depreciation tariff, card count, fleet peak rates, hit fraction and positive utilization.",
        ],
        edge: [
          "全命中也保留一成费用。购置成本要除服务小时，不能再和租金重复计费。",
          "All hits retain a tenth of full cost. Amortize the purchase over service hours without charging rental twice.",
        ],
        guide: [
          "先合成一小时支出，再按各自实际吞吐得到单位成本，最后加权输入类别。",
          "Form total hourly spend, divide by each effective rate, then weight the input classes.",
        ],
        implementation: `hour = gpu_hour_usd
if isinstance(hour, dict):
    t = hour
    hour = t["capital_usd"] / t["lifetime_hours"] + t["power_kw"] * t["pue"] * t["electricity_usd_kwh"]
factor = hour * num_gpus * 1e6 / (3600 * avg_utilization)
miss = factor / prefill_tps
hit = miss * .1
return miss, hit, miss * (1 - cache_hit_ratio) + hit * cache_hit_ratio, factor / decode_tps`,
      },
      {
        signature: "break_even_batch_utilization(gpu_hour_usd, price_per_1m_out, peak_decode_tps_at_batch)",
        input: [
          "小时支出为整组总价，售价为每百万输出美元，峰值是整组每秒词元数。",
          "Hourly cost covers the fleet, price is per million output tokens and peak is the total tokens per second.",
        ],
        edge: ["结果若超过一表示满载也亏损，应返回原始比值。", "A result above one means full load still loses money. Return the original ratio."],
        guide: [
          "把一小时最大销售额写成峰值乘秒数再乘百万单价，成本除它即所需利用率。",
          "Compute maximum hourly revenue from peak rate, seconds and unit price. Divide the hourly bill by that revenue.",
        ],
        implementation: `full_load_revenue = peak_decode_tps_at_batch * 3600 * price_per_1m_out / 1e6
return gpu_hour_usd / full_load_revenue`,
      },
    ],
  },
})

export const y04 = defineUnit({
  id: "Y04",
  prerequisites: ["L03", "Q03"],
  title: ["跨区域溢流前先算往返时延", "Budgeting round-trip time before cross-region spillover"],
  objective: [
    "先按数据驻留与首词期限筛选区域，再按本地预留余量和抢占调整成本投递请求。",
    "Filter regions by residency and first-token deadline before using local reservations and interruption-adjusted marginal cost.",
  ],
  summary: [
    "异地算力空闲不代表请求可以迁移。路由需同时检查许可区域、广域网往返、重试代价和剩余容量。",
    "Spare remote capacity alone does not make a request movable. Check allowed regions, WAN round trips, retry costs and remaining slots.",
  ],
  diagram: `\`\`\`text
home A  reserved left? -> serve locally
   | allowed regions -> deadline check -> available pool
   +-----------------> min(cost / (1 - spot risk))
\`\`\``,
  paragraphs: [
    [
      "白天一个区域队列很长，另一个时区的设备却闲着，把一部分流量转过去可以缓解拥堵。不过请求中可能包含只能在指定区域处理的材料，跨区还要多走一次广域网往返。便宜的竞价实例如果经常被回收，平均完成时间和实际支出都会上升。路由器不能把所有设备只按标价排好就直接发送，它首先要确定哪些区域允许接这份数据、能在用户时限内完成，并且确实有可用槽位。",
      "A daytime queue may be long while another time zone has idle accelerators. Sending some traffic there can help, but a request may contain material restricted to specific regions. Crossing regions adds a WAN round trip. Frequent interruptions on a cheap spot instance can also increase expected service time and expense. Sorting advertised prices alone is insufficient. Establish which regions may process this request, could meet its deadline and have an available slot.",
    ],
    [
      "把一次路由看成两张名单。第一张由请求携带的数据驻留白名单决定，不能为了省钱自行扩大。第二张来自各区域的队列、往返时延和服务时间。若每次执行独立地以概率 p 失败，完整成功需要的预期尝试次数是一除以一减 p。本模型把服务时长与按需费用都乘这个系数，网络往返和队列只计一次。两张名单取交集以后才谈成本；概率为一的区域永远无法交付。",
      "Think of two eligibility lists. The request supplies an allowed-region list that price cannot widen. The second list comes from queues, round trips and service times. With independent failure probability p per attempt, expected attempts to success are one divided by one minus p. This model applies that multiplier to service and on-demand cost, with one WAN round trip and a single queue wait. Only compare costs after intersecting the lists. A region with probability one cannot deliver.",
    ],
    [
      "东区请求考虑西区，往返六十毫秒、排队三毫秒、一次服务十二毫秒、抢占概率百分之二十。期望服务十五毫秒，合计七十八。在九十毫秒期限下时间允许，但白名单若只写东区，西区仍被排除。若本地还有已付费预留槽，优先使用，当前请求的新增账面支出为零。预留耗尽后，西区单次报价两美元会折成期望两点五美元。只有它仍有可分配额度才可以和本地按需价比较。",
      "For an eastern request consider a western region with 60 ms round trip, 3 ms queueing, 12 ms per attempt and 20 percent interruption probability. Expected service is 15 ms and total time is 78. This fits a 90 ms deadline, but a request restricted to the east still cannot move. Use a prepaid local reserved slot first when available, at zero marginal charge for this request. Once exhausted, the west's two-dollar attempt price becomes 2.50 expected dollars. It can compete with local on-demand service only while quota remains.",
    ],
    [
      "依次送入两份条件完全相同的请求，先预测本地只剩一个预留槽时它们是否会走同一条路。再把某份请求的期限刚好卡在预计完成时间上，核对等号是否允许。所有合规候选都满时应记为拒绝，而不是静默送往价格最低的禁区。比较政策效果要把已接收数、被拒数以及新增支出一起记录，否则只看均价可能把大量丢弃昂贵请求误解为真实节省。",
      "Send two identical requests when just one local reservation remains and predict whether their routes differ. Set a deadline exactly at predicted completion and check that equality is admissible. When all compliant candidates are full, record a rejection instead of silently dispatching to an ineligible cheap region. Report accepted requests, rejections and marginal spend together. An average price alone can make dropping expensive work look like a real savings.",
    ],
    [
      "可用区域是驻留许可与延迟预算的交集，任何一侧缺失都不能入选。",
      "A region must satisfy both the residency policy and latency budget to be eligible.",
    ],
    [
      "按请求顺序消费槽位并记录拒绝，重试概率影响时间和费用两本账。",
      "Consume slots in request order and retain rejections. Interruption risk affects time as well as cost.",
    ],
  ],
  terms: [
    [
      "reserved-vs-ondemand-pool",
      ["预留与按需资源池", "Reserved versus on-demand pools"],
      ["预付容量和逐次付费容量具有不同边际成本及可用配额。", "Prepaid and metered pools have different marginal charges and remaining quotas."],
      [
        "持月票的固定车位用完后，再停车要按次从公共停车场买票。",
        "A prepaid parking allocation covers a fixed number of spaces before overflow cars buy metered tickets.",
      ],
    ],
    [
      "wan-rtt-budget",
      ["广域网往返预算", "WAN round-trip budget"],
      ["跨区域请求在首词期限中必须预留的网络往返时间。", "Network round-trip time that consumes part of a cross-region first-token deadline."],
      [
        "异地送修即使车间立刻开工，来回快递仍要占去交付期限。",
        "A remote repair shop may start immediately but return shipping still consumes part of the deadline.",
      ],
    ],
    [
      "data-residency-constraint",
      ["数据驻留约束", "Data residency constraint"],
      [
        "依据请求所属策略限定可处理或保存其内容的地理区域。",
        "A per-request policy limits the geographic regions allowed to process or store its content.",
      ],
      [
        "借出的馆藏只能送许可名单内的修复室，空闲的外地工坊也不能随意接件。",
        "A museum can send an item only to conservation rooms listed on its loan permit, regardless of spare space elsewhere.",
      ],
    ],
  ],
  activity: {
    title: ["找出不可溢流的请求", "Identify a request that must stay local"],
    prompt: [
      "西区可在 70 ms 内完成且还有空位，期限 100 ms。请求只允许在东区处理，东区配额已用完，应如何处理？",
      "The west has spare slots and could finish in 70 ms against a 100 ms deadline. The request allows processing only in the east, whose quota is exhausted. What should the dispatcher record?",
    ],
    quiz: {
      correctOptionId: "reject",
      options: [
        {
          id: "west",
          label: {
            zh: "发送到便宜的西区",
            en: "Send to the cheaper west",
          },
        },
        {
          id: "reject",
          label: {
            zh: "拒绝此次准入",
            en: "Reject this admission",
          },
        },
        {
          id: "ignore",
          label: {
            zh: "忽略配额并记为成功",
            en: "Ignore quota and mark success",
          },
        },
      ],
    },
    hints: [
      ["先在地图上划出数据获准进入的范围。", "Mark the region boundary permitted by the request policy."],
      ["充裕的时间预算只能让满足许可的候选继续比较。", "A generous deadline matters only for regions already permitted."],
      [
        "通过时间筛选的外区仍不能替代名单内没有余量的设备。",
        "An out-of-policy region passing the timing check cannot replace a full eligible pool.",
      ],
      [
        "合法且可用的集合已经为空，应在结果表中保留本次未接收的记录。",
        "The eligible available set is empty, so keep an explicit non-admission in the result ledger.",
      ],
    ],
  },
  code: {
    key: "y04-geo-federation-router-v1",
    dataSource: "simulated",
    title: ["实现跨区准入与边际成本路由", "Implement geo admission and marginal-cost routing"],
    prompt: [
      "请求含 home、allowed、limit。区域含 id、按来源索引的 rtt、queue、service、spot、reserved、ondemand 和 cost。返回可行区域编号列表（字典序）；批量入口逐请求返回 [区域,池名,期望费用]，拒绝为 ['', 'reject', 0]。时限采用 RTT+排队+service/(1−spot)。",
      "Requests carry home, allowed and limit. Regions carry id, rtt keyed by origin, queue, service, spot, reserved, ondemand and cost. Return eligible IDs alphabetically. For dispatch return [region,pool,expected charge] per request or ['', 'reject', 0]. Apply RTT + queue + service/(1−spot) to the limit.",
    ],
    hints: [
      [
        "先把价格一列遮住，只根据许可和截止时间缩小候选集。",
        "Cover the price column first and narrow the candidate set using permissions and the deadline.",
      ],
      ["抢占概率等于一时没有有限的预期完成时间。", "An interruption probability of one has no finite expected completion time."],
      [
        "预留槽只优先惠及本地区，按需池按成功一次的期望费用和区域名稳定排序。",
        "Give local reservations first priority. Sort metered alternatives by expected cost of success and then region ID.",
      ],
      [
        `# 检查资格后再扣额度
if home in eligible and reserved[home] > 0:
    use_reserved(home)
else:
    choose_lowest_expected_cost(eligible_with_quota)`,
        `# Debit capacity only after eligibility checks
if home in eligible and reserved[home] > 0:
    use_reserved(home)
else:
    choose_lowest_expected_cost(eligible_with_quota)`,
      ],
    ],
    steps: [
      {
        signature: "eligible_spillover_regions(request, regions, max_ttft_ms)",
        input: [
          "每个候选含向请求来源的 RTT、排队时长、执行时长与单次抢占概率。",
          "Each candidate supplies RTT from the request origin, queue delay, service duration and per-attempt interruption probability.",
        ],
        edge: [
          "时间刚好等于上限可接受，未获许可或一定失败的地区直接排除。",
          "Equality at the deadline is acceptable. Exclude forbidden regions and guaranteed interruptions.",
        ],
        guide: [
          "先验驻留，再用排队和往返加上重试调整的服务期望检查期限。",
          "Filter by residency before summing queue, RTT and retry-adjusted service for the deadline.",
        ],
        implementation: `allowed = []
for r in regions:
    if r["id"] not in request["allowed"] or r["spot"] >= 1:
        continue
    delay = r["rtt"][request["home"]] + r["queue"] + r["service"] / (1 - r["spot"])
    if delay <= max_ttft_ms:
        allowed.append(r["id"])
return sorted(allowed)`,
      },
      {
        signature: "dispatch_diurnal_federated_traffic(requests, regions)",
        input: [
          "请求已按抵达顺序给出，两种配额都是本次时段可消费的整数槽位。",
          "Requests arrive in list order. Both quota types count integer slots consumable in this time window.",
        ],
        edge: [
          "不能改变调用方的原配额；所有可行按需池满时保留一次拒绝结果。",
          "Preserve the caller's quotas. If all eligible metered pools are full, retain an explicit rejection.",
        ],
        guide: [
          "每个决策使用当前余量，先扣本地预留，再比较各可用按需区域的成功期望成本。",
          "Recheck remaining quotas per decision, debit local reservation first, then compare expected success costs across metered pools.",
        ],
        implementation: `pools = {r["id"]: dict(r) for r in regions}
out = []
for req in requests:
    allowed = eligible_spillover_regions(req, regions, req["limit"])
    home = req["home"]
    if home in allowed and pools[home]["reserved"] > 0:
        pools[home]["reserved"] -= 1
        out.append([home, "reserved", 0])
        continue
    choices = [(pools[r]["cost"] / (1 - pools[r]["spot"]), r) for r in allowed if pools[r]["ondemand"] > 0]
    if choices:
        cost, region = min(choices)
        pools[region]["ondemand"] -= 1
        out.append([region, "ondemand", cost])
    else:
        out.append(["", "reject", 0])
return out`,
      },
    ],
  },
})

export const lessonsY = [y01, y02, y03, y04]
