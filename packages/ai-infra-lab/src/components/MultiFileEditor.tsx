import { useState } from 'react'
import type { Exercise, Locale, RunRecord } from '../types.ts'
import { CodeEditor, type CodeEditorProps } from './CodeEditor.tsx'
import { projectGraph } from '../project-graph.ts'
import { FileEditIcon, LockIcon } from './Icons.tsx'

export interface ModuleStatus {
  name: string
  passed: number
  failed: number
  total: number
  status: 'passed' | 'failed' | 'pending'
  firstFailedFn?: string
}

export function moduleStatuses(exercise: Exercise, activeRun?: RunRecord): ModuleStatus[] {
  const files = exercise.projectFiles ?? []
  const checkEvents = (activeRun?.events ?? []).filter(ev => ev.type === 'check')
  return files
    .filter(f => f.editable)
    .map(f => {
      const fnNames = [...f.starter.matchAll(/^def\s+([a-zA-Z_]\w*)\s*\(/gm)].map(m => m[1]!)
      let passed = 0
      let failed = 0
      let firstFailedFn: string | undefined
      for (const fn of fnNames) {
        const matched = checkEvents.filter(ev => ev.step === fn || ev.name === fn)
        if (matched.some(ev => ev.passed === false)) {
          failed++
          firstFailedFn ??= fn
        } else if (matched.length > 0 && matched.every(ev => ev.passed === true)) {
          passed++
        }
      }
      const status: ModuleStatus['status'] =
        failed > 0 ? 'failed' : fnNames.length > 0 && passed === fnNames.length ? 'passed' : 'pending'
      return { name: f.name, passed, failed, total: fnNames.length, status, firstFailedFn }
    })
}

export function MultiFileEditor({
  exercise,
  locale,
  value,
  activeRun,
  onChange,
  ...editor
}: CodeEditorProps & { exercise: Exercise; locale: Locale; activeRun?: RunRecord }) {
  const files = exercise.projectFiles!
  const [name, setName] = useState(files[0]!.name)
  const file = files.find(f => f.name === name) ?? files[0]!
  let contents: Record<string, string> = JSON.parse(exercise.starter)
  // The previous exercise can still be displayed while its replacement workspace loads.
  try {
    const next = JSON.parse(value)
    if (next && files.filter(f => f.editable).every(f => typeof next[f.name] === 'string')) contents = next
  } catch {
    /* The previous activity may be a single Python file. */
  }
  const text = file.editable ? contents[file.name] ?? file.starter : file.starter
  const change = (s: string) =>
    onChange(
      JSON.stringify(
        Object.fromEntries(Object.entries({ ...contents, [file.name]: s }).sort(([a], [b]) => a.localeCompare(b))),
      ),
    )
  const t = (zh: string, en: string) => ({ zh, en })[locale]
  const edges = projectGraph(files, contents)
  const point = (key: string) => 40 + files.findIndex(f => f.name === key) * 45
  const statuses = moduleStatuses(exercise, activeRun)
  const statusMap = new Map(statuses.map(s => [s.name, s]))
  const firstFailure = statuses.find(s => s.status === 'failed')

  return (
    <div className="ail-project">
      <svg
        className="ail-project-graph"
        role="group"
        aria-label={t('工程模块依赖', 'Project module dependencies')}
        viewBox={'0 0 360 ' + (files.length * 45 + 24)}
      >
        {edges.map(({ from, to }, i) => {
          const x = 230 + 18 * i
          const y1 = point(from)
          const y2 = point(to)
          return (
            <g key={from + to} fill="none" stroke="currentColor">
              <path d={`M205 ${y1} H${x} V${y2} H205 m6 -3 -6 3 6 3`} />
              <title>{from + ' → ' + to}</title>
            </g>
          )
        })}
        {files.map(f => (
          <g
            key={f.name}
            role="button"
            tabIndex={0}
            aria-pressed={f.name === file.name}
            aria-label={f.name}
            onClick={() => setName(f.name)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setName(f.name)
              }
            }}
          >
            <rect
              x="8"
              y={point(f.name) - 13}
              width="197"
              height="26"
              rx="6"
              fill="transparent"
              pointerEvents="all"
              stroke="currentColor"
              strokeDasharray={f.editable ? undefined : '3 2'}
            />
            <text x="15" y={point(f.name) + 4}>
              {f.name}
            </text>
          </g>
        ))}
      </svg>
      {firstFailure && (
        <div className="ail-mod-alert">
          <span>
            {t(
              `模块检查存在未通过项：${firstFailure.name}${firstFailure.firstFailedFn ? ` · ${firstFailure.firstFailedFn}` : ''}`,
              `Failing module check: ${firstFailure.name}${firstFailure.firstFailedFn ? ` · ${firstFailure.firstFailedFn}` : ''}`,
            )}
          </span>
          <button
            type="button"
            className="ail-btn ail-btn-xs"
            onClick={() => setName(firstFailure.name)}
          >
            {t('跳到首个失败模块', 'Jump to first failing module')}
          </button>
        </div>
      )}
      <div className="ail-presets" role="tablist" aria-label={t('工程模块', 'Project modules')}>
        {files.map(f => {
          const modStat = statusMap.get(f.name)
          return (
            <button
              type="button"
              role="tab"
              aria-selected={f.name === file.name}
              key={f.name}
              onClick={() => setName(f.name)}
            >
              {f.editable ? <FileEditIcon size={12} /> : <LockIcon size={12} />}
              <span>{f.name}</span>
              {modStat && modStat.total > 0 && (
                <>
                  <span className={`ail-mod-dot is-${modStat.status}`} aria-hidden="true" />
                  <small className="ail-mod-count">
                    {modStat.passed}/{modStat.total}
                  </small>
                </>
              )}
            </button>
          )
        })}
      </div>
      <p>
        {file.editable ? t('可修改模块', 'Editable module') : t('服务端提供的只读调用契约', 'Read-only caller supplied by the host')}
      </p>
      <CodeEditor
        key={file.name}
        {...editor}
        locale={locale}
        projectSources={files.map(f => (f.editable ? contents[f.name] ?? '' : f.starter))}
        label={file.name}
        value={text}
        onChange={change}
        readOnly={editor.readOnly || !file.editable}
      />
      {file.editable && (
        <div>
          <button
            type="button"
            disabled={editor.readOnly}
            className="ail-btn ail-btn-sm"
            onClick={() => change(file.starter)}
          >
            {t('恢复本文件的初始故障', 'Restore this file’s initial defect')}
          </button>
        </div>
      )}
    </div>
  )
}
