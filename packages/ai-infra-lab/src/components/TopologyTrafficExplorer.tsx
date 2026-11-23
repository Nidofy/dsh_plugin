import {axesL, topology, topologyDefault, completedTopology, type TopologySettings} from '../sim-stage-l.ts'
import {label} from '../model-explorer.ts'
import {useObservations, type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer, Plot} from './ModelExplorer.tsx'
const names = {
  racks: label("机架数","Racks"),
  placement: label("进程放置","Rank placement"),
  oversub: label("收敛比","Oversubscription"),
  rail: label("并行网轨","Parallel rails"),
  mib: label("消息 MiB","Message MiB"),
  fabric: label("机间 GB/s","Fabric GB/s"),
  intra: label("机内 GB/s","Local GB/s"),
}
export function TopologyTrafficExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<TopologySettings>(topologyDefault)
  const r=topology(input)

  return <ModelExplorer {...props} axes={axesL} names={names} input={input} select={select} observations={observations}
    title={label("胖树路由与流量","Fat-tree routing and traffic")} complete={completedTopology(observations)} options={{interleaved:label('交错','Interleaved'),local:label('邻近','Local')}}
    presets={[
      {label:label("交错机架","Interleaved racks"),value:{...topologyDefault}},
      {label:label("拓扑感知","Topology-aware"),value:{...topologyDefault,placement:'local'}},
      {label:label("多轨分层","Multi-rail hierarchy"),value:{...topologyDefault,placement:'local',rail:4}},
    ]} ledger={[
      [label("机内邻跳","Node-local hops"),r.local,""],
      [label("同架邻跳","In-rack hops"),r.leaf,""],
      [label("跨核心邻跳","Spine crossings"),r.spine,""],
      [label("上行争用系数","Uplink contention"),r.congestion,"×"],
      [label("平面环延迟","Flat ring latency"),r.flat,"µs"],
      [label("分层环延迟","Hierarchical ring latency"),r.hierarchical,"µs"],
      [label("双树延迟","Double tree latency"),r.tree,"µs"],
    ]}><svg role="img" aria-label={t('机架到核心的流量热度','Leaf-to-spine traffic intensity')} viewBox="0 0 460 106">{r.links.map((v,i)=>{const x=24+i*409/Math.max(1,r.links.length-1);return <g key={i}><line x1={x} y1="76" x2={230} y2="18" stroke="var(--ail-accent)" opacity={.3+.7*v/8} strokeWidth={1+v/2}/><circle cx={x} cy="78" r="5" fill="currentColor"/><text x={x} y="98" textAnchor="middle">{i+1}: {v}</text></g>})}<circle cx="230" cy="18" r="8" fill="currentColor"/></svg><Plot locale={locale} xLabel={t('消息 log₂(字节)','Message log₂(bytes)')} yLabel={t('延迟 log₂(微秒)','Latency log₂(µs)')} series={(['flat','hierarchical','tree'] as const).map((k,i)=>({name:[label('平面环','Flat ring'),label('分层环','Hierarchical ring'),label('双树','Double tree')][i]!,points:r.curve.map(p=>[Math.log2(p.m*2**20),Math.log2(p[k])])}))}/></ModelExplorer>
}
