import { axesP, swizzleDefault, swizzlePipeline, completedSwizzle, type SwizzleSettings } from '../sim-stage-p.ts'
import { label } from '../model-explorer.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer } from './ModelExplorer.tsx'

const names = {tile:label("方块边长", "Tile width"),
  bits:label("混洗相位位数", "Phase bits"),
  stages:label("槽数", "Buffer slots"),
  tiles:label("输入块数", "Input tiles"),
  latency:label("拷贝周期", "Copy cycles"),
  compute:label("计算周期", "Compute cycles"),
  fused:label("尾声融合", "Fused epilogue")}
export function SwizzlePipelineExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<SwizzleSettings>(swizzleDefault)
  const r=swizzlePipeline(input)
  return <ModelExplorer {...props} axes={axesP} names={names} options={{}} title={label("银行映射与异步流水", "Bank layout and asynchronous pipeline")}
    input={input} select={select} observations={observations} complete={completedSwizzle(observations)}
    presets={[{label:label("常规行主序", "Row-major"),value:{...swizzleDefault,bits:0}},
      {label:label("异或混洗", "XOR swizzle"),value:{...swizzleDefault,bits:3}},
      {label:label("三级预取", "Three stages"),value:{...swizzleDefault,bits:3,stages:3}}]}
    ledger={[[label("写入冲突路数", "Write multiplicity"),r.row,"×"],
      [label("转置读取路数", "Transpose read multiplicity"),r.col,"×"],
      [label("流水总周期", "Elapsed cycles"),r.cycles,"cycles"],
      [label("计算占用", "Compute utilization"),r.util,"%"],
      [label("尾声节省流量", "Epilogue traffic saved"),r.saved,"B"]]}>
    <svg className="ail-bank-grid" role="img" aria-label={t('物理银行编号','Physical bank numbers')} viewBox={'0 0 '+input.tile*24+' '+input.tile*20}>{r.grid.flatMap((row,i)=>row.map((bank,j)=><g key={i+'-'+j}><rect x={j*24} y={i*20} width="23" height="19" fill="currentColor" opacity={.03+bank/160}/><text x={j*24+12} y={i*20+14} textAnchor="middle" fontSize="10">{bank}</text></g>))}</svg>
    <svg className="ail-copy-chart" role="img" aria-label={t('虚线为拷贝，实线为计算','Outlined copies and solid compute')} viewBox={'0 0 480 '+(r.timeline.length*12+8)}>{r.timeline.map((v,i)=><g key={i}><rect x={4+460*v.load/r.cycles} y={i*12+3} width={460*(v.ready-v.load)/r.cycles} height="8" fill="none" stroke="currentColor" strokeDasharray="2 1"/><rect x={4+460*v.start/r.cycles} y={i*12+3} width={460*(v.end-v.start)/r.cycles} height="8" fill="currentColor"><title>{t('计算块 ','Compute tile ')+i}</title></rect></g>)}</svg>
  </ModelExplorer>
}
