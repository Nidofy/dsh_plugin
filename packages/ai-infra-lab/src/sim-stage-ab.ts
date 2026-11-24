import { paired, type Settings } from './model-explorer.ts'

export const rlRolloutAxes = {
  mode: ['sync_barrier', 'partial_rollout'],
  promptBatch: [64, 128, 256, 512],
  groupSizeG: [4, 8, 16],
  tailRatio: [2, 4, 8],
  maxStaleness: [1, 2, 4],
} as const

export type RlRolloutSettings = Settings<typeof rlRolloutAxes>

export const rlRolloutDefault: RlRolloutSettings = {
  mode: 'sync_barrier',
  promptBatch: 128,
  groupSizeG: 8,
  tailRatio: 4,
  maxStaleness: 2,
}

export function rlRolloutLedger(s: RlRolloutSettings) {
  const totalTrajectories = s.promptBatch * s.groupSizeG
  const totalUsefulTokens = totalTrajectories * 512 * (0.875 + 0.125 * s.tailRatio)
  const syncSpanTokens = totalTrajectories * 512 * s.tailRatio
  const partialSpanTokens = totalUsefulTokens * (1.06 + 0.04 / s.maxStaleness)
  const spanTokens = s.mode === 'sync_barrier' ? syncSpanTokens : partialSpanTokens
  const clusterTokPerSec = 160000
  const stepLatencySec = spanTokens / clusterTokPerSec
  const rolloutUtilPct = 100 * Math.min(0.96, totalUsefulTokens / spanTokens)
  const idleBubblePct = Math.max(0, 100 - rolloutUtilPct)
  const trajPerMin = (totalTrajectories / (stepLatencySec + 1.8)) * 60
  return { stepLatencySec, rolloutUtilPct, idleBubblePct, trajPerMin, spanTokens }
}

export const completedRlRollout = (raw: unknown) =>
  paired(
    rlRolloutAxes,
    raw,
    'mode',
    (a, b) =>
      a.mode === 'sync_barrier' &&
      b.mode === 'partial_rollout' &&
      rlRolloutLedger(b).rolloutUtilPct > rlRolloutLedger(a).rolloutUtilPct,
  )
