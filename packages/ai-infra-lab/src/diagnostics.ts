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
  {stage:'D',name:{zh:'分布式通信',en:'Distributed communication'}},
  {stage:'G',name:{zh:'前沿模型系统',en:'Modern model systems'}},
  {stage:'E',name:{zh:'推理服务调度',en:'Inference and scheduling'}},
  {stage:'H',name:{zh:'线上故障排障',en:'Incident response'}},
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
    const lessons=catalog.lessons.filter(l=>l.stage===stage).map(l=>{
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
export const placementQuestions=[
  {lesson:'A01',q:b('四个 FP32 标量需要多少字节？','How many bytes store four FP32 scalars?'),choices:[b('4 字节','4 bytes'),b('16 字节','16 bytes'),b('32 字节','32 bytes')],key:1,why:b('每个 FP32 数占四字节，四个数共十六字节。','Each FP32 uses four bytes, so four need sixteen.')},
  {lesson:'A04',q:b('访存受限时，固定流量和算子，哪项提高 Roofline 上限？','For a memory-bound kernel with fixed traffic, what raises its roofline?'),choices:[b('更高内存带宽','Higher memory bandwidth'),b('更多参数','More parameters'),b('更深的调用栈','A deeper call stack')],key:0,why:b('斜坡上的可达算力等于算术强度乘带宽。','On the slope, attainable compute is intensity times bandwidth.')},
  {lesson:'B01',q:b('相邻线程各读一个元素时，哪种布局通常占用更少的内存事务？','Adjacent lanes each read one element. Which layout usually needs fewer transactions?'),choices:[b('每次相距一页','One page per lane'),b('随机跨行','Random rows'),b('连续且对齐','Contiguous and aligned')],key:2,why:b('落在同一对齐区域内的读取可以合并。','Reads inside one aligned region can coalesce.')},
  {lesson:'C02',q:b('激活重算主要用什么换显存？','What does activation checkpointing trade for memory?'),choices:[b('丢弃部分梯度','Dropped gradients'),b('额外前向计算','Extra forward computation'),b('更大词表','A larger vocabulary')],key:1,why:b('反向时重新计算部分中间值即可少保留激活。','Recomputing intermediates during backward saves stored activations.')},
  {lesson:'D02',q:b('本地样本数为零时如何参加全局样本计数归约？','How should an empty shard participate in a global count reduction?'),choices:[b('发送零并参加归约','Contribute zero and participate'),b('直接退出进程','Exit the process'),b('把零改成一','Replace zero with one')],key:0,why:b('集合通信要求每个 rank 按相同次序会合。','Every rank must enter collectives in the same order.')},
  {lesson:'E02',q:b('两个请求共享的 KV 页何时可以复用？','When can a KV page shared by two requests be reused?'),choices:[b('第一个请求结束','When the first request finishes'),b('一次解码后','After one decode'),b('最后一个引用释放后','After the last reference is released')],key:2,why:b('只要有一个引用，页内历史仍是活数据。','One remaining reference keeps the history live.')},
  {lesson:'F02',q:b('将连续逐元素算子融合后，通常省下哪项成本？','Which cost can fusion of consecutive elementwise operations remove?'),choices:[b('所有乘法','Every multiplication'),b('中间张量往返显存','Intermediate memory round trips'),b('输入的全部字节','All input bytes')],key:1,why:b('中间结果可以留在寄存器中交给下一步。','A register can carry intermediate values to the next operation.')},
  {lesson:'G02',q:b('专家容量固定时，极端热点路由首先导致什么？','With fixed expert capacity, what happens under severely skewed routing?'),choices:[b('热点专家溢出','Hot experts overflow'),b('每卡流量必相等','Every device gets equal traffic'),b('缓存精度变高','Cache precision increases')],key:0,why:b('热点超过槽位时会丢弃分派，其他专家仍可能空闲。','Dispatches exceeding hot slots drop even when other experts are idle.')},
]
export function assessPlacement(answers: unknown) {
  if(!Array.isArray(answers)||answers.length!==placementQuestions.length||!answers.every((v,i)=>Number.isInteger(v)&&v>=0&&v<placementQuestions[i]!.choices.length))
    throw Error('请为八道题各选一项 / Choose one option for each of the eight questions')
  const missed=placementQuestions.filter((q,i)=>q.key!==answers[i])
  return {score:placementQuestions.length-missed.length,lesson:missed[0]?.lesson??'G03'}
}
