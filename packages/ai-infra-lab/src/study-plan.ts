import { domainMastery, pillarMastery, type Mastery, type PillarId } from './diagnostics.ts'
import { prerequisitePaths } from './prereq-paths.ts'
import { completesActivity } from './progress.ts'
import { trackLessons, type TrackId } from './tracks.ts'
import type { BilingualText, Catalog, Evidence, ReviewItem } from './types.ts'

export interface StudyPlan {
  hoursPerWeek: number
  revision: number
  updatedAt: string
}

export const defaultStudyPlan: StudyPlan = {
  hoursPerWeek: 6,
  revision: 0,
  updatedAt: '',
}

export function validStudyPlan(v: unknown): v is StudyPlan {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const row = v as Record<string, unknown>
  return (
    Object.keys(row).length === 3 &&
    Number.isSafeInteger(row.hoursPerWeek) &&
    (row.hoursPerWeek as number) >= 1 &&
    (row.hoursPerWeek as number) <= 40 &&
    Number.isSafeInteger(row.revision) &&
    (row.revision as number) >= 1 &&
    typeof row.updatedAt === 'string' &&
    row.updatedAt.length <= 32 &&
    /^\d{4}-\d\d-\d\dT/.test(row.updatedAt) &&
    Number.isFinite(Date.parse(row.updatedAt))
  )
}

export interface StudyTask {
  lessonId: string
  exerciseId: string
  title: BilingualText
  reason: 'review' | 'weak-pillar' | 'ready-next' | 'track-next'
  reasonLabel: BilingualText
}

export interface StudySprint {
  trackId: TrackId
  totalUnits: number
  completedUnits: number
  independentUnits: number
  readinessPct: number
  remainingHours: number
  estimatedWeeks: number
  tasks: StudyTask[]
}

const MINUTES_PER_UNIT = 35

export function buildStudySprint(
  catalog: Catalog,
  evidence: readonly Evidence[],
  reviews: readonly ReviewItem[],
  activeTrack: TrackId,
  fastTracked: readonly string[],
  plan: StudyPlan,
): StudySprint {
  const scoped = trackLessons(catalog.lessons, activeTrack)
  const scopedIds = new Set(scoped.map((l) => l.id))
  const passed = new Set(evidence.filter(completesActivity).map((e) => e.exerciseId))
  const fastSet = new Set(fastTracked)

  const domainRows = domainMastery(catalog, [...evidence])
  const lessonLevel = new Map<string, Mastery>()
  const domainOfLesson = new Map<string, PillarId>()
  for (const row of domainRows) {
    for (const item of row.lessons) {
      lessonLevel.set(item.id, item.level)
      domainOfLesson.set(item.id, row.pillar)
    }
  }

  const completedAll = new Set(fastSet)
  for (const lesson of catalog.lessons) {
    if (lesson.exercises.length > 0 && lesson.exercises.every((ex) => passed.has(ex.id))) {
      completedAll.add(lesson.id)
    }
  }

  let completedUnits = 0
  let independentUnits = 0
  for (const lesson of scoped) {
    if (completedAll.has(lesson.id)) completedUnits++
    if (lessonLevel.get(lesson.id) === 'independent' || fastSet.has(lesson.id)) independentUnits++
  }

  const totalUnits = scoped.length
  const readinessPct = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0
  const remainingUnits = Math.max(0, totalUnits - completedUnits)
  const remainingHours = Number(((remainingUnits * MINUTES_PER_UNIT) / 60).toFixed(1))
  const weeklyHours = Math.max(1, plan.hoursPerWeek || defaultStudyPlan.hoursPerWeek)
  const estimatedWeeks = remainingUnits === 0 ? 0 : Math.max(1, Math.ceil(remainingHours / weeklyHours))

  const pillarRows = pillarMastery(catalog, [...evidence])
  const weakPillarSet = new Set(
    [...pillarRows]
      .sort((a, b) => a.independent / Math.max(1, a.total) - b.independent / Math.max(1, b.total))
      .slice(0, 3)
      .map((p) => p.id),
  )

  const { ready } = prerequisitePaths(catalog.lessons, scoped[0]?.id ?? 'A00', completedAll)
  const tasks: StudyTask[] = []
  const pickedLessons = new Set<string>()
  const lessonById = new Map(catalog.lessons.map((l) => [l.id, l]))

  // 1. Prioritize due review items within track (or global if track is 'all')
  for (const rev of reviews) {
    if (tasks.length >= 5) break
    if (activeTrack !== 'all' && !scopedIds.has(rev.lessonId)) continue
    if (pickedLessons.has(rev.lessonId)) continue
    const lesson = lessonById.get(rev.lessonId)
    if (!lesson) continue
    pickedLessons.add(lesson.id)
    tasks.push({
      lessonId: lesson.id,
      exerciseId: rev.exerciseId,
      title: lesson.title,
      reason: 'review',
      reasonLabel: { zh: '到期巩固', en: 'Due review' },
    })
  }

  // 2. Ready lessons belonging to weakest pillars
  for (const lesson of scoped) {
    if (tasks.length >= 5) break
    if (pickedLessons.has(lesson.id) || completedAll.has(lesson.id)) continue
    if (!ready.has(lesson.id)) continue
    const pillar = domainOfLesson.get(lesson.id)
    if (!pillar || !weakPillarSet.has(pillar)) continue
    pickedLessons.add(lesson.id)
    tasks.push({
      lessonId: lesson.id,
      exerciseId: lesson.exercises[0]?.id ?? `${lesson.id}-code`,
      title: lesson.title,
      reason: 'weak-pillar',
      reasonLabel: { zh: '薄弱支柱补强', en: 'Weak pillar focus' },
    })
  }

  // 3. Other prerequisite-ready lessons in track
  for (const lesson of scoped) {
    if (tasks.length >= 5) break
    if (pickedLessons.has(lesson.id) || completedAll.has(lesson.id)) continue
    if (!ready.has(lesson.id)) continue
    pickedLessons.add(lesson.id)
    tasks.push({
      lessonId: lesson.id,
      exerciseId: lesson.exercises[0]?.id ?? `${lesson.id}-code`,
      title: lesson.title,
      reason: 'ready-next',
      reasonLabel: { zh: '先修已就绪', en: 'Prerequisites ready' },
    })
  }

  // 4. Fallback: earliest incomplete units in track
  for (const lesson of scoped) {
    if (tasks.length >= 5) break
    if (pickedLessons.has(lesson.id) || completedAll.has(lesson.id)) continue
    pickedLessons.add(lesson.id)
    tasks.push({
      lessonId: lesson.id,
      exerciseId: lesson.exercises[0]?.id ?? `${lesson.id}-code`,
      title: lesson.title,
      reason: 'track-next',
      reasonLabel: { zh: '路径顺延', en: 'Next in track' },
    })
  }

  return {
    trackId: activeTrack,
    totalUnits,
    completedUnits,
    independentUnits,
    readinessPct,
    remainingHours,
    estimatedWeeks,
    tasks,
  }
}
