import { createHash, randomUUID } from 'node:crypto'
import { sweepAxes } from './sweep-axes.ts'
import type { Engine } from './engine.ts'
import type { Evidence, RunRecord, Sweep } from './types.ts'

const textOK = (v: unknown): v is string => typeof v==='string' && !!v.trim() && v.length<=2000
const uuid = (v: unknown): v is string => typeof v==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)
function checkAxis(ex: string, name: string, values: number[]) {
  const allowed = Object.hasOwn(sweepAxes,ex) && Object.hasOwn(sweepAxes[ex]!,name) ? sweepAxes[ex]![name] : undefined
  if (!allowed || !Array.isArray(values) || values.length<1 || values.length>4 ||
      new Set(values).size!==values.length || values.some(v=>!allowed.includes(v))) {
    throw Error('请为本题选择一至四个互不重复的预设值 / Choose one to four distinct supported values for this exercise')
  }
}

export function checkedSweep(input: unknown, runs: Map<string,RunRecord>): Sweep {
  const bad = () => Error('扫描归档与运行快照不一致 / Sweep archive does not match its runs')
  if (!input || typeof input!=='object' || Array.isArray(input)) throw bad()
  const s = input as Sweep
  const fields = 'id exerciseId paramName values hypothesis codeHash resolvedImageId seed revision status runIds createdAt contentVersion conclusion limitations'.split(' ')
  if (Object.keys(s).some(k=>!fields.includes(k)) || !uuid(s.id) || !textOK(s.hypothesis) ||
      !Number.isSafeInteger(s.revision) || s.revision<1 || !Number.isSafeInteger(s.seed) ||
      typeof s.codeHash!=='string' || !/^[a-f0-9]{64}$/.test(s.codeHash) ||
      typeof s.resolvedImageId!=='string' || !/^sha256:[a-f0-9]{64}$/.test(s.resolvedImageId) ||
      typeof s.createdAt!=='string' || s.createdAt.length>32 || !Number.isFinite(Date.parse(s.createdAt)) ||
      !['completed','cancelled','failed','interrupted'].includes(s.status)) throw bad()
  checkAxis(s.exerciseId,s.paramName,s.values)
  if (!Array.isArray(s.runIds) || new Set(s.runIds).size!==s.runIds.length || s.runIds.length>s.values.length ||
      (s.status==='completed' && s.runIds.length!==s.values.length)) throw bad()
  if ((s.conclusion!==undefined || s.limitations!==undefined) &&
      (s.status!=='completed' || !textOK(s.conclusion) || !textOK(s.limitations))) throw bad()
  s.runIds.forEach((id,i)=>{
    const r=runs.get(id)
    if (!uuid(id) || !r || r.exerciseId!==s.exerciseId || r.contentVersion!==s.contentVersion || r.codeHash!==s.codeHash ||
        r.resolvedImageId!==s.resolvedImageId || r.seed!==s.seed || r.config[s.paramName]!==s.values[i] ||
        Object.keys(r.config).some(k=>k!=='seed' && k!==s.paramName) || (s.status==='completed' && r.run_status!=='completed')) throw bad()
  })
  return s
}

interface Job { id: string; abort: AbortController; runId?: string; done: Promise<void> }
export class ExperimentSweeps {
  private job?: Job
  private closed = false
  constructor(private engine: Engine) {}

  async start(exerciseId: string, code: string, paramName: string, values: number[], hypothesis: string): Promise<Sweep> {
    const ex = this.engine.exercise(exerciseId)
    checkAxis(ex.id,paramName,values)
    if (!textOK(hypothesis) || typeof code!=='string' || code.length>100000) {
      throw Error('请先写下有待检验的假设，并检查代码长度 / Write a hypothesis first and check the code length')
    }
    if (this.closed || this.job) throw Error('请等待当前扫描结束 / Wait for the current sweep to finish')
    const job: Job = {id:randomUUID(),abort:new AbortController(),done:Promise.resolve()}
    this.job=job
    const timer=setTimeout(()=>this.stop(job),120000)
    const setup = this.engine.environment().then(env=>{
      if (job.abort.signal.aborted || !env.available || !env.resolvedImageId) throw Error('扫描已停止或本地镜像不可用 / Sweep stopped or local image unavailable')
      const s: Sweep = {id:job.id,exerciseId,paramName,values:[...values],hypothesis:hypothesis.trim(),seed:42,
        codeHash:createHash('sha256').update(code).digest('hex'),resolvedImageId:env.resolvedImageId,
        revision:1,status:'running',runIds:[],createdAt:new Date().toISOString(),contentVersion:this.engine.catalog.version}
      this.engine.store.putSweep(s)
      return s
    })
    job.done=setup.then(async initial=>{
      const s=structuredClone(initial)
      try {
        for (const value of s.values) {
          if (job.abort.signal.aborted) break
          const run=await this.engine.start(exerciseId,code,{[paramName]:value,seed:s.seed},s.hypothesis,s.resolvedImageId)
          job.runId=run.id
          s.runIds.push(run.id)
          s.revision++
          this.engine.store.putSweep(s)
          if (job.abort.signal.aborted) this.engine.cancel(run.id)
          const finished=await this.engine.waitRun(run.id)
          job.runId=undefined
          if (finished.run_status!=='completed' || finished.resolvedImageId!==s.resolvedImageId) { s.status='failed'; break }
        }
        if (s.status==='running') s.status='completed'
      } catch { s.status='failed' }
      finally {
        if (job.abort.signal.aborted) s.status='cancelled'
        this.engine.store.putSweep({...s,revision:s.revision+1})
      }
    }).catch(()=>{}).finally(()=>{clearTimeout(timer);this.job=undefined})
    return setup
  }

  private stop(job: Job) {
    job.abort.abort()
    if (job.runId) this.engine.cancel(job.runId)
  }

  async cancel(id: string) {
    this.engine.store.sweep(id)
    if (this.job?.id===id) { const job=this.job; this.stop(job); await job.done }
  }

  conclude(id: string, revision: number, conclusion: string, limitations: string): Sweep {
    if (!textOK(conclusion) || !textOK(limitations)) throw Error('请同时填写结论和局限 / Describe both findings and limitations')
    const store=this.engine.store
    return store.transaction(()=>{
      const s=store.sweep(id)
      if (s.revision!==revision || s.status!=='completed') throw Error('请刷新已完成的扫描再保存 / Reload the completed sweep before saving')
      const ex=this.engine.exercise(s.exerciseId)
      if (!s.conclusion) {
        const ev: Evidence={id:randomUUID(),attemptId:s.id,sweepId:s.id,exerciseId:ex.id,kind:'sweep',source:'learner',
          concept:s.paramName,help:store.help(ex.id),dataSource:ex.dataSource,result:'recorded',
          contentVersion:s.contentVersion,testVersion:ex.testVersion,at:new Date().toISOString()}
        store.record(ex.id,'evidence',ev)
      }
      const next={...s,revision:revision+1,conclusion:conclusion.trim(),limitations:limitations.trim()}
      store.putSweep(next)
      return next
    })
  }

  async close() {
    this.closed=true
    const job=this.job
    if (job) { this.stop(job); await job.done }
  }
}
