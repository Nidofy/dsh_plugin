import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { launchBrowser, pkg } from './browser-runtime.mjs'

const withoutDocker=process.argv.includes('--no-docker')
const local = createRequire(import.meta.url)
const react = dirname(local.resolve('react/package.json'))
const dom = dirname(local.resolve('react-dom/package.json'))
const build = join(pkg, '.build')
await mkdir(build, {recursive:true})
const stage = await mkdtemp(join(build, 'browser-'))
process.env.DSH_HOME = join(stage, 'home')
const dataRoot = join(stage, 'profile/ai-infra-lab')
const { Context, Service } = await import('@deepseek-ai/cordis')
const host = await import('../lib/index.js')
const ctx = new Context()
class Connection extends Service { constructor(ctx) { super(ctx, 'connection') } }

// Only the Desktop slot shell is supplied by the fixture. Components, React, network
// requests, grading, SQLite, and run event streams use their production implementations.
const shell = `<!doctype html><meta charset="utf-8"><title>AI Infra Lab</title>
<style>html,body,#root{height:100%;margin:0}</style><div id="root"></div>
<script src="/react.js"></script><script src="/dom.js"></script><script src="/jsx.js"></script>
<script>window.__ModuleLoader__={load(entry){window.entry=entry}};</script>
<script src="/client.js"></script><script>
document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
const modules={'react':React,'react-dom':ReactDOM,'react/jsx-runtime':window.jsxRuntime};
const plugin=entry.factory(id=>{if(!(id in modules))throw Error('Missing browser module '+id);return modules[id]});
plugin.apply({effect:fn=>fn(),locale:{register:()=>()=>{},bind:()=>()=>''},layout:{},
 slots:{inject:(name,fn)=>fn(),register:(meta,component)=>{
   if(meta.name==='main')ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(component,meta.inject()));
   return ()=>{};
 }}});
</script>`
const assets = new Map([
  ['/', ['text/html', shell]], ['/favicon.ico', ['image/x-icon', '']],
  ['/client.js', ['text/javascript', await readFile(join(pkg,'lib/client.js'))]],
  ['/react.js', ['text/javascript', await readFile(join(react,'umd/react.production.min.js'))]],
  ['/dom.js', ['text/javascript', await readFile(join(dom,'umd/react-dom.production.min.js'))]],
  ['/jsx.js', ['text/javascript', 'window.jsxRuntime={};(function(exports,require){\n'+
    await readFile(join(react,'cjs/react-jsx-runtime.production.min.js'),'utf8')+
    '\n})(window.jsxRuntime,id=>{if(id==="react")return React;throw Error(id)});']],
])
const server = createServer((req,res) => {
  const asset = assets.get(req.url)
  if (asset) { res.writeHead(200,{'content-type':asset[0]+'; charset=utf-8'}); res.end(asset[1]); return }
  void ctx.waterfall('connection/request',req,res,async()=>{res.writeHead(404);res.end()})
    .catch(error=>{res.writeHead(500);res.end(String(error))})
})

const visualSelector = {
  'bit-layout':'.ail-bit-grid', roofline:'svg', 'gpu-coalescing':'.ail-lane-grid',
  'memory-waterfall':'.ail-memory-stack','pipeline-schedule':'svg',
  'serving-scheduler':'svg','capacity-planner':'progress','graph-fusion':'svg','moe-routing':'svg','kv-architecture':'progress',
  'quantization-error':'svg','speculative-radix':'svg','parallelism-4d':'svg','topology-traffic':'svg','rl-pipeline':'svg',
  'hybrid-attention':'.ail-model-plot svg','multimodal-pipeline':'.ail-model-plot svg','swizzle-pipeline':'.ail-bank-grid',
  'register-pressure':'svg','sparsity-rotation':'svg','dualpipe-overlap':'svg','ann-index':'svg','finops-power':'svg','cascade-timeline':'svg',
  'cluster-router':'.ail-model-plot svg','reliability-goodput':'.ail-model-plot svg','attention-pattern':'.ail-pattern-grid svg',
  'reasoning-tree':'svg','rl-rollout':'svg','diffusion-pipeline':'svg','storage-pipeline':'svg','guardrail-serving':'svg','fullstack-capstone':'svg',
}

async function openLesson(page, lesson, lang) {
  const nav = page.locator('.ail-lesson-item').filter({has:page.getByText(lesson.id,{exact:true})})
  await nav.click()
  await page.locator('.ail-main-tabs [role=tab]').first().click()
  await page.locator('.ail-lesson-header h2').filter({hasText:lesson.title[lang]}).waitFor()
}
async function activity(page, lesson, exercise, lang) {
  await openLesson(page,lesson,lang)
  await page.locator('.ail-main-tabs [role=tab]').nth(1).click()
  const title = lesson.exercises.find(ex=>ex.id===exercise).title[lang]
  await page.locator('.ail-ex-tabs [role=tab]').filter({has:page.getByText(title,{exact:true})}).click()
  await page.locator('.ail-ex-title').filter({hasText:title}).waitFor()
}
function luminance(color) {
  const [r,g,b] = color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255)
    .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
  return r*0.2126+g*0.7152+b*0.0722
}
let browser, historySweep
try {
  if(!withoutDocker){
  const engine = await host.Engine.open(dataRoot, 'dsh-ai-infra-lab-cpu:0.1')
  try {
    for (const [id, config] of [['B05-code',{}],['D05-code',{world_size:2}],['D05-code',{world_size:4}]]) {
      const ex=engine.exercise(id)
      const run=await engine.start(id, ex.reference,config,'Compare the measured bytes or collective calls.')
      const result=await engine.waitRun(run.id)
      assert.equal(result.check_status,'passed',id+' '+(result.reason ?? result.log))
    }
    const ex=engine.exercise('F01-code')
    const seeded=await engine.experiments.start(ex.id,ex.reference,'batch_size',[1,4],'Historical batch trial for search')
    const deadline=Date.now()+120000
    while(engine.store.sweep(seeded.id).status==='running' && Date.now()<deadline)await new Promise(r=>setTimeout(r,100))
    historySweep=engine.store.sweep(seeded.id)
    assert.equal(historySweep.status,'completed')
  } finally { await engine.close() }
  }
  await ctx.plugin(Connection)
  await ctx.plugin(host,host.Config({dataRoot}))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port
  const rpc=async(method,...args)=>{
    const response=await fetch(origin+'/api/ai-infra-lab/rpc',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({method,args})})
    assert.equal(response.status,200)
    return response.json()
  }
  const {catalog} = await rpc('overview')
  const fullCatalog=JSON.parse(await readFile(join(pkg,'content/catalog.json'),'utf8'))
  for(const l of fullCatalog.lessons.filter(l=>['A01','B01','B02','D01'].includes(l.id))){
    for(const ex of l.exercises){
      const value=ex.quiz?.correctOptionId??ex.estimate?.canonicalDisplay
      if(value)assert.equal((await rpc('answer',ex.id,value)).status,'passed',ex.id)
    }
  }
  const widgets=catalog.lessons.filter(l=>l.simulatorWidget)
  assert.equal(new Set(widgets.map(l=>l.simulatorWidget)).size,33)
  browser=await launchBrowser()
  const errors=[], records=[], themes={}, titles=new Map()
  const panelChecks=[]
  let submissions=0, trafficBytes, ranks
  for (const dpr of [1,2]) for (const theme of ['light','dark']) for (const lang of ['zh','en']) {
    const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:dpr,colorScheme:theme,locale:lang==='zh'?'en-US':'zh-CN'})
    try {
      const page=await context.newPage()
      page.setDefaultTimeout(10000)
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      page.on('pageerror',e=>errors.push(String(e)))
      const measure=async(name,locator)=>{
        await locator.waitFor({state:'visible'})
        const rect=await locator.boundingBox()
        assert.ok(rect?.width>0&&rect?.height>0,name+' collapsed')
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0,name+' overflow')
        panelChecks.push({name,dpr,theme,lang,width:rect.width,height:rect.height})
      }
      await page.goto(origin)
      await page.locator('.ail-locale-switch').getByRole('button',{name:lang==='zh'?'中文':'EN',exact:true}).click()
      assert.equal(await page.locator('.ail-lesson-item').count(),130)
      assert.equal(await page.locator('.ail-main-tabs [role=tab]').count(),5)
      for (const lesson of widgets) {
        await openLesson(page,lesson,lang)
        const panel=page.locator('.ail-lesson-stack section.ail-explorer, .ail-lesson-stack section.ail-sim-card')
        await panel.scrollIntoViewIfNeeded()
        const metrics=await panel.evaluate((el,selector)=>{
          const rect=el.getBoundingClientRect(), root=document.documentElement, app=el.closest('main')
          const css=getComputedStyle(app)
          const graphic=el.querySelector(selector).getBoundingClientRect()
          return {width:rect.width,height:rect.height,graphic:[graphic.width,graphic.height],dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],
            pageOverflow:root.scrollWidth-root.clientWidth,theme:root.dataset.theme,fg:css.color,bg:css.backgroundColor,
            title:el.querySelector('h3').textContent.trim(),text:el.innerText,
            labels:[...el.querySelectorAll('[aria-label]')].map(n=>n.getAttribute('aria-label')).join('\n')}
        },visualSelector[lesson.simulatorWidget])
        assert.deepEqual(metrics.viewport,[1280,800])
        assert.equal(metrics.theme,theme)
        assert.equal(metrics.dpr,dpr)
        assert.equal(metrics.pageOverflow,0,lesson.id+' horizontal overflow')
        assert.ok(metrics.width>200 && metrics.height>40,lesson.id+' collapsed')
        assert.ok(metrics.graphic.every(n=>n>0),lesson.id+' chart collapsed inside its panel')
        const bright=luminance(metrics.bg),dark=luminance(metrics.fg)
        const contrast=(Math.max(bright,dark)+0.05)/(Math.min(bright,dark)+0.05)
        assert.ok(contrast>=4.5,theme+' body text contrast '+contrast)
        themes[theme]={fg:metrics.fg,bg:metrics.bg,contrast}
        if(lang==='en') {
          assert.doesNotMatch(metrics.text+'\n'+metrics.labels,/\p{Script=Han}/u,lesson.id+' English widget')
          assert.notEqual(metrics.title,titles.get(lesson.id))
          const lessonText=await page.locator('.ail-lesson-stack').innerText()
          assert.doesNotMatch(lessonText,/\p{Script=Han}/u,lesson.id+' English lecture and controls')
        } else {
          assert.match(metrics.title,/\p{Script=Han}/u)
          titles.set(lesson.id,metrics.title)
          const lessonText=await page.locator('.ail-lesson-stack').innerText()
          assert.ok(lessonText.includes(lesson.summary.zh) && !lessonText.includes(lesson.summary.en),lesson.id+' localized summary')
          // Technical tokens (FP32, GPipe, etc.) are shared. Full English sentences are not.
          assert.doesNotMatch(metrics.text,/\b(?:[A-Za-z]{3,} ){4,}[A-Za-z]{3,}\b/,lesson.id+' Chinese widget')
        }
        if (lesson.stage!=='A') {
          const presets=panel.locator('.ail-presets button')
          assert.equal(await presets.count(),lesson.simulatorWidget==='ann-index'?4:3)
          await presets.nth(1).click()
          assert.equal(await presets.nth(1).getAttribute('aria-pressed'),'true')
          if(lesson.id==='X01') {
            await presets.first().click()
            assert.equal(await panel.locator('.ail-capacity-budget').getAttribute('data-over'),'true')
            await presets.nth(1).click()
            assert.equal(await panel.locator('.ail-capacity-budget').getAttribute('data-over'),'false')
          }
        }
        if(lesson.simulatorWidget==='graph-fusion'){
          const figures=await panel.locator('svg').evaluateAll(nodes=>nodes.map(n=>[n.getBoundingClientRect().width,n.getBoundingClientRect().height]))
          assert.equal(figures.length,2);assert.ok(figures.flat().every(n=>n>0))
        }
        if(['roofline','memory-waterfall','capacity-planner'].includes(lesson.simulatorWidget)){
          const profile=panel.locator('.ail-hardware select');await profile.selectOption('workstation')
          if(lesson.simulatorWidget==='roofline')assert.equal(await panel.locator('.ail-roofline-controls input').first().inputValue(),'35000')
          else assert.equal(await panel.locator('.ail-capacity-budget progress').getAttribute('max'),'24')
          await profile.selectOption('custom')
          const values=panel.locator('.ail-hardware input');await values.nth(0).fill('16000');await values.nth(1).fill('512');await values.nth(2).fill('40')
          await panel.locator('.ail-hardware button').click()
          assert.match(await panel.locator('.ail-hardware small').innerText(),/16000 GFLOP\/s.*512 GB\/s.*40 GiB/)
          await measure('hardware-'+lesson.simulatorWidget,panel.locator('.ail-hardware'))
          await profile.selectOption('')
        }
        records.push({widget:lesson.simulatorWidget,dpr,theme,lang,width:metrics.width,height:metrics.height,graphic:metrics.graphic,overflow:metrics.pageOverflow})
      }
      const prereq=page.locator('.ail-prereq-panel')
      await prereq.locator('g[role=button]').filter({has:page.locator('text.ail-prereq-id',{hasText:'W02'})}).click()
      await prereq.locator('g[data-chain=current]').filter({hasText:'W02'}).waitFor()
      assert.ok(await prereq.locator('g[data-chain=upstream]').count()>0)
      assert.ok(await prereq.locator('g[data-chain=downstream]').count()>0)
      await prereq.locator('select').last().selectOption('rag-finops-sre')
      await measure('prerequisite-chain',prereq)
      await prereq.locator('select').last().selectOption('all')
      await page.locator('.ail-main-tabs [role=tab]').nth(4).click()
      const drill=page.locator('.ail-drill')
      await measure('timed-drill',drill)
      await drill.locator('input[type=number]').fill('7')
      await drill.getByRole('button',{name:lang==='zh'?'开始闭卷自测':'Start closed-book drill'}).click()
      await drill.locator('fieldset').waitFor()
      const active=(await rpc('drillStatus')).active
      assert.ok(active.questions.length>=6)
      for(const [i,q] of active.questions.entries()){
        const item=fullCatalog.lessons.find(l=>l.id===q.lessonId).exercises.find(e=>e.id===q.id)
        const quiz=item.incident?.rootCauseQuiz??item.quiz
        if(quiz)await drill.getByRole('radio').nth(quiz.options.findIndex(o=>o.id===quiz.correctOptionId)).check()
        else await drill.getByRole('textbox').fill(item.estimate.canonicalDisplay)
        const label=i+1===active.questions.length?(lang==='zh'?'交卷':'Finish drill'):(lang==='zh'?'保存并继续':'Save and continue')
        const saved=page.waitForResponse(r=>r.url().endsWith('/rpc')&&r.request().postDataJSON()?.method==='submitDrill')
        await drill.getByRole('button',{name:label,exact:true}).click();await saved
      }
      await drill.locator('.ail-drill-history summary').first().waitFor()
      assert.equal((await rpc('drillStatus')).history[0].session.score,active.questions.length)
      await page.locator('.ail-main-tabs [role=tab]').first().click()
      await page.locator('.ail-scratch-trigger').click()
      const scratch=page.locator('.ail-scratch-drawer')
      await measure('scratchpad-drawer',scratch)
      await scratch.getByRole('textbox').fill('128 * 1 B + 4 * 2 B in B')
      assert.equal(await scratch.locator('output').innerText(),'136 B')
      await scratch.getByRole('button',{name:lang==='zh'?'保存算式':'Save expression'}).click()
      await scratch.getByRole('button',{name:'128 * 1 B + 4 * 2 B in B',exact:true}).waitFor()
      await scratch.getByRole('button',{name:lang==='zh'?'关闭':'Close',exact:true}).click()
      await activity(page,catalog.lessons.find(l=>l.id==='N01'),'N01-estimate',lang)
      const inline=page.locator('.ail-estimate-scratch')
      await inline.locator('summary').click();await measure('inline-scratchpad',inline)
      await inline.getByRole('textbox').fill('64 KiB in B')
      await inline.getByRole('button',{name:lang==='zh'?'填入估算答案':'Use as estimate'}).click()
      assert.equal(await page.locator('.ail-estimate-input-row input').inputValue(),'65536 B')
      await activity(page,catalog.lessons.find(l=>l.id==='B05'),'B05-code',lang)
      const diff=page.locator('.ail-diff').first();await diff.locator('summary').click();await measure('source-diff',diff)
      assert.equal(await diff.locator('summary').innerText(),lang==='zh'?'对比起始代码':'Compare with starter')
      await diff.locator('summary').click()
      const sweepPanel=page.locator('.ail-sweep')
      await sweepPanel.waitFor()
      await measure('sweep',sweepPanel)
      await sweepPanel.getByRole('textbox').first().fill(lang==='zh'?'分块加大会减少读取。':'Larger tiles should reduce reads.')
      assert.ok(await sweepPanel.getByRole('button',{name:lang==='zh'?'开始扫描':'Start sweep'}).isEnabled())
      await rpc('beginIndependent','H01-code')
      await activity(page,catalog.lessons.find(l=>l.id==='H01'),'H01-code',lang)
      const room=page.locator('.ail-incident'), project=page.locator('.ail-project')
      await room.waitFor()
      await measure('war-room',room)
      await measure('module-editor',project)
      const graph=project.locator('.ail-project-graph')
      await measure('project-graph',graph)
      await graph.getByRole('button',{name:'model_harness.py'}).click()
      assert.equal(await project.getByRole('tab',{name:/model_harness/}).getAttribute('aria-selected'),'true')
      await graph.getByRole('button').first().click()
      const editor=project.locator('textarea')
      assert.equal(await editor.getAttribute('readonly'),'')
      await room.getByRole('radio').nth(1).check()
      await room.getByRole('button').click()
      await page.waitForFunction(()=>!document.querySelector('.ail-project textarea')?.readOnly)
      const def=project.locator('.ail-def-jumps button').first()
      await def.click()
      assert.equal(await editor.evaluate(e=>e===document.activeElement),true)
      const originalCode=await editor.inputValue()
      await editor.press('Control+/')
      assert.notEqual(await editor.inputValue(),originalCode)
      await editor.press('Control+/')
      assert.equal(await editor.inputValue(),originalCode)
      await measure('editor-active-line',project.locator('.ail-editor-gutter .is-active'))
      await editor.fill('    left = 1\n    right = 2\nkeep = 3')
      await editor.evaluate(el=>el.setSelectionRange(0,el.value.indexOf('keep')))
      await editor.press('Control+/')
      assert.equal(await editor.inputValue(),'    # left = 1\n    # right = 2\nkeep = 3')
      await editor.press('Control+/')
      assert.equal(await editor.inputValue(),'    left = 1\n    right = 2\nkeep = 3')
      await editor.fill('torch.fx.sym')
      const completions=project.locator('.ail-completions')
      await measure('completions',completions)
      assert.ok((await completions.innerText()).includes('symbolic_trace'))
      await editor.press('Tab');assert.equal(await editor.inputValue(),'torch.fx.symbolic_trace')
      await editor.press('Control+a');await editor.pressSequentially('amp_st')
      assert.equal(await editor.inputValue(),'amp_st')
      await completions.getByRole('option',{name:'amp_step',exact:true}).waitFor()
      await editor.press('Escape')
      await editor.dispatchEvent('compositionstart',{data:'测'})
      const ime=await editor.evaluate(el=>{const key=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,isComposing:true});el.dispatchEvent(key);return key.defaultPrevented})
      assert.equal(ime,false)
      await editor.dispatchEvent('compositionend',{data:'测'})
      await editor.press('Control+Space');await completions.waitFor();await editor.press('Escape')
      await project.locator('button.ail-btn').last().click()
      await project.getByRole('tab',{name:/model_harness/}).click()
      assert.equal(await editor.getAttribute('readonly'),'')
      assert.match(await editor.inputValue(),/def train_trace/)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0)
      await activity(page,widgets.find(l=>l.id==='X01'),'X01-design',lang)
      const explanation=lang==='zh'?'我把权重和 KV 字节按卡拆开，再用剩余带宽核对吞吐。':'I separate weights and KV bytes per card before bounding throughput by bandwidth.'
      await page.locator('.ail-explanation-label textarea').fill(explanation+' '+theme+dpr)
      const reply=page.waitForResponse(r=>r.url().endsWith('/rpc') && r.request().postDataJSON()?.method==='answer')
      await page.getByRole('button',{name:lang==='zh'?'提交机制解释':'Submit Explanation',exact:true}).click()
      assert.equal((await (await reply).json()).status,'inconclusive')
      const neutral=page.locator('.ail-feedback-neutral')
      await neutral.waitFor()
      assert.match(await neutral.innerText(),lang==='zh'?/已保存分析记录/:/Analysis saved/)
      assert.equal(await page.locator('.ail-feedback-fail').count(),0)
      submissions++
      if(!withoutDocker && dpr===1 && theme==='light') {
        await activity(page,catalog.lessons.find(l=>l.id==='B05'),'B05-code',lang)
        await page.locator('.ail-traffic').waitFor()
        assert.equal(await page.locator('.ail-traffic-row').count(),4)
        trafficBytes=await page.locator('.ail-traffic-row').evaluateAll(rows=>rows.map(row=>
          [...row.querySelectorAll('.ail-traffic-series > span[aria-label]')].map(span=>Number(span.textContent.replace(/[, B]/g,'')))))
        // The final graded FP32 matrices have shapes [32,48] and [48,16]; the tile edge is 16.
        assert.deepEqual(trafficBytes,[[196608,12288],[2048,2048],[0,196608],[0,12288]])
        if(lang==='zh') {
          assert.equal(await page.locator('.ail-comparison').count(),0)
          await page.getByRole('button',{name:'载入该次运行代码'}).click()
          await page.locator('.ail-prediction-box textarea').fill('尺寸相同，预计朴素和分块分别重复上一次的字节数。')
          await page.getByRole('button',{name:/运行验证/}).click()
          await page.locator('.ail-comparison').waitFor({timeout:60000})
          assert.equal(await page.locator('.ail-comparison select').first().locator('option').count(),2)
          assert.match(await page.locator('.ail-comparison').innerText(),/1×/)
        }
        await activity(page,catalog.lessons.find(l=>l.id==='D05'),'D05-code',lang)
        await page.locator('.ail-chart svg').first().waitFor()
        const trace=page.locator('.ail-trace');await trace.locator('summary').click();await measure('trace-inspector',trace)
        await trace.getByRole('button',{name:'4×'}).click()
        const traceFile=page.waitForEvent('download');await trace.getByRole('button',{name:/Chrome Trace|导出所选轨迹/}).click()
        const ct=JSON.parse(await readFile(await (await traceFile).path(),'utf8'));assert.ok(ct.traceEvents.some(e=>e.ph==='X'&&e.dur>=0))
        ranks=(await page.locator('.ail-chart svg').first().locator('g > text').allTextContents())
        assert.deepEqual(ranks,['Rank 0','Rank 1','Rank 2','Rank 3'])
        const selects=page.locator('.ail-comparison select')
        const original=await selects.first().inputValue(), other=await selects.last().inputValue()
        assert.notEqual(original,other)
        await selects.first().selectOption(other)
        assert.equal(await selects.last().inputValue(),original)
        const sizes=await page.locator('.ail-comparison tr').filter({has:page.getByRole('rowheader',{name:'world_size',exact:true})}).innerText()
        assert.match(sizes,/4\s+2/)
        assert.match(await page.locator('.ail-comparison').innerText(),/×/)
        for(const [name,two] of [[lang==='zh'?'导出复现卡':'Export repro card',false],[lang==='zh'?'导出双运行复现卡':'Export two-run repro card',true]]){
          const file=page.waitForEvent('download')
          await page.getByRole('button',{name,exact:true}).click()
          const md=await readFile(await (await file).path(),'utf8')
          assert.match(md,/sha256:/);assert.match(md,/Submitted source/)
          if(two)assert.match(md,/## B · D05-code/)
        }
      }
      await page.keyboard.press('Control+k')
      const dialog=page.getByRole('dialog'),query=dialog.getByRole('combobox')
      await measure('search',dialog)
      await query.fill('=1 GiB / 1 MiB')
      assert.match(await dialog.locator('.ail-inline-calc').innerText(),/1024/)
      if(!withoutDocker){
      await query.fill('Historical batch trial')
      await query.press('Enter')
      const historical=page.locator('.ail-sweep')
      await historical.getByText(/Historical batch trial/).waitFor()
      assert.equal(await historical.getByRole('combobox',{name:lang==='zh'?'实验历史':'Experiment history',exact:true}).inputValue(),historySweep.id)
      await page.keyboard.press('Control+k')
      }
      await query.fill('matrix-absorption');await query.press('Enter')
      await page.locator('.ail-glossary-card code').getByText('matrix-absorption',{exact:true}).waitFor()
      await page.locator('.ail-glossary-drawer .ail-drawer-header button').click()
      await page.keyboard.press('Control+k');await query.fill('H04-code');await query.press('Enter')
      await page.locator('.ail-ex-title').filter({hasText:catalog.lessons.find(l=>l.id==='H04').exercises[0].title[lang]}).waitFor()
      await page.locator('.ail-main-tabs [role=tab]').nth(0).click()
      await page.locator('.ail-overview-diagnostics > summary').click()
      await measure('overview-radar',page.locator('.ail-overview-diagnostics .ail-radar svg'))
      const placement=page.locator('.ail-placement');await placement.locator('summary').click()
      for(const [i,key] of [1,1,2,1,0,2,1,0,0,2,0,1,0,1,2,1,1,0,2,1,1,0,1,1].entries())await placement.locator('fieldset').nth(i).getByRole('radio').nth(key).check()
      await placement.getByRole('button',{name:lang==='zh'?'查看建议起点':'Find my starting unit'}).click()
      await placement.getByRole('button',{name:/24\/24/}).waitFor()
      await measure('placement',placement)
      await page.locator('.ail-main-tabs [role=tab]').nth(2).click()
      const wall=page.locator('.ail-benchmark')
      await measure('benchmark-wall',wall)
      if(!withoutDocker){
        await wall.getByRole('textbox').fill('hbm_reads_bytes')
        await wall.locator('tbody tr').first().waitFor()
        const csv=page.waitForEvent('download')
        await wall.getByRole('button',{name:/CSV/}).click()
        assert.match(await readFile(await (await csv).path(),'utf8'),/B05-code/)
      }
      await measure('records-radar',page.locator('.ail-records-stack .ail-radar svg'))
      assert.equal(await page.locator('.ail-radar tbody tr').count(),27)
      assert.equal(await page.locator('.ail-records-stack .ail-pillar-filter button').count(),9)
      await measure('study-sprint',page.locator('.ail-records-stack .ail-study-sprint'))
      const download=page.waitForEvent('download')
      await page.locator('.ail-report-export').click()
      const artifact=await download;assert.match(artifact.suggestedFilename(),/\.md$/)
      const exported=await readFile(await artifact.path(),'utf8')
      assert.match(exported,/SHA-256/)
      if(!withoutDocker){assert.match(exported,/B05-code/);assert.match(exported,/Historical batch trial/)}
      for(const width of [960,1440]){
        await page.setViewportSize({width,height:800})
        await measure('records-radar-'+width,page.locator('.ail-records-stack .ail-radar'))
      }
      await page.locator('.ail-main-tabs [role=tab]').nth(3).click()
      const blueprint=page.locator('.ail-blueprint');await measure('blueprint',blueprint)
      if(lang==='en')assert.doesNotMatch(await blueprint.innerText(),/\p{Script=Han}/u)
      const compare=blueprint.getByRole('checkbox',{name:lang==='zh'?'开启方案 B 对照':'Compare Plan B'})
      await compare.check();await measure('blueprint-ab',blueprint.locator('.ail-plans'))
      const dual=page.waitForEvent('download');await blueprint.getByRole('button',{name:lang==='zh'?'导出双栏评审单':'Export comparison review'}).click()
      assert.match(await readFile(await (await dual).path(),'utf8'),/Architecture comparison/)
      await compare.uncheck()
      const planName='plan-'+dpr+'-'+theme+'-'+lang
      await blueprint.getByRole('textbox').fill(planName)
      await blueprint.getByRole('button',{name:lang==='zh'?'保存方案':'Save plan',exact:true}).click()
      await blueprint.getByRole('button',{name:planName+' · r1'}).waitFor()
      const reviewFile=page.waitForEvent('download');await blueprint.getByRole('button',{name:lang==='zh'?'导出双语评审单':'Export bilingual review'}).click()
      assert.match(await readFile(await (await reviewFile).path(),'utf8'),/Roofline MFU ceiling/)
      const track=page.locator('.ail-track-controls select');assert.equal(await track.locator('option').count(),13);await track.selectOption('incident')
      await page.waitForFunction(()=>document.querySelectorAll('.ail-lesson-item').length===22)
      await track.selectOption('all');await page.waitForFunction(()=>document.querySelectorAll('.ail-lesson-item').length===130)
      await openLesson(page,catalog.lessons.find(l=>l.id==='M04'),lang)
      const star=page.locator('.ail-star')
      if(await star.getAttribute('aria-pressed')!=='true'){await star.click();await page.waitForFunction(()=>document.querySelector('.ail-star')?.getAttribute('aria-pressed')==='true')}
      await page.keyboard.press('Control+k');await query.fill(planName);await query.press('Enter')
      await blueprint.waitFor();assert.equal(await blueprint.getByRole('textbox').inputValue(),planName)
      assert.deepEqual(errors,[])
      console.log('PASS browser',dpr+'x',theme,lang,widgets.length+' widgets and a saved neutral explanation')
    } finally { await context.close() }
  }
  assert.equal(records.length,264)
  assert.notEqual(themes.light.bg,themes.dark.bg)
  const archive=JSON.parse(await rpc('exportData'))
  assert.equal(archive.answers.filter(a=>a.exerciseId==='X01-design' && a.status==='inconclusive').length,submissions)
  const {version}=JSON.parse(await readFile(join(pkg,'package.json'),'utf8'))
  await writeFile(join(build,'browser-v'+version+(withoutDocker?'-offline':'')+'.json'),JSON.stringify({version,withoutDocker,contentVersion:catalog.version,browser:browser.version(),viewport:[1280,800],themes,submissions,trafficBytes,ranks,errors,records,panelChecks},null,2))
} finally {
  await browser?.close()
  if(server.listening) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)) }
  await ctx.fiber.dispose()
  await rm(stage,{recursive:true,force:true})
}
