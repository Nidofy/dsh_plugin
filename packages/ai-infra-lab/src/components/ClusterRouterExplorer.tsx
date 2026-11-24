import { axesQ, routerDefault, clusterRoute, completedRouter, type RouterSettings } from '../sim-stage-q.ts'
import { label } from '../model-explorer.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {policy:label("路由策略", "Routing policy"),
  replicas:label("实例数", "Replicas"),
  hot:label("热前缀比例 %", "Hot prefix %"),
  factor:label("负载上界倍率", "Load cap factor"),
  cap:label("缓存项数", "Cache entries"),
  arrival:label("到达间隔 ms", "Arrival interval ms"),
  ttft:label("首词目标 ms", "First token target ms"),
  tpot:label("词间目标 ms", "Token gap target ms")}
export function ClusterRouterExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<RouterSettings>(routerDefault)
  const r=clusterRoute(input)
  return <ModelExplorer {...props} axes={axesQ} names={names} options={{round:label("轮询", "Round robin"),
  least:label("最短队列", "Least queue"),
  sticky:label("前缀粘滞", "Sticky prefix"),
  bounded:label("有界亲和", "Bounded affinity")}} title={label("多实例前缀路由", "Multi-replica prefix routing")}
    input={input} select={select} observations={observations} complete={completedRouter(observations)}
    presets={[{label:label("固定前缀实例", "Sticky assignment"),value:{...routerDefault,policy:'sticky'}},
      {label:label("限制热点负载", "Bounded hotspot"),value:{...routerDefault,policy:'bounded'}},
      {label:label("流量均匀", "Cooler prefixes"),value:{...routerDefault,hot:25,policy:'round'}}]}
    ledger={[[label("完整前缀命中率", "Full-prefix hit rate"),r.hit,"%"],
      [label("活跃队列峰均比", "Peak-to-mean active queue"),r.skew,"×"],
      [label("超出准入上界的次数", "Admissions above the load bound"),r.capViolations,""],
      [label("首词延迟 P99", "P99 first token"),r.p99,"ms"],
      [label("双目标达标率", "Joint SLO goodput"),r.good,"%"]]}>
    <Plot locale={locale} xLabel={t('实例','Replica')} yLabel={t('请求数','Requests')} series={[{name:label('路由到达','Routed requests'),points:r.counts.map((v,i)=>[i,v])},{name:label('缓存命中','Cache hits'),points:r.hitsByRank.map((v,i)=>[i,v])}]}/>
  </ModelExplorer>
}
