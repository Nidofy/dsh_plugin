import { paired, type Settings } from './model-explorer.ts'

export const rotationAxes = {channels:[32,64,128], spike:[8,32,80], rotate:[0,1], bits:[4,8], sparse:[0,1]} as const
export type RotationSettings = Settings<typeof rotationAxes>
export const rotationDefault: RotationSettings = {channels:64, spike:80, rotate:0, bits:4, sparse:1}

/** Normalized Sylvester transform; each pass consumes both original butterfly operands. */
export function hadamard(values: readonly number[]) {
  const out = [...values]
  for (let half = 1; half < out.length; half *= 2) {
    for (let start = 0; start < out.length; start += 2 * half) {
      for (let i = start; i < start + half; i++) {
        const a = out[i]!, b = out[i + half]!
        out[i] = a + b
        out[i + half] = a - b
      }
    }
  }
  return out.map(x => x / Math.sqrt(values.length))
}

export function rotationLedger(s: RotationSettings) {
  const source = Array.from({length:s.channels}, (_,i) => i === 0 ? s.spike : Math.sin(i * 1.71) + 0.4 * Math.cos(i * .37))
  const transformed = s.rotate ? hadamard(source) : source
  const max = Math.max(...transformed.map(Math.abs))
  const scale = max / (2 ** (s.bits-1) - 1)
  const restored = transformed.map(x => Math.round(x/scale)*scale)
  const energy = transformed.reduce((sum,x) => sum+x*x,0)
  const noise = restored.reduce((sum,x,i) => sum+(x-transformed[i]!)**2,0)
  // A square FP16 projection. Two 2-bit indices are needed per group of four weights.
  const weights = s.channels ** 2
  const valueBytes = (s.sparse ? weights/2 : weights)*2
  const metadataBytes = s.sparse ? weights/8 : 0
  return {transformed,restored,crest:max/Math.sqrt(energy/s.channels),snr:10*Math.log10(energy/noise),
    valueBytes,metadataBytes,denseBytes:weights*2, compression:(valueBytes+metadataBytes)/(weights*2),
    retainedMacs:s.sparse ? weights/2 : weights}
}

export const completedRotation = (raw: unknown) => paired(rotationAxes,raw,'rotate',(a,b) =>
  a.rotate === 0 && rotationLedger(b).crest < rotationLedger(a).crest)
