import { DrillView } from './components/DrillView.tsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {BlueprintCalculator} from './components/BlueprintCalculator.tsx'
import {trackOptions,trackLessons,type TrackId} from './tracks.ts'
import {FormulaScratchpad} from './components/FormulaScratchpad.tsx'
import {BookmarkIcon,CalculatorIcon} from './components/Icons.tsx'
import { css } from './client-style.ts'
import { completesActivity } from './progress.ts'
import { CommandPalette, type SearchTarget } from './components/CommandPalette.tsx'
import { HardwareProvider } from './components/HardwarePanel.tsx'
import { MasteryRadar, PlacementPanel } from './components/MasteryRadar.tsx'
import { ActivityView } from './components/ActivityView.tsx'
import {
  AlertIcon,
  BellIcon,
  BookIcon,
  FastTrackIcon,
  InfraLabIcon,
  LabIcon,
  MentorIcon,
  RecordsIcon,
  SearchIcon,
  TopologyIcon,
} from './components/Icons.tsx'
import { LessonExplorer } from './components/LessonExplorer.tsx'
import { EnvironmentBanner } from './components/EnvironmentBanner.tsx'
import { GlossaryDrawer } from './components/GlossaryDrawer.tsx'
import { MarkdownView } from './components/MarkdownView.tsx'
import { MentorDrawer } from './components/MentorDrawer.tsx'
import { PrereqGraph } from './components/PrereqGraph.tsx'
import { RecordsView } from './components/RecordsView.tsx'
import { detectInitialLocale, persistLocale, pickText, tr } from './components/i18n.ts'
import type {
  BilingualText,
  CheckStatus,
  EnvironmentStatus,
  HelpLevel,
  InfraLabApi,
  Locale,
  Overview,
  RunRecord,
  Workspace,
} from './types.ts'

const useClientLayoutEffect=typeof document==='undefined'?useEffect:useLayoutEffect
let styleRefCount = 0

function useInfraLabStyles(): void {
  useClientLayoutEffect(() => {
    if (typeof document === 'undefined') return
    styleRefCount += 1
    let styleEl = document.head.querySelector(
      'style[data-ai-infra-lab-style]',
    ) as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.setAttribute('data-ai-infra-lab-style', '')
      styleEl.textContent = css
      document.head.appendChild(styleEl)
    } else if (styleEl.textContent !== css) {
      styleEl.textContent = css
    }
    return () => {
      styleRefCount = Math.max(0, styleRefCount - 1)
      if (styleRefCount === 0) {
        document.head.querySelector('style[data-ai-infra-lab-style]')?.remove()
      }
    }
  }, [])
}

function isRunActive(run: RunRecord | undefined): boolean {
  return run !== undefined && (run.run_status === 'queued' || run.run_status === 'running')
}

function formatError(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

interface DraftBuffer {
  exerciseId: string
  code: string
  savedCode: string
  revision: number
  note: string
  savedNote: string
  noteRevision: number
  conflictRemote?: Workspace
}

type MainTab = 'lesson' | 'activity' | 'records' | 'blueprint' | 'drill'

export function Workbench({ api }: { readonly api: InfraLabApi }) {
  useInfraLabStyles()

  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale())
  const [overview, setOverview] = useState<Overview>()
  const [environment, setEnvironment] = useState<EnvironmentStatus>()
  const [checkingEnv, setCheckingEnv] = useState(false)

  const [lessonId, setLessonId] = useState('')
  const [exerciseId, setExerciseId] = useState('')
  const [tab, setTab] = useState<MainTab>('lesson')
  const [filter,setFilter]=useState(''),[onlyStars,setOnlyStars]=useState(false),[selectedPlan,setSelectedPlan]=useState('')
  const [showTopology, setShowTopology] = useState(true)
  const [palette,setPalette]=useState(false),[term,setTerm]=useState(''),[selectedSweep,setSelectedSweep]=useState<string>()
  const [scratchOpen,setScratchOpen]=useState(false)
  const [glossaryOpen, setGlossaryOpen] = useState(false)
  const [mentorOpen, setMentorOpen] = useState(true)

  const [workspace, setWorkspace] = useState<Workspace>()
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [prediction, setPrediction] = useState('')
  const [selectedCode, setSelectedCode] = useState('')
  const [activeRun, setActiveRun] = useState<RunRecord>()
  const [hintTexts, setHintTexts] = useState<Partial<Record<HelpLevel, BilingualText>>>({})
  const [latestFeedback, setLatestFeedback] = useState<{
    exerciseId: string
    status: CheckStatus
    diagnostic: BilingualText
  }>()

  const [conflictWorkspace, setConflictWorkspace] = useState<Workspace>()
  const [saveStatus, setSaveStatus] = useState('')
  const [errorBanner, setErrorBanner] = useState('')
  const [busy, setBusy] = useState(false)
  const [mentorBusy, setMentorBusy] = useState(false)

  const mountedRef = useRef(true)
  const wsGenerationRef = useRef(0)
  const bufferRef = useRef<DraftBuffer | undefined>(undefined)
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const mainScrollRef = useRef<HTMLDivElement>(null)

  const switchLocale = (next: Locale) => {
    setLocale(next)
    persistLocale(next)
  }

  const reportError = (err: unknown) => {
    if (mountedRef.current) {
      setErrorBanner(formatError(err))
    }
  }

  useClientLayoutEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [lessonId, tab])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const refreshOverview = async (): Promise<Overview | undefined> => {
    const data = await api.overview()
    if (!mountedRef.current) return undefined
    setOverview(data)
    return data
  }

  const recheckEnvironment = async () => {
    setCheckingEnv(true)
    try {
      const env = await api.environment()
      if (mountedRef.current) setEnvironment(env)
    } catch (err) {
      reportError(err)
    } finally {
      if (mountedRef.current) setCheckingEnv(false)
    }
  }

  const openSearch=()=>{if(tab==='drill')return;setPalette(true);void refreshOverview().catch(reportError)}
  useEffect(()=>{
    const key=(e:globalThis.KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();openSearch()}}
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[api,tab])

  // Initial bootstrap
  useEffect(() => {
    void refreshOverview()
      .then((o) => {
        if (!o) return
        const initialLesson =
          o.catalog.lessons.find((l) => l.id === o.currentLesson) ?? o.catalog.lessons[0]
        if (initialLesson) {
          setLessonId(initialLesson.id)
          setExerciseId(initialLesson.exercises[0]?.id ?? '')
        }
      })
      .catch(reportError)

    void recheckEnvironment()
  }, [api])

  // Revision-guarded draft & note save without blind replay on uncertain error
  const flushSave = (): Promise<void> => {
    const buf = bufferRef.current
    if (!buf || buf.conflictRemote) return saveQueueRef.current

    const job = saveQueueRef.current.then(async () => {
      if (buf.conflictRemote) return

      if (buf.code !== buf.savedCode) {
        const submittedCode = buf.code
        const expectedRev = buf.revision
        try {
          const nextRev = await api.saveDraft(buf.exerciseId, submittedCode, expectedRev)
          buf.revision = nextRev
          buf.savedCode = submittedCode
        } catch (err) {
          // Uncertain outcome or revision conflict: read-only reconcile, never blind replay
          const remote = await api.workspace(buf.exerciseId)
          if (remote.draft === submittedCode) {
            buf.revision = remote.revision
            buf.savedCode = remote.draft
          } else {
            buf.conflictRemote = remote
            if (mountedRef.current && bufferRef.current === buf) {
              setConflictWorkspace(remote)
            }
            throw err
          }
        }
      }

      if (buf.note !== buf.savedNote) {
        const submittedNote = buf.note
        const expectedNoteRev = buf.noteRevision
        try {
          const nextNoteRev = await api.saveNote(
            buf.exerciseId,
            submittedNote,
            expectedNoteRev,
          )
          buf.noteRevision = nextNoteRev
          buf.savedNote = submittedNote
        } catch (err) {
          const remote = await api.workspace(buf.exerciseId)
          if (remote.note === submittedNote) {
            buf.noteRevision = remote.noteRevision
            buf.savedNote = remote.note
          } else {
            buf.conflictRemote = remote
            if (mountedRef.current && bufferRef.current === buf) {
              setConflictWorkspace(remote)
            }
            throw err
          }
        }
      }
    })

    saveQueueRef.current = job.catch((err) => {
      reportError(err)
    })
    return job
  }

  // Load workspace when exerciseId changes
  useEffect(() => {
    if (!exerciseId) return
    const gen = ++wsGenerationRef.current
    const abort = new AbortController()

    setSaveStatus('')
    setSelectedCode('')
    setConflictWorkspace(undefined)

    void flushSave()
      .catch(() => undefined)
      .then(() => api.workspace(exerciseId, abort.signal))
      .then((ws) => {
        if (!mountedRef.current || gen !== wsGenerationRef.current) return
        bufferRef.current = {
          exerciseId: ws.exercise.id,
          code: ws.draft,
          savedCode: ws.draft,
          revision: ws.revision,
          note: ws.note,
          savedNote: ws.note,
          noteRevision: ws.noteRevision,
        }
        setWorkspace(ws)
        setCode(ws.draft)
        setNote(ws.note)
        setActiveRun(ws.runs[0])
        setHintTexts({})
        // Restore local unsubmitted prediction memo per attempt
        try {
          const predKey = `ai-infra-lab:pred:${ws.profileId}:${ws.exercise.id}:${ws.attemptId}`
          setPrediction(localStorage.getItem(predKey) ?? '')
        } catch {
          setPrediction('')
        }
      })
      .catch((err) => {
        if (!abort.signal.aborted) reportError(err)
      })

    return () => {
      abort.abort()
    }
  }, [api, exerciseId])

  // Debounced auto-save when code or note changes
  useEffect(() => {
    const buf = bufferRef.current
    if (!buf || !workspace || buf.exerciseId !== workspace.exercise.id) return
    if (buf.code === buf.savedCode && buf.note === buf.savedNote) return

    const timer = setTimeout(() => {
      void flushSave()
        .then(() => {
          if (
            mountedRef.current &&
            bufferRef.current === buf &&
            buf.code === buf.savedCode &&
            buf.note === buf.savedNote
          ) {
            setSaveStatus(tr(locale, '草稿已保存', 'Saved'))
          }
        })
        .catch(() => undefined)
    }, 600)

    return () => clearTimeout(timer)
  }, [code, note, workspace, locale])

  // Poll active container run until terminal state
  useEffect(() => {
    if (!activeRun || !isRunActive(activeRun)) return
    let cancelled = false
    let inFlight = false
    const abort = new AbortController()

    const pollOnce = async () => {
      if (inFlight || cancelled) return
      inFlight = true
      try {
        const updated = await api.run(activeRun.id, abort.signal)
        if (cancelled || !mountedRef.current) return
        if (isRunActive(updated)) {
          setActiveRun(updated)
        } else {
          const [freshWs] = await Promise.all([
            api.workspace(updated.exerciseId, abort.signal),
            refreshOverview(),
          ])
          if (!cancelled && mountedRef.current) {
            setWorkspace((prev) =>
              prev && prev.exercise.id === freshWs.exercise.id
                ? { ...prev, runs: freshWs.runs, messages: freshWs.messages }
                : prev,
            )
            setActiveRun(updated)
          }
        }
      } catch (err) {
        if (!abort.signal.aborted && !cancelled) reportError(err)
      } finally {
        inFlight = false
      }
    }

    const interval = setInterval(() => {
      void pollOnce()
    }, 700)

    return () => {
      cancelled = true
      abort.abort()
      clearInterval(interval)
    }
  }, [api, activeRun?.id, activeRun?.run_status])

  const updateCode = (next: string) => {
    setCode(next)
    setSaveStatus(tr(locale, '未保存…', 'Editing…'))
    if (bufferRef.current && bufferRef.current.exerciseId === exerciseId) {
      bufferRef.current.code = next
    }
  }

  const updateNote = (next: string) => {
    setNote(next)
    setSaveStatus(tr(locale, '未保存…', 'Editing…'))
    if (bufferRef.current && bufferRef.current.exerciseId === exerciseId) {
      bufferRef.current.note = next
    }
  }

  const updatePrediction = (next: string) => {
    setPrediction(next)
    if (workspace) {
      try {
        const predKey = `ai-infra-lab:pred:${workspace.profileId}:${workspace.exercise.id}:${workspace.attemptId}`
        if (next) localStorage.setItem(predKey, next)
        else localStorage.removeItem(predKey)
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  const selectLesson = async (nextLessonId: string, preferredExerciseId?: string) => {
    if (!overview) return
    const targetLesson = overview.catalog.lessons.find((l) => l.id === nextLessonId)
    if (!targetLesson) return
    setErrorBanner('')
    setLessonId(targetLesson.id)
    const nextEx =
      preferredExerciseId ??
      targetLesson.exercises[0]?.id ??
      ''
    setExerciseId(nextEx)
    if (preferredExerciseId) {
      setTab('activity')
    } else if (tab === 'records'||tab==='blueprint') {
      setTab('lesson')
    }
    try {
      await api.selectLesson(targetLesson.id)
    } catch (err) {
      reportError(err)
    }
  }

  const runGuardedAction = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setErrorBanner('')
    try {
      await fn()
    } catch (err) {
      reportError(err)
    } finally {
      if (mountedRef.current) setBusy(false)
    }
  }

  if (!overview) {
    return (
      <main className="ai-infra-lab">
        <div className="ail-loading-shell">
          <div className="ail-spinner" aria-hidden="true" />
          <p>{tr(locale, '正在加载 AI Infra Lab 算力与系统实验室…', 'Loading AI Infra Lab…')}</p>
          {errorBanner && (
            <div className="ail-error-banner" role="alert">
              <span>{errorBanner}</span>
              <button
                type="button"
                className="ail-btn ail-btn-sm"
                onClick={() => {
                  setErrorBanner('')
                  void refreshOverview().catch(reportError)
                }}
              >
                {tr(locale, '重试', 'Retry')}
              </button>
            </div>
          )}
        </div>
      </main>
    )
  }

  const pickTarget=(r:SearchTarget)=>{
    setPalette(false);setSelectedSweep(r.sweep)
    if(r.kind==='blueprint'){setSelectedPlan(r.blueprint!);setTab('blueprint');return}
    if(r.kind==='track'&&r.track){setFilter('');setOnlyStars(false);void runGuardedAction(async()=>{await api.setActiveTrack(r.track!);await refreshOverview()});return}
    if(r.kind==='term'){setTerm(r.term!);setGlossaryOpen(true);return}
    setGlossaryOpen(false)
    void selectLesson(r.lesson,r.exercise)
    if(!r.exercise)setTab('lesson')
    requestAnimationFrame(()=>{
      const target=r.sweep?'.ail-sweep':r.kind==='simulator'?'.ail-lesson-stack .ail-explorer, .ail-lesson-stack .ail-sim-card':null
      if(target)mainScrollRef.current?.querySelector(target)?.scrollIntoView({block:'center'})
    })
  }
  const lessons = overview.catalog.lessons
  const currentLessonIndex = Math.max(
    0,
    lessons.findIndex((l) => l.id === lessonId),
  )
  const currentLesson = lessons[currentLessonIndex] ?? lessons[0]
  const nextLesson = lessons[currentLessonIndex + 1]
  const isCurrentLessonRead = currentLesson
    ? overview.readLessons.includes(currentLesson.id)
    : false
  const fastTrackExercise = currentLesson?.exercises.find((e) => e.fastTrackSkipLesson)

  const stageTitles: Record<string, BilingualText> = {
    A: { zh: '数值与硬件基础', en: 'Numerics & Hardware' },
    B: { zh: '加速器访存与分块', en: 'Accelerator Memory & Tiling' },
    C: { zh: '训练显存账本与混合精度', en: 'Training Memory & AMP' },
    D: { zh: '分布式通信与并行策略', en: 'Distributed Communication' },
    E: { zh: '推理服务调度与容量规划', en: 'Inference & Capacity Planning' },
    F: { zh: '编译捕获与计算图融合', en: 'Compilation & Graph Fusion' },
    G: { zh: '前沿模型系统架构', en: 'Modern Model Systems' },
    H: { zh: '线上故障排查', en: 'Incident Diagnosis' },
    I:{zh:'量化与低比特算子',en:'Quantization & Low-Bit Kernels'},J:{zh:'投机与分离推理',en:'Speculative & Split Serving'},
    K:{zh:'后训练与混合并行',en:'Post-Training & Hybrid Parallelism'},L:{zh:'数据与网络拓扑',en:'Data & Interconnect Topology'},
    M:{zh:'跨模块综合排障',en:'Cross-Module Incidents'},
    N:{zh:'长上下文与分层缓存',en:'Long Context and Tiered Memory'},
    O:{zh:'多模态流水线',en:'Multimodal Pipelines'},
    P:{zh:'内核布局与流水编排',en:'Kernel Layout and Pipelining'},
    Q:{zh:'多租户服务与路由',en:'Multi-Tenant Serving and Routing'},
    R:{zh:'集群可靠性',en:'Cluster Reliability'},
    S:{zh:'跨模块故障排查',en:'Cross-Module Diagnosis'},
    T:{zh:'编译后端与寄存器',en:'Compiler Backends and Registers'},
    U:{zh:'稀疏与旋转量化',en:'Sparsity and Rotation Quantization'},
    V:{zh:'计算通信重叠',en:'Compute and Communication Overlap'},
    W:{zh:'向量检索与重排',en:'Vector Retrieval and Reranking'},
    Y:{zh:'集群能效与成本',en:'Cluster Energy and Cost'},
    Z:{zh:'跨层级联故障',en:'Cross-Layer Cascading Failures'},
    AA:{zh:'推理链与测试时算力',en:'Test-Time Compute and Reasoning'},
    AB:{zh:'大规模 RLVR 分布式训练',en:'Large-Scale RLVR Training'},
    AC:{zh:'扩散模型与视频生成',en:'Diffusion and Video Systems'},
    AD:{zh:'训练存储与异步检查点',en:'Training Storage and Checkpoints'},
    AE:{zh:'推理安全与语法护栏',en:'Serving Safety and Guardrails'},
    AF:{zh:'五文件全栈综合排障',en:'Full-Stack Capstone Engineering'},
  }
  const activeStage = currentLesson?.stage ?? overview.catalog.stage
  const activeStageTitle = stageTitles[activeStage]

  const stageGroups: Array<{ stage: string; items: typeof lessons }> = []
  const pathUnits=trackLessons(lessons,overview.activeTrack??'all')
  const doneUnits=pathUnits.filter(l=>l.exercises.every(ex=>overview.evidence.some(ev=>ev.exerciseId===ex.id&&completesActivity(ev)))).length
  const query=filter.trim().normalize('NFKC').toLowerCase(),stars=overview.bookmarks??[]
  for (const item of pathUnits.filter(l=>(!onlyStars||stars.includes(l.id))&&[l.id,l.title.zh,l.title.en].join(' ').normalize('NFKC').toLowerCase().includes(query))) {
    const last = stageGroups[stageGroups.length - 1]
    if (last && last.stage === item.stage) {
      last.items.push(item)
    } else {
      stageGroups.push({ stage: item.stage, items: [item] })
    }
  }

  return (
    <HardwareProvider key={overview.profileId} profileId={overview.profileId}><main className="ai-infra-lab">
      {tab!=='drill'&&palette&&<CommandPalette bookmarks={stars} blueprints={overview.blueprints??[]} catalog={overview.catalog} sweeps={overview.sweeps} locale={locale} onPick={pickTarget} onClose={()=>setPalette(false)}/>}
      {tab!=='drill'&&scratchOpen&&<aside className="ail-card ail-scratch-drawer" role="dialog" aria-label={tr(locale,'算账草稿','Scratchpad')} onKeyDown={e=>{if(e.key==='Escape')setScratchOpen(false)}}><button className="ail-btn" onClick={()=>setScratchOpen(false)}>{tr(locale,'关闭','Close')}</button><FormulaScratchpad locale={locale} history={overview.scratchpadHistory??[]} onSave={async s=>{const h=await api.saveFormula(s);await refreshOverview();return h}}/></aside>}
      {/* Top Bar */}
      <header className="ail-topbar">
        <div className="ail-brand">
          <span className="ail-brand-icon" aria-hidden="true">
            <InfraLabIcon size={17} />
          </span>
          <div>
            <h1 className="ail-brand-title">
              {tr(locale, 'AI Infra Lab · 算力与系统实验室', 'AI Infra Lab')}
            </h1>
            <small className="ail-brand-sub">
              {activeStageTitle
                ? tr(
                    locale,
                    `阶段 ${activeStage} · ${activeStageTitle.zh}`,
                    `Stage ${activeStage} · ${activeStageTitle.en}`,
                  )
                : tr(
                    locale,
                    `阶段 ${activeStage} · 定量算账、内存局部性与 Roofline 实证`,
                    `Stage ${activeStage} · Quantitative Systems, Memory Locality & Roofline`,
                  )}
            </small>
          </div>
        </div>

        <div className="ail-topbar-actions"><button className="ail-btn ail-btn-sm ail-scratch-trigger" disabled={tab==='drill'} aria-expanded={tab!=='drill'&&scratchOpen} onClick={()=>setScratchOpen(!scratchOpen)}><CalculatorIcon/>{tr(locale,'算账草稿','Scratchpad')}</button>
          <button
            type="button"
            className="ail-btn ail-btn-sm ail-search-trigger"
            disabled={tab==='drill'} onClick={openSearch}
          >
            <SearchIcon size={13} />
            <span>{tr(locale, '搜索', 'Search')}</span>
            <span className="ail-kbd">Ctrl K</span>
          </button>
          <button
            type="button"
            className={`ail-btn ail-btn-sm ${showTopology ? 'ail-btn-active' : ''}`}
            onClick={() => setShowTopology((v) => !v)}
          >
            <TopologyIcon size={13} />
            <span>{tr(locale, '依赖拓扑', 'Topology')}</span>
          </button>

          <button
            type="button"
            className={`ail-btn ail-btn-sm ${glossaryOpen ? 'ail-btn-active' : ''}`}
            disabled={tab==='drill'} onClick={() => setGlossaryOpen((v) => !v)}
          >
            <BookIcon size={13} />
            <span>
              {tr(locale, '术语词典', 'Glossary')} ({overview.catalog.glossary.length})
            </span>
          </button>

          <button
            type="button"
            className={`ail-btn ail-btn-sm ${mentorOpen ? 'ail-btn-active' : ''}`}
            disabled={tab==='drill'} onClick={() => setMentorOpen((v) => !v)}
          >
            <MentorIcon size={13} />
            <span>{tr(locale, 'AI 导师', 'Mentor')}</span>
          </button>

          <div
            className="ail-locale-switch"
            role="group"
            aria-label={tr(locale, '界面语言切换', 'Language Switcher')}
          >
            <button
              type="button"
              className={locale === 'zh' ? 'is-active' : ''}
              onClick={() => switchLocale('zh')}
            >
              中文
            </button>
            <button
              type="button"
              className={locale === 'en' ? 'is-active' : ''}
              onClick={() => switchLocale('en')}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Environment 3-state Banner */}
      <EnvironmentBanner
        environment={environment}
        locale={locale}
        checking={checkingEnv}
        onRecheck={() => void recheckEnvironment()}
      />

      {/* Error & Conflict Alerts */}
      {errorBanner && (
        <div className="ail-error-banner" role="alert">
          <span className="ail-error-banner-text">
            <AlertIcon size={14} />
            <span>{errorBanner}</span>
          </span>
          <button
            type="button"
            className="ail-btn ail-btn-ghost ail-btn-xs"
            onClick={() => setErrorBanner('')}
          >
            {tr(locale, '关闭', 'Dismiss')}
          </button>
        </div>
      )}

      {conflictWorkspace && (
        <div className="ail-conflict-banner" role="alert">
          <div>
            <strong>
              {tr(
                locale,
                '检测到草稿修订冲突或未确认写入：为保护数据，未自动覆盖服务端内容。',
                'Draft revision mismatch detected: automatic overwrite was halted to protect your work.',
              )}
            </strong>
          </div>
          <div className="ail-conflict-actions">
            <button
              type="button"
              className="ail-btn ail-btn-primary ail-btn-xs"
              onClick={() => {
                if (bufferRef.current) {
                  bufferRef.current.revision = conflictWorkspace.revision
                  bufferRef.current.savedCode = conflictWorkspace.draft
                  bufferRef.current.noteRevision = conflictWorkspace.noteRevision
                  bufferRef.current.savedNote = conflictWorkspace.note
                  bufferRef.current.conflictRemote = undefined
                }
                setConflictWorkspace(undefined)
                void flushSave()
              }}
            >
              {tr(locale, '基于最新修订保存本地修改', 'Keep Local Edits & Save')}
            </button>
            <button
              type="button"
              className="ail-btn ail-btn-xs"
              onClick={() => {
                bufferRef.current = {
                  exerciseId: conflictWorkspace.exercise.id,
                  code: conflictWorkspace.draft,
                  savedCode: conflictWorkspace.draft,
                  revision: conflictWorkspace.revision,
                  note: conflictWorkspace.note,
                  savedNote: conflictWorkspace.note,
                  noteRevision: conflictWorkspace.noteRevision,
                }
                setCode(conflictWorkspace.draft)
                setNote(conflictWorkspace.note)
                setConflictWorkspace(undefined)
              }}
            >
              {tr(locale, '采用服务端版本', 'Use Server Version')}
            </button>
          </div>
        </div>
      )}

      {/* 3-Pane Body */}
      <div className="ail-layout">
        {/* Left Sidebar: Lessons List */}
        <nav
          className="ail-lesson-nav"
          aria-label={tr(locale, '课程单元目录', 'Course Curriculum')}
        >
          <div className="ail-nav-section-label">
            {tr(locale, '课程单元', 'Curriculum')}
          </div>

          <div className="ail-track-controls"><label>{tr(locale,'学习路径','Learning track')}<select value={overview.activeTrack??'all'} disabled={busy} onChange={e=>{const id=e.target.value as TrackId;void runGuardedAction(async()=>{await api.setActiveTrack(id);await refreshOverview()})}}>{trackOptions.map(t=><option key={t.id} value={t.id}>{t.name[locale]}</option>)}</select></label>
            <input type="search" aria-label={tr(locale,'筛选单元','Filter lessons')} placeholder={tr(locale,'筛选编号或标题','Filter ID or title')} value={filter} onChange={e=>setFilter(e.target.value)}/>
            <label><input type="checkbox" checked={onlyStars} onChange={e=>setOnlyStars(e.target.checked)}/>{tr(locale,'仅看收藏','Bookmarked only')}</label>
            {overview.activeTrack&&overview.activeTrack!=='all'&&<label>{tr(locale,'路径完成','Track completion')} {doneUnits}/{pathUnits.length}<progress max={pathUnits.length} value={doneUnits}/></label>}
          </div>
          <div className="ail-lesson-list">
            {stageGroups.length===0&&<p>{tr(locale,'没有匹配的单元','No matching units')}</p>}
            {stageGroups.map((group) => {
              const groupMeta = stageTitles[group.stage]
              return (
                <div key={group.stage} className="ail-stage-group">
                  <div className="ail-stage-group-head">
                    {groupMeta
                      ? tr(
                          locale,
                          `阶段 ${group.stage} · ${groupMeta.zh}`,
                          `Stage ${group.stage} · ${groupMeta.en}`,
                        )
                      : `${tr(locale, '阶段', 'Stage')} ${group.stage}`}
                  </div>
                  {group.items.map((item) => {
                    const active = item.id === currentLesson?.id
                    const read = overview.readLessons.includes(item.id)
                    const fast = overview.fastTrackedLessons.includes(item.id)
                    const doneCount = item.exercises.filter((ex) =>
                      overview.evidence.some(
                        (ev) => ev.exerciseId === ex.id && completesActivity(ev),
                      ),
                    ).length

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`ail-lesson-item ${active ? 'is-active' : ''}`}
                        onClick={() => void selectLesson(item.id)}
                      >
                        <div className="ail-lesson-item-top">
                          <span className="ail-lesson-code">{item.id}</span>
                          <span className="ail-lesson-progress">
                            {fast
                              ? <FastTrackIcon size={11}/>
                              : doneCount === item.exercises.length && item.exercises.length > 0
                                ? '✓'
                                : read
                                  ? '●'
                                  : ''}
                            {item.exercises.length > 0 ? ` ${doneCount}/${item.exercises.length}` : ''}
                          </span>
                        </div>
                        <div className="ail-lesson-item-title">{pickText(item.title, locale)}</div>
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>

          {overview.reviews.length > 0 && (
            <button
              type="button"
              className="ail-review-shortcut"
              onClick={() => setTab('records')}
            >
              <BellIcon size={13} />
              <span>
                {tr(
                  locale,
                  `${overview.reviews.length} 项待复习提醒 →`,
                  `${overview.reviews.length} Review Items Due →`,
                )}
              </span>
            </button>
          )}
        </nav>

        {/* Center Main Scrollable Area */}
        <div ref={mainScrollRef} className="ail-main-pane">
          {showTopology && (
            <PrereqGraph
              lessons={lessons}
              currentLessonId={currentLesson?.id ?? ''}
              readLessons={overview.readLessons}
              fastTrackedLessons={overview.fastTrackedLessons}
              evidence={overview.evidence}
              locale={locale}
              onSelectLesson={(id) => void selectLesson(id)}
            />
          )}

          {showTopology&&tab==='lesson'&&<details className="ail-card ail-overview-diagnostics"><summary>{tr(locale,'能力总览与起点自测','Mastery overview and placement')}</summary>
            <MasteryRadar overview={overview} locale={locale} onJump={id=>{void selectLesson(id);setTab('lesson')}}/>
            <PlacementPanel locale={locale} saved={overview.placement.answers} onSave={async answers=>{await api.savePlacement(answers,overview.placement.revision);await refreshOverview()}} onJump={id=>{void selectLesson(id);setTab('lesson')}}/></details>}
          {/* Primary Content View Tabs */}
          <div className="ail-main-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lesson'}
              className={`ail-main-tab ${tab === 'lesson' ? 'is-active' : ''}`}
              onClick={() => setTab('lesson')}
            >
              <BookIcon size={14} />
              <span>{tr(locale, '讲义与直觉模型', 'Lesson & Intuition')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'activity'}
              className={`ail-main-tab ${tab === 'activity' ? 'is-active' : ''}`}
              onClick={() => setTab('activity')}
            >
              <LabIcon size={14} />
              <span>
                {tr(locale, '实验与练习', 'Lab & Exercises')} (
                {currentLesson?.exercises.length ?? 0})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'records'}
              className={`ail-main-tab ${tab === 'records' ? 'is-active' : ''}`}
              onClick={() => setTab('records')}
            >
              <RecordsIcon size={14} />
              <span>{tr(locale, '学习档案与复习', 'Records & Reviews')}</span>
              {overview.reviews.length > 0 && (
                <span className="ail-tab-badge">{overview.reviews.length}</span>
              )}
            </button>
            <button type="button" role="tab" aria-selected={tab==='blueprint'} className={'ail-main-tab '+(tab==='blueprint'?'is-active':'')} onClick={()=>setTab('blueprint')}><TopologyIcon size={14}/><span>{tr(locale,'架构推演台','System Blueprint')}</span></button>
            <button type="button" role="tab" aria-selected={tab==='drill'} className={'ail-main-tab '+(tab==='drill'?'is-active':'')} onClick={()=>setTab('drill')}><LabIcon size={14}/><span>{tr(locale,'实战自测','Timed Drill')}</span></button>
          </div>
          {tab==='drill'&&<DrillView api={api} overview={overview} locale={locale} onJump={id=>void selectLesson(id)}/>}
          {tab==='blueprint'&&<BlueprintCalculator key={selectedPlan} initial={overview.blueprints?.find(p=>p.name===selectedPlan)} locale={locale} saved={overview.blueprints??[]} api={api} refresh={refreshOverview}/>}
          {/* TAB 1: LESSON VIEW */}
          {tab === 'lesson' && currentLesson && (
            <div className="ail-lesson-stack">
              <article className="ail-card ail-lesson-card">
                <div className="ail-lesson-header">
                  <div className="ail-ex-kicker">
                    <span className="ail-pill">
                      {currentLesson.id} · {tr(locale, '阶段', 'Stage')} {currentLesson.stage}
                    </span>
                    {isCurrentLessonRead && (
                      <span className="ail-pill ail-pill-ok">
                        {tr(locale, '✓ 已读', '✓ Read')}
                      </span>
                    )}
                    {overview.fastTrackedLessons.includes(currentLesson.id) && (
                      <span className="ail-pill ail-pill-accent">
                        <FastTrackIcon size={11} />
                        <span>{tr(locale, '快速通关', 'Fast-Tracked')}</span>
                      </span>
                    )}
                    {currentLesson.prerequisites.length > 0 && (
                      <span className="ail-muted">
                        {tr(locale, '前置单元：', 'Prerequisites: ')}
                        {currentLesson.prerequisites.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="ail-lesson-heading"><h2>{pickText(currentLesson.title, locale)}</h2><button className="ail-btn ail-star" aria-pressed={stars.includes(currentLesson.id)} aria-label={tr(locale,'收藏此单元','Bookmark this lesson')} disabled={busy} onClick={()=>void runGuardedAction(async()=>{await api.toggleBookmark(currentLesson.id);await refreshOverview()})}><BookmarkIcon/></button></div>
                  <p className="ail-lesson-summary">
                    {pickText(currentLesson.summary, locale)}
                  </p>
                </div>

                {fastTrackExercise &&
                  !overview.fastTrackedLessons.includes(currentLesson.id) && (
                    <div className="ail-fasttrack-callout">
                      <span className="ail-error-banner-text">
                        <FastTrackIcon size={14} />
                        <span>
                          {tr(
                            locale,
                            '已具备相关基础？可直接挑战本单元快速通关检定题跳过讲义。',
                            'Already know this topic? Take the Fast-Track Quiz to skip ahead.',
                          )}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="ail-btn ail-btn-xs"
                        onClick={() => {
                          setExerciseId(fastTrackExercise.id)
                          setTab('activity')
                        }}
                      >
                        {tr(locale, '挑战快速通关 →', 'Try Fast-Track →')}
                      </button>
                    </div>
                  )}

                {currentLesson.objectives.length > 0 && (
                  <div className="ail-objectives-box">
                    <strong>{tr(locale, '本节核心能力目标', 'Learning Objectives')}</strong>
                    <ul>
                      {currentLesson.objectives.map((obj, idx) => (
                        <li key={idx}>{pickText(obj, locale)}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <MarkdownView
                  markdown={pickText(currentLesson.body, locale)}
                  locale={locale}
                  glossary={overview.catalog.glossary}
                  onJumpLesson={(id) => void selectLesson(id)}
                />
              </article>

              {currentLesson.simulatorWidget && <LessonExplorer key={currentLesson.id} widget={currentLesson.simulatorWidget}
                locale={locale} measuredPoints={overview.measuredRooflinePoints} />}

              <div className="ail-lesson-footer">
                <button
                  type="button"
                  className="ail-btn ail-btn-primary"
                  disabled={busy}
                  onClick={() =>
                    void runGuardedAction(async () => {
                      await api.readLesson(currentLesson.id)
                      await refreshOverview()
                      if (currentLesson.exercises.length > 0) {
                        setTab('activity')
                      }
                    })
                  }
                >
                  {isCurrentLessonRead
                    ? tr(locale, '进入本单元实验与练习 →', 'Go to Lab & Exercises →')
                    : tr(
                        locale,
                        '✓ 标记讲义已读并进入练习 →',
                        '✓ Mark Lesson Read & Start Exercises →',
                      )}
                </button>

                {nextLesson && (
                  <button
                    type="button"
                    className="ail-btn"
                    onClick={() => void selectLesson(nextLesson.id)}
                  >
                    {tr(
                      locale,
                      `下一单元：${nextLesson.id} ${pickText(nextLesson.title, locale)} →`,
                      `Next: ${nextLesson.id} ${pickText(nextLesson.title, locale)} →`,
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVITY VIEW */}
          {tab === 'activity' && currentLesson && (
            <ActivityView scratchHistory={overview.scratchpadHistory??[]} onSaveFormula={async s=>{const h=await api.saveFormula(s);await refreshOverview();return h}} api={api} selectedSweep={selectedSweep}
              lesson={currentLesson}
              workspace={workspace}
              activeExerciseId={exerciseId}
              code={code}
              note={note}
              prediction={prediction}
              activeRun={activeRun}
              hintTexts={hintTexts}
              latestFeedback={latestFeedback}
              saveStatus={saveStatus}
              busy={busy}
              locale={locale}
              glossary={overview.catalog.glossary}
              environment={environment}
              evidence={overview.evidence}
              fastTrackedLessons={overview.fastTrackedLessons}
              measuredRooflinePoints={overview.measuredRooflinePoints}
              hasNextLesson={Boolean(nextLesson)}
              onSelectExercise={(id) => setExerciseId(id)}
              onCodeChange={updateCode}
              onResetStarter={() => {
                const targetStarter =
                  workspace?.exercise.id === exerciseId
                    ? workspace.exercise.starter
                    : (currentLesson.exercises.find((e) => e.id === exerciseId)?.starter ?? '')
                updateCode(targetStarter)
              }}
              onRestoreRunCode={(runCode) => updateCode(runCode)}
              onNoteChange={updateNote}
              onPredictionChange={updatePrediction}
              onCodeSelection={setSelectedCode}
              onStartRun={(config) =>
                void runGuardedAction(async () => {
                  if (!exerciseId) return
                  await flushSave().catch(() => undefined)
                  const created = await api.start(
                    exerciseId,
                    code,
                    config,
                    prediction.trim() ? prediction.trim() : undefined,
                  )
                  if (!mountedRef.current) return
                  setActiveRun(created)
                  if (!isRunActive(created)) {
                    const [freshWs] = await Promise.all([
                      api.workspace(exerciseId),
                      refreshOverview(),
                    ])
                    if (mountedRef.current) setWorkspace(freshWs)
                  }
                })
              }
              onCancelRun={(runId) =>
                void runGuardedAction(async () => {
                  await api.cancel(runId)
                  const latest = await api.run(runId)
                  if (mountedRef.current) setActiveRun(latest)
                })
              }
              onSelectRun={(run) => setActiveRun(run)}
              onSubmitAnswer={(text, runId) =>
                void runGuardedAction(async () => {
                  if (!exerciseId) return
                  const result = await api.answer(exerciseId, text, runId)
                  if (!mountedRef.current) return
                  setLatestFeedback({
                    exerciseId,
                    status: result.status,
                    diagnostic: result.diagnostic,
                  })
                  const [freshWs] = await Promise.all([
                    api.workspace(exerciseId),
                    refreshOverview(),
                  ])
                  if (mountedRef.current) setWorkspace(freshWs)
                })
              }
              onCompleteSimulator={(summaryJson) =>
                void runGuardedAction(async () => {
                  if (!exerciseId) return
                  const result = await api.completeSimulator(exerciseId, summaryJson)
                  if (!mountedRef.current) return
                  setLatestFeedback({
                    exerciseId,
                    status: result.status,
                    diagnostic: result.diagnostic,
                  })
                  const [freshWs] = await Promise.all([
                    api.workspace(exerciseId),
                    refreshOverview(),
                  ])
                  if (mountedRef.current) setWorkspace(freshWs)
                })
              }
              onRequestHint={(level) =>
                void runGuardedAction(async () => {
                  if (!exerciseId) return
                  const text = await api.hint(exerciseId, level)
                  if (!mountedRef.current) return
                  setHintTexts((prev) => ({ ...prev, [level]: text }))
                  const freshWs = await api.workspace(exerciseId)
                  if (mountedRef.current) setWorkspace(freshWs)
                })
              }
              onBeginIndependent={() =>
                void runGuardedAction(async () => {
                  if (!exerciseId) return
                  await flushSave().catch(() => undefined)
                  await api.beginIndependent(exerciseId)
                  const freshWs = await api.workspace(exerciseId)
                  if (!mountedRef.current) return
                  bufferRef.current = {
                    exerciseId: freshWs.exercise.id,
                    code: freshWs.draft,
                    savedCode: freshWs.draft,
                    revision: freshWs.revision,
                    note: freshWs.note,
                    savedNote: freshWs.note,
                    noteRevision: freshWs.noteRevision,
                  }
                  setWorkspace(freshWs)
                  setCode(freshWs.draft)
                  setNote(freshWs.note)
                  setActiveRun(freshWs.runs[0])
                  setHintTexts({})
                  setLatestFeedback(undefined)
                  setSaveStatus(
                    tr(
                      locale,
                      '✓ 已开启无提示独立新尝试',
                      '✓ Started fresh independent attempt',
                    ),
                  )
                })
              }
              onJumpNextLesson={() => {
                if (nextLesson) void selectLesson(nextLesson.id)
              }}
              onJumpLesson={(id) => void selectLesson(id)}
            />
          )}

          {/* TAB 3: RECORDS & DATA VIEW */}
          {tab === 'records' && (
            <RecordsView benchmarkApi={api} onReport={()=>api.learningReport()}
              overview={overview}
              locale={locale}
              busy={busy}
              onOpenReviewExercise={(targetLessonId, targetExId) => {
                void selectLesson(targetLessonId, targetExId)
              }}
              onDismissReview={(targetExId) =>
                void runGuardedAction(async () => {
                  await api.dismissReview(targetExId)
                  await refreshOverview()
                })
              }
              onSaveProfile={async (profileDraft, rev) => {
                await runGuardedAction(async () => {
                  await api.saveProfile(profileDraft, rev)
                  await refreshOverview()
                })
              }}
              onSaveStudyPlan={async (hoursPerWeek, rev) => {
                await runGuardedAction(async () => {
                  await api.saveStudyPlan(hoursPerWeek, rev)
                  await refreshOverview()
                })
              }}
              onJumpLesson={(targetLessonId) => {
                void selectLesson(targetLessonId)
                setTab('lesson')
              }}
              onExportData={async () => {
                return await api.exportData()
              }}
              onImportData={async (rawJson) => {
                const res = await api.importData(rawJson)
                await refreshOverview()
                if (exerciseId) {
                  const freshWs = await api.workspace(exerciseId)
                  if (mountedRef.current) setWorkspace(freshWs)
                }
                return res
              }}
            />
          )}
        </div>

        {/* Optional Glossary Drawer */}
        <GlossaryDrawer key={term+String(glossaryOpen)} initialQuery={term}
          open={tab!=='drill'&&glossaryOpen}
          glossary={overview.catalog.glossary}
          locale={locale}
          onClose={() => {setGlossaryOpen(false);setTerm('')}}
          onSelectLesson={(id) => void selectLesson(id)}
        />

        {/* Right Collapsible AI Mentor Drawer */}
        {tab!=='drill'&&<MentorDrawer
          open={mentorOpen}
          locale={locale}
          workspace={workspace}
          activeRun={activeRun}
          selectedCode={selectedCode}
          mentorBusy={mentorBusy}
          glossary={overview.catalog.glossary}
          onToggle={() => setMentorOpen((v) => !v)}
          onClearSelection={() => setSelectedCode('')}
          onAsk={async (questionText, mode, runId, focusStep, contextLocale) => {
            if (!exerciseId) return
            setMentorBusy(true)
            setErrorBanner('')
            try {
              await api.tutor(exerciseId, questionText, mode, runId, focusStep, contextLocale??locale)
              const freshWs = await api.workspace(exerciseId)
              if (mountedRef.current) {
                setWorkspace((prev) =>
                  prev && prev.exercise.id === freshWs.exercise.id
                    ? { ...prev, messages: freshWs.messages }
                    : freshWs,
                )
              }
            } catch (err) {
              reportError(err)
            } finally {
              if (mountedRef.current) setMentorBusy(false)
            }
          }}
          onJumpLesson={(id) => void selectLesson(id)}
        />}
      </div>
    </main></HardwareProvider>
  )
}
