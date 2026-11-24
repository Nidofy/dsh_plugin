import {label} from '../model-explorer.ts'
import {cascadeAxes,cascadeDefault,cascadeTrace,completedCascade,type CascadeSettings} from '../sim-stage-z.ts'
import {ModelExplorer,Plot} from './ModelExplorer.tsx'
import {useObservations,type ExplorerProps} from './ExplorerPanel.tsx'
const names={policy:label('重试与熔断','Retry and breaker'),burst:label('峰期每拍请求','Peak arrivals per tick'),
  slots:label('连接池容量','Connection pool size'),slowdown:label('降频期服务拍数','Throttled service cycles'),deadline:label('首词期限','First-token deadline')}
export function CascadeFaultExplorer(props:ExplorerProps) {
  const {input,select,observations}=useObservations<CascadeSettings>(cascadeDefault),r=cascadeTrace(input),loc=props.locale
  const queue=label('排队请求','Waiting attempts'),inUse=label('执行中','In service')
  return <ModelExplorer {...props} axes={cascadeAxes} names={names} options={{immediate:label('立即重试','Immediate retry'),guarded:label('退避与熔断','Backoff and breaker')}}
    title={label('三级服务的故障传播与恢复','Fault propagation and recovery across three services')} input={input} select={select}
    observations={observations} complete={completedCascade(observations)} presets={[
      {label:label('过载后立即重试','Retry immediately under overload'),value:cascadeDefault},
      {label:label('控制重试并熔断','Bound retries and shed load'),value:{...cascadeDefault,policy:'guarded'}},
      {label:label('缩小连接池','Constrain the pool'),value:{...cascadeDefault,slots:8}}]}
    ledger={[[label('原始请求数','Original requests'),r.requests,''],[label('追加尝试数','Retry attempts'),r.retries,''],
      [label('尝试放大倍数','Attempt amplification'),r.amplification,'×'],[label('连接占用峰值','Peak occupied slots'),r.peak,''],
      [label('熔断次数','Breaker trips'),r.trips,''],[label('期限内完成比例','Completed by original deadline'),r.goodPct,'%']]}>
    <Plot locale={loc} xLabel={label('时钟拍','Clock tick')[loc]} yLabel={label('请求数','Attempts')[loc]}
      series={[{name:queue,points:r.points.map(p=>[p.tick,p.queued])},{name:inUse,points:r.points.map(p=>[p.tick,p.busy])},
        {name:label('熔断期间的连接上限','Connection limit while breaker is open'),points:r.points.map(p=>[p.tick,p.open*input.slots])}]}/>
  </ModelExplorer>
}
