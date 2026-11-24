import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { it } from 'node:test'
import { act,createElement } from 'react'
import { mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Engine } from '../src/engine.ts'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { loadCatalog } from '../src/catalog.ts'
import type { RunEvent, RunRecord } from '../src/types.ts'

function enableJsx() {
  return registerHooks({ load(url, context, next) {
    if (!url.endsWith('.tsx')) return next(url, context)
    const source = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.ReactJSX }
    }).outputText
    return { format: 'module', shortCircuit: true, source }
  } })
}

it('renders each lecture and embedded explorer in both locales and escapes supplied text', async () => {
  const hook = enableJsx()
  try {
    const { MarkdownView } = await import('../src/components/MarkdownView.tsx')
    const { LessonExplorer } = await import('../src/components/LessonExplorer.tsx')
    const c = await loadCatalog()
    assert.equal(c.lessons.length,130)
    assert.equal(new Set(c.lessons.map(l=>l.simulatorWidget).filter(Boolean)).size,33)
    const text = '<img src="example"> & <script>fixture</script>'
    for (const locale of ['zh', 'en'] as const) {
      for (const lesson of c.lessons) {
        const html = renderToStaticMarkup(createElement(MarkdownView, { locale, markdown: lesson.body[locale]+'\n\n'+text, glossary: c.glossary }))
        assert.match(html, /&lt;img/)
        assert.doesNotMatch(html, /<(script|img)\b/i)
        if (lesson.simulatorWidget) {
          const widget = renderToStaticMarkup(createElement(LessonExplorer, { widget: lesson.simulatorWidget, locale,
            measuredPoints: [], simulatorExercise: { goalDescription: { zh: text, en: text }, onComplete() {} } }))
          assert.match(widget, /&lt;img/)
          assert.doesNotMatch(widget, /<(script|img)\b/i)
          if (['I02', 'J01', 'K04', 'L03', 'M04','N02','O02','P01','Q03','R02','S01','T03','U02','V03','W02','Y01','Z04','AA03','AB03','AC03','AD03','AE03','AF03'].includes(lesson.id)) {
            for (const [, title] of widget.matchAll(/<title>([\s\S]*?)<\/title>/g)) {
              assert.ok(title?.trim() && !title.includes('<!--'), lesson.id + ' SVG tooltip must be a single text node')
            }
          }
        }
      }
    }
  } finally { hook.deregister() }
})

it('keeps markup-like learner and catalog text inert in incident, editor and search surfaces',async()=>{
  const hook=enableJsx()
  try{
    const {IncidentWarRoom}=await import('../src/components/IncidentWarRoom.tsx')
    const {MultiFileEditor}=await import('../src/components/MultiFileEditor.tsx')
    const {CommandPalette}=await import('../src/components/CommandPalette.tsx')
    const c=await loadCatalog(),ex=c.lessons.find(l=>l.id==='H01')!.exercises[0]!
    const sample='<em>learner & fixture</em>',b={zh:sample,en:sample}
    const incident={...ex.incident!,symptoms:b},map=JSON.parse(ex.starter)
    map[ex.projectFiles![0]!.name]=sample
    c.lessons[0]!.title=b
    for(const locale of ['zh','en'] as const){
      const surfaces=[
        createElement(IncidentWarRoom,{incident,locale,solved:false,incorrect:false,onDiagnose:()=>{}}),
        createElement(MultiFileEditor,{exercise:ex,locale,value:JSON.stringify(map),onChange:()=>{},label:'module'}),
        createElement(CommandPalette,{catalog:c,sweeps:[],locale,onPick:()=>{},onClose:()=>{}})]
      for(const surface of surfaces){
        const html=renderToStaticMarkup(surface)
        assert.doesNotMatch(html,/<em>learner/)
        assert.match(html,/&lt;em&gt;learner &amp; fixture&lt;\/em&gt;/)
      }
    }
  }finally{hook.deregister()}
})

it('compares matching metric samples by step and unit, escaping predictions and keeping missing or zero baselines explicit', async()=>{
  const hook=enableJsx()
  try {
    const {RunComparison}=await import('../src/components/RunComparison.tsx')
    const measure=(step:string,value:number,unit='B')=>({type:'metric',name:'bytes',step,value,unit})
    const run=(id:string,events:unknown[])=>({id,exerciseId:'B05-code',run_status:'completed',config:{},
      seed:42,createdAt:'2026-01-01T00:00:00Z',prediction:'<script>fixture</script>',
      events:events as RunEvent[]}) as RunRecord
    const a=run('first',[measure('tile',262144),measure('tile',0),measure('naive',7)])
    const b=run('second',[measure('tile',16384),measure('tile',12),measure('naive',8,'ms')])
    const excluded={...a,id:'other-run',exerciseId:'C04-code'}
    const pending={...b,id:'in-progress',run_status:'running' as const}
    const render=(runs:RunRecord[])=>renderToStaticMarkup(createElement(RunComparison,{exerciseId:'B05-code',locale:'en',runs}))
    assert.equal(render([b,excluded,pending]),'')
    const html=render([b,a,excluded,pending])
    assert.match(html,/16× reduction/)
    assert.match(html,/zero baseline, ratio undefined/)
    assert.match(html,/#2/)
    assert.match(html,/<td>7 B<\/td><td>—<\/td>/)
    assert.match(html,/<td>—<\/td><td>8 ms<\/td>/)
    assert.match(html,/&lt;script&gt;fixture/)
    assert.doesNotMatch(html,/other-run|in-progress|<script>/)
  } finally {hook.deregister()}
})

it('submits all five interactive explorers through their controls and the Host grading path',async()=>{
  const {JSDOM}=await import('jsdom')
  const dom=new JSDOM('<main></main>')
  Object.assign(globalThis,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true})
  const {createRoot}=await import('react-dom/client')
  const root=createRoot(dom.window.document.querySelector('main')!)
  const hook=enableJsx()
  const dir=await mkdtemp(join(tmpdir(),'infra-explorers-'))
  const engine=await Engine.open(dir)
  try {
    const {LessonExplorer}=await import('../src/components/LessonExplorer.tsx')
    const change=async(label:string,value:string)=>{
      const group=[...document.querySelectorAll('label')].find(l=>l.textContent?.trim().startsWith(label))
      assert.ok(group,label)
      await act(async()=>{
        const select=group.querySelector('select')
        if (select) { select.value=value; select.dispatchEvent(new dom.window.Event('change',{bubbles:true})) }
        else group.querySelector('input')!.click()
      })
    }
    const paths: Record<string,[string,string][]> = {
      'B04-sim':[['Stride','4']],
      'C02-sim':[['Recompute activations',''],['Optimizer','SGD']],
      'D05-sim':[['Schedule','1F1B']],
      'E02-sim':[['Batching','continuous']],
      'X01-sim':[['TP','8'],['Workload','train13b'],['TP','2'],['Total batch','8'],['ZeRO','1']],
    }
    for (const [id,path] of Object.entries(paths)) {
      const ex=engine.exercise(id)
      await act(async()=>root.render(createElement(LessonExplorer,{key:id,locale:'en',widget:ex.simulator!.widget,
        measuredPoints:[],simulatorExercise:{goalDescription:ex.simulator!.goalDescription,
          onComplete:summary=>assert.equal(engine.completeSimulator(id,summary).status,'passed')}})))
      const button=document.querySelector('footer button') as HTMLButtonElement
      assert.ok(button.disabled,id)
      for (const [label,value] of path) await change(label,value)
      assert.equal(button.disabled,false,id)
      await act(async()=>button.click())
      assert.ok(engine.overview().evidence.some(e=>e.exerciseId===id && e.result==='passed'))
    }
  } finally {
    await act(async()=>root.unmount())
    hook.deregister()
    await engine.close()
    await rm(dir,{recursive:true,force:true})
    dom.window.close()
    for (const name of ['window','document','IS_REACT_ACT_ENVIRONMENT']) Reflect.deleteProperty(globalThis,name)
  }
})

it('renders per-module status indicators and failing-module jump banner in 5-file capstone editors', async () => {
  const hook = enableJsx()
  try {
    const { MultiFileEditor } = await import('../src/components/MultiFileEditor.tsx')
    const c = await loadCatalog()
    const ex = c.lessons.find(l => l.id === 'AF01')!.exercises.find(e => e.kind === 'code')!
    assert.equal(ex.projectFiles?.length, 5)
    const activeRun = {
      id: 'af01-run',
      exerciseId: ex.id,
      run_status: 'completed',
      check_status: 'failed',
      seed: 42,
      config: {},
      code: ex.starter,
      codeHash: 'a'.repeat(64),
      createdAt: '2026-01-01T00:00:00Z',
      events: [
        { type: 'check', name: 'allocate_stage_budget', step: 'allocate_stage_budget', passed: true },
        { type: 'check', name: 'reclaim_cow_branches', step: 'reclaim_cow_branches', passed: false, message: { zh: '<bad>', en: '<bad>' } },
      ],
    } as RunRecord
    const html = renderToStaticMarkup(
      createElement(MultiFileEditor, { exercise: ex, locale: 'en', value: ex.starter, activeRun, onChange: () => {}, label: 'module' }),
    )
    assert.match(html, /ail-mod-dot is-passed/)
    assert.match(html, /ail-mod-dot is-failed/)
    assert.match(html, /ail-mod-alert/)
    assert.doesNotMatch(html, /<bad>/)
  } finally {
    hook.deregister()
  }
})
