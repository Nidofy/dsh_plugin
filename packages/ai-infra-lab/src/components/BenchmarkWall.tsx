import { useEffect,useMemo,useState } from 'react'
import { benchmarkReport,filterBenchmarks,type BenchmarkRow } from '../benchmark-wall.ts'
import { stageOf } from '../stage-id.ts'
import type { InfraLabApi,Locale } from '../types.ts'
import { DataSourceBadge } from './DataSourceBadge.tsx'
import { downloadText } from './download.ts'
import { tr } from './i18n.ts'

export function BenchmarkWall({api,locale,revision}:{api:Pick<InfraLabApi,'benchmarks'>;locale:Locale;revision:number}){
  const [rows,setRows]=useState<BenchmarkRow[]>([]),[error,setError]=useState('')
  const [stage,setStage]=useState(''),[source,setSource]=useState(''),[term,setTerm]=useState(''),[order,setOrder]=useState('time')
  const [peak,setPeak]=useState(32),[page,setPage]=useState(0)
  useEffect(()=>{let live=true;api.benchmarks().then(r=>{if(live){setRows(r);setError('')}},e=>{if(live)setError(String(e))});return()=>{live=false}},[api,revision])
  const filtered=useMemo(()=>filterBenchmarks(rows,stage,source,term,order),[rows,stage,source,term,order])
  const index=Math.min(page,Math.max(0,Math.ceil(filtered.length/25)-1))
  const curves=new Map<string,BenchmarkRow[]>()
  for(const r of filtered)if(r.sweep){const key=[r.sweep,r.step??'',r.name,r.unit].join('/');const series=curves.get(key)??[];series.push(r);curves.set(key,series)}
  return <section className="ail-card ail-benchmark"><h3>{tr(locale,'实测基准对标墙','Benchmark wall')}</h3>
    <div className="ail-controls">
      <label>{tr(locale,'阶段','Stage')} <select value={stage} onChange={e=>{setStage(e.target.value);setPage(0)}}><option value="">{tr(locale,'全部','All')}</option>{[...new Set(rows.map(r=>stageOf(r.exercise)))].sort().map(s=><option key={s}>{s}</option>)}</select></label>
      <label>{tr(locale,'来源','Source')} <select value={source} onChange={e=>{setSource(e.target.value);setPage(0)}}><option value="">{tr(locale,'全部','All')}</option><option value="cpu_measured">{tr(locale,'CPU 实测','CPU measured')}</option><option value="simulated">{tr(locale,'架构模拟','Architecture simulation')}</option><option value="formula">{tr(locale,'公式','Formula')}</option></select></label>
      <label>{tr(locale,'指标搜索','Metric search')} <input value={term} onChange={e=>{setTerm(e.target.value);setPage(0)}}/></label>
      <label>{tr(locale,'排序','Order')} <select value={order} onChange={e=>setOrder(e.target.value)}><option value="time">{tr(locale,'最近运行','Latest run')}</option><option value="name">{tr(locale,'指标名','Metric name')}</option><option value="value">{tr(locale,'数值降序','Largest value')}</option></select></label>
      <label>{tr(locale,'对标峰值带宽','Comparison peak')} (GB/s) <input type="number" min="0.1" value={peak} onChange={e=>setPeak(Number(e.target.value))}/></label>
      {(['csv','md'] as const).map(f=><button className="ail-btn" key={f} disabled={!filtered.length||!(peak>0)} onClick={()=>downloadText('ai-infra-benchmarks.'+f,benchmarkReport(filtered,peak,f),f==='csv'?'text/csv':'text/markdown')}>{tr(locale,'导出','Export')} {f==='md'?'Markdown':'CSV'}</button>)}
    </div>
    {error&&<p role="alert">{error}</p>}
    {filtered.length===0?<p>{tr(locale,'当前筛选下还没有已通过的容器指标。','No metrics from passed container runs match these filters.')}</p>:<>
      <div className="ail-benchmark-scroll"><table><thead><tr>{[tr(locale,'练习与来源','Exercise and source'),tr(locale,'指标','Metric'),tr(locale,'值','Value'),tr(locale,'带宽达成率','Peak bandwidth %'),tr(locale,'加速比','Speedup'),tr(locale,'结束时间与源码','Finished and source hash')].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{filtered.slice(index*25,index*25+25).map((r,i)=><tr key={r.runId+r.name+i}><td>{r.exercise}<DataSourceBadge kind={r.source} locale={locale}/></td><td>{r.name}{r.step&&<small>{r.step}</small>}{r.intensity!==undefined&&<small>{r.intensity.toPrecision(4)} FLOP/B</small>}</td><td>{r.value.toLocaleString(locale,{maximumSignificantDigits:6})} {r.unit}</td><td>{r.bandwidth!==undefined&&peak>0?(100*r.bandwidth/peak).toFixed(1)+'%':'—'}</td><td title={r.baseline}>{r.speedup?.toFixed(2)??'—'}</td><td>{r.at}<small>{r.hash}</small></td></tr>)}</tbody></table></div>
      <button className="ail-btn" disabled={!index} onClick={()=>setPage(index-1)}>{tr(locale,'上一页','Previous')}</button> {index+1} / {Math.ceil(filtered.length/25)} <button className="ail-btn" disabled={(index+1)*25>=filtered.length} onClick={()=>setPage(index+1)}>{tr(locale,'下一页','Next')}</button>
    </>}
    {!!curves.size&&<details><summary>{tr(locale,'扫描曲线','Sweep curves')}</summary>{[...curves].map(([id,points])=><p key={id}>{points[0]!.exercise} · {points[0]!.name} ({points[0]!.unit}) · {points[0]!.axis} → {points.sort((a,b)=>a.setting!-b.setting!).map(r=>r.setting+' → '+r.value.toPrecision(4)).join(' · ')}</p>)}</details>}
  </section>
}
