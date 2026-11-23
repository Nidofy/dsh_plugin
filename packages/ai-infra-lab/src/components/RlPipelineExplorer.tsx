import {axesM, rlPipeline, pipelineDefault, type PipelineSettings} from '../sim-stage-m.ts'
import {label} from '../model-explorer.ts'
import {useObservations, type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer, Plot} from './ModelExplorer.tsx'
const names = {
  mode: label("部署方式","Deployment"),
  devices: label("设备数","Accelerators"),
  samples: label("每轮回答","Responses per round"),
  length: label("回答长度","Response length"),
  capacity: label("单卡 GiB","Device GiB"),
  loadGBps: label("卸载链路 GB/s","Offload GB/s"),
}
export function RlPipelineExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<PipelineSettings>(pipelineDefault)
  const r=rlPipeline(input)
  let cursor=0
  const water=r.stages.flatMap(s=>{const start=cursor;cursor+=s.compute+s.transfer;return [[start,s.memory],[cursor,s.memory]] as [number,number][]})
  return <ModelExplorer {...props} axes={axesM} names={names} input={input} select={select} observations={observations}
    title={label("后训练流水线水位","Post-training pipeline occupancy")} complete={false} options={{dedicated:label('独占','Dedicated'),colocated:label('同卡','Colocated')}}
    presets={[
      {label:label("角色独占","Dedicated roles"),value:{...pipelineDefault}},
      {label:label("同卡切换","Colocated switching"),value:{...pipelineDefault,mode:'colocated'}},
      {label:label("长回答","Long responses"),value:{...pipelineDefault,mode:'colocated',length:2048}},
    ]} ledger={[
      [label("单轮端到端","Single-round latency"),r.latency,"s"],
      [label("稳态轮间隔","Steady-state cadence"),r.cadence,"s"],
      [label("稳态吞吐","Steady-state throughput"),r.throughput,"tok/s"],
      [label("设备利用率","Device utilization"),r.utilization*100,"%"],
      [label("峰值容量需求","Peak requirement"),r.peak,"GiB"],
    ]}><Plot locale={locale} xLabel={t('轮内时间（秒）','Round time (seconds)')} yLabel={t('每卡显存 GiB','Device memory GiB')} series={[{name:label('显存水位','Memory watermark'),points:water},{name:label('容量','Capacity'),points:[[0,input.capacity],[r.latency,input.capacity]]}]}/><table className="ail-table"><tbody>{r.stages.map((s,i)=><tr key={i}><th>{[t('策略生成','Actor generation'),t('参考前向','Reference forward'),t('奖励评分','Reward scoring'),t('策略更新','Policy update')][i]}</th><td>{s.compute.toFixed(3)} s</td><td>{s.memory.toFixed(2)} GiB</td><td>{s.transfer.toFixed(2)} s {t('切换','switch')}</td></tr>)}</tbody></table></ModelExplorer>
}
