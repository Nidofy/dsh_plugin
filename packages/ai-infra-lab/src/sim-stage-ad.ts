import { paired, type Settings } from './model-explorer.ts'

export const storageAxes = {
  mode: ['sync_ckpt', 'async_3tier'],
  modelGiB: [32, 64, 128],
  ckptIntervalSteps: [100, 250, 500],
  nvmeGBs: [4, 8, 16],
  objectGBs: [1, 2, 4],
} as const

export type StorageSettings = Settings<typeof storageAxes>

export const storageDefault: StorageSettings = {
  mode: 'sync_ckpt',
  modelGiB: 64,
  ckptIntervalSteps: 250,
  nvmeGBs: 8,
  objectGBs: 2,
}

export function storageLedger(s: StorageSettings) {
  const stepTrainSec = 0.85
  const windowTrainSec = s.ckptIntervalSteps * stepTrainSec
  const syncStallPerCkpt = s.modelGiB / s.objectGBs + 2.5
  const d2hSec = s.modelGiB / 28
  const nvmeFlushSec = s.modelGiB / s.nvmeGBs
  const backpressureSec = Math.max(0, d2hSec + nvmeFlushSec - windowTrainSec)
  const stallSecPerCkpt = s.mode === 'sync_ckpt' ? syncStallPerCkpt : d2hSec + backpressureSec
  const goodputPct = 100 * (windowTrainSec / (windowTrainSec + stallSecPerCkpt))
  const drainUtilPct = Math.min(100, (100 * (s.modelGiB / s.objectGBs)) / windowTrainSec)
  const pinnedPeakGiB = s.mode === 'sync_ckpt' ? s.modelGiB * 0.25 : s.modelGiB
  return { stallSecPerCkpt, goodputPct, drainUtilPct, pinnedPeakGiB }
}

export const completedStorage = (raw: unknown) =>
  paired(
    storageAxes,
    raw,
    'mode',
    (a, b) =>
      a.mode === 'sync_ckpt' &&
      b.mode === 'async_3tier' &&
      storageLedger(b).goodputPct > storageLedger(a).goodputPct,
  )
