import { paired, type Settings } from './model-explorer.ts'

// A 128-thread block, 65,536 scalar registers/SM and 256-register warp allocation units.
export const registerAxes = {
  tile: [16, 32, 64], unroll: [1, 2, 4], stages: [1, 2, 3, 4],
  cap: [32, 64, 128, 255], width: [1, 2, 4],
} as const
export type RegisterSettings = Settings<typeof registerAxes>
export const registerDefault: RegisterSettings = {tile: 64, unroll: 2, stages: 2, cap: 64, width: 4}

export function registerPressure(s: RegisterSettings) {
  const accumulators = Math.ceil(s.tile ** 2 / 128) * s.unroll
  // Four invariant addresses and four predicate/index registers survive across all stages.
  // Each prefetched pair of operand vectors stays live until its consumer issues.
  const operands = 2 * s.width * s.stages
  const live = 8 + accumulators + operands
  const allocated = Math.min(s.cap, live)
  const regsPerWarp = Math.ceil(32 * allocated / 256) * 256
  const residentBlocks = Math.min(16, Math.floor(65536 / (4 * regsPerWarp)))
  const warps = residentBlocks * 4
  const spilled = live - allocated
  // Each spilled float is written and reloaded once per thread and unrolled tile.
  const spillBytes = spilled * 2 * 4 * 128
  // Model a 128-cycle load, one independent accumulator update per issue cycle.
  const hidden = Math.min(128, (s.stages - 1) * accumulators)
  return {live, accumulators, operands, allocated, warps, spillBytes, hiddenPct: 100 * hidden / 128}
}

export const completedRegisters = (value: unknown) => paired(registerAxes, value, 'cap', (a, b) =>
  registerPressure(a).spillBytes > registerPressure(b).spillBytes && registerPressure(a).warps >= registerPressure(b).warps)
