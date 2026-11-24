import type { Lesson } from './types.ts'

export function prerequisitePaths(lessons: readonly Lesson[], current: string, completed: ReadonlySet<string>) {
  const parents = new Map(lessons.map(lesson => [lesson.id, lesson.prerequisites]))
  const children = new Map<string, string[]>()
  const ready = new Set<string>()
  for (const lesson of lessons) {
    if (!completed.has(lesson.id) && lesson.prerequisites.every(id => completed.has(id))) ready.add(lesson.id)
    for (const parent of lesson.prerequisites) {
      const list = children.get(parent) ?? []
      list.push(lesson.id)
      children.set(parent, list)
    }
  }
  function reachable(edges: ReadonlyMap<string, readonly string[]>) {
    const seen = new Set([current])
    const queue = [current]
    for (let i = 0; i < queue.length; i++) {
      for (const next of edges.get(queue[i]!) ?? []) {
        if (!seen.has(next)) { seen.add(next); queue.push(next) }
      }
    }
    seen.delete(current)
    return seen
  }
  return { upstream: reachable(parents), downstream: reachable(children), ready }
}
