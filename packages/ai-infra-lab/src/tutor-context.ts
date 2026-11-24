import type { Engine } from './engine.ts'
import type { Exercise, HelpLevel, Locale } from './types.ts'

function withoutSolution(text:string,reference:string,starter:string) {
  const publicLines=new Set(starter.split('\n').map(s=>s.trim()))
  const answerLines=new Set(reference.split('\n').map(s=>s.trim()).filter(s=>s&&!publicLines.has(s)))
  return text.split('\n').filter(line=>!answerLines.has(line.trim())).join('\n')
}

function projectChanges(ex:Exercise,draft:string) {
  if(!ex.projectFiles)return
  const edits:Record<string,string>=JSON.parse(draft)
  return ex.projectFiles.map(file=>{
    if(!file.editable) {
      const contract=file.starter.split('\n').map(line=>line.trim()).filter(line=>/^(?:def |from |import |assert )/.test(line))
      return {file:file.name,readOnly:true,contract:contract.slice(0,12).map(line=>line.slice(0,150))}
    }
    const before=file.starter.split('\n'),after=(edits[file.name]??file.starter).split('\n')
    let head=0,tail=0
    while(head<Math.min(before.length,after.length)&&before[head]===after[head])head++
    while(tail<Math.min(before.length,after.length)-head&&before[before.length-tail-1]===after[after.length-tail-1])tail++
    const added=after.slice(head,after.length-tail)
    const privateLines=new Set(file.reference.split('\n').map(line=>line.trim()))
    return {file:file.name,firstLine:head+1,removed:before.length-head-tail,added:added.length,
      changes:added.flatMap((line,i)=>line.trim()&&!privateLines.has(line.trim())?[{line:head+i+1,text:line.slice(0,110)}]:[]).slice(0,5)}
  })
}

export async function askInfraTutor(
  engine: Engine,
  exerciseId: string,
  question: string,
  mode: HelpLevel,
  runId: string | undefined,
  invokeModel: (prompt: string) => Promise<{ status: string; text: string }>,
  focusStep?: string,
  locale:Locale = 'zh',
): Promise<{ status: string; text: string }> {
  if(locale!=='zh'&&locale!=='en')throw Error('导师语言无效 / Invalid tutor language')
  const ex = engine.exercise(exerciseId)
  const trimmed = question.trim()
  if (!trimmed || trimmed.length > 4000) {
    throw Error('问题不能为空且不超过 4000 字符 / Question must be 1..4000 characters')
  }
  const allowedModes: HelpLevel[] = ['unknown', 'none', 'concept', 'steps', 'formula', 'code', 'answer']
  if (!allowedModes.includes(mode)) throw Error(`导师提示级别无效 / Invalid tutor mode: ${mode}`)

  const ws = engine.workspace(exerciseId)
  let runSummary = locale==='zh'?'尚未选择运行。':'No run selected.'
  if (focusStep !== undefined && !runId) throw Error('请先选择运行记录 / Select a run for step diagnostics')
  if (runId) {
    const r = engine.run(runId)
    if (r.exerciseId !== exerciseId) {
      throw Error('请选择本题的运行 / Tutor runId must belong to the current exercise')
    }
    const failed = r.events.filter(e => e.type === 'check' && e.passed === false)
    if (focusStep !== undefined && (!ex.steps?.some(s => s.name === focusStep) ||
        !failed.some(e => (e.step ?? e.name) === focusStep))) {
      throw Error('请选择这次运行中未通过的步骤 / Select a failed step from this run')
    }
    const relevant = focusStep ? r.events.filter(e => (e.step ?? e.name) === focusStep) : r.events
    const distributedDiagnostics = r.resourceProfile === 'distributed-gloo'
      ? failed.filter(e => !focusStep || (e.step ?? e.name) === focusStep).slice(-6).map(e => ({
          step: e.step ?? e.name, message: (e.message?.[locale] ?? e.detail)?.slice(0,120),
        })) : undefined
    runSummary = JSON.stringify({
      runId: r.id,
      runStatus: r.run_status,
      checkStatus: r.check_status,
      dataSource: r.dataSource,
      prediction: r.prediction ?? null,
      focusStep,
      distributedDiagnostics,
      events: relevant.slice(-8).map(e=>({type:e.type,name:e.name,step:e.step,value:e.value,unit:e.unit,passed:e.passed,
        detail:(e.message?.[locale]??e.detail)?.slice(0,160),ranks:e.timeline?.slice(-4)})),
      reason: r.reason ?? null,
      stderrTail: focusStep ? undefined : r.log.slice(-800),
    })
  }

  const lesson = engine.catalog.lessons.find((l) => l.id === ex.lessonId)
  const payload = {
    requestedMode:mode==='none'?'concept':mode,locale,lessonId:ex.lessonId,lessonSummary:lesson?.summary[locale]??'',
    exercise:{id:ex.id,title:ex.title[locale],kind:ex.kind,dataSource:ex.dataSource,prompt:ex.prompt[locale].slice(0,1000),steps:ex.steps?.map(s=>s.name)},
    projectContext:projectChanges(ex,ws.draft),
    learnerDraft:!ex.projectFiles&&ws.draft!==ex.reference?withoutSolution(ws.draft,ex.reference,ex.starter).slice(0,900):'',
    observedRunContext:runSummary,
    savedAnalysis:ex.kind==='explanation'?ws.answers.findLast(a=>a.attemptId===ws.attemptId)?.text.slice(0,400):undefined,
    learnerQuestion:trimmed,
  }
  const size=()=>JSON.stringify(payload).length
  if(size()>6000)payload.learnerDraft=''
  if(size()>6000 && payload.projectContext)for(const f of payload.projectContext){if(f.changes)f.changes=[];if(f.contract)f.contract=f.contract.filter(l=>l.startsWith('def ')||l.startsWith('assert ')).slice(0,3)}
  if(size()>6000 && runId) {
    const run=JSON.parse(runSummary)
    payload.observedRunContext=JSON.stringify({...run,events:run.events.slice(-2),stderrTail:undefined,prediction:undefined,reason:undefined})
  }
  if(size()>6000)payload.exercise.prompt=payload.exercise.prompt.slice(0,220)
  if(size()-JSON.stringify(payload.learnerQuestion).length>5200 && runId){
    const run=JSON.parse(runSummary)
    payload.observedRunContext=JSON.stringify({runId:run.runId,runStatus:run.runStatus,checkStatus:run.checkStatus,focusStep,
      failure:run.distributedDiagnostics?.[0]?.message?.slice(0,80)})
  }
  // Compute the exact escaped JSON allowance. Quotes, newlines and surrogate pairs
  // can cost more than one character after serialization.
  const budget=6000-size()+JSON.stringify(payload.learnerQuestion).length
  if(JSON.stringify(payload.learnerQuestion).length>budget){
    const chars=[...payload.learnerQuestion]
    let low=0,high=chars.length
    while(low<high){
      const mid=Math.ceil((low+high)/2)
      if(JSON.stringify(chars.slice(0,mid).join('')).length<=budget)low=mid
      else high=mid-1
    }
    payload.learnerQuestion=chars.slice(0,low).join('')
  }
  const prompt=JSON.stringify(payload)
  if(prompt.length>6000)throw Error('上下文超长 / Context exceeds 6000 characters')

  if (mode !== 'unknown' && mode !== 'none') {
    engine.store.record(exerciseId, 'hint', mode)
  }
  const userMsg = { role: 'user' as const, text: trimmed, status: 'sent', at: new Date().toISOString() }
  engine.store.record(exerciseId, 'message', userMsg)

  const reply = await invokeModel(prompt)
  engine.store.record(exerciseId, 'message', {
    role: 'tutor' as const,
    text: reply.text,
    status: reply.status,
    at: new Date().toISOString(),
  })
  return reply
}
