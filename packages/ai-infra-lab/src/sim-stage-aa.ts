import { paired, type Settings } from './model-explorer.ts'

export const reasoningTreeAxes = {
  mode: ['independent', 'cow_tree'],
  branches: [2, 4, 8, 16],
  prefixRatio: [0.25, 0.5, 0.75],
  prmThreshold: [0.2, 0.4, 0.6],
  thinkBudget: [512, 1024, 2048],
} as const

export type ReasoningTreeSettings = Settings<typeof reasoningTreeAxes>

export const reasoningTreeDefault: ReasoningTreeSettings = {
  mode: 'independent',
  branches: 8,
  prefixRatio: 0.5,
  prmThreshold: 0.4,
  thinkBudget: 1024,
}

export function reasoningTreeLedger(s: ReasoningTreeSettings) {
  const bytesPerToken = 131072 // 128 KiB KV per token across layers
  const sharedTokens = Math.round(s.thinkBudget * s.prefixRatio)
  const surviveFrac = s.mode === 'independent' ? 1 : Math.max(0.25, 1 - 0.65 * s.prmThreshold)
  const totalTokens =
    s.mode === 'independent'
      ? s.branches * (sharedTokens + s.thinkBudget)
      : sharedTokens + s.branches * Math.round(s.thinkBudget * surviveFrac)
  const kvGiB = (totalTokens * bytesPerToken) / 2 ** 30
  const effectiveTokPerSec =
    (1280 * (s.mode === 'cow_tree' ? 1.35 : 1)) / Math.max(0.5, (s.branches * surviveFrac) / 2)
  const costPerQuestion = (s.branches * surviveFrac * s.thinkBudget) / 1000
  const baselineTokens = s.branches * (sharedTokens + s.thinkBudget)
  const savingPct = 100 * (1 - totalTokens / Math.max(1, baselineTokens))
  return { kvGiB, effectiveTokPerSec, costPerQuestion, savingPct, totalTokens }
}

export const completedReasoningTree = (raw: unknown) =>
  paired(
    reasoningTreeAxes,
    raw,
    'mode',
    (a, b) =>
      a.mode === 'independent' &&
      b.mode === 'cow_tree' &&
      reasoningTreeLedger(b).kvGiB < reasoningTreeLedger(a).kvGiB,
  )
