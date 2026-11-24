import { parallelGrade, parallelGradeLimit } from './grading-batches.ts'
import { defaultStudyPlan, type StudyPlan } from './study-plan.ts'
import { createHash, randomUUID } from 'node:crypto'
import { drillLimit, drillQuestions, drillResults, startDrill, finishDrill, type DrillAttempt, type DrillSession, type DrillStatus } from './drill.ts'
import { simulatorEvidence } from './simulator-core.ts'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import {validBlueprint,validBlueprintName,type SavedBlueprint} from './blueprint.ts'
import {validTrack,type TrackId} from './tracks.ts'
import { placementQuestions, assessPlacement } from './diagnostics.ts'
import { learningReport } from './report.ts'
import { fourRankLabs } from './sweep-axes.ts'
import { canonicalProject } from './projects.ts'
import { importArchive } from './archive.ts'
import { loadCatalog } from './catalog.ts'
import { evaluateEstimate } from './estimator.ts'
import { calculateFormula } from './scratchpad.ts'
import { nextReview } from './spaced-review.ts'
import { completedHybrid } from './sim-stage-n.ts'
import { completedVision } from './sim-stage-o.ts'
import { completedSwizzle } from './sim-stage-p.ts'
import { completedRouter } from './sim-stage-q.ts'
import { completedReliability } from './sim-stage-r.ts'
import { completedPattern } from './sim-stage-s.ts'
import { completedQuant } from './sim-stage-i.ts'
import { completedSpec } from './sim-stage-j.ts'
import { completedMesh } from './sim-stage-k.ts'
import { completedTopology } from './sim-stage-l.ts'
import { completedRouting } from './sim-stage-g.ts'
import { completedFusion } from './sim-stage-f.ts'
import { completedWarpAccess } from './sim-stage-b.ts'
import { completedMemoryLedger } from './sim-stage-c.ts'
import { completedPipeline } from './sim-stage-d.ts'
import { completedServing, completedCapacity } from './sim-stage-e.ts'
import { acquireOwner } from './owner.ts'
import { LocalDockerCpuRunner, type RunnerBackend, type RunnerLimits } from './runner.ts'
import { ExperimentSweeps } from './sweeps.ts'
import { Store } from './store.ts'
import type {
  AnswerRecord,
  BilingualText,
  Catalog,
  CheckStatus,
  EnvironmentStatus,
  Evidence,
  Exercise,
  HelpLevel,
  Overview,
  ReviewItem,
  RunRecord,
  Workspace,
} from './types.ts'

function sanitizeExerciseForClient(ex: Exercise): Exercise {
  return {
    ...ex,
    reference: '',
    projectFiles:ex.projectFiles?.map(f=>({...f,reference:''})),
    incident:ex.incident ? {...ex.incident,rootCauseQuiz:{...ex.incident.rootCauseQuiz,correctOptionId:''}} : undefined,
    hints: [],
    quiz: ex.quiz ? { options: ex.quiz.options, correctOptionId: '' } : undefined,
  }
}

export class Engine {
  private active = new Map<string, { abort: AbortController; done: Promise<void>; parallel:boolean }>()
  readonly experiments = new ExperimentSweeps(this)
  private recovery?: Promise<void>
  private closing = false

  constructor(
    readonly catalog: Catalog,
    readonly store: Store,
    readonly runner: RunnerBackend,
    private releaseOwner: () => Promise<void> = async () => {},
  ) {}

  static async open(
    root: string,
    image?: string,
    limits?: RunnerLimits,
    customRunner?: RunnerBackend,
  ): Promise<Engine> {
    await mkdir(root, { recursive: true })
    const release = await acquireOwner(join(root, 'owner.sqlite'))
    try {
      const catalog = await loadCatalog()
      const runner = customRunner ?? new LocalDockerCpuRunner(join(root, 'runs'), image, limits)
      const store = new Store(join(root, 'ai-infra-lab.sqlite'))
      const engine = new Engine(catalog, store, runner, release)
      engine.recovery = engine.recoverInterrupted(store.runs().filter((r) => r.cleanupPending))
      void engine.recovery.catch(() => {})
      return engine
    } catch (error) {
      await release()
      throw error
    }
  }

  private async recoverInterrupted(runs: RunRecord[]): Promise<void> {
    for (const run of runs) {
      if (this.closing) break
      try {
        await this.runner.recover(run)
        delete run.cleanupPending
      } catch (error) {
        run.cleanupPending = String(error).slice(0, 1000)
      }
      this.store.putRun(run)
    }
  }

  exercise(id: string): Exercise {
    const found = this.catalog.lessons.flatMap((l) => l.exercises).find((e) => e.id === id)
    if (!found) throw Error(`Unknown exercise: ${id}`)
    return found
  }

  private assertText(value: string, maxLen = 100000): void {
    if (typeof value !== 'string' || value.length > maxLen) {
      throw Error('Invalid or oversized text input')
    }
  }

  private profileScopeId(): string {
    let id = this.store.get('profileScopeId', '')
    if (!id) {
      id = randomUUID()
      this.store.set('profileScopeId', id)
    }
    return id
  }

  async environment(): Promise<EnvironmentStatus> {
    return await this.runner.environment()
  }

  private collectMeasuredRooflinePoints(): Overview['measuredRooflinePoints'] {
    const points: Overview['measuredRooflinePoints'] = []
    const seen = new Set<string>()
    for (const run of this.store.runs()) {
      if (run.run_status !== 'completed') continue
      for (const ev of run.events) {
        if (
          ev.type === 'roofline_point' &&
          typeof ev.arithmeticIntensity === 'number' &&
          typeof ev.gflops === 'number'
        ) {
          const key = `${run.exerciseId}:${ev.name}`
          if (seen.has(key)) continue
          seen.add(key)
          points.push({
            label: ev.name,
            exerciseId: run.exerciseId,
            arithmeticIntensity: ev.arithmeticIntensity,
            gflops: ev.gflops,
            bandwidthGBps: ev.bandwidthGBps,
          })
        }
      }
    }
    return points
  }

  toggleBookmark(id:string) {
    if(!this.catalog.lessons.some(l=>l.id===id))throw Error('无效单元 / Unknown lesson')
    this.store.transaction(()=>{
      const current=this.store.get<string[]>('bookmarks',[])
      this.store.set('bookmarks',current.includes(id)?current.filter(l=>l!==id):[...current,id])
    })
  }
  setActiveTrack(id:unknown) {
    if(!validTrack(id))throw Error('未知学习路径 / Unknown learning track')
    this.store.set('activeTrack',id)
  }
  saveBlueprint(name:unknown,config:unknown,revision:unknown):SavedBlueprint{
    if(!validBlueprintName(name)||!validBlueprint(config))throw Error('方案名或参数无效 / Invalid blueprint name or settings')
    return this.store.transaction(()=>{
      const rows=this.store.get<SavedBlueprint[]>('blueprints',[])
      const prior=rows.find(r=>r.name===name), rev=prior?.revision??0
      if(revision!==rev)throw Error('方案已变更，请重新载入 / Blueprint changed. Reload the saved version.')
      if(!prior&&rows.length>=48)throw Error('最多保存 48 个方案 / Up to 48 blueprints can be saved')
      const saved={name,config,revision:rev+1}
      this.store.set('blueprints',[...rows.filter(r=>r.name!==name),saved])
      return saved
    })
  }
  deleteBlueprint(name:unknown,revision:unknown){
    if(!validBlueprintName(name))throw Error('无效方案名 / Invalid blueprint name')
    this.store.transaction(()=>{
      const rows=this.store.get<SavedBlueprint[]>('blueprints',[])
      if(!rows.some(r=>r.name===name&&r.revision===revision))throw Error('方案已变更，请重新载入 / Blueprint changed. Reload the saved version.')
      this.store.set('blueprints',rows.filter(r=>r.name!==name))
    })
  }
  saveFormula(input:unknown){
    if(typeof input!=='string')throw Error('算式须为文本 / Expected an expression')
    const expression=input.trim()
    calculateFormula(expression)
    return this.store.transaction(()=>{
      const saved=[expression,...this.store.get<string[]>('scratchpadHistory',[]).filter(s=>s!==expression)].slice(0,20)
      this.store.set('scratchpadHistory',saved)
      return saved
    })
  }
  savePlacement(answers:unknown,revision:unknown) {
    if(!Array.isArray(answers)||answers.length!==placementQuestions.length)throw Error('请完成二十四题自测 / Complete all twenty-four placement questions')
    assessPlacement(answers)
    this.store.transaction(()=>{
      const saved=this.store.get('placement',{answers:[] as number[],revision:0})
      if(revision!==saved.revision)throw Error('自测已更新，请刷新后复核 / Placement changed; refresh and review')
      this.store.set('placement',{answers,revision:saved.revision+1})
    })
  }

  saveStudyPlan(hoursPerWeek:unknown,revision:unknown):StudyPlan {
    if(typeof hoursPerWeek!=='number'||!Number.isSafeInteger(hoursPerWeek)||hoursPerWeek<1||hoursPerWeek>40)
      throw Error('每周目标学时需为 1 至 40 的整数 / Weekly hours must be an integer between 1 and 40')
    return this.store.transaction(()=>{
      const saved=this.store.get<StudyPlan>('studyPlan',defaultStudyPlan)
      if(!Number.isSafeInteger(revision)||revision!==saved.revision)
        throw Error('学习计划已变更，请刷新后复核 / Study plan changed; refresh and retry')
      const next:StudyPlan={hoursPerWeek,revision:saved.revision+1,updatedAt:new Date().toISOString()}
      this.store.set('studyPlan',next)
      return next
    })
  }

  learningReport() {
    return learningReport(
      this.catalog,
      this.store.evidence(),
      this.store.runs(),
      this.store.sweeps(),
      this.store.get<StudyPlan>('studyPlan',defaultStudyPlan),
      this.store.get<TrackId>('activeTrack','all'),
      this.store.get<ReviewItem[]>('reviews',[]),
      this.store.get<string[]>('fastTrackedLessons',[]),
    )
  }

  private closeDrill(attempt:DrillAttempt,now:number) {
    const history=this.store.get<DrillSession[]>('drillSessions',[])
    this.store.set('drillSessions',[finishDrill(this.catalog,attempt,now),...history].slice(0,drillLimit))
    this.store.set('drillActive',null)
  }
  drillStatus():DrillStatus {
    return this.store.transaction(()=>{
      let attempt=this.store.get<DrillAttempt|null>('drillActive',null)
      if(attempt && Date.now()>=attempt.deadline){this.closeDrill(attempt,Date.now());attempt=null}
      const history=this.store.get<DrillSession[]>('drillSessions',[]).map(session=>({session,results:drillResults(this.catalog,session)}))
      return {active:attempt?{attempt,questions:drillQuestions(this.catalog,attempt)}:undefined,history}
    })
  }
  beginDrill(setup:unknown) {
    this.store.transaction(()=>{
      const latest=this.store.get<DrillAttempt|null>('drillActive',null)
      if(latest && Date.now()<latest.deadline)throw Error('已有自测进行中 / A drill is already in progress')
      if(latest)this.closeDrill(latest,Date.now())
      const attempt=startDrill(this.catalog,this.store.evidence(),this.store.get('fastTrackedLessons',[]),setup,randomUUID(),Date.now())
      this.store.set('drillActive',attempt)
    })
    return this.drillStatus()
  }
  submitDrill(id:string,item?:string,answer?:string,finish=false) {
    this.store.transaction(()=>{
      const active=this.store.get<DrillAttempt|null>('drillActive',null)
      if(active?.id!==id){
        if(this.store.get<DrillSession[]>('drillSessions',[]).some(s=>s.id===id))return
        throw Error('自测场次已变更 / Drill session changed')
      }
      const now=Date.now()
      if(now<active.deadline && item!==undefined){
        if(!active.ids.includes(item)||typeof answer!=='string'||answer.length>256)throw Error('作答内容无效 / Invalid drill answer')
        active.answers[item]=answer
      }
      if(finish || now>=active.deadline)this.closeDrill(active,now)
      else this.store.set('drillActive',active)
    })
    return this.drillStatus()
  }
  overview(): Overview {
    return {
      profileId: this.profileScopeId(),
      scratchpadHistory:this.store.get<string[]>('scratchpadHistory',[]),
      bookmarks:this.store.get<string[]>('bookmarks',[]),
      activeTrack:this.store.get<TrackId>('activeTrack','all'),
      blueprints:this.store.get<SavedBlueprint[]>('blueprints',[]),
      placement:this.store.get('placement',{answers:[],revision:0}),
      studyPlan:this.store.get<StudyPlan>('studyPlan',defaultStudyPlan),
      sweeps:this.store.sweeps(),
      profileRevision: this.store.get('profileRevision', 0),
      catalog: {
        ...this.catalog,
        lessons: this.catalog.lessons.map((l) => ({
          ...l,
          exercises: l.exercises.map(sanitizeExerciseForClient),
        })),
      },
      currentLesson: this.store.get('currentLesson', this.catalog.lessons[0]?.id ?? 'A00'),
      readLessons: this.store.get('readLessons', []),
      fastTrackedLessons: this.store.get('fastTrackedLessons', []),
      profile: this.store.get('profile', {}),
      reviews: this.store.get('reviews', []),
      evidence: this.store.evidence(),
      measuredRooflinePoints: this.collectMeasuredRooflinePoints(),
    }
  }

  workspace(id: string): Workspace {
    const exercise = this.exercise(id)
    const draft = this.store.draft(id)
    const note = this.store.draft('note:' + id)
    return {
      attemptId: this.store.get('attempt:' + id, 'initial'),
      profileId: this.profileScopeId(),
      exercise: sanitizeExerciseForClient(exercise),
      draft: draft?.code ?? exercise.starter,
      revision: draft?.revision ?? 0,
      note: note?.code ?? '',
      noteRevision: note?.revision ?? 0,
      runs: this.store.runs(id),
      hints: this.store.history<HelpLevel>(id, 'hint'),
      answers: this.store.history<AnswerRecord>(id, 'answer'),
      messages: this.store.history(id, 'message'),
    }
  }

  selectLesson(lessonId: string): void {
    if (!this.catalog.lessons.some((l) => l.id === lessonId)) {
      throw Error(`Unknown lesson: ${lessonId}`)
    }
    this.store.set('currentLesson', lessonId)
  }

  readLesson(lessonId: string): void {
    const lesson = this.catalog.lessons.find((l) => l.id === lessonId)
    if (!lesson) throw Error(`Unknown lesson: ${lessonId}`)
    const currentRead = this.store.get<string[]>('readLessons', [])
    const firstExercise = lesson.exercises[0]
    this.store.transaction(() => {
      if (firstExercise && !currentRead.includes(lessonId)) {
        const ev: Evidence = {
          id: randomUUID(),
          attemptId: 'reading',
          exerciseId: firstExercise.id,
          concept: lessonId,
          kind: 'reading',
          source: 'learner',
          help: 'none',
          result: 'read',
          contentVersion: this.catalog.version,
          at: new Date().toISOString(),
        }
        this.store.record(firstExercise.id, 'evidence', ev)
      }
      this.store.set('currentLesson', lessonId)
      this.store.set('readLessons', [...new Set([...currentRead, lessonId])])
    })
  }

  private requireDiagnosis(ex:Exercise) {
    if (!ex.incident) return
    const attempt=this.store.get('attempt:'+ex.id,'initial')
    if (!this.store.history<AnswerRecord>(ex.id,'answer').some(a=>a.attemptId===attempt && a.status==='passed'))
      throw Error('请先完成本次尝试的根因诊断 / Diagnose the root cause for this attempt first')
  }

  saveDraft(id: string, code: string, revision: number): number {
    const ex=this.exercise(id)
    this.requireDiagnosis(ex)
    code=canonicalProject(ex,code)
    this.assertText(code)
    if (!Number.isSafeInteger(revision) || revision < 0) throw Error('Invalid draft revision')
    return this.store.saveDraft(id, code, revision)
  }

  saveNote(id: string, note: string, revision: number): number {
    this.exercise(id)
    this.assertText(note, 50000)
    if (!Number.isSafeInteger(revision) || revision < 0) throw Error('Invalid note revision')
    return this.store.saveDraft('note:' + id, note, revision)
  }

  saveProfile(profile: Record<string, string>, revision: number): number {
    const allowed = new Set(['background', 'goal', 'notes'])
    const clean: Record<string, string> = {}
    for (const [k, v] of Object.entries(profile)) {
      if (!allowed.has(k)) throw Error(`Unknown profile field: ${k}`)
      this.assertText(v, 4000)
      clean[k] = v
    }
    return this.store.transaction(() => {
      const currentRev = this.store.get('profileRevision', 0)
      if (!Number.isSafeInteger(revision) || revision !== currentRev) {
        throw Error('学习档案版本冲突 / Profile revision conflict')
      }
      this.store.set('profile', clean)
      this.store.set('profileRevision', currentRev + 1)
      return currentRev + 1
    })
  }

  private enqueueReviewIfNeeded(exercise: Exercise, status: CheckStatus, help: HelpLevel, runId?: string): void {
    const reviews = this.store.get<ReviewItem[]>('reviews', [])
    if(status!=='passed' && status!=='failed')return
    const prior=reviews.find(r=>r.exerciseId===exercise.id)
    const next={exerciseId:exercise.id,lessonId:exercise.lessonId,runId,...nextReview(prior,status==='passed',help,Date.now())}
    this.store.set('reviews',[...reviews.filter(r=>r.exerciseId!==exercise.id),next].sort((a,b)=>a.due.localeCompare(b.due)))
  }

  dismissReview(exerciseId: string): void {
    this.exercise(exerciseId)
    const reviews = this.store.get<ReviewItem[]>('reviews', [])
    this.store.set(
      'reviews',
      reviews.filter((r) => r.exerciseId !== exerciseId),
    )
  }

  private recordEvidence(
    exercise: Exercise,
    kind: Evidence['kind'],
    result: string,
    help: HelpLevel,
    source: 'program' | 'learner',
    extra: { runId?: string; answerId?: string; attemptId?:string } = {},
  ): void {
    const attemptId = this.store.get('attempt:' + exercise.id, 'initial')
    for (const concept of exercise.concepts.length ? exercise.concepts : [exercise.lessonId]) {
      const ev: Evidence = {
        id: randomUUID(),
        attemptId,
        exerciseId: exercise.id,
        concept,
        kind,
        dataSource: exercise.dataSource,
        source,
        help,
        result,
        contentVersion: this.catalog.version,
        testVersion: exercise.testVersion,
        at: new Date().toISOString(),
        ...extra,
      }
      this.store.record(exercise.id, 'evidence', ev)
    }
  }

  async start(
    id: string,
    code: string,
    config: Record<string, number> = {},
    prediction?: string,
    pinnedImage?: string,
  ): Promise<RunRecord> {
    if (this.closing) throw Error('AI Infra Lab is shutting down')
    const exercise = this.exercise(id)
    if (exercise.kind !== 'code' || !exercise.runtimeKey) {
      throw Error('Selected activity does not run in the container runner')
    }
    const parallel=parallelGrade(exercise)
    if (this.active.size >= parallelGradeLimit() || (this.active.size>0 && (!parallel || [...this.active.values()].some(r=>!r.parallel)))) {
      throw Error('已有运行中的实验，请等待完成或先取消 / Another run is already active')
    }
    this.assertText(code)
    if (exercise.requiresPrediction) {
      this.assertText(prediction ?? '', 2000)
      if (!prediction?.trim()) {
        throw Error('请先填写你的运行前预测，再点击运行 / Enter your prediction before running')
      }
    }
    if (exercise.incident) {
      code=canonicalProject(exercise,code)
      this.requireDiagnosis(exercise)
    }
    const cleanConfig: Record<string, number> = {}
    for (const [k, v] of Object.entries(config)) {
      if (!/^[a-zA-Z0-9_]{1,40}$/.test(k) || typeof v !== 'number' || !Number.isFinite(v)) {
        throw Error(`Invalid run config entry: ${k}`)
      }
      cleanConfig[k] = v
    }

    if ('world_size' in cleanConfig && (exercise.resourceProfile !== 'distributed-gloo' ||
        ![2, 3, 4].includes(cleanConfig.world_size!))) {
      throw Error('Gloo 实验只接受 2、3 或 4 个进程 / Gloo labs accept 2, 3 or 4 ranks')
    }
    if (fourRankLabs.has(id) && cleanConfig.world_size!==undefined && cleanConfig.world_size!==4) {
      throw Error('本题需要四个进程 / This exercise requires four ranks')
    }
    const help = this.store.help(id)
    const run: RunRecord = {
      id: randomUUID(),
      exerciseId: id,
      code,
      codeHash: createHash('sha256').update(code).digest('hex'),
      dataSource: exercise.dataSource,
      resourceProfile: exercise.resourceProfile ?? 'scalar-cpu',
      ...(prediction?.trim() ? { prediction: prediction.trim() } : {}),
      contentVersion: this.catalog.version,
      testVersion: exercise.testVersion,
      seed: Number.isSafeInteger(cleanConfig.seed) ? cleanConfig.seed! : 42,
      config: cleanConfig,
      attemptId: this.store.get('attempt:' + id, 'initial'),
      ...(pinnedImage ? {resolvedImageId:pinnedImage} : {}),
      environment: 'Pending environment inspection',
      run_status: 'queued',
      check_status: 'not_run',
      createdAt: new Date().toISOString(),
      events: [],
      log: '',
      help,
    }
    this.store.putRun(run)

    const abort = new AbortController()
    const done = Promise.resolve().then(async () => {
      try {
        const finished = await this.runner.execute(run, exercise, abort.signal, (partial) => {
          if (partial.run_status === 'running') this.store.putRun(partial)
        })
        this.store.transaction(() => {
          this.store.putRun(finished)
          if (finished.check_status === 'passed' || finished.check_status === 'failed') {
            this.recordEvidence(exercise, 'implementation', finished.check_status, finished.help, 'program', {
              runId: finished.id, attemptId:finished.attemptId,
            })
            this.enqueueReviewIfNeeded(exercise, finished.check_status, finished.help, finished.id)
          }
        })
      } catch (error) {
        this.store.putRun({
          ...this.store.run(run.id),
          run_status: abort.signal.aborted ? 'cancelled' : 'failed',
          check_status: 'inconclusive',
          reason: String(error),
          finishedAt: new Date().toISOString(),
        })
      } finally {
        this.active.delete(run.id)
      }
    })
    this.active.set(run.id, { abort, done, parallel })
    return run
  }

  async waitRun(runId: string): Promise<RunRecord> {
    await this.active.get(runId)?.done
    return this.store.run(runId)
  }

  run(runId: string): RunRecord {
    return this.store.run(runId)
  }

  cancel(runId: string): void {
    this.store.run(runId)
    this.active.get(runId)?.abort.abort()
  }

  answer(
    id: string,
    text: string,
    runId?: string,
  ): { status: CheckStatus; diagnostic: BilingualText } {
    const exercise = this.exercise(id)
    this.assertText(text, 12000)
    if (runId !== undefined && this.store.run(runId).exerciseId !== id) throw Error('运行属于其他练习 / Run belongs to another exercise')
    const trimmed = text.trim()
    if (!trimmed) throw Error('请先输入作答内容 / Answer cannot be empty')

    const help = this.store.help(id)
    let status: CheckStatus = 'inconclusive'
    let diagnostic: BilingualText = {
      zh: '已记录你的分析说明（开放解释题不做机器硬判，可向右侧导师请求点评）。',
      en: 'Saved your reflection (open explanations remain inconclusive; ask the Tutor for feedback).',
    }
    let evidenceKind: Evidence['kind'] = 'explanation'
    let source: 'program' | 'learner' = 'learner'

    if (exercise.incident) {
      if(runId!==undefined)throw Error('诊断属于本次尝试 / Diagnosis belongs to the current attempt')
      const quiz=exercise.incident.rootCauseQuiz
      if(!quiz.options.some(o=>o.id===trimmed))throw Error('请选择一个诊断选项 / Choose a diagnosis option')
      status=trimmed===quiz.correctOptionId?'passed':'failed'
      evidenceKind='diagnosis'
      source='program'
      diagnostic=status==='passed'?{zh:'诊断正确，可以修复模块并验证。',en:'Correct diagnosis. Repair the modules and verify the fix.'}:
        {zh:'请重新对照遥测与两个故障症状。',en:'Revisit the telemetry and both reported symptoms.'}
    } else if (exercise.kind === 'estimate' && exercise.estimate) {
      const evaluated = evaluateEstimate(trimmed, exercise.estimate)
      status = evaluated.status
      diagnostic = evaluated.diagnostic
      evidenceKind = 'estimate'
      source = 'program'
    } else if (exercise.kind === 'quiz' && exercise.quiz) {
      const correct = trimmed === exercise.quiz.correctOptionId
      status = correct ? 'passed' : 'failed'
      diagnostic = correct
        ? {
            zh: exercise.fastTrackSkipLesson
              ? '回答正确！已为你标记本节快速通关，可直接进入下一单元。'
              : '回答正确！',
            en: exercise.fastTrackSkipLesson
              ? 'Correct! Fast-track unlocked — you can jump straight to the next unit.'
              : 'Correct!',
          }
        : {
            zh: '选项不正确，请结合讲义中的关键概念再思考一下。',
            en: 'Not quite right — review the key concept in the lecture and try again.',
          }
      evidenceKind = 'quiz'
      source = 'program'
    } else if (exercise.kind !== 'explanation') {
      throw Error(`Activity ${id} (${exercise.kind}) does not accept text answers`)
    }

    const answerId = randomUUID()
    const record: AnswerRecord = {
      id: answerId,
      attemptId: this.store.get('attempt:' + id, 'initial'),
      ...(runId ? { runId } : {}),
      text: trimmed,
      status,
      diagnostic,
      contentVersion: this.catalog.version,
      testVersion: exercise.testVersion,
      at: new Date().toISOString(),
    }

    this.store.transaction(() => {
      this.store.record(id, 'answer', record)
      this.recordEvidence(exercise, evidenceKind, status, help, source, { answerId, runId })
      if (status === 'passed' && exercise.fastTrackSkipLesson) {
        const fast = this.store.get<string[]>('fastTrackedLessons', [])
        this.store.set('fastTrackedLessons', [...new Set([...fast, exercise.lessonId])])
        const read = this.store.get<string[]>('readLessons', [])
        this.store.set('readLessons', [...new Set([...read, exercise.lessonId])])
      }
      if (source === 'program') {
        this.enqueueReviewIfNeeded(exercise, status, help)
      }
    })

    return { status, diagnostic }
  }

  completeSimulator(
    id: string,
    summaryJson: string,
  ): { status: CheckStatus; diagnostic: BilingualText } {
    const exercise = this.exercise(id)
    if (exercise.kind !== 'simulator' || !exercise.simulator) {
      throw Error('Selected activity is not an interactive simulator exercise')
    }
    this.assertText(summaryJson, 16000)
    let payload: Record<string, unknown>
    try {
      const parsed = JSON.parse(summaryJson)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('Expected JSON object')
      payload = parsed as Record<string, unknown>
    } catch {
      throw Error('Invalid simulator exploration payload')
    }

    let passed = false
    let diagnostic: BilingualText
    const advanced = {'hybrid-attention':completedHybrid,'multimodal-pipeline':completedVision,'swizzle-pipeline':completedSwizzle,'cluster-router':completedRouter,'reliability-goodput':completedReliability,'attention-pattern':completedPattern,'quantization-error':completedQuant,'speculative-radix':completedSpec,'parallelism-4d':completedMesh,'topology-traffic':completedTopology}
    if (Object.hasOwn(simulatorEvidence, exercise.simulator.widget)) {
      const evidence = simulatorEvidence[exercise.simulator.widget as keyof typeof simulatorEvidence]
      passed = evidence.verify(payload.observations)
      diagnostic = passed ? evidence.summary : exercise.simulator.goalDescription
    } else if (Object.hasOwn(advanced,exercise.simulator.widget)) {
      passed=advanced[exercise.simulator.widget as keyof typeof advanced](payload.observations)
      diagnostic=passed?{zh:'已重新计算两组受控设置并核对观察结果。',en:'Recomputed both controlled settings and verified the observed change.'}:exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'moe-routing') {
      passed=completedRouting(payload.observations)
      diagnostic=passed ? {zh:'已核对相同路由轨迹的容量与丢弃差异。',en:'Verified capacity and drops on the same routing trace.'} : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'graph-fusion') {
      passed = completedFusion(payload.observations)
      diagnostic = passed ? {zh:'已核对四种模式的流量和生命周期。',en:'Verified traffic and lifetimes in all four modes.'} : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'serving-scheduler') {
      passed = completedServing(payload.observations)
      diagnostic = passed ? {"zh":"已核对相同请求轨迹下的两种调度。","en":"Verified both scheduling policies on the same arrival trace."} : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'capacity-planner') {
      passed = completedCapacity(payload.observations)
      diagnostic = passed ? { zh: '推理和训练方案均通过账本核对。', en: 'Both the inference and training plans meet their budgets.' } : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'pipeline-schedule') {
      passed = completedPipeline(payload.observations)
      diagnostic = passed ? {"zh":"已核对两种调度的激活峰值和气泡。","en":"Verified activation peaks and bubbles for both schedules."} : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'memory-waterfall') {
      passed = completedMemoryLedger(payload.observations)
      diagnostic = passed ? {"zh":"已核对重计算与优化器的两组对照。","en":"Verified both checkpointing and optimizer comparisons."} : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'gpu-coalescing') {
      passed = completedWarpAccess(payload.observations)
      diagnostic = passed ? { zh: '已核对合并、分裂和 Bank 冲突的访存记录。', en: 'Verified the coalesced, split and bank-conflicted accesses.' }
        : exercise.simulator.goalDescription
    } else if (exercise.simulator.widget === 'bit-layout') {
      const formatsVisited = Array.isArray(payload.formatsVisited) ? payload.formatsVisited.length : 0
      const flips = typeof payload.bitFlips === 'number' ? payload.bitFlips : 0
      passed = formatsVisited >= 2 && flips >= 1
      diagnostic = passed
        ? {
            zh: '已完成多精度位布局对比与位翻转探索！',
            en: 'Completed multi-format bit-layout comparison and bit-flip exploration!',
          }
        : {
            zh: '请至少切换对比 2 种浮点格式（如 FP16 与 BF16），并亲手点击翻转至少 1 个二进制位后再确认完成。',
            en: 'Switch between at least 2 float formats (e.g. FP16 & BF16) and flip at least 1 bit before completing.',
          }
    } else {
      const visitedMem = payload.visitedMemoryBound === true
      const visitedComp = payload.visitedComputeBound === true
      passed = visitedMem && visitedComp
      diagnostic = passed
        ? {
            zh: '已完成 Roofline 带宽受限区与算力受限区的双区域探索！',
            en: 'Explored both Memory-bound and Compute-bound regimes on the Roofline model!',
          }
        : {
            zh: '请拖动算术强度或机器带宽滑块，分别观察一次 Memory-bound（斜坡区）和一次 Compute-bound（平顶区）后再确认完成。',
            en: 'Adjust sliders to observe both the Memory-bound slope and Compute-bound roof before completing.',
          }
    }

    const status: CheckStatus = passed ? 'passed' : 'failed'
    const help = this.store.help(id)
    const answerId = randomUUID()
    this.store.transaction(() => {
      this.store.record(id, 'answer', {
        id: answerId,
        attemptId: this.store.get('attempt:' + id, 'initial'),
        text: summaryJson,
        status,
        diagnostic,
        contentVersion: this.catalog.version,
        testVersion: exercise.testVersion,
        at: new Date().toISOString(),
      } satisfies AnswerRecord)
      if (passed) {
        this.recordEvidence(exercise, 'simulation', 'passed', help, 'program', { answerId })
      }
    })
    return { status, diagnostic }
  }

  hint(id: string, level: HelpLevel): BilingualText {
    const exercise = this.exercise(id)
    const order: HelpLevel[] = ['concept', 'steps', 'formula', 'code', 'answer']
    const idx = order.indexOf(level)
    if (idx < 0) throw Error(`提示级别无效 / Invalid hint level: ${level}`)
    this.store.record(id, 'hint', level)
    if (level === 'answer' && exercise.kind === 'code') {
      if (exercise.projectFiles) {
        const files=exercise.projectFiles.filter(f=>f.editable).map(f=>f.name+'\n```python\n'+f.reference+'\n```').join('\n\n')
        return {zh:'分文件参考实现\n'+files,en:'Reference modules\n'+files}
      }
      return {
        zh: `参考实现：\n\`\`\`python\n${exercise.reference}\n\`\`\``,
        en: `Reference implementation:\n\`\`\`python\n${exercise.reference}\n\`\`\``,
      }
    }
    if (level === 'answer' && exercise.kind === 'estimate' && exercise.estimate) {
      return {
        zh: `标准参考值：${exercise.estimate.canonicalDisplay}`,
        en: `Canonical answer: ${exercise.estimate.canonicalDisplay}`,
      }
    }
    if (level === 'answer' && exercise.quiz) {
      return exercise.quiz.options.find(option => option.id === exercise.quiz!.correctOptionId)!.label
    }
    return exercise.hints[Math.min(idx, exercise.hints.length - 1)]!
  }

  beginIndependent(id: string): void {
    this.exercise(id)
    this.store.beginIndependent(id)
  }

  exportData(): string {
    return this.store.exportArchive(this.catalog.version)
  }

  importData(rawJson: string): { importedRuns: number; importedEvidence: number } {
    return importArchive(rawJson,this.catalog,this.store)
  }

  async close(): Promise<void> {
    this.closing = true
    await this.experiments.close()
    for (const item of this.active.values()) item.abort.abort()
    await Promise.allSettled([...this.active.values()].map((item) => item.done))
    await this.recovery?.catch(() => {})
    this.store.close()
    await this.releaseOwner()
  }
}
