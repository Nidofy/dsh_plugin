import { paired, type Settings } from './model-explorer.ts'

export const guardrailAxes = {
  mode: ['sync_post_check', 'pipelined_shield'],
  concurrency: [16, 32, 64, 128],
  seqTokens: [256, 512, 1024],
  windowTokens: [8, 16, 32],
  fsmVocabMaskRatio: [0.05, 0.2, 0.5],
} as const

export type GuardrailSettings = Settings<typeof guardrailAxes>

export const guardrailDefault: GuardrailSettings = {
  mode: 'sync_post_check',
  concurrency: 64,
  seqTokens: 512,
  windowTokens: 16,
  fsmVocabMaskRatio: 0.2,
}

export function guardrailLedger(s: GuardrailSettings) {
  const ttftGuardDelayMs =
    s.mode === 'sync_post_check' ? s.seqTokens * 0.45 + 12 : s.windowTokens * 1.8 + 4
  const fsmMaskOverheadMs = s.mode === 'sync_post_check' ? 6.5 * (1 + s.fsmVocabMaskRatio) : 0.35
  const slaGoodputPct = Math.max(
    15,
    100 - 0.14 * ttftGuardDelayMs - 0.08 * s.concurrency * (s.mode === 'sync_post_check' ? 1 : 0.25),
  )
  const stepMs = 14 + fsmMaskOverheadMs
  const clusterTokPerSec = (s.concurrency * 1000) / (stepMs + ttftGuardDelayMs / Math.max(16, s.seqTokens / 8))
  return { ttftGuardDelayMs, fsmMaskOverheadMs, slaGoodputPct, clusterTokPerSec }
}

export const completedGuardrail = (raw: unknown) =>
  paired(
    guardrailAxes,
    raw,
    'mode',
    (a, b) =>
      a.mode === 'sync_post_check' &&
      b.mode === 'pipelined_shield' &&
      guardrailLedger(b).slaGoodputPct > guardrailLedger(a).slaGoodputPct,
  )
