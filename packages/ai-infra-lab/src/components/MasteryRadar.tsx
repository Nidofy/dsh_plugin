import {useState} from 'react'
import {assessPlacement,domainMastery,masteryLabels,placementQuestions,placementDraft} from '../diagnostics.ts'
import type {Locale,Overview} from '../types.ts'

export function MasteryRadar({overview,locale}:{overview:Overview;locale:Locale}) {
  const rows=domainMastery(overview.catalog,overview.evidence)
  const at=(i:number,r:number)=>{const a=(i/rows.length)*Math.PI*2-Math.PI/2;return [110+Math.cos(a)*r,110+Math.sin(a)*r]}
  const outline=(value:(i:number)=>number)=>rows.map((_,i)=>at(i,value(i)*82).join(',')).join(' ')
  return <section className="ail-card ail-radar"><h3>{{zh:'二十二维实证能力',en:'Verified mastery across twenty-two domains'}[locale]}</h3>
    <div className="ail-radar-grid"><svg viewBox="0 0 220 220" role="img" aria-label={{zh:'每轴表示该域通过的单元比例，外边界为全部单元。',en:'Axes show the share of verified units. The perimeter represents every unit.'}[locale]}>
      {[.25,.5,.75,1].map(n=><polygon key={n} points={outline(()=>n)} fill="none" stroke="currentColor" opacity=".25"/>)}
      {rows.map((r,i)=>{const [x,y]=at(i,82),[lx,ly]=at(i,97);return <g key={r.stage}><line x1={110} y1={110} x2={x} y2={y} stroke="currentColor" opacity=".25"/><text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fill="currentColor">{r.stage==='H'?'H/M/S/Z':r.stage}</text></g>})}
      <polygon points={outline(i=>(rows[i]!.assisted+rows[i]!.independent)/(rows[i]!.total||1))} fill="var(--ail-measured-fg)" fillOpacity=".24" stroke="var(--ail-measured-fg)"/>
      <polygon points={outline(i=>rows[i]!.independent/(rows[i]!.total||1))} fill="var(--ail-accent)" fillOpacity=".46" stroke="var(--ail-accent)"/>
    </svg><table><thead><tr><th>{{zh:'能力域',en:'Domain'}[locale]}</th>{(['incomplete','assisted','independent'] as const).map(k=><th key={k}>{masteryLabels[k][locale]}</th>)}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.stage}><th>{r.stage==='H'?'H/M/S/Z':r.stage} · {r.name[locale]}</th><td>{r.incomplete}</td><td>{r.assisted}</td><td>{r.independent}</td></tr>)}</tbody></table></div>
    <p>{{zh:'外圈为全域单元，琥珀色面积含辅助通过，蓝色面积为独立通过。有代码题的单元须通过容器评测。',en:'The perimeter covers all units. Amber includes assisted passes. Blue shows independent passes. Coding units require a successful container check.'}[locale]}</p></section>
}

export function PlacementPanel({locale,saved,onSave,onJump}:{locale:Locale;saved:number[];onSave:(answers:number[])=>Promise<void>;onJump:(id:string)=>void}) {
  const [choices,setChoices]=useState<number[]>(placementDraft(saved))
  const [result,setResult]=useState(saved.length?assessPlacement(saved):undefined)
  const [saving,setSaving]=useState(false),[error,setError]=useState('')
  return <details className="ail-card ail-placement"><summary>{{zh:'可选 · 二十题起点自测',en:'Optional twenty-question placement check'}[locale]}</summary>
    <p>{{zh:'选择答案可获得建议起点。能力雷达单独读取正式练习证据。',en:'Answer the questions for a suggested starting unit. The radar uses evidence from graded activities.'}[locale]}</p>
    {placementQuestions.map((q,i)=><fieldset key={q.lesson}><legend>{i+1}. {q.q[locale]}</legend>{q.choices.map((c,j)=>
      <label key={j}><input type="radio" name={'placement-'+i} checked={choices[i]===j} onChange={()=>{setChoices(choices.map((v,k)=>k===i?j:v));setResult(undefined)}}/>{c[locale]} </label>)}
      {result&&choices[i]!==-1&&<p>{choices[i]===q.key?'✓':'○'} {q.why[locale]}</p>}</fieldset>)}
    <button className="ail-btn" disabled={choices.includes(-1)||saving} onClick={async()=>{setSaving(true);setError('');try{await onSave(choices);setResult(assessPlacement(choices))}catch(e){setError(String(e))}finally{setSaving(false)}}}>{{zh:'查看建议起点',en:'Find my starting unit'}[locale]}</button>
    {result&&<button className="ail-btn" onClick={()=>onJump(result.lesson)}>{result.score}/{result.total} · {{zh:'推荐起点',en:'Recommended start'}[locale]} {result.lesson}</button>}{error&&<p role="alert">{error}</p>}</details>
}
