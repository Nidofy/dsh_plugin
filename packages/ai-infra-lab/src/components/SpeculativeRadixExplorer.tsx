import {axesJ, serving, specDefault, completedSpec, type SpecSettings} from '../sim-stage-j.ts'
import {label} from '../model-explorer.ts'
import {useObservations, type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer, Plot} from './ModelExplorer.tsx'
const names = {
  gamma: label("草稿步数","Draft length"),
  acceptance: label("平均接受率","Mean acceptance"),
  draftCost: label("草稿相对耗时","Relative draft cost"),
  batch: label("并发数","Batch size"),
  prefill: label("预填充实例","Prefill instances"),
  decode: label("解码实例","Decode instances"),
  length: label("上下文词元数","Context tokens"),
  kv: label("缓存架构","KV architecture"),
  rdma: label("互联 GB/s","RDMA GB/s"),
}
export function SpeculativeRadixExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<SpecSettings>(specDefault)
  const r=serving(input)

  return <ModelExplorer {...props} axes={axesJ} names={names} input={input} select={select} observations={observations}
    title={label("投机解码与跨机交付","Speculative decoding and KV handoff")} complete={completedSpec(observations)}
    presets={[
      {label:label("单请求","Single request"),value:{...specDefault}},
      {label:label("高并发","Heavy batch"),value:{...specDefault,batch:128}},
      {label:label("长文低秩缓存","Long latent cache"),value:{...specDefault,length:32768,kv:'MLA'}},
    ]} ledger={[
      [label("每轮词元","Tokens per round"),r.tokens,""],
      [label("净加速","End-to-end speedup"),r.speed,"×"],
      [label("每次交付","KV per handoff"),r.kvBytes,"B"],
      [label("传输延迟","Transfer latency"),r.transferMs,"ms"],
      [label("分离首词延迟","Split TTFT"),r.splitTtft,"ms"],
      [label("混部首词延迟","Colocated TTFT"),r.colocatedTtft,"ms"],
      [label("分离词间隔","Split TPOT"),r.splitTpot,"ms"],
      [label("混部词间隔","Colocated TPOT"),r.colocatedTpot,"ms"],
    ]}><Plot locale={locale} xLabel="γ" yLabel={t('词元 / 倍率','Tokens / speedup')} series={[{name:label('期望词元','Expected tokens'),points:r.curve.map(p=>[p.gamma,p.tokens])},{name:label('净加速','Net speedup'),points:r.curve.map(p=>[p.gamma,p.speed])}]}/><label>{t('RDMA 链路占用','RDMA link utilization')} <progress max={1} value={Math.min(r.saturation,1)}/> {(r.saturation*100).toFixed(1)}%</label></ModelExplorer>
}
