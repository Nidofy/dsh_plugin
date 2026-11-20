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
import {learningReport} from '../src/report.ts'
import type {Evidence,Sweep} from '../src/types.ts'

const catalog=await loadCatalog()
it('indexes every bilingual unit, summary, exercise, glossary term, simulator and historical sweep',()=>{
  const sweep={id:'history-test',exerciseId:'B05-code',paramName:'tile_size',hypothesis:'Unique controlled tile trial'}
  const index=buildSearchIndex(catalog,[sweep])
  for(const [kind,total] of Object.entries({lesson:38,exercise:77,term:catalog.glossary.length,simulator:10,sweep:1}))
    assert.equal(index.filter(t=>t.kind===kind).length,total)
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
it('keeps optional placement separate from graded mastery across all 38 units and eight domains',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ail-placement-'))
  let e=await Engine.open(dir)
  try{
    const answers=placementQuestions.map(q=>q.key)
    assert.equal(assessPlacement(answers).score,8)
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
    assert.equal(rows.length,8);assert.equal(rows.reduce((s,r)=>s+r.total,0),38)
    assert.deepEqual(rows.at(-1)!.lessons.map(l=>l.level),['assisted','independent','incomplete','incomplete'])
    assert.equal(verifiedLevel({...ev,help:'none',result:'inconclusive'}),'incomplete')
    const data={id:'r',exerciseId:'H01-code',check_status:'passed',run_status:'completed',seed:42,config:{b:2,a:1},help:'code',dataSource:'cpu_measured',codeHash:'c'.repeat(64),resolvedImageId:'sha256:'+'e'.repeat(64),contentVersion:'1.0.0',testVersion:'1'} as const
    const report=learningReport(catalog,[],[data as never],[{id:'<svg>',exerciseId:'B05-code',paramName:'tile_size',values:[4,16],hypothesis:'<script>x</script> | test',runIds:['r']} as Sweep])
    assert.match(report,/辅助通过 \/ Assisted pass/);assert.ok(report.includes(data.codeHash));assert.match(report,/&lt;script&gt;/);assert.doesNotMatch(report,/<script>|<svg>/)
    assert.equal(e.learningReport(),e.learningReport())
  }finally{await e.close();await rm(dir,{recursive:true,force:true})}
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
