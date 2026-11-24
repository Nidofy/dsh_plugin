import { axesN, hybridDefault, hybridAttention, completedHybrid, type HybridSettings } from '../sim-stage-n.ts'
import { label } from '../model-explorer.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {layers:label("层数", "Layers"),
  every:label("全长层间隔", "Global layer interval"),
  local:label("局部机制", "Local mechanism"),
  window:label("窗口词元", "Window tokens"),
  topK:label("历史选块数", "Past blocks"),
  length:label("上下文长度", "Context length"),
  pcie:label("主机链路 GB/s", "Host link GB/s"),
  lookahead:label("预取提前层数", "Lookahead layers")}
export function HybridAttentionExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<HybridSettings>(hybridDefault)
  const r=hybridAttention(input)
  return <ModelExplorer {...props} axes={axesN} names={names} options={{window:label("滑窗", "Window"),
  linear:label("递归状态", "Linear state"),
  blocks:label("稀疏选块", "Sparse blocks")}} title={label("混合注意力容量", "Hybrid attention budget")}
    input={input} select={select} observations={observations} complete={completedHybrid(observations)}
    presets={[{label:label("逐层全长", "Every layer global"),value:{...hybridDefault,every:1}},
      {label:label("四层一全长", "One global in four"),value:{...hybridDefault,every:4}},
      {label:label("冷页换入", "Cold page handoff"),value:{...hybridDefault,local:'blocks',lookahead:0}}]}
    ledger={[[label("常驻状态", "Resident state"),r.resident/2**30,"GiB"],
      [label("单步读取", "Decode reads"),r.decodeBytes/2**30,"GiB"],
      [label("预填充", "Prefill"),r.prefillFlops/1e12,"TFLOP"],
      [label("暴露换入", "Exposed transfer"),r.stallMs,"ms"]]}>
    <Plot locale={locale} xLabel={t('上下文词元','Context tokens')} yLabel="GiB" series={[{name:label('当前结构','Selected schedule'),points:axesN.length.map(x=>[x,hybridAttention(input,x).resident/2**30])},{name:label('逐层全长','All global'),points:axesN.length.map(x=>[x,hybridAttention({...input,every:1},x).resident/2**30])}]}/>
  </ModelExplorer>
}
