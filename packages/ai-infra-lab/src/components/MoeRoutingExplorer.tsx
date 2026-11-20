import { useState } from 'react'
import { cacheLedger, completedRouting, routeTokens, routingExample, type RoutingInput } from '../sim-stage-g.ts'
import { Choice, ExplorerPanel, Presets, useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import type { Locale } from '../types.ts'

function CacheBars({length,budget,locale}:{length:number;budget:number;locale:Locale}) {
  const rows=cacheLedger(length,budget)
  return <div><p>{{zh:'32 层，32 个查询头，每头 128 维，BF16。下表按每词元字节、单请求 MiB、可容纳请求数列示。',en:'32 layers and 32 query heads of width 128, BF16. Rows give bytes per token, MiB per request and maximum concurrent requests.'}[locale]}</p>
    {rows.map(r=><div key={r.kind}><b>{r.kind}</b> <progress max={rows[0]!.perRequest} value={r.perRequest}/> {r.perToken} B · {r.perRequest/2**20} MiB · ×{r.concurrency}</div>)}</div>
}
export function KvArchitectureExplorer(props:ExplorerProps) {
  const {locale}=props
  const {input,select,observations}=useObservations({length:4096,budget:24})
  return <ExplorerPanel {...props} title={{zh:'不同注意力架构的缓存账本',en:'Cache ledger by attention architecture'}} observations={observations} complete={false}>
    <Presets locale={locale} value={input} onSelect={select} items={[
      {label:{zh:'短对话',en:'Short chat'},value:{length:4096,budget:24}},
      {label:{zh:'长文档',en:'Long document'},value:{length:32768,budget:24}},
      {label:{zh:'高容量设备',en:'Large memory'},value:{length:32768,budget:80}}]}/>
    <Choice label={{zh:'上下文词元数',en:'Context tokens'}[locale]} values={[1024,4096,32768,131072]} value={input.length} onChange={length=>select({...input,length})}/>
    <Choice label={{zh:'缓存预算 GiB',en:'Cache budget GiB'}[locale]} values={[8,24,80,141]} value={input.budget} onChange={budget=>select({...input,budget})}/>
    <CacheBars locale={locale} {...input}/></ExplorerPanel>
}
export function MoeRoutingExplorer(props:ExplorerProps) {
  const {locale}=props
  const {input,select,observations}=useObservations<RoutingInput>(routingExample)
  const [length,setLength]=useState(4096),r=routeTokens(input)
  const t=(zh:string,en:string)=>({zh,en})[locale]
  const largest=Math.max(r.cap,...r.demand)
  return <ExplorerPanel {...props} title={{zh:'专家路由与跨卡流量',en:'Expert routing and cross-card traffic'}}
    observations={observations} complete={completedRouting(observations)}>
    <Presets locale={locale} value={input} onSelect={select} items={[
      {label:{zh:'均匀输入',en:'Uniform'},value:routingExample},
      {label:{zh:'热点专家',en:'Hot experts'},value:{...routingExample,skew:3}},
      {label:{zh:'热点扩容',en:'More capacity'},value:{...routingExample,skew:3,capacity:2}}]}/>
    <div className="ail-controls">{([['experts',t('专家数','Experts'),[4,8,16]],['cards',t('设备数','Devices'),[2,4]],
      ['topK','Top-K',[1,2]],['tokens',t('词元数','Tokens'),[64,128,256]],['skew','Zipf',[0,1,3]],
      ['capacity',t('容量系数','Capacity factor'),[1,1.25,1.5,2]]] as const).map(([k,label,vals])=>
      <Choice<number> key={k} label={label} values={vals} value={input[k]} onChange={v=>select({...input,[k]:v})}/>)}</div>
    <svg role="img" aria-label={t('专家需求和实际接收量','Expert demand and admitted assignments')} width="100%" viewBox="0 0 500 130">
      {r.demand.map((v,i)=><g key={i}><rect x={15+i*470/input.experts} y={107-v/largest*94} height={v/largest*94} width={320/input.experts} fill="var(--ail-surface-2)" stroke="currentColor"/>
        <rect x={15+i*470/input.experts} y={107-r.kept[i]!/largest*94} height={r.kept[i]!/largest*94} width={320/input.experts} fill="var(--ail-accent)"/><text x={15+i*470/input.experts} y="124" fontSize="10" fill="currentColor">E{i}</text></g>)}
      <line x1="10" x2="490" y1={107-r.cap/largest*94} y2={107-r.cap/largest*94} stroke="#df614d" strokeDasharray="5 2"/></svg>
    <p>{t('虚线为容量，实心为接收，轮廓为原始需求。丢弃路由','Dashed line is capacity, solid is accepted, outline is demand. Dropped routes')} {(100*r.dropRate).toFixed(1)}% · {t('空槽','Padding waste')} {(100*r.padding).toFixed(1)}%</p>
    <table className="ail-table"><caption>{t('单程跨卡字节，行为发送方，列为接收方','One-way cross-card bytes, senders by row and receivers by column')}</caption><thead><tr><th>→</th>{r.matrix.map((_,i)=><th key={i}>R{i}</th>)}</tr></thead><tbody>{r.matrix.map((row,i)=><tr key={i}><th>R{i}</th>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table>
    <Choice<number> label={t('上下文词元数','Context tokens')} value={length} values={[4096,32768]} onChange={setLength}/><CacheBars locale={locale} length={length} budget={24}/>
  </ExplorerPanel>
}
