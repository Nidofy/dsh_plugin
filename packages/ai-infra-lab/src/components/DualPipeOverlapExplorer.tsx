import {label} from '../model-explorer.ts'
import {overlapAxes,overlapDefault,dualPipeLedger,completedOverlap,type OverlapSettings} from '../sim-stage-v.ts'
import {ModelExplorer} from './ModelExplorer.tsx'
import {useObservations,type ExplorerProps} from './ExplorerPanel.tsx'

const names = {schedule:label('流水协议','Schedule'),stages:label('物理阶段','Physical stages'),batches:label('微批数','Microbatches'),link:label('单跳拍数','Cycles per hop')}
export function DualPipeOverlapExplorer(props:ExplorerProps) {
  const {input,select,observations} = useObservations<OverlapSettings>(overlapDefault)
  const r = dualPipeLedger(input), loc = props.locale
  const spans = {F:1,B:.65,Bx:.65,Bw:.3}
  return <ModelExplorer {...props} axes={overlapAxes} names={names} options={{interleaved:label('交错 1F1B','Interleaved 1F1B')}}
    title={label('双向流水与通信空隙','Bidirectional pipelines and communication gaps')} input={input} select={select}
    observations={observations} complete={completedOverlap(observations)} presets={[
      {label:label('单向基线','Unidirectional baseline'),value:overlapDefault},
      {label:label('双向分拆反传','Split bidirectional backward'),value:{...overlapDefault,schedule:'DualPipe'}},
      {label:label('两个虚拟块','Two virtual chunks'),value:{...overlapDefault,schedule:'interleaved'}},
    ]} ledger={[[label('完成拍','Completion cycle'),r.elapsed,''],[label('空闲设备拍','Idle stage cycles'),r.bubbles,''],
      [label('单阶段激活峰值','Peak live activations on one stage'),r.peak,''],[label('通信暴露占全部设备拍','Exposed transfer / stage cycles'),r.exposedPct,'%']]}>
    <figure className="ail-model-plot"><svg role="img" aria-label={label('各阶段执行时序','Execution slots by pipeline stage')[loc]} viewBox={'0 0 520 '+(input.stages*22+6)}>
      {Array.from({length:input.stages},(_,i)=><text key={i} x="0" y={i*22+17}>{i}</text>)}
      {r.slots.map((e,i)=><rect key={i} x={20+490*e.start/r.elapsed} y={e.rank*22+4} height="16" width={490*(e.end-e.start)/r.elapsed}
        fill="currentColor" opacity={spans[e.op]} stroke="var(--ail-bg)" strokeWidth=".5"><title>{e.op+' · '+e.mb+' · '+e.start+'–'+e.end}</title></rect>)}
    </svg><figcaption>{label('行号为物理阶段。深色 F 为前向，中色 B/Bx 为反传，浅色 Bw 为权重梯度；空白处设备空闲。','Rows identify stages. Dark F is forward, medium B/Bx is backward, pale Bw is weight gradient. Blank slots are idle.')[loc]}</figcaption></figure>
  </ModelExplorer>
}
