import type { BilingualText, Catalog, Evidence, HelpLevel, Lesson } from './types.ts'

export type Mastery = 'incomplete' | 'assisted' | 'independent'
export const masteryLabels: Record<Mastery, BilingualText> = {
  incomplete: { zh: '未完成', en: 'Incomplete' },
  assisted: { zh: '辅助通过', en: 'Assisted pass' },
  independent: { zh: '独立实证掌握', en: 'Independent verified mastery' },
}

export type PillarId =
  | 'numerics-hw'
  | 'compile-kernel'
  | 'quant-sparse'
  | 'dist-overlap'
  | 'serving-safety'
  | 'context-media'
  | 'retrieval-rl'
  | 'storage-ops'

export interface PillarMeta {
  id: PillarId
  name: BilingualText
  short: BilingualText
}

export const pillars: readonly PillarMeta[] = [
  { id: 'numerics-hw', name: { zh: '数值与硬件', en: 'Numerics & Hardware' }, short: { zh: '数值硬件', en: 'Numerics' } },
  { id: 'compile-kernel', name: { zh: '编译与内核', en: 'Compilers & Kernels' }, short: { zh: '编译内核', en: 'Kernels' } },
  { id: 'quant-sparse', name: { zh: '量化与压缩', en: 'Quantization & Sparsity' }, short: { zh: '量化稀疏', en: 'Quant' } },
  { id: 'dist-overlap', name: { zh: '分布式与重叠', en: 'Distributed & Overlap' }, short: { zh: '分布重叠', en: 'Dist' } },
  { id: 'serving-safety', name: { zh: '推理服务与护栏', en: 'Serving & Guardrails' }, short: { zh: '推理护栏', en: 'Serving' } },
  { id: 'context-media', name: { zh: '长上下文与媒体', en: 'Context & Media' }, short: { zh: '长文媒体', en: 'Media' } },
  { id: 'retrieval-rl', name: { zh: '检索与强化学习', en: 'Retrieval & RL' }, short: { zh: '检索强化', en: 'RL & RAG' } },
  { id: 'storage-ops', name: { zh: '存储容错与成本', en: 'Storage, Ops & Cost' }, short: { zh: '存储运维', en: 'Storage' } },
] as const

const domains: { stage: Lesson['stage']; pillar: PillarId; name: BilingualText }[] = [
  { stage: 'A', pillar: 'numerics-hw', name: { zh: '数值与硬件基础', en: 'Numerics and hardware' } },
  { stage: 'B', pillar: 'numerics-hw', name: { zh: '加速器访存', en: 'Accelerator memory' } },
  { stage: 'C', pillar: 'numerics-hw', name: { zh: '训练显存账本', en: 'Training memory' } },
  { stage: 'F', pillar: 'compile-kernel', name: { zh: '编译与图优化', en: 'Compilation and graphs' } },
  { stage: 'I', pillar: 'quant-sparse', name: { zh: '低比特量化', en: 'Low-bit quantization' } },
  { stage: 'D', pillar: 'dist-overlap', name: { zh: '分布式通信', en: 'Distributed communication' } },
  { stage: 'G', pillar: 'dist-overlap', name: { zh: '前沿模型系统', en: 'Modern model systems' } },
  { stage: 'K', pillar: 'retrieval-rl', name: { zh: '后训练与混合并行', en: 'Post-training and hybrid parallelism' } },
  { stage: 'E', pillar: 'serving-safety', name: { zh: '推理服务调度', en: 'Inference and scheduling' } },
  { stage: 'J', pillar: 'serving-safety', name: { zh: '投机与分离式推理', en: 'Speculative and disaggregated serving' } },
  { stage: 'L', pillar: 'dist-overlap', name: { zh: '数据与网络拓扑', en: 'Data and interconnect topology' } },
  { stage: 'N', pillar: 'context-media', name: { zh: '长上下文与混合注意力', en: 'Long context and hybrid attention' } },
  { stage: 'O', pillar: 'context-media', name: { zh: '多模态视觉语言系统', en: 'Vision-language systems' } },
  { stage: 'P', pillar: 'compile-kernel', name: { zh: '底层内核与流水编排', en: 'Kernel layout and pipelining' } },
  { stage: 'Q', pillar: 'serving-safety', name: { zh: '多租户与智能体服务', en: 'Multi-tenant and agent serving' } },
  { stage: 'R', pillar: 'storage-ops', name: { zh: '集群容错与确定性计算', en: 'Reliability and deterministic computation' } },
  { stage: 'T', pillar: 'compile-kernel', name: { zh: '编译后端与寄存器', en: 'Compiler backends and registers' } },
  { stage: 'U', pillar: 'quant-sparse', name: { zh: '稀疏与旋转量化', en: 'Sparsity and rotation quantization' } },
  { stage: 'V', pillar: 'dist-overlap', name: { zh: '计算通信重叠', en: 'Compute and communication overlap' } },
  { stage: 'W', pillar: 'retrieval-rl', name: { zh: '向量检索与重排', en: 'Vector retrieval and reranking' } },
  { stage: 'Y', pillar: 'storage-ops', name: { zh: '集群能效与成本', en: 'Cluster energy and cost' } },
  { stage: 'AA', pillar: 'serving-safety', name: { zh: '推理链与测试时算力', en: 'Test-time compute and reasoning' } },
  { stage: 'AB', pillar: 'retrieval-rl', name: { zh: '大规模 RLVR 训练', en: 'Large-scale RLVR training' } },
  { stage: 'AC', pillar: 'context-media', name: { zh: '扩散与视频生成系统', en: 'Diffusion and video systems' } },
  { stage: 'AD', pillar: 'storage-ops', name: { zh: '训练存储与异步检查点', en: 'Training storage and checkpoints' } },
  { stage: 'AE', pillar: 'serving-safety', name: { zh: '推理安全与语法护栏', en: 'Serving safety and guardrails' } },
  { stage: 'H', pillar: 'storage-ops', name: { zh: '线上故障与综合工程', en: 'Incidents and full-stack engineering' } },
]

export function domainStage(stage: Lesson['stage']) {
  return ['M', 'S', 'Z', 'AF'].includes(stage) ? 'H' : stage
}

export function passLevel(help: HelpLevel): Mastery {
  if (help === 'answer' || help === 'code') return 'assisted'
  return ['none', 'concept', 'steps', 'formula'].includes(help) ? 'independent' : 'incomplete'
}

export function verifiedLevel(ev: Evidence): Mastery {
  if (ev.result !== 'passed' || ev.source !== 'program' || !['implementation', 'simulation', 'estimate', 'quiz'].includes(ev.kind)) return 'incomplete'
  return passLevel(ev.help)
}

export function domainMastery(catalog: Catalog, evidence: Evidence[]) {
  const perExercise = new Map<string, Mastery>()
  for (const ev of evidence) {
    const level = verifiedLevel(ev)
    if (level === 'independent' || (level === 'assisted' && perExercise.get(ev.exerciseId) !== 'independent')) {
      perExercise.set(ev.exerciseId, level)
    }
  }
  return domains.map(({ stage, pillar, name }) => {
    const levels = { incomplete: 0, assisted: 0, independent: 0 }
    const lessons = catalog.lessons.filter(l => domainStage(l.stage) === stage).map(l => {
      // Where implementation exists, a concept quiz alone cannot verify the repair or numerical result.
      const labs = l.exercises.filter(e => e.kind === 'code')
      const states = (labs.length ? labs : l.exercises).map(e => perExercise.get(e.id))
      const level: Mastery = states.includes('independent') ? 'independent' : states.includes('assisted') ? 'assisted' : 'incomplete'
      levels[level]++
      return { id: l.id, level }
    })
    const nextLessonId = lessons.find(l => l.level !== 'independent')?.id ?? lessons[0]?.id ?? 'A00'
    return { stage, pillar, name, lessons, nextLessonId, total: lessons.length, ...levels }
  })
}

export function pillarMastery(catalog: Catalog, evidence: Evidence[]) {
  const rows = domainMastery(catalog, evidence)
  return pillars.map(p => {
    const matching = rows.filter(r => r.pillar === p.id)
    const totals = matching.reduce(
      (acc, r) => ({
        total: acc.total + r.total,
        incomplete: acc.incomplete + r.incomplete,
        assisted: acc.assisted + r.assisted,
        independent: acc.independent + r.independent,
      }),
      { total: 0, incomplete: 0, assisted: 0, independent: 0 },
    )
    return { ...p, domains: matching, ...totals }
  })
}

const b = (zh: string, en: string): BilingualText => ({ zh, en })
const legacyQuestions = [
  { lesson: 'A01', q: b('四个 FP32 标量需要多少字节？', 'How many bytes store four FP32 scalars?'), choices: [b('4 字节', '4 bytes'), b('16 字节', '16 bytes'), b('32 字节', '32 bytes')], key: 1, why: b('每个 FP32 数占四字节，四个数共十六字节。', 'Each FP32 uses four bytes, so four need sixteen.') },
  { lesson: 'A04', q: b('访存受限时，固定流量和算子，哪项提高 Roofline 上限？', 'For a memory-bound kernel with fixed traffic, what raises its roofline?'), choices: [b('更高内存带宽', 'Higher memory bandwidth'), b('更多参数', 'More parameters'), b('更深的调用栈', 'A deeper call stack')], key: 0, why: b('斜坡上的可达算力等于算术强度乘带宽。', 'On the slope, attainable compute is intensity times bandwidth.') },
  { lesson: 'B01', q: b('相邻线程各读一个元素时，哪种布局通常占用更少的内存事务？', 'Adjacent lanes each read one element. Which layout usually needs fewer transactions?'), choices: [b('每次相距一页', 'One page per lane'), b('随机跨行', 'Random rows'), b('连续且对齐', 'Contiguous and aligned')], key: 2, why: b('落在同一对齐区域内的读取可以合并。', 'Reads inside one aligned region can coalesce.') },
  { lesson: 'C02', q: b('激活重算主要用什么换显存？', 'What does activation checkpointing trade for memory?'), choices: [b('丢弃部分梯度', 'Dropped gradients'), b('额外前向计算', 'Extra forward computation'), b('更大词表', 'A larger vocabulary')], key: 1, why: b('反向时重新计算部分中间值即可少保留激活。', 'Recomputing intermediates during backward saves stored activations.') },
  { lesson: 'D02', q: b('本地样本数为零时如何参加全局样本计数归约？', 'How should an empty shard participate in a global count reduction?'), choices: [b('发送零并参加归约', 'Contribute zero and participate'), b('直接退出进程', 'Exit the process'), b('把零改成一', 'Replace zero with one')], key: 0, why: b('集合通信要求每个 rank 按相同次序会合。', 'Every rank must enter collectives in the same order.') },
  { lesson: 'E02', q: b('两个请求共享的 KV 页何时可以复用？', 'When can a KV page shared by two requests be reused?'), choices: [b('第一个请求结束', 'When the first request finishes'), b('一次解码后', 'After one decode'), b('最后一个引用释放后', 'After the last reference is released')], key: 2, why: b('只要有一个引用，页内历史仍是活数据。', 'One remaining reference keeps the history live.') },
  { lesson: 'F02', q: b('将连续逐元素算子融合后，通常省下哪项成本？', 'Which cost can fusion of consecutive elementwise operations remove?'), choices: [b('所有乘法', 'Every multiplication'), b('中间张量往返显存', 'Intermediate memory round trips'), b('输入的全部字节', 'All input bytes')], key: 1, why: b('中间结果可以留在寄存器中交给下一步。', 'A register can carry intermediate values to the next operation.') },
  { lesson: 'G02', q: b('专家容量固定时，极端热点路由首先导致什么？', 'With fixed expert capacity, what happens under severely skewed routing?'), choices: [b('热点专家溢出', 'Hot experts overflow'), b('每卡流量必相等', 'Every device gets equal traffic'), b('缓存精度变高', 'Cache precision increases')], key: 0, why: b('热点超过槽位时会丢弃分派，其他专家仍可能空闲。', 'Dispatches exceeding hot slots drop even when other experts are idle.') },
]
const incidentQuestion = { lesson: 'H01', q: b('出现非有限梯度时，哪一个操作保护主权重？', 'Which action protects master weights after a nonfinite gradient?'), choices: [b('写入本次梯度', 'Apply this gradient'), b('跳过更新并降低比例', 'Skip the update and lower the scale'), b('清空全部权重', 'Erase all weights')], key: 1, why: b('非有限值一旦写入优化器，就会影响后续有限的步骤。', 'A nonfinite optimizer update contaminates later finite steps.') }
const twelveQuestions = [legacyQuestions[0]!, incidentQuestion, ...legacyQuestions.slice(2),
  { lesson: 'I03', q: b('每组一个比例，缩小组宽会如何影响每个权重的元数据？', 'With one scale per group, what does a smaller group do to metadata per weight?'), choices: [b('增加', 'Increase it'), b('消失', 'Remove it'), b('保持不变', 'Leave it fixed')], key: 0, why: b('同一比例的成本由更少的权重分摊。', 'Fewer weights share the same scale overhead.') },
  { lesson: 'J01', q: b('拒绝草稿时应从哪个分布重采样？', 'Which distribution supplies a replacement after draft rejection?'), choices: [b('原草稿', 'The draft'), b('均匀分布', 'Uniform'), b('归一化正残差', 'Normalized positive residual')], key: 2, why: b('拒绝质量补给目标相对草稿欠采的部分。', 'Rejected mass supplies outcomes underrepresented by the draft.') },
  { lesson: 'K01', q: b('两个文档装在同一行，还需添加哪项因果约束？', 'What extra condition is needed when packing two documents into one causal row?'), choices: [b('文档编号相同', 'Matching document IDs'), b('长度完全相同', 'Identical lengths'), b('共用首词', 'A shared first token')], key: 0, why: b('相邻文档的训练样本相互独立。', 'Neighboring documents remain independent training samples.') },
  { lesson: 'L03', q: b('环中相邻 rank 交错分布在机架间，哪条链路最易争用？', 'Alternating racks between adjacent ring ranks most heavily contends which link?'), choices: [b('处理器寄存器', 'CPU registers'), b('交换机上行', 'Switch uplinks'), b('本地页表', 'Local page tables')], key: 1, why: b('每次跨架邻跳均需通过核心交换层。', 'Each cross-rack hop traverses the spine.') },
]
const sixteenQuestions = [...twelveQuestions,
  { lesson: 'N02', q: b('窗口已满，再写一个词时哪个物理量维持固定？', 'Which quantity stays fixed when a full rolling window receives a token?'), choices: [b('槽位数', 'Slot count'), b('绝对词位置', 'Absolute token position'), b('累计写入量', 'Cumulative writes')], key: 0, why: b('取模在同一片空间内选择下一个槽。', 'Modulo indexing reuses existing slots.') },
  { lesson: 'O03', q: b('两个副本分别有 1 和 9 个目标词，合并梯度时分母是多少？', 'Two replicas have one and nine target tokens. Which denominator belongs in the gradient mean?'), choices: [b('两个副本', 'Two replicas'), b('十个目标词', 'Ten targets'), b('九个图块', 'Nine tiles')], key: 1, why: b('每个有效词应获得相同权重。', 'Every valid target must receive equal weight.') },
  { lesson: 'P02', q: b('缓冲槽中的异步读入刚发出，下一次计算应等待什么？', 'A copy into a slot has just issued. What must the consumer wait for?'), choices: [b('下一个请求', 'The next request'), b('整个批次结束', 'The entire batch'), b('本块传输完成', 'Completion of this tile')], key: 2, why: b('依赖在数据就绪时解除。', 'The dependency clears once this tile is ready.') },
  { lesson: 'R03', q: b('清单引用的最后一个分片还在写，应何时公开该步？', 'One checkpoint shard is still being written. When should this step become visible?'), choices: [b('创建空目录后', 'When the directory is created'), b('全部分片核验后', 'After verifying every shard'), b('更新学习率后', 'After updating the learning rate')], key: 1, why: b('读取者依赖最终清单观察一致快照。', 'Readers rely on the published manifest for a consistent snapshot.') },
]
const twentyQuestions = [...sixteenQuestions,
  { lesson: 'T03', q: b('八个寄存器全部活跃，第九个值也须保留。哪个地址空间会多出读写？', 'Eight registers are live and a ninth value must survive. Where can the extra traffic appear?'), choices: [b('指令缓存', 'Instruction cache'), b('线程局部溢出槽', 'Thread-local spill slot'), b('常量池', 'Constant pool')], key: 1, why: b('溢出的值先写入局部槽，再在使用处读回。', 'A spilled value is stored to a slot and reloaded before use.') },
  { lesson: 'U01', q: b('一组四个权重保留两个，只存数值还缺哪项信息？', 'Two of four weights survive pruning. What must travel with their values?'), choices: [b('组内位置', 'Positions within the group'), b('训练步数', 'Training step'), b('下一层的偏置', 'Bias of the next layer')], key: 0, why: b('乘法需要匹配这两个位置上的输入分量。', 'The multiply must select the two matching input components.') },
  { lesson: 'V02', q: b('环中的下一块矩阵刚发起异步接收，何时可读？', 'The next matrix shard has a pending ring receive. When is it safe to read?'), choices: [b('发送方分配内存后', 'After sender allocation'), b('本地计数加一后', 'After incrementing the local counter'), b('接收句柄完成后', 'After the receive handle completes')], key: 2, why: b('完成句柄保证接收缓冲内已有本轮数据。', 'Completion makes this round’s data available in the receive buffer.') },
  { lesson: 'W02', q: b('倒排索引从探测一个桶改为四个，哪项消耗会随额外候选增加？', 'An IVF search expands from one bucket to four. Which cost grows with the extra candidates?'), choices: [b('每条向量的维度', 'Vector dimension'), b('候选距离计算次数', 'Candidate distance evaluations'), b('原库的文档数', 'Size of the document collection')], key: 1, why: b('新增桶内向量也需接受距离比较，向量维度保持固定。', 'Candidates in the extra buckets require distance comparisons at the same dimension.') },
]
export const placementQuestions = [...twentyQuestions,
  { lesson: 'AA02', q: b('两条推理分支共享前缀页，其中一条被 PRM 剪枝时，其引用计数为 2 的共享页应如何处理？', 'Two reasoning branches share a prefix KV page with refcount 2. When one branch is pruned, what happens to that page?'), choices: [b('立即释放入空闲池', 'Free to the page pool immediately'), b('引用计数减一并保留只读', 'Decrement refcount to 1 and keep resident'), b('复制到新物理页', 'Copy to a fresh physical page')], key: 1, why: b('仅当引用计数降为零时才归还物理页，另一条存活分支仍在读取该前缀。', 'A physical page returns to the pool only when its refcount reaches zero; the surviving branch still reads it.') },
  { lesson: 'AB02', q: b('FSDP 训练向共置推理引擎做权重重装时，为何按 Bucket 分桶做 all-gather？', 'During FSDP-to-rollout weight refit, why gather parameters in bounded buckets?'), choices: [b('限制峰值临时缓冲同时避免小包高频启动', 'Bound transient buffer peak while amortizing launch overhead'), b('跳过优化器状态更新', 'Skip optimizer updates'), b('把权重降到 FP4 精度', 'Downcast weights to FP4')], key: 0, why: b('整网一次性聚集易超出显存峰值，逐参数收集则放大启动与通信开销。', 'Gathering the full model at once spikes transient memory, while per-tensor collectives multiply launch overhead.') },
  { lesson: 'AD03', q: b('三级异步检查点写入时，若上一轮 NVMe 落盘尚未完成，下一步到达保存点应如何动作？', 'In 3-tier async checkpointing, if the prior NVMe flush is still busy at the next save step, what must happen?'), choices: [b('直接覆盖主机内存缓冲', 'Overwrite the pinned host buffer anyway'), b('触发背压门控等待前次落盘完成或跳过', 'Apply backpressure until the prior flush clears'), b('丢弃全部模型参数', 'Drop all model parameters')], key: 1, why: b('无背压直接覆写会把不同步数的张量混在同一快照中造成撕裂损坏。', 'Overwriting active host buffers without backpressure mixes parameter versions and corrupts the checkpoint.') },
  { lesson: 'AE01', q: b('在结构化 JSON 约束解码中，FSM 位掩码应在采样流水线的哪个位置生效？', 'In FSM-constrained JSON decoding, where in the sampling pipeline must the bitmask be applied?'), choices: [b('在算子融合前改写权重矩阵', 'Rewrite weight matrices before fusion'), b('在 Softmax 与采样之前将非法 token logit 置负无穷', 'Mask disallowed token logits to -inf before softmax and sampling'), b('仅在整段文本输出完毕后正则替换', 'Regex-replace only after full sequence generation')], key: 1, why: b('仅在采样前把非法词元的 logit 置为 -inf，才能保证逐词转移始终处于合法语法状态。', 'Zeroing invalid token probabilities via -inf logits before softmax guarantees every sampled token stays in a valid FSM state.') },
]

export function placementDraft(saved: number[]) {
  const known = [8, 12, 16, 20, placementQuestions.length].includes(saved.length)
  const prefix = !known ? [] : saved.length === 8 ? [saved[0]!, -1, ...saved.slice(2)] : saved
  return [...prefix, ...Array<number>(placementQuestions.length - prefix.length).fill(-1)]
}

export function assessPlacement(answers: unknown) {
  const versions: Record<number, typeof legacyQuestions> = {
    8: legacyQuestions,
    12: twelveQuestions,
    16: sixteenQuestions,
    20: twentyQuestions,
    24: placementQuestions,
  }
  const questions = Array.isArray(answers) ? versions[answers.length] ?? placementQuestions : placementQuestions
  if (!Array.isArray(answers) || answers.length !== questions.length || !answers.every((v, i) => Number.isInteger(v) && v >= 0 && v < questions[i]!.choices.length)) {
    throw Error('请逐题选择一个答案 / Choose one answer for each question')
  }
  const missed = questions.filter((q, i) => q.key !== answers[i])
  return { total: questions.length, score: questions.length - missed.length, lesson: missed[0]?.lesson ?? 'G03' }
}
