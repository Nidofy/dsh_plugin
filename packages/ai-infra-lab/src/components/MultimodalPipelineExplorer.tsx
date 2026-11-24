import { axesO, visionDefault, visionPipeline, completedVision, type VisionSettings } from '../sim-stage-o.ts'
import { label } from '../model-explorer.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {tiles:label("分块上限", "Tile cap"),
  merge:label("空间折叠", "Spatial merge"),
  hit:label("缓存命中 %", "Cache hit %"),
  ranks:label("副本数", "Replicas"),
  policy:label("样本分配", "Placement")}
export function MultimodalPipelineExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<VisionSettings>(visionDefault)
  const r=visionPipeline(input)
  return <ModelExplorer {...props} axes={axesO} names={names} options={{shuffled:label("打散分片", "Shuffled"),
  balanced:label("按成本均衡", "Cost balanced")}} title={label("视觉与语言流水线", "Vision and language pipeline")}
    input={input} select={select} observations={observations} complete={completedVision(observations)}
    presets={[{label:label("图文打散", "Mixed shuffle"),value:{...visionDefault,policy:'shuffled'}},
      {label:label("贪心均衡", "Cost balanced"),value:{...visionDefault,policy:'balanced'}},
      {label:label("原始图块", "Full patches"),value:{...visionDefault,merge:0}}]}
    ledger={[[label("视觉耗时合计", "Vision time"),r.vitMs,"ms"],
      [label("语言耗时合计", "Language time"),r.llmMs,"ms"],
      [label("最长序列", "Longest sequence"),r.maxSequence,"tok"],
      [label("同步空闲率", "Barrier idle fraction"),r.wait,"%"]]}>
    <Plot locale={locale} xLabel="Rank" yLabel="ms" series={[{name:label('编码与语言计算','Encoder and language work'),points:r.busy.map((v,i)=>[i,v])},{name:label('仅图像编码','Vision encoder'),points:r.vitByRank.map((v,i)=>[i,v])}]}/>
  </ModelExplorer>
}
