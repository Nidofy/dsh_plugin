import {useState} from 'react'
import type {Incident,Locale} from '../types.ts'

export function IncidentWarRoom({incident,locale,solved,incorrect,onDiagnose}:{incident:Incident;locale:Locale;solved:boolean;incorrect:boolean;onDiagnose:(id:string)=>void}) {
  const [choice,setChoice]=useState('')
  const t=(zh:string,en:string)=>({zh,en})[locale]
  return <section className="ail-card ail-incident"><h3>{incident.severity} · {t('故障战情室','Incident war room')}</h3>
    <p>{incident.symptoms[locale]}</p><div className="ail-metrics-grid">{incident.telemetry.map(row=><div className={'ail-metric-card'+(row.bad?' ail-feedback-fail':'')} key={row.label.en}>
      <small>{row.label[locale]}</small><strong>{row.value}</strong></div>)}</div>
    <fieldset><legend>{t('第一步 · 定位根因','Step 1 · Diagnose the cause')}</legend>{incident.rootCauseQuiz.options.map(o=><label key={o.id} style={{display:'block'}}>
      <input type="radio" name="ail-incident-cause" checked={choice===o.id} onChange={()=>setChoice(o.id)}/>{o.label[locale]}</label>)}</fieldset>
    <button className="ail-btn" disabled={!choice} onClick={()=>onDiagnose(choice)}>{t('检验诊断','Check diagnosis')}</button>
    <p role="status">{solved?t('根因已定位。第二步，修复模块并提交容器验证。','Cause identified. Step 2: repair the modules and run the container checks.'):
      incorrect?t('这项诊断无法同时解释两个异常，重新核对遥测后再试。','This diagnosis leaves a symptom unexplained. Recheck the telemetry and try again.'):
      t('先核对告警与遥测，诊断通过后即可编辑并运行。','Read the alert and telemetry. A correct diagnosis unlocks editing and execution.')}</p>
  </section>
}
