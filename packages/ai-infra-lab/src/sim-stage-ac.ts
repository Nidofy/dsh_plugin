import { paired, type Settings } from './model-explorer.ts'

export const diffusionAxes = {
  mode: ['full_denoise', 'teacache'],
  frames: [32, 64, 128],
  patchSeqK: [8, 16, 32, 64],
  steps: [25, 50, 100],
  cacheThreshold: [0.02, 0.05, 0.1, 0.2],
} as const

export type DiffusionSettings = Settings<typeof diffusionAxes>

export const diffusionDefault: DiffusionSettings = {
  mode: 'full_denoise',
  frames: 64,
  patchSeqK: 32,
  steps: 50,
  cacheThreshold: 0.1,
}

export function diffusionLedger(s: DiffusionSettings) {
  const skipRate = s.mode === 'full_denoise' ? 0 : Math.min(0.68, 0.18 + 2.4 * s.cacheThreshold)
  const executedSteps = Math.max(4, Math.round(s.steps * (1 - skipRate)))
  const frameScale = s.frames / 64
  const msPerStep = (14 * s.patchSeqK + 0.45 * s.patchSeqK * s.patchSeqK) * Math.max(0.6, 0.5 + 0.5 * frameScale)
  const fullLatencySec = (s.steps * msPerStep) / 1000
  const generateSec = (executedSteps * msPerStep) / 1000
  const speedup = fullLatencySec / Math.max(0.001, generateSec)
  const cacheHitPct = 100 * (1 - executedSteps / Math.max(1, s.steps))
  const residualDriftPct =
    s.mode === 'full_denoise' ? 0 : 100 * Math.min(0.18, s.cacheThreshold * 0.45 * Math.sqrt(s.steps / 50))
  return { generateSec, speedup, cacheHitPct, residualDriftPct, executedSteps }
}

export const completedDiffusion = (raw: unknown) =>
  paired(
    diffusionAxes,
    raw,
    'mode',
    (a, b) =>
      a.mode === 'full_denoise' &&
      b.mode === 'teacache' &&
      diffusionLedger(b).generateSec < diffusionLedger(a).generateSec,
  )
