import {axesK, mesh, meshDefault, completedMesh, layouts, type MeshSettings} from '../sim-stage-k.ts'
import {label} from '../model-explorer.ts'
import {useObservations, type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer, Plot} from './ModelExplorer.tsx'
const names = {
  world: label("集群卡数","Device count"),
  local: label("单机卡数","Devices per node"),
  tp: label("张量并行 TP","Tensor parallelism"),
  pp: label("流水线级数 PP","Pipeline stages"),
  zero: label("ZeRO 阶段","ZeRO stage"),
  micro: label("微批数","Microbatches"),
  billions: label("参数量（十亿）","Parameters (billions)"),
  capacity: label("每卡容量 GiB","Capacity per GPU (GiB)"),
}
export function Parallelism4DExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<MeshSettings>(meshDefault)
  const r=mesh(input)
  const plans=layouts(input)
  const frontier=plans.filter(p=>!p.oom&&!plans.some(q=>!q.oom&&q.memory<=p.memory&&q.mfu>p.mfu))
  const choose=(next:MeshSettings)=>select(next.tp*next.pp<=next.world?next:{...next,pp:1,tp:Math.min(next.tp,next.world) as MeshSettings['tp']})
  return <ModelExplorer {...props} axes={axesK} names={names} input={input} select={choose} observations={observations}
    title={label("四维并行规划","Four-dimensional parallelism")} complete={completedMesh(observations)}
    presets={[
      {label:label("机内张量组","Node-local group"),value:{...meshDefault}},
      {label:label("跨机张量组","Cross-node group"),value:{...meshDefault,tp:16}},
      {label:label("分片优化器与梯度","Shard optimizer and gradients"),value:{...meshDefault,zero:2,micro:16}},
    ]} ledger={[
      [label("数据副本数","Data replicas"),r.dp,""],
      [label("每卡峰值","Per-device peak"),r.memory,"GiB"],
      [label("流水线气泡","Pipeline bubble"),r.bubble*100,"%"],
      [label("张量通信","Tensor communication"),r.tpMs,"ms"],
      [label("暴露的数据归约","Exposed data reduction"),r.exposed,"ms"],
      [label("训练步时","Training step"),r.stepMs,"ms"],
      [label("模型算力利用率","Model FLOPs utilization"),r.mfu,"%"],
    ]}><Plot locale={locale} dots xLabel={t('每卡峰值 GiB','Peak GiB per device')} yLabel="MFU %" series={[{name:label('可行分解','Feasible layouts'),points:plans.filter(p=>!p.oom).map(p=>[p.memory,p.mfu])},{name:label('帕累托前沿','Pareto frontier'),points:frontier.map(p=>[p.memory,p.mfu])},{name:label('容量不足','Over capacity'),points:plans.filter(p=>p.oom).map(p=>[p.memory,p.mfu])}]}/><p>{r.oom?t('当前配置超过单卡容量','Current layout exceeds per-device capacity'):t('当前配置满足容量预算','Current layout fits the memory budget')}</p></ModelExplorer>
}
