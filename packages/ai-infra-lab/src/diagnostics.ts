import type { BilingualText, Catalog, Evidence, HelpLevel, Lesson } from './types.ts'

export type Mastery = 'incomplete' | 'assisted' | 'independent'
export const masteryLabels: Record<Mastery,BilingualText> = {
  incomplete:{zh:'未完成',en:'Incomplete'}, assisted:{zh:'辅助通过',en:'Assisted pass'},
  independent:{zh:'独立实证掌握',en:'Independent verified mastery'},
}
const domains: {stage:Lesson['stage'];name:BilingualText}[] = [
  {stage:'A',name:{zh:'数值与硬件基础',en:'Numerics and hardware'}},
  {stage:'B',name:{zh:'加速器访存',en:'Accelerator memory'}},
  {stage:'C',name:{zh:'训练显存账本',en:'Training memory'}},
  {stage:'F',name:{zh:'编译与图优化',en:'Compilation and graphs'}},
  {stage:'I',name:{zh:'低比特量化',en:'Low-bit quantization'}},
  {stage:'D',name:{zh:'分布式通信',en:'Distributed communication'}},
  {stage:'G',name:{zh:'前沿模型系统',en:'Modern model systems'}},
  {stage:'K',name:{zh:'后训练与混合并行',en:'Post-training and hybrid parallelism'}},
  {stage:'E',name:{zh:'推理服务调度',en:'Inference and scheduling'}},
  {stage:'J',name:{zh:'投机与分离式推理',en:'Speculative and disaggregated serving'}},
  {stage:'L',name:{zh:'数据与网络拓扑',en:'Data and interconnect topology'}},
  {stage:'N',name:{zh:'长上下文与混合注意力',en:'Long context and hybrid attention'}},
  {stage:'O',name:{zh:'多模态视觉语言系统',en:'Vision-language systems'}},
  {stage:'P',name:{zh:'底层内核与流水编排',en:'Kernel layout and pipelining'}},
  {stage:'Q',name:{zh:'多租户与智能体服务',en:'Multi-tenant and agent serving'}},
  {stage:'R',name:{zh:'集群容错与确定性计算',en:'Reliability and deterministic computation'}},
  {stage:'H',name:{zh:'线上故障排查',en:'Incident response'}},
]
export function passLevel(help:HelpLevel):Mastery {
  if(help==='answer'||help==='code') return 'assisted'
  return ['none','concept','steps','formula'].includes(help)?'independent':'incomplete'
}
export function verifiedLevel(ev:Evidence):Mastery {
  if(ev.result!=='passed'||ev.source!=='program'||!['implementation','simulation','estimate','quiz'].includes(ev.kind)) return 'incomplete'
  return passLevel(ev.help)
}
export function domainMastery(catalog:Catalog, evidence:Evidence[]) {
  const perExercise=new Map<string,Mastery>()
  for(const ev of evidence) {
    const level=verifiedLevel(ev)
    if(level==='independent'||(level==='assisted'&&perExercise.get(ev.exerciseId)!=='independent')) perExercise.set(ev.exerciseId,level)
  }
  return domains.map(({stage,name})=>{
    const levels={incomplete:0,assisted:0,independent:0}
    const lessons=catalog.lessons.filter(l=>l.stage===stage||(stage==='H'&&(l.stage==='M'||l.stage==='S'))).map(l=>{
      // Where implementation exists, a concept quiz alone cannot verify the repair or numerical result.
      const labs=l.exercises.filter(e=>e.kind==='code')
      const states=(labs.length?labs:l.exercises).map(e=>perExercise.get(e.id))
      const level:Mastery=states.includes('independent')?'independent':states.includes('assisted')?'assisted':'incomplete'
      levels[level]++
      return {id:l.id,level}
    })
    return {stage,name,lessons,total:lessons.length,...levels}
  })
}

const b=(zh:string,en:string):BilingualText=>({zh,en})
const legacyQuestions=[
  {lesson:'A01',q:b('四个 FP32 标量需要多少字节？','How many bytes store four FP32 scalars?'),choices:[b('4 字节','4 bytes'),b('16 字节','16 bytes'),b('32 字节','32 bytes')],key:1,why:b('每个 FP32 数占四字节，四个数共十六字节。','Each FP32 uses four bytes, so four need sixteen.')},
  {lesson:'A04',q:b('访存受限时，固定流量和算子，哪项提高 Roofline 上限？','For a memory-bound kernel with fixed traffic, what raises its roofline?'),choices:[b('更高内存带宽','Higher memory bandwidth'),b('更多参数','More parameters'),b('更深的调用栈','A deeper call stack')],key:0,why:b('斜坡上的可达算力等于算术强度乘带宽。','On the slope, attainable compute is intensity times bandwidth.')},
  {lesson:'B01',q:b('相邻线程各读一个元素时，哪种布局通常占用更少的内存事务？','Adjacent lanes each read one element. Which layout usually needs fewer transactions?'),choices:[b('每次相距一页','One page per lane'),b('随机跨行','Random rows'),b('连续且对齐','Contiguous and aligned')],key:2,why:b('落在同一对齐区域内的读取可以合并。','Reads inside one aligned region can coalesce.')},
  {lesson:'C02',q:b('激活重算主要用什么换显存？','What does activation checkpointing trade for memory?'),choices:[b('丢弃部分梯度','Dropped gradients'),b('额外前向计算','Extra forward computation'),b('更大词表','A larger vocabulary')],key:1,why:b('反向时重新计算部分中间值即可少保留激活。','Recomputing intermediates during backward saves stored activations.')},
  {lesson:'D02',q:b('本地样本数为零时如何参加全局样本计数归约？','How should an empty shard participate in a global count reduction?'),choices:[b('发送零并参加归约','Contribute zero and participate'),b('直接退出进程','Exit the process'),b('把零改成一','Replace zero with one')],key:0,why:b('集合通信要求每个 rank 按相同次序会合。','Every rank must enter collectives in the same order.')},
  {lesson:'E02',q:b('两个请求共享的 KV 页何时可以复用？','When can a KV page shared by two requests be reused?'),choices:[b('第一个请求结束','When the first request finishes'),b('一次解码后','After one decode'),b('最后一个引用释放后','After the last reference is released')],key:2,why:b('只要有一个引用，页内历史仍是活数据。','One remaining reference keeps the history live.')},
  {lesson:'F02',q:b('将连续逐元素算子融合后，通常省下哪项成本？','Which cost can fusion of consecutive elementwise operations remove?'),choices:[b('所有乘法','Every multiplication'),b('中间张量往返显存','Intermediate memory round trips'),b('输入的全部字节','All input bytes')],key:1,why:b('中间结果可以留在寄存器中交给下一步。','A register can carry intermediate values to the next operation.')},
  {lesson:'G02',q:b('专家容量固定时，极端热点路由首先导致什么？','With fixed expert capacity, what happens under severely skewed routing?'),choices:[b('热点专家溢出','Hot experts overflow'),b('每卡流量必相等','Every device gets equal traffic'),b('缓存精度变高','Cache precision increases')],key:0,why:b('热点超过槽位时会丢弃分派，其他专家仍可能空闲。','Dispatches exceeding hot slots drop even when other experts are idle.')},
]
const incidentQuestion={lesson:'H01',q:b('出现非有限梯度时，哪一个操作保护主权重？','Which action protects master weights after a nonfinite gradient?'),choices:[b('写入本次梯度','Apply this gradient'),b('跳过更新并降低比例','Skip the update and lower the scale'),b('清空全部权重','Erase all weights')],key:1,why:b('非有限值一旦写入优化器，就会影响后续有限的步骤。','A nonfinite optimizer update contaminates later finite steps.')}
const twelveQuestions=[legacyQuestions[0]!,incidentQuestion,...legacyQuestions.slice(2),
  {lesson:'I03',q:b('每组一个比例，缩小组宽会如何影响每个权重的元数据？','With one scale per group, what does a smaller group do to metadata per weight?'),choices:[b('增加','Increase it'),b('消失','Remove it'),b('保持不变','Leave it fixed')],key:0,why:b('同一比例的成本由更少的权重分摊。','Fewer weights share the same scale overhead.')},
  {lesson:'J01',q:b('拒绝草稿时应从哪个分布重采样？','Which distribution supplies a replacement after draft rejection?'),choices:[b('原草稿','The draft'),b('均匀分布','Uniform'),b('归一化正残差','Normalized positive residual')],key:2,why:b('拒绝质量补给目标相对草稿欠采的部分。','Rejected mass supplies outcomes underrepresented by the draft.')},
  {lesson:'K01',q:b('两个文档装在同一行，还需添加哪项因果约束？','What extra condition is needed when packing two documents into one causal row?'),choices:[b('文档编号相同','Matching document IDs'),b('长度完全相同','Identical lengths'),b('共用首词','A shared first token')],key:0,why:b('相邻文档的训练样本相互独立。','Neighboring documents remain independent training samples.')},
  {lesson:'L03',q:b('环中相邻 rank 交错分布在机架间，哪条链路最易争用？','Alternating racks between adjacent ring ranks most heavily contends which link?'),choices:[b('处理器寄存器','CPU registers'),b('交换机上行','Switch uplinks'),b('本地页表','Local page tables')],key:1,why:b('每次跨架邻跳均需通过核心交换层。','Each cross-rack hop traverses the spine.')},
]
export const placementQuestions=[...twelveQuestions,
  {lesson:'N02',q:b("窗口已满，再写一个词时哪个物理量维持固定？","Which quantity stays fixed when a full rolling window receives a token?"),choices:[b("槽位数","Slot count"),b("绝对词位置","Absolute token position"),b("累计写入量","Cumulative writes")],key:0,why:b("取模在同一片空间内选择下一个槽。","Modulo indexing reuses existing slots.")},
  {lesson:'O03',q:b("两个副本分别有 1 和 9 个目标词，合并梯度时分母是多少？","Two replicas have one and nine target tokens. Which denominator belongs in the gradient mean?"),choices:[b("两个副本","Two replicas"),b("十个目标词","Ten targets"),b("九个图块","Nine tiles")],key:1,why:b("每个有效词应获得相同权重。","Every valid target must receive equal weight.")},
  {lesson:'P02',q:b("缓冲槽中的异步读入刚发出，下一次计算应等待什么？","A copy into a slot has just issued. What must the consumer wait for?"),choices:[b("下一个请求","The next request"),b("整个批次结束","The entire batch"),b("本块传输完成","Completion of this tile")],key:2,why:b("依赖在数据就绪时解除。","The dependency clears once this tile is ready.")},
  {lesson:'R03',q:b("清单引用的最后一个分片还在写，应何时公开该步？","One checkpoint shard is still being written. When should this step become visible?"),choices:[b("创建空目录后","When the directory is created"),b("全部分片核验后","After verifying every shard"),b("更新学习率后","After updating the learning rate")],key:1,why:b("读取者依赖最终清单观察一致快照。","Readers rely on the published manifest for a consistent snapshot.")}
]
export function placementDraft(saved:number[]){
  if(saved.length===8)return [saved[0]!,-1,...saved.slice(2),...Array<number>(8).fill(-1)]
  if(saved.length===12)return [...saved,-1,-1,-1,-1]
  return saved.length===placementQuestions.length?[...saved]:Array<number>(placementQuestions.length).fill(-1)
}
export function assessPlacement(answers: unknown) {
  const questions=Array.isArray(answers)&&answers.length===8?legacyQuestions:Array.isArray(answers)&&answers.length===12?twelveQuestions:placementQuestions
  if(!Array.isArray(answers)||answers.length!==questions.length||!answers.every((v,i)=>Number.isInteger(v)&&v>=0&&v<questions[i]!.choices.length))
    throw Error('请逐题选择一个答案 / Choose one answer for each question')
  const missed=questions.filter((q,i)=>q.key!==answers[i])
  return {total:questions.length,score:questions.length-missed.length,lesson:missed[0]?.lesson??'G03'}
}
