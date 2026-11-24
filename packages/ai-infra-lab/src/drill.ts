import type { BilingualText, Catalog, Evidence, Exercise, Lesson, QuizOption } from './types.ts'
import { completesActivity } from './progress.ts'
import { domainStage } from './diagnostics.ts'
import { evaluateEstimate, parseQuantity } from './estimator.ts'
import { stageOf } from './stage-id.ts'
import { trackLessons, validTrack, type TrackId } from './tracks.ts'

export const drillCounts = [5,6,7,8,9,10,15] as const
export const drillLimit = 100
export const errors = {
  unit: {zh:'量纲与单位换算',en:'Dimension or unit conversion'},
  binary: {zh:'二进制与十进制倍率',en:'Binary versus decimal prefix'},
  boundary: {zh:'边界与零值',en:'Boundary or zero case'},
  concurrency: {zh:'分布式并发顺序',en:'Distributed ordering'},
  calculation: {zh:'数值或概念判断',en:'Arithmetic or concept'},
  skipped: {zh:'未作答',en:'Unanswered'},
} as const
export type DrillError = keyof typeof errors
export interface DrillSetup {count:number;seed:number;track:TrackId;domain:string}
export interface DrillAttempt extends DrillSetup {
  id:string;start:number;deadline:number;ids:string[];answers:Record<string,string>
}
export interface DrillSession extends DrillAttempt {end:number;score:number}
export interface DrillItem {id:string;lessonId:string;prompt:BilingualText;options?:QuizOption[]}
export interface DrillResult {id:string;correct:boolean;error?:DrillError;review:string}
export interface DrillStatus {
  active?:{attempt:DrillAttempt;questions:DrillItem[]}
  history:{session:DrillSession;results:DrillResult[]}[]
}

function drillItem(ex:Exercise):DrillItem {
  const incident=ex.incident
  return {id:ex.id,lessonId:ex.lessonId,prompt:incident?incident.symptoms:ex.prompt,
    options:(incident?.rootCauseQuiz??ex.quiz)?.options}
}
export function validSetup(v:unknown,catalog:Catalog):v is DrillSetup {
  if(!v || typeof v!=='object') return false
  const x=v as DrillSetup
  return drillCounts.some(n=>n===x.count) && validTrack(x.track) &&
    Number.isSafeInteger(x.seed) && x.seed>=0 && x.seed<=0xffffffff &&
    (x.domain==='all' || catalog.lessons.some(l=>domainStage(l.stage)===x.domain))
}
export function drillPool(catalog:Catalog,evidence:Evidence[],fast:string[],setup:DrillSetup) {
  const passed=new Set(evidence.filter(completesActivity).map(e=>e.exerciseId))
  return trackLessons(catalog.lessons,setup.track)
    .filter(l=>fast.includes(l.id) || (l.exercises.length>0 && l.exercises.every(e=>passed.has(e.id))))
    .filter(l=>setup.domain==='all'||domainStage(l.stage)===setup.domain)
    .flatMap(l=>l.exercises.filter(e=>e.incident||e.kind==='estimate'||e.kind==='quiz'))
}
export function startDrill(catalog:Catalog,evidence:Evidence[],fast:string[],setup:unknown,id:string,now:number):DrillAttempt {
  if(!validSetup(setup,catalog))throw Error('自测设置无效 / Invalid drill settings')
  const pool=drillPool(catalog,evidence,fast,setup)
  if(!pool.length) throw Error('请先完成所选范围内含估算、选择或诊断题的单元 / Complete a unit with an estimate, quiz or diagnosis in this filter first')
  let state=setup.seed
  for(let i=pool.length-1;i>0;i--){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    const j=Math.floor(state/4294967296*(i+1))
    const item=pool[i]!
    pool[i]=pool[j]!
    pool[j]=item
  }
  const ids=pool.slice(0,setup.count).map(e=>e.id)
  return {id,start:now,deadline:now+ids.length*90_000,count:setup.count,seed:setup.seed,track:setup.track,domain:setup.domain,ids,answers:{}}
}
function lookup(catalog:Catalog,id:string) {
  const lesson=catalog.lessons.find(l=>l.exercises.some(e=>e.id===id))
  const ex=lesson?.exercises.find(e=>e.id===id)
  if(!lesson||!ex||!(ex.incident||ex.quiz||ex.estimate))throw Error('自测题目无效 / Invalid drill item')
  return {ex,lesson}
}
export function drillQuestions(catalog:Catalog,attempt:DrillAttempt) {
  return attempt.ids.map(id=>drillItem(lookup(catalog,id).ex))
}
function classify(ex:Exercise,lesson:Lesson,answer:string):DrillError|undefined {
  if(!answer.trim())return 'skipped'
  if(ex.estimate){
    const spec=ex.estimate
    if(evaluateEstimate(answer,spec).status==='passed')return
    const q=parseQuantity(answer)
    if(!q||q.dimension!==spec.dimension)return 'unit'
    const ratio=q.baseValue/spec.expectedBase
    if((q.dimension==='bytes'||q.dimension==='bandwidth')&&[1,2,3,4,-1,-2,-3,-4].some(n=>Math.abs(ratio/(1.024**n)-1)<0.002))return 'binary'
    if(q.baseValue===0||spec.expectedBase===0)return 'boundary'
    return 'calculation'
  }
  if(answer===(ex.incident?.rootCauseQuiz??ex.quiz)?.correctOptionId)return
  if(ex.resourceProfile==='distributed-gloo'||['D','V','AB','AC','AD','AF'].includes(lesson.stage))return 'concurrency'
  if(ex.incident || /boundar|zero|empty|last |first |capacity|mask|tail/i.test(ex.prompt.en))return 'boundary'
  return 'calculation'
}
export function drillResults(catalog:Catalog,attempt:DrillAttempt):DrillResult[] {
  return attempt.ids.map(id=>{
    const {ex,lesson}=lookup(catalog,id)
    const error=classify(ex,lesson,attempt.answers[id]??'')
    const nearby=lesson.prerequisites
    const review=error==='unit'||error==='binary'?'A01':error==='concurrency'?nearby.find(l=>['D','G','V','AB','AC','AD'].includes(stageOf(l)))??'D02':nearby[0]??lesson.id
    return {id,correct:!error,error,review}
  })
}
export function finishDrill(catalog:Catalog,attempt:DrillAttempt,now:number):DrillSession {
  return {...attempt,end:Math.min(attempt.deadline,Math.max(now,attempt.start)),score:drillResults(catalog,attempt).filter(r=>r.correct).length}
}
export function validDrillSession(v:unknown,catalog:Catalog):v is DrillSession {
  if(!validSetup(v,catalog))return false
  const x=v as DrillSession
  if(Object.keys(x).some(k=>!['count','seed','track','domain','id','start','deadline','ids','answers','end','score'].includes(k))||
    !/^[a-z0-9-]{1,80}$/i.test(x.id)||typeof x.id!=='string'||!Number.isSafeInteger(x.start)||x.start<0||!Number.isSafeInteger(x.end)||
    !Array.isArray(x.ids)||!x.ids.length||x.ids.length>x.count||new Set(x.ids).size!==x.ids.length||
    x.deadline!==x.start+x.ids.length*90_000||x.end<x.start||x.end>x.deadline||!x.answers||typeof x.answers!=='object'||Array.isArray(x.answers))return false
  try {
    const eligible=new Set(trackLessons(catalog.lessons,x.track).filter(l=>x.domain==='all'||domainStage(l.stage)===x.domain).flatMap(l=>l.exercises.map(e=>e.id)))
    return x.ids.every(id=>typeof id==='string'&&eligible.has(id))&&
      Object.entries(x.answers).every(([id,a])=>x.ids.includes(id)&&typeof a==='string'&&a.length<=256)&&
      finishDrill(catalog,x,x.end).score===x.score
  }catch{return false}
}
