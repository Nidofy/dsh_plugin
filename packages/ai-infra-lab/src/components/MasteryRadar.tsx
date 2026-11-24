import { useState } from 'react'
import {
  assessPlacement,
  domainMastery,
  masteryLabels,
  pillarMastery,
  placementDraft,
  placementQuestions,
  type PillarId,
} from '../diagnostics.ts'
import type { Locale, Overview } from '../types.ts'

export function MasteryRadar({
  overview,
  locale,
  onJump,
}: {
  overview: Overview
  locale: Locale
  onJump?: (lessonId: string) => void
}) {
  const [selectedPillar, setSelectedPillar] = useState<'all' | PillarId>('all')
  const pillarRows = pillarMastery(overview.catalog, overview.evidence)
  const domainRows = domainMastery(overview.catalog, overview.evidence)
  const visibleDomains =
    selectedPillar === 'all' ? domainRows : domainRows.filter(d => d.pillar === selectedPillar)

  const cx = 150
  const cy = 120
  const radius = 72
  const labelRadius = 92
  const at = (i: number, r: number) => {
    const a = (i / pillarRows.length) * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  }
  const outline = (value: (i: number) => number) =>
    pillarRows.map((_, i) => at(i, value(i) * radius).join(',')).join(' ')

  return (
    <section className="ail-card ail-radar">
      <h3>
        {{
          zh: '八大工程支柱与二十七域实证能力',
          en: 'Verified mastery across eight pillars and twenty-seven domains',
        }[locale]}
      </h3>
      <div className="ail-pillar-filter" role="group" aria-label={{ zh: '按工程支柱筛选', en: 'Filter by engineering pillar' }[locale]}>
        <button
          type="button"
          className="ail-btn ail-btn-xs"
          aria-pressed={selectedPillar === 'all'}
          onClick={() => setSelectedPillar('all')}
        >
          {{ zh: '全部 (27 域)', en: 'All (27)' }[locale]}
        </button>
        {pillarRows.map(p => (
          <button
            key={p.id}
            type="button"
            className="ail-btn ail-btn-xs"
            aria-pressed={selectedPillar === p.id}
            onClick={() => setSelectedPillar(p.id)}
          >
            {p.short[locale]} ({p.independent}/{p.total})
          </button>
        ))}
      </div>
      <div className="ail-radar-grid">
        <svg
          viewBox="0 0 300 240"
          role="img"
          aria-label={{
            zh: '八大支柱雷达，每轴表示该支柱独立或辅助通过的单元比例，外边界为全部单元。',
            en: 'Eight-pillar radar showing verified share per engineering pillar; perimeter equals all units.',
          }[locale]}
        >
          {[0.25, 0.5, 0.75, 1].map(n => (
            <polygon key={n} points={outline(() => n)} fill="none" stroke="currentColor" opacity=".25" />
          ))}
          {pillarRows.map((p, i) => {
            const [x, y] = at(i, radius)
            const [lx, ly] = at(i, labelRadius)
            const cos = Math.cos((i / pillarRows.length) * Math.PI * 2 - Math.PI / 2)
            const anchor = Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end'
            return (
              <g key={p.id}>
                <line x1={cx} y1={cy} x2={x} y2={y} stroke="currentColor" opacity=".25" />
                <text x={lx} y={ly} textAnchor={anchor} dominantBaseline="central" fill="currentColor">
                  {p.short[locale]}
                </text>
              </g>
            )
          })}
          <polygon
            points={outline(i => (pillarRows[i]!.assisted + pillarRows[i]!.independent) / (pillarRows[i]!.total || 1))}
            fill="var(--ail-measured-fg)"
            fillOpacity=".24"
            stroke="var(--ail-measured-fg)"
          />
          <polygon
            points={outline(i => pillarRows[i]!.independent / (pillarRows[i]!.total || 1))}
            fill="var(--ail-accent)"
            fillOpacity=".46"
            stroke="var(--ail-accent)"
          />
        </svg>
        <div className="ail-domain-table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ zh: '能力域', en: 'Domain' }[locale]}</th>
                {(['incomplete', 'assisted', 'independent'] as const).map(k => (
                  <th key={k}>{masteryLabels[k][locale]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleDomains.map(r => (
                <tr key={r.stage}>
                  <th>
                    <div className="ail-domain-cell">
                      <span>
                        {r.stage === 'H' ? 'H/M/S/Z/AF' : r.stage} · {r.name[locale]}
                      </span>
                      <div className="ail-domain-meta">
                        <progress max={Math.max(1, r.total)} value={r.independent + r.assisted} />
                        {onJump && (
                          <button
                            type="button"
                            className="ail-btn ail-btn-ghost ail-btn-xs"
                            onClick={() => onJump(r.nextLessonId)}
                          >
                            {{ zh: '前往', en: 'Go' }[locale]} {r.nextLessonId}
                          </button>
                        )}
                      </div>
                    </div>
                  </th>
                  <td>{r.incomplete}</td>
                  <td>{r.assisted}</td>
                  <td>{r.independent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p>
        {{
          zh: '外圈为各支柱全部单元，琥珀色面积含辅助通过，蓝色面积为独立通过。有代码题的单元须通过容器评测。',
          en: 'The perimeter covers all units per pillar. Amber includes assisted passes. Blue shows independent passes. Coding units require a successful container check.',
        }[locale]}
      </p>
    </section>
  )
}

export function PlacementPanel({
  locale,
  saved,
  onSave,
  onJump,
}: {
  locale: Locale
  saved: number[]
  onSave: (answers: number[]) => Promise<void>
  onJump: (id: string) => void
}) {
  const [choices, setChoices] = useState<number[]>(placementDraft(saved))
  const [result, setResult] = useState(saved.length ? assessPlacement(saved) : undefined)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  return (
    <details className="ail-card ail-placement">
      <summary>
        {{
          zh: '可选 · 二十四题起点自测',
          en: 'Optional twenty-four-question placement check',
        }[locale]}
      </summary>
      <p>
        {{
          zh: '选择答案可获得建议起点。能力雷达单独读取正式练习证据。',
          en: 'Answer the questions for a suggested starting unit. The radar uses evidence from graded activities.',
        }[locale]}
      </p>
      {placementQuestions.map((q, i) => (
        <fieldset key={q.lesson}>
          <legend>
            {i + 1}. {q.q[locale]}
          </legend>
          {q.choices.map((c, j) => (
            <label key={j}>
              <input
                type="radio"
                name={'placement-' + i}
                checked={choices[i] === j}
                onChange={() => {
                  setChoices(choices.map((v, k) => (k === i ? j : v)))
                  setResult(undefined)
                }}
              />
              {c[locale]}{' '}
            </label>
          ))}
          {result && choices[i] !== -1 && (
            <p>
              {choices[i] === q.key ? '✓' : '○'} {q.why[locale]}
            </p>
          )}
        </fieldset>
      ))}
      <button
        className="ail-btn"
        disabled={choices.includes(-1) || saving}
        onClick={async () => {
          setSaving(true)
          setError('')
          try {
            await onSave(choices)
            setResult(assessPlacement(choices))
          } catch (e) {
            setError(String(e))
          } finally {
            setSaving(false)
          }
        }}
      >
        {{ zh: '查看建议起点', en: 'Find my starting unit' }[locale]}
      </button>
      {result && (
        <button className="ail-btn" onClick={() => onJump(result.lesson)}>
          {result.score}/{result.total} · {{ zh: '推荐起点', en: 'Recommended start' }[locale]} {result.lesson}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
