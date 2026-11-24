import { useEffect, useState } from 'react'
import { domainMastery } from '../diagnostics.ts'
import { drillCounts, errors, drillPool, type DrillStatus } from '../drill.ts'
import { trackOptions, validTrack, type TrackId } from '../tracks.ts'
import type { InfraLabApi, Locale, Overview } from '../types.ts'
import { tr } from './i18n.ts'

export function DrillView({api,overview,locale,onJump}:{api:InfraLabApi;overview:Overview;locale:Locale;onJump:(id:string)=>void}) {
  const [status,setStatus]=useState<DrillStatus>()
  const [message,setMessage]=useState(''), [busy,setBusy]=useState(false)
  const [count,setCount]=useState(8), [track,setTrack]=useState<TrackId>(overview.activeTrack??'all')
  const [domain,setDomain]=useState('all'), [seed,setSeed]=useState('')
  const [index,setIndex]=useState(0), [answer,setAnswer]=useState(''), [now,setNow]=useState(Date.now)
  const active=status?.active
  const current=active?.questions[index]
  const deadline=active?.attempt.deadline
  const available=drillPool(overview.catalog,overview.evidence,overview.fastTrackedLessons,{count,track,domain,seed:0}).length
  useEffect(()=>{
    let live=true
    api.drillStatus().then(result=>{if(live)setStatus(result)},e=>{if(live)setMessage(String(e))})
    return ()=>{live=false}
  },[api])
  useEffect(()=>{
    if(!deadline)return
    let live=true
    const tick=setInterval(()=>setNow(Date.now()),500)
    const expire=setTimeout(()=>api.drillStatus().then(r=>{if(live)setStatus(r)},e=>{if(live)setMessage(String(e))}),Math.max(0,deadline-Date.now())+25)
    return ()=>{live=false;clearInterval(tick);clearTimeout(expire)}
  },[api,deadline])
  useEffect(()=>{setAnswer(current?active?.attempt.answers[current.id]??'':'')},[current?.id,active?.attempt.id])
  async function act(action:()=>Promise<DrillStatus>,next=0) {
    setBusy(true);setMessage('')
    try{setStatus(await action());setIndex(next);setNow(Date.now())}catch(e){setMessage(String(e))}finally{setBusy(false)}
  }
  return <section className="ail-card ail-drill"><h3>{tr(locale,'实战自测','Timed Drill')}</h3>
    {!active&&<div className="ail-controls">
      <label>{tr(locale,'岗位路径','Career track')} <select value={track} onChange={e=>{if(validTrack(e.target.value))setTrack(e.target.value)}}>{trackOptions.map(t=><option key={t.id} value={t.id}>{t.name[locale]}</option>)}</select></label>
      <label>{tr(locale,'能力域','Domain')} <select value={domain} onChange={e=>setDomain(e.target.value)}><option value="all">{tr(locale,'全部','All')}</option>{domainMastery(overview.catalog,[]).map(d=><option key={d.stage} value={d.stage}>{d.name[locale]}</option>)}</select></label>
      <label>{tr(locale,'题数','Questions')} <select value={count} onChange={e=>setCount(Number(e.target.value))}>{drillCounts.map(n=><option key={n}>{n}</option>)}</select></label>
      <label>{tr(locale,'抽题种子（留空随机）','Seed (blank for random)')} <input type="number" min="0" max="4294967295" value={seed} onChange={e=>setSeed(e.target.value)}/></label>
      <p>{tr(locale,`已完成单元可抽取 ${available} 题。每题计入总时限 90 秒，题库不足时抽取全部可用题。`,`${available} eligible questions from completed units. Each drawn question adds 90 seconds. Smaller pools use every available question.`)}</p>
      <button className="ail-btn" disabled={!status||busy||!available} onClick={()=>void act(()=>api.beginDrill({count,seed:seed===''?crypto.getRandomValues(new Uint32Array(1))[0]!:Number(seed),track,domain}))}>{tr(locale,'开始闭卷自测','Start closed-book drill')}</button>
    </div>}
    {active&&current&&<form onSubmit={e=>{e.preventDefault();const last=index+1===active.questions.length;void act(()=>api.submitDrill(active.attempt.id,current.id,answer,last),last?0:index+1)}}>
      <p>{index+1} / {active.questions.length} · <time>{Math.max(0,Math.ceil((active.attempt.deadline-now)/1000))} s</time> · {current.lessonId}</p>
      <fieldset disabled={busy||now>=active.attempt.deadline}><legend>{current.prompt[locale]}</legend>
        {current.options?current.options.map(o=><label className="ail-drill-option" key={o.id}><input type="radio" name="drill-answer" checked={answer===o.id} onChange={()=>setAnswer(o.id)}/>{o.label[locale]}</label>):
          <label>{tr(locale,'数值与单位','Value and unit')} <input value={answer} maxLength={256} onChange={e=>setAnswer(e.target.value)} /></label>}
        <button className="ail-btn" type="submit">{index+1===active.questions.length?tr(locale,'交卷','Finish drill'):tr(locale,'保存并继续','Save and continue')}</button>
        {index+1<active.questions.length&&<button type="button" className="ail-btn" onClick={()=>void act(()=>api.submitDrill(active.attempt.id,current.id,answer,true))}>{tr(locale,'提前交卷','Submit early')}</button>}
      </fieldset></form>}
    {message&&<p role="alert">{message}</p>}
    {!!status?.history.length&&<div className="ail-drill-history"><h4>{tr(locale,'自测记录','Drill history')}</h4>{status.history.map(({session,results},i)=><details key={session.id} open={i===0||undefined}>
      <summary>{new Date(session.end).toLocaleString(locale)} · {session.score}/{session.ids.length} · {Math.ceil((session.end-session.start)/1000)} s</summary>
      <small>{tr(locale,'抽题种子','Seed')} {session.seed}</small>
      <ul>{results.filter(r=>r.error).map(r=><li key={r.id}>{r.id} · {errors[r.error!][locale]} <button className="ail-btn ail-btn-xs" onClick={()=>onJump(r.review)}>{tr(locale,'复习','Review')} {r.review}</button></li>)}</ul>
    </details>)}</div>}
  </section>
}
