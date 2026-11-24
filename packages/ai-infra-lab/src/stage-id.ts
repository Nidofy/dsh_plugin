/** Extract the full uppercase stage prefix (e.g. 'A01' -> 'A', 'AA01-code' -> 'AA'). */
export function stageOf(id: string): string {
  return /^[A-Z]+/.exec(id)?.[0] ?? ''
}
