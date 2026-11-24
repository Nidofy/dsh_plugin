import { axesR, reliabilityDefault, reliability, completedReliability, type ReliabilitySettings } from '../sim-stage-r.ts'
import { label } from '../model-explorer.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {cards:label("设备数", "Devices"),
  mtbf:label("单卡无故障小时", "Device MTBF hours"),
  restart:label("重启秒数", "Restart seconds"),
  hot:label("热备接管", "Hot standby"),
  size:label("快照 GB", "Snapshot GB"),
  bandwidth:label("存储 GB/s", "Storage GB/s"),
  mode:label("写盘方式", "Checkpoint mode"),
  minutes:label("间隔分钟", "Interval minutes")}
export function ReliabilityGoodputExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<ReliabilitySettings>(reliabilityDefault)
  const r=reliability(input)
  return <ModelExplorer {...props} axes={axesR} names={names} options={{sync:label("同步", "Synchronous"),
  async:label("内存暂存后异步", "Stage then flush")}} title={label("检查点与有效训练时间", "Checkpoint interval and useful training")}
    input={input} select={select} observations={observations} complete={completedReliability(observations)}
    presets={[{label:label("暂停写盘", "Blocking write"),value:{...reliabilityDefault,mode:'sync'}},
      {label:label("暂存转储", "Staged flush"),value:{...reliabilityDefault,mode:'async'}},
      {label:label("大集群热备", "Large cluster with standby"),value:{...reliabilityDefault,cards:16384,hot:1}}]}
    ledger={[[label("集群平均故障间隔", "Cluster MTBF"),r.mtbfSec/3600,"h"],
      [label("停训时长", "Training pause"),r.pause,"s"],
      [label("理论最优周期", "Optimal interval"),r.optimal/60,"min"],
      [label("所选周期有效率", "Useful work at selected interval"),r.atSelected,"%"]]}>
    <Plot locale={locale} xLabel={t('周期（分钟）','Interval (minutes)')} yLabel="%" series={[{name:label('有效产出','Useful work'),points:r.curve},{name:label('最优周期','Optimal interval'),points:[[r.optimal/60,r.atOptimal]]}]}/>
  </ModelExplorer>
}
