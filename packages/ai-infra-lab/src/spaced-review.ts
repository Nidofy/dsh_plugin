import {domainMastery} from './diagnostics.ts'
import type {Catalog,Evidence,HelpLevel,ReviewItem} from './types.ts'
export function nextReview(previous:ReviewItem|undefined,passed:boolean,help:HelpLevel,now:number) {
  const independent=passed&&['none','concept','steps','formula'].includes(help)
  const streak=independent?(previous?.streak??0)+1:0
  const hours=[1,24,72,168,504][Math.max(0,Math.min(streak-1,4))]!
  return {streak,due:new Date(now+hours*3600000).toISOString(),reason:!passed?
    {zh:'检查项未通过，复习后重新提交。',en:'Review the failed check and submit a fresh attempt.'}:independent?
    {zh:'上次独立完成，间隔后再次验证。',en:'Repeat this independently after the scheduled interval.'}:
    {zh:'上次使用了代码级帮助，可从新的独立尝试开始。',en:'The last pass used code-level help. Start a fresh independent attempt.'}}
}
export function weakPrerequisites(catalog:Catalog,evidence:Evidence[]){
  const levels=new Map(domainMastery(catalog,evidence).flatMap(d=>d.lessons.map(l=>[l.id,l.level] as const)))
  const uses=new Map<string,number>()
  for(const l of catalog.lessons)if(levels.get(l.id)!=='independent')for(const id of l.prerequisites)
    if(levels.get(id)!=='independent')uses.set(id,(uses.get(id)??0)+1)
  return catalog.lessons.filter(l=>uses.has(l.id)).map(lesson=>({lesson,dependents:uses.get(lesson.id)!,level:levels.get(lesson.id)}))
    .sort((a,b)=>b.dependents-a.dependents||a.lesson.id.localeCompare(b.lesson.id)).slice(0,6)
}
