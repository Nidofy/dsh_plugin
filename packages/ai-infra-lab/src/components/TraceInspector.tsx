import {useMemo,useState} from 'react'
import {chromeTrace,traceCategories,traceSpans,type TraceCategory} from '../trace-viewer.ts'
import type {Locale,RunRecord} from '../types.ts'
import {downloadText} from './download.ts'
const names={compute:{zh:'计算',en:'Compute'},communication:{zh:'通信',en:'Communication'},memory:{zh:'访存',en:'Memory'},idle:{zh:'空闲气泡',en:'Idle bubble'}}
export function TraceInspector({run,locale}:{run:RunRecord;locale:Locale}){
  const spans=useMemo(()=>traceSpans(run.events),[run.events])
  const [enabled,setEnabled]=useState<readonly TraceCategory[]>(traceCategories),[zoom,setZoom]=useState(1),[track,setTrack]=useState('')
  const t=(zh:string,en:string)=>({zh,en})[locale]
  if(!spans.length)return null
  const allTracks=[...new Set(spans.map(s=>s.track))],tracks=allTracks.filter(v=>!track||v===track)
  const end=Math.max(.001,...spans.map(s=>s.end)), shown=spans.filter(s=>tracks.includes(s.track)&&enabled.includes(s.category))
  return <details className="ail-card ail-trace"><summary>{t('多轨时间线剖析','Multi-track trace inspector')}</summary>
    <div className="ail-controls"><label>{t('轨道','Track')} <select value={track} onChange={e=>setTrack(e.target.value)}><option value="">{t('全部','All')}</option>{allTracks.map(s=><option key={s}>{s}</option>)}</select></label>
    {traceCategories.map(k=><label key={k}><input type="checkbox" checked={enabled.includes(k)} onChange={()=>setEnabled(enabled.includes(k)?enabled.filter(v=>v!==k):[...enabled,k])}/>{names[k][locale]}</label>)}
    {[1,2,4].map(n=><button className="ail-btn ail-btn-xs" key={n} aria-pressed={zoom===n} onClick={()=>setZoom(n)}>{n}×</button>)}</div>
    <div className="ail-trace-scroll" tabIndex={0}><svg role="img" aria-label={t('时长与暴露通信','Duration and exposed communication')} style={{width:zoom*100+'%'}} viewBox={'0 0 700 '+(tracks.length*28+27)}>
      {tracks.map((s,i)=><text key={s} x="2" y={22+i*28}>{s.split(' / ').at(-1)}<title>{s}</title></text>)}
      {shown.map((s,i)=><rect key={i} x={38+643*s.start/end} y={8+tracks.indexOf(s.track)*28} width={Math.max(1,643*(s.end-s.start)/end)} height="16" className={'ail-trace-'+s.category} stroke={s.exposed>0?'currentColor':'none'} strokeDasharray={s.category==='idle'?'3 2':undefined}>
        <title>{`${s.track} · ${s.op} · ${s.start.toFixed(3)}–${s.end.toFixed(3)} ms · ${((s.end-s.start)/end*100).toFixed(1)}% · ${t('暴露','Exposed')} ${s.exposed.toFixed(3)} ms`}</title></rect>)}
      <text x="38" y={tracks.length*28+18}>0 ms</text><text x="680" textAnchor="end" y={tracks.length*28+18}>{end.toFixed(2)} ms</text></svg></div>
    <p>{t('各采样窗口从本窗口首个事件计时。描边标出未被已记录计算覆盖的通信和轨道间隙。','Each capture starts at its first event. Outlines mark communication outside recorded compute and gaps on a track.')}</p>
    <button className="ail-btn" onClick={()=>downloadText('trace-'+run.id+'.json',JSON.stringify(chromeTrace(shown)), 'application/json')}>{t('导出所选轨迹','Export selected Chrome Trace')}</button></details>
}
