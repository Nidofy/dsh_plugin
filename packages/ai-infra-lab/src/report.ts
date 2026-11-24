import {domainMastery,masteryLabels,passLevel,pillarMastery,verifiedLevel} from './diagnostics.ts'
import {buildStudySprint,defaultStudyPlan,type StudyPlan} from './study-plan.ts'
import type {TrackId} from './tracks.ts'
import type {Catalog,Evidence,ReviewItem,RunRecord,Sweep} from './types.ts'

const sourceLabels={cpu_measured:'CPU 实测 / CPU measurement',simulated:'架构模拟 / Architecture simulation',formula:'公式估算 / Formula estimate'}
function cell(value:unknown):string {
  return String(value??'—').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/([\\|\x60*_[\]#!~()])/g,'\\$1').replace(/[\r\n]+/g,' ')
}
function row(...values:unknown[]) {return '| '+values.map(cell).join(' | ')+' |'}
const named=(s:keyof typeof masteryLabels)=>masteryLabels[s].zh+' / '+masteryLabels[s].en
export function learningReport(
  catalog:Catalog,
  evidence:Evidence[],
  runs:RunRecord[],
  sweeps:Sweep[],
  studyPlan:StudyPlan = defaultStudyPlan,
  activeTrack:TrackId = 'all',
  reviews:ReviewItem[] = [],
  fastTracked:string[] = [],
):string {
  const sprint=buildStudySprint(catalog,evidence,reviews,activeTrack,fastTracked,studyPlan)
  const lines=['# 学习与实验履历 / Learning and experiment record','', '课程版本 / Content version '+catalog.version,'',
    '## 工程支柱总览 / Engineering pillars','',row('工程支柱 / Pillar','未完成 / Incomplete','辅助通过 / Assisted','独立掌握 / Independent'),'|---|---:|---:|---:|']
  for(const p of pillarMastery(catalog,evidence))lines.push(row(p.name.zh+' / '+p.name.en,p.incomplete,p.assisted,p.independent))
  lines.push('','## 能力域 / Verified domains','',row('能力域 / Domain','未完成 / Incomplete','辅助通过 / Assisted','独立掌握 / Independent'),'|---|---:|---:|---:|')
  for(const d of domainMastery(catalog,evidence))lines.push(row(d.name.zh+' / '+d.name.en,d.incomplete,d.assisted,d.independent))
  lines.push('','## 周学习冲刺与就绪度 / Weekly study sprint & readiness','',
    row('当前路径 / Track','就绪度 / Readiness','已完成 / Completed','每周目标学时 / Weekly hours','预计周数 / Est. weeks'),'|---|---:|---:|---:|---:|',
    row(sprint.trackId,sprint.readinessPct+'%',sprint.completedUnits+'/'+sprint.totalUnits,studyPlan.hoursPerWeek+' h',sprint.estimatedWeeks))
  if(sprint.tasks.length){
    lines.push('',row('优先单元 / Priority unit','练习 / Exercise','优先级原因 / Reason'),'|---|---|---|')
    for(const t of sprint.tasks)lines.push(row(t.lessonId+' · '+t.title.zh+' / '+t.title.en,t.exerciseId,t.reasonLabel.zh+' / '+t.reasonLabel.en))
  }
  lines.push('','## 评测证据 / Graded evidence','',row('练习 / Exercise','证据 / Evidence','结果 / Result','掌握度 / Mastery','数据来源 / Source','关联记录 / Linked record'),'|---|---|---|---|---|---|')
  const ordered=<T extends {id:string}>(items:T[])=>[...items].sort((a,b)=>a.id.localeCompare(b.id,'en'))
  for(const e of ordered(evidence))lines.push(row(e.exerciseId,e.kind+' · '+e.concept,e.result,named(verifiedLevel(e)),e.dataSource?sourceLabels[e.dataSource]:e.source,e.runId??e.answerId??e.sweepId??e.id))
  lines.push('','## 可复现的运行 / Reproducible runs','',row('练习及运行 / Exercise and run','结果 / Result','掌握度 / Mastery','数据来源 / Source','课程及测试 / Content & test','种子与设置 / Seed & settings','代码 SHA-256 / Code SHA-256','镜像摘要 / Image digest'),'|---|---|---|---|---|---|---|---|')
  for(const r of ordered(runs))lines.push(row(r.exerciseId+' '+r.id,r.run_status+' / '+r.check_status,named(r.check_status==='passed'?passLevel(r.help):'incomplete'),sourceLabels[r.dataSource],r.contentVersion+' / '+r.testVersion,r.seed+' '+JSON.stringify(Object.fromEntries(Object.entries(r.config).sort(([a],[b])=>a.localeCompare(b)))),r.codeHash,r.resolvedImageId))
  lines.push('','## 参数扫描 / Parameter sweeps','',row('实验 / Experiment','自变量 / Axis','假设 / Hypothesis','结论 / Conclusion','局限 / Limitations','运行 / Runs'),'|---|---|---|---|---|---|')
  for(const s of ordered(sweeps))lines.push(row(s.exerciseId+' '+s.id,s.paramName+' '+s.values.join(', '),s.hypothesis,s.conclusion,s.limitations,s.runIds.join(', ')))
  return lines.join('\n')+'\n'
}
