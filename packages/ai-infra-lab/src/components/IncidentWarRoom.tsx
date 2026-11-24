import {useState} from 'react'
import type {Incident,Locale} from '../types.ts'

export function IncidentWarRoom({incident,locale,solved,incorrect,onDiagnose}:{incident:Incident;locale:Locale;solved:boolean;incorrect:boolean;onDiagnose:(id:string)=>void}) {
  const [choice,setChoice]=useState('')
  const t=(zh:string,en:string)=>({zh,en})[locale]
  return <section className="ail-card ail-incident"><h3>{incident.severity} · {t('线上故障排查','Incident diagnosis')}</h3>
    <p>{incident.symptoms[locale]}</p><div className="ail-metrics-grid">{incident.telemetry.map(row=><div className={'ail-metric-card'+(row.bad?' ail-feedback-fail':'')} key={row.label.en}>
      <small>{row.label[locale]}</small><strong>{row.value}</strong></div>)}</div>
    <fieldset><legend>{t('第一步 · 定位根因','Step 1 · Diagnose the cause')}</legend>{incident.rootCauseQuiz.options.map(o=><label key={o.id} style={{display:'block'}}>
      <input type="radio" name="ail-incident-cause" checked={choice===o.id} onChange={()=>setChoice(o.id)}/>{o.label[locale]}</label>)}</fieldset>
    <button className="ail-btn" disabled={!choice} onClick={()=>onDiagnose(choice)}>{t('检验诊断','Check diagnosis')}</button>
    <p role="status">{solved?t('根因已确认。第二步：修复模块并运行容器验证。','Cause confirmed. Step 2: repair the modules and run the container checks.'):
      incorrect?t('该选项无法同时解释两项异常指标，请重新核对遥测数据。','This option leaves one anomaly unexplained. Recheck the telemetry and try again.'):
      t('先核对告警与遥测指标，完成根因判定后可编辑代码并运行验证。','Review the alert and telemetry first. Confirming the cause enables editing and execution.')}</p>
  </section>
}
