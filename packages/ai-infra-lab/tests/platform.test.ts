import assert from 'node:assert/strict'
import {it} from 'node:test'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {loadCatalog} from '../src/catalog.ts'
import {Engine} from '../src/engine.ts'
import {assessPlacement,placementQuestions,domainMastery,verifiedLevel} from '../src/diagnostics.ts'
import {completePython} from '../src/components/completions.ts'
import {buildSearchIndex,searchIndex} from '../src/search.ts'
import {hardwareProfiles,validHardware} from '../src/hardware-profiles.ts'
import {capacityExample,evaluateCapacityPlan,completedCapacity} from '../src/sim-stage-e.ts'
import {lineDiff,diffFiles} from '../src/diff.ts'
import {chromeTrace,traceSpans} from '../src/trace-viewer.ts'
import {blueprint,blueprintReview,defaults,templates,validBlueprint} from '../src/blueprint.ts'
import {trackLessons,tracks} from '../src/tracks.ts'
import {quantization,quantDefault,completedQuant} from '../src/sim-stage-i.ts'
import {serving,specDefault,completedSpec} from '../src/sim-stage-j.ts'
import {mesh,meshDefault,layouts,completedMesh} from '../src/sim-stage-k.ts'
import {topology,topologyDefault,completedTopology} from '../src/sim-stage-l.ts'
import {rlPipeline,pipelineDefault} from '../src/sim-stage-m.ts'
import {learningReport} from '../src/report.ts'
import type {Evidence,Sweep} from '../src/types.ts'

import {readFileSync} from 'node:fs'
import {calculateFormula} from '../src/scratchpad.ts'
import {projectGraph} from '../src/project-graph.ts'
import {compareBlueprints,comparisonReview} from '../src/blueprint.ts'
import {nextReview,weakPrerequisites} from '../src/spaced-review.ts'
import {reproCard} from '../src/repro-bundle.ts'
import {hybridDefault,hybridAttention,completedHybrid} from '../src/sim-stage-n.ts'
import {visionDefault,visionPipeline,completedVision} from '../src/sim-stage-o.ts'
import {swizzleDefault,swizzlePipeline,completedSwizzle} from '../src/sim-stage-p.ts'
import {routerDefault,clusterRoute,completedRouter} from '../src/sim-stage-q.ts'
import {reliabilityDefault,reliability,completedReliability} from '../src/sim-stage-r.ts'
import {patternDefault,attentionPatterns,completedPattern} from '../src/sim-stage-s.ts'

const catalog=await loadCatalog()

it('preserves dimensional arithmetic, grouped powers and explicit conversion without runtime code evaluation', () => {
  assert.equal(calculateFormula('128 * 1 B + 4 * 2 B in B').text,'136 B')
  assert.equal(calculateFormula('1 GiB / 1 MiB').value,1024)
  assert.equal(calculateFormula('2^3^2').value,512)
  assert.equal(calculateFormula('(2 * 32 * 4096 * 128 * 2 B) / (2000 GB/s)').unit,'s')
  assert.equal(calculateFormula('6 * 70e9 FLOPs * 4096 / (8 * 312 TFLOP/s)').unit,'s')
  assert.equal(calculateFormula('(100 tok / 2 s) in tok/s').value,50)
  for(const expr of ['16 GiB + 4 ms','2 s in GiB','3 / 0','3e999','(2 B','1+missing','3^(2 s)'])
    assert.throws(()=>calculateFormula(expr),undefined,expr)
  assert.doesNotMatch(readFileSync(new URL('../src/scratchpad.ts',import.meta.url),'utf8'),/\beval\s*\(|\bnew\s+Function\s*\(/)
})

it('accounts for long-context residency, heterogeneous ranks, bank conflicts, bounded routing, checkpoints and causal visibility', () => {
  const whole={...hybridDefault,every:1}
  assert.equal(hybridAttention(whole,10).resident,whole.layers*10*2*8*128*2)
  assert.ok(completedHybrid([whole,hybridDefault]))
  assert.ok(completedVision([visionDefault,{...visionDefault,policy:'balanced'}]))
  assert.ok(visionPipeline({...visionDefault,merge:0}).visualTokens===4*visionPipeline(visionDefault).visualTokens)
  assert.ok(completedSwizzle([swizzleDefault,{...swizzleDefault,bits:3}]))
  assert.equal(swizzlePipeline({...swizzleDefault,bits:3}).col,1)
  assert.ok(completedRouter([routerDefault,{...routerDefault,policy:'bounded'}]))
  const route=clusterRoute(routerDefault)
  assert.equal(route.counts.reduce((a,b)=>a+b),128)
  assert.ok(route.capViolations>0)
  assert.equal(clusterRoute({...routerDefault,policy:'bounded',factor:1,hot:95}).capViolations,0)
  assert.ok(completedReliability([reliabilityDefault,{...reliabilityDefault,mode:'async'}]))
  const reliabilityResult=reliability(reliabilityDefault)
  assert.ok(reliabilityResult.curve.every(([,v])=>v<=reliabilityResult.atOptimal+1e-9))
  assert.ok(completedPattern([{...patternDefault,guard:0},patternDefault]))
  const masks=attentionPatterns(patternDefault)
  assert.equal(masks[0]!.visible,patternDefault.length*(patternDefault.length+1)/2)
  assert.ok(masks.every(mask=>mask.future===0))
  for(const check of [completedHybrid,completedVision,completedSwizzle,completedRouter,completedReliability,completedPattern]){
    assert.equal(check(null),false);assert.equal(check([{},{}]),false)
  }
})

it('compares architecture plans, reads only local project imports and exports reproducible evidence', () => {
  const same=compareBlueprints(defaults,defaults)
  assert.equal(same.deltaGiB,0);assert.equal(same.timeRatio,1)
  assert.equal(compareBlueprints(defaults,{...defaults,workload:'pd'}).timeRatio,null)
  assert.match(comparisonReview(defaults,templates[2]!.config),/Architecture comparison/)
  const files=[{name:'driver.py',editable:false,starter:'from block import run\n# import ghost\n"import ghost"'},{name:'block.py',editable:true,starter:'import numpy'},{name:'ghost.py',editable:true,starter:''}]
  assert.deepEqual(projectGraph(files,{'driver.py':'import ghost','block.py':'import ghost as q'}),[{from:'driver.py',to:'block.py'},{from:'block.py',to:'ghost.py'}])
  for(const l of catalog.lessons)for(const ex of l.exercises)if(ex.projectFiles)
    assert.ok(projectGraph(ex.projectFiles).some(e=>ex.projectFiles!.some(f=>!f.editable&&f.name===e.from)),ex.id+' read-only driver imports')
  const now=Date.UTC(2026,0,1),first=nextReview(undefined,true,'none',now)
  const second=nextReview({lessonId:'N01',exerciseId:'N01-code',...first},true,'none',now)
  assert.equal(first.streak,1);assert.equal(Date.parse(first.due)-now,3600000)
  assert.equal(second.streak,2);assert.equal(Date.parse(second.due)-now,86400000)
  for(const [streak,hours] of [[2,72],[3,168],[4,504],[5,504]] as const)
    assert.equal(Date.parse(nextReview({lessonId:'N01',exerciseId:'N01-code',...first,streak},true,'none',now).due)-now,hours*3600000)
  assert.equal(nextReview(undefined,true,'code',now).streak,0)
  assert.ok(weakPrerequisites(catalog,[]).every(r=>r.dependents>0))
  for(const count of [8,12,16])assert.equal(assessPlacement(placementQuestions.slice(0,count).map(q=>q.key)).total,count)
  const run={id:'one',exerciseId:'N01-code',check_status:'passed',environment:'cpu',config:{chunk_size:8},seed:7,codeHash:'hash',resolvedImageId:'sha256:known',code:'b\nc',events:[{type:'metric',name:'cost',step:'tile',value:42,unit:'B'}]}
  const card=reproCard([run as never],'a\nc')
  for(const part of ['sha256:known','chunk_size','-a','+b','42 B','Seed','Submitted source'])assert.ok(card.includes(part),part)
})

it('indexes every bilingual unit, summary, exercise, glossary term, simulator and historical sweep',()=>{
  const sweep={id:'history-test',exerciseId:'B05-code',paramName:'tile_size',hypothesis:'Unique controlled tile trial'}
  const index=buildSearchIndex(catalog,[sweep])
  for(const [kind,total] of Object.entries({lesson:82,exercise:165,term:154,simulator:21,sweep:1,track:8}))
    assert.equal(index.filter(t=>t.kind===kind&&(kind!=='track'||t.track!=='all')).length,total)
  assert.equal(tracks.length,8)
  assert.ok(tracks.every(t=>trackLessons(catalog.lessons,t.id).length>0))
  assert.ok(index.some(t=>t.kind==='track'&&t.track==='all'))
  for(const l of catalog.lessons)for(const loc of ['zh','en'] as const)
    assert.ok(searchIndex(index,l.summary[loc]).some(t=>t.key===l.id))
  for(const [query,key] of [['h02-CODE','H02-code'],['torch-fx','torch-fx'],['graph-fusion','graph-fusion'],['controlled tile','history-test']])
    assert.equal(searchIndex(index,query)[0]?.key,key)
})
it('completes qualified symbols and identifiers across files with exact replacement bounds',()=>{
  for(const [prefix,item] of [['torch.fx.sym','symbolic_trace'],['dist.ire','irecv'],['np.ze','zeros'],['F.so','softmax'],['wh','while']])
    assert.ok(completePython(prefix,prefix.length)?.options.includes(item))
  assert.equal(completePython('x',1),undefined)
  const result=completePython('def helpler()',7,['def helper_model(): pass'])
  assert.ok(result?.options.includes('helper_model'));assert.equal(result.start,4);assert.equal(result.end,11)
  assert.ok(completePython('',0,[],true)?.options.length)
  assert.equal(completePython('# torch.ex',10),undefined)
  assert.equal(completePython('"torch.ex',9),undefined)
})
it('keeps optional placement separate from graded mastery across all 82 units and seventeen domains',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ail-placement-'))
  let e=await Engine.open(dir)
  try{
    const answers=placementQuestions.map(q=>q.key)
    assert.equal(assessPlacement(answers).score,16)
    const wrong=[...answers];wrong[0]=(wrong[0]!+1)%3
    assert.equal(assessPlacement(wrong).lesson,'A01')
    e.savePlacement(wrong,0);assert.throws(()=>e.savePlacement(answers,0),/refresh/)
    assert.throws(()=>e.savePlacement([1,2],1))
    await e.close();e=await Engine.open(dir)
    assert.deepEqual(e.overview().placement,{revision:1,answers:wrong})
    assert.deepEqual(e.overview().evidence,[])
    const ev={exerciseId:'H01-code',kind:'implementation',result:'passed',source:'program',help:'code'} as Evidence
    const rows=domainMastery(catalog,[ev,{...ev,help:'formula',exerciseId:'H02-code'},
      {...ev,exerciseId:'H03-code',kind:'diagnosis'}, {...ev,exerciseId:'H04-code',help:'unknown'}])
    assert.equal(rows.length,17);assert.equal(rows.reduce((s,r)=>s+r.total,0),82)
    assert.deepEqual(rows.at(-1)!.lessons.map(l=>l.level),['assisted','independent',...Array(10).fill('incomplete')])
    assert.equal(verifiedLevel({...ev,help:'none',result:'inconclusive'}),'incomplete')
    const data={id:'r',exerciseId:'H01-code',check_status:'passed',run_status:'completed',seed:42,config:{b:2,a:1},help:'code',dataSource:'cpu_measured',codeHash:'c'.repeat(64),resolvedImageId:'sha256:'+'e'.repeat(64),contentVersion:'1.0.0',testVersion:'1'} as const
    const report=learningReport(catalog,[],[data as never],[{id:'<svg>',exerciseId:'B05-code',paramName:'tile_size',values:[4,16],hypothesis:'<script>x</script> | test',runIds:['r']} as Sweep])
    assert.match(report,/辅助通过 \/ Assisted pass/);assert.ok(report.includes(data.codeHash));assert.match(report,/&lt;script&gt;/);assert.doesNotMatch(report,/<script>|<svg>/)
    assert.equal(e.learningReport(),e.learningReport())
  }finally{await e.close();await rm(dir,{recursive:true,force:true})}
})
it('recomputes five teaching models with controlled changes and physically meaningful accounting',()=>{
  assert.equal(quantization({...quantDefault,scheme:'w4a16_group',groupSize:128}).bits,4.125)
  assert.equal(quantization({...quantDefault,scheme:'w4a16_group',zeroPoint:1}).bits,4.1875)
  assert.ok(completedQuant([quantDefault,{...quantDefault,scheme:'smoothquant_w8a8'}]))
  assert.equal(serving({...specDefault,acceptance:.5,gamma:2}).tokens,1.75)
  assert.ok(completedSpec([specDefault,{...specDefault,batch:128}]))
  assert.equal(mesh(meshDefault).bubble,1/9)
  assert.ok(layouts(meshDefault).every(p=>p.dp*p.tp*p.pp===meshDefault.world))
  assert.ok(completedMesh([meshDefault,{...meshDefault,tp:16}]))
  const t=topology(topologyDefault)
  assert.equal(t.spine+t.local+t.leaf,topologyDefault.racks*8)
  assert.ok(completedTopology([topologyDefault,{...topologyDefault,placement:'local'}]))
  for(const f of [completedQuant,completedSpec,completedMesh,completedTopology]){assert.equal(f([{},{}]),false);assert.equal(f(null),false)}
  const dedicated=rlPipeline(pipelineDefault), switched=rlPipeline({...pipelineDefault,mode:'colocated'})
  assert.ok(switched.stages.every(s=>s.transfer>0)&&dedicated.stages.every(s=>s.transfer===0))
  assert.ok(dedicated.cadence<dedicated.latency&&switched.cadence===switched.latency)
})
it('reconstructs both diff inputs, preserves multiline projects and exports ordered trace microseconds',()=>{
  for(const [a,b] of [['a\nb\nc','x\na\nc'],['','a'],['a\n','a'],['same','same'],['old\n'.repeat(2000),'new\n'.repeat(2000)]]){
    const {rows}=lineDiff(a,b)
    assert.equal(rows.filter(r=>r.kind!=='add').map(r=>r.text).join('\n'),a)
    assert.equal(rows.filter(r=>r.kind!=='remove').map(r=>r.text).join('\n'),b)
  }
  const files=diffFiles('{"a.py":"a"}','{"b.py":"b"}',true);assert.deepEqual(files.map(f=>f.name),['a.py','b.py'])
  const spans=traceSpans([{runId:'trace',seq:1,name:'fixture',type:'config',timeline:[
    {rank:0,op:'compute',startMs:10,endMs:13},{rank:1,op:'all_reduce',startMs:12,endMs:15}]}])
  assert.equal(spans.find(s=>s.op==='all_reduce')?.exposed,2)
  const ev=chromeTrace(spans).traceEvents.find(x=>x.name==='all_reduce')
  assert.ok(ev&&'dur' in ev&&ev.dur===3000&&ev.ts===2000)
})
it('persists versioned blueprints, tracks and bookmarks with validation and idempotent replay',async()=>{
  const root=await mkdtemp(join(tmpdir(),'ail-blueprint-')),e=await Engine.open(root)
  try{
    assert.ok(templates.every(t=>validBlueprint(t.config)))
    assert.ok(!validBlueprint({...defaults,tp:3})&&!validBlueprint({...defaults,paramsB:Infinity}))
    assert.ok(blueprint({...defaults,workload:'pd',sequence:1048576}).warnings.length>0)
    assert.match(blueprintReview('study',defaults),/Roofline MFU ceiling/)
    for(let n=0;n<22;n++)e.saveFormula(n+' KiB in B')
    const recent=e.saveFormula('4 KiB in B')
    assert.equal(recent.length,20);assert.equal(recent[0],'4 KiB in B')
    assert.equal(new Set(recent).size,20);assert.ok(!recent.includes('0 KiB in B'))
    assert.throws(()=>e.saveFormula('1 B + 1 s'))
    assert.deepEqual(e.overview().scratchpadHistory,recent)
    for(const id of ['O03-code','R02-code','S02-code']){
      const ex=e.exercise(id)
      if(ex.incident)e.answer(id,ex.incident.rootCauseQuiz.correctOptionId)
      await assert.rejects(e.start(id,ex.starter,{world_size:2}),/four ranks/)
    }
    e.toggleBookmark('M04');e.setActiveTrack('post')
    const plan=e.saveBlueprint('trial',defaults,0)
    assert.throws(()=>e.saveBlueprint('trial',defaults,0));assert.throws(()=>e.deleteBlueprint('trial',0))
    const arc=e.exportData();e.importData(arc);e.importData(arc)
    assert.deepEqual(e.overview().bookmarks,['M04']);assert.deepEqual(e.overview().blueprints,[plan])
    const idx=buildSearchIndex(catalog,[],e.overview().bookmarks,[plan])
    assert.ok(searchIndex(idx,'bookmark M04').some(t=>t.kind==='bookmark'))
    assert.ok(searchIndex(idx,'blueprint trial').some(t=>t.blueprint==='trial'))
    assert.ok(trackLessons(catalog.lessons,'post').some(l=>l.id==='K01'))
    assert.throws(()=>e.importData(JSON.stringify({...JSON.parse(arc),blueprints:[{...plan,config:{...defaults,zero:9}}]})))
    e.deleteBlueprint('trial',1);e.toggleBookmark('M04');assert.equal(e.overview().blueprints.length,0)
  }finally{await e.close();await rm(root,{recursive:true,force:true})}
})
it('bounds custom hardware and computes independent memory, compute and capacity constraints',()=>{
  for(const h of hardwareProfiles)assert.ok(validHardware(h))
  for(const value of [0,-1,Infinity,NaN,1e20])assert.equal(validHardware({gflops:value,bandwidthGBps:32,capacityGiB:24}),false)
  const plan={...capacityExample,tp:8,precision:'int4' as const}
  const fast=evaluateCapacityPlan({...plan,hardware:hardwareProfiles[2]})
  const slow=evaluateCapacityPlan({...plan,hardware:{gflops:100,bandwidthGBps:.1,capacityGiB:1}})
  assert.ok(slow.computeMs>fast.computeMs && slow.memoryMs>fast.memoryMs)
  assert.equal(slow.checks.memory,false)
  assert.equal(completedCapacity([{...plan,hardware:{}}]),false)
})
