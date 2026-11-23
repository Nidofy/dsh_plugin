import type {BilingualText} from './types.ts'

export const label = (zh: string, en: string): BilingualText => ({zh, en})
export type Axes = Record<string, readonly (string | number)[]>
export type Settings<A extends Axes> = { [K in keyof A]: A[K][number] }
export function validSettings<A extends Axes>(axes: A, raw: unknown): raw is Settings<A> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const value = raw as Record<string, unknown>
  return Object.keys(value).length === Object.keys(axes).length &&
    Object.entries(axes).every(([k, values]) => values.some(v => v === value[k]))
}
/** Recompute paired observations with every non-treatment variable held fixed. */
export function paired<A extends Axes>(axes: A, raw: unknown, key: keyof A,
  contrast: (a: Settings<A>, b: Settings<A>) => boolean) {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 32 || !raw.every(v => validSettings(axes,v))) return false
  return raw.some(a => raw.some(b => a[key] !== b[key] &&
    Object.keys(axes).every(k => k === key || a[k] === b[k]) && contrast(a,b)))
}
export interface PlotSeries {name:BilingualText; points: [number,number][]}
export type Ledger = [BilingualText, number, string][]
