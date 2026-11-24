import { paired, type Settings } from './model-explorer.ts'

export const fullstackCapstoneAxes = {
  mode: ['naive_uncoordinated', 'fullstack_tuned'],
  concurrentTenants: [16, 32, 64, 128],
  kvTreeReuseRate: [0.25, 0.5, 0.75],
  ckptIntervalMin: [5, 15, 30],
  guardWindowTokens: [8, 16, 32],
} as const

export type FullStackCapstoneSettings = Settings<typeof fullstackCapstoneAxes>

export const fullstackCapstoneDefault: FullStackCapstoneSettings = {
  mode: 'naive_uncoordinated',
  concurrentTenants: 64,
  kvTreeReuseRate: 0.5,
  ckptIntervalMin: 15,
  guardWindowTokens: 16,
}

export function fullstackCapstoneLedger(s: FullStackCapstoneSettings) {
  const p99TtftMs =
    s.mode === 'naive_uncoordinated'
      ? 240 + 3.8 * s.concurrentTenants + 320 / s.ckptIntervalMin
      : 38 + 0.65 * s.concurrentTenants + 1.8 * s.guardWindowTokens
  const activeHbmPct = Math.min(
    99,
    s.mode === 'naive_uncoordinated'
      ? 54 + 0.36 * s.concurrentTenants
      : 38 + 0.24 * s.concurrentTenants * (1 - 0.5 * s.kvTreeReuseRate),
  )
  const slaGoodputPct =
    s.mode === 'naive_uncoordinated'
      ? Math.max(22, 82 - 0.26 * s.concurrentTenants - 48 / s.ckptIntervalMin)
      : Math.max(68, 99.2 - 0.08 * s.concurrentTenants - 0.1 * s.guardWindowTokens)
  const clusterTokPerSec =
    s.concurrentTenants * 42 * (slaGoodputPct / 100) * (1 + 0.35 * (s.mode === 'fullstack_tuned' ? s.kvTreeReuseRate : 0))
  return { p99TtftMs, activeHbmPct, slaGoodputPct, clusterTokPerSec }
}

export const completedFullStackCapstone = (raw: unknown) =>
  paired(
    fullstackCapstoneAxes,
    raw,
    'mode',
    (a, b) =>
      a.mode === 'naive_uncoordinated' &&
      b.mode === 'fullstack_tuned' &&
      fullstackCapstoneLedger(b).slaGoodputPct > fullstackCapstoneLedger(a).slaGoodputPct &&
      fullstackCapstoneLedger(b).p99TtftMs < fullstackCapstoneLedger(a).p99TtftMs,
  )
