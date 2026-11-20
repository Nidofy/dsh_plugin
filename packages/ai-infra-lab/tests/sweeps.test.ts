import assert from 'node:assert/strict'
import { it } from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Engine } from '../src/engine.ts'
import { completedFusion, fusionLedger, fusionModes } from '../src/sim-stage-f.ts'
import type { RunnerBackend } from '../src/runner.ts'

it('checks fusion comparisons at a fixed shape and pairwise arena safety',()=>{
  const rows=fusionModes.map(mode=>({mode,tokens:64}))
  assert.equal(completedFusion(rows),true)
  assert.equal(completedFusion(rows.slice(1)),false)
  assert.equal(completedFusion([...rows.slice(0,3),{...rows[3],tokens:16}]),false)
  const {blocks,saving}=fusionLedger(rows[3]!)
  assert.ok(saving>0)
  for(const [i,a] of blocks.entries()) for(const b of blocks.slice(i+1)) {
    if(a.birth<=b.death && b.birth<=a.death) assert.ok(a.offset+a.size<=b.offset || b.offset+b.size<=a.offset)
  }
})

it('validates bounded sweeps, pins code/seed/image, checks conclusion revisions and replays atomically',async()=>{
  const root=await mkdtemp(join(tmpdir(),'lab-sweeps-'))
  const digest='sha256:'+'b'.repeat(64)
  const runner:RunnerBackend={runnerProfile:'cpu',environment:async()=>({stage:'ready',available:true,image:'local',hostCpus:1,
    resolvedImageId:digest,estimatedImageSizeGb:1,prepareCommand:'',detail:{zh:'本地',en:'Local'}}),recover:async()=>{},
    execute:async r=>({...r,run_status:'completed',check_status:'passed',events:[{runId:r.id,seq:1,type:'check',name:'ok',passed:true}]})}
  const engine=await Engine.open(join(root,'a'),undefined,{},runner)
  const target=await Engine.open(join(root,'b'),undefined,{},runner)
  try {
    const launch=(values:number[],h='Smaller HBM traffic',axis='tile_size')=>engine.experiments.start('B05-code','x=1',axis,values,h)
    for (const values of [[],[4,4],[0],[4,8,16,32,64]]) await assert.rejects(launch(values))
    await assert.rejects(launch([4],' '));await assert.rejects(launch([4],'prediction','unrelated'))
    const group=await launch([4,8])
    while(engine.store.sweep(group.id).status==='running') await new Promise(r=>setTimeout(r,2))
    const s=engine.store.sweep(group.id)
    assert.equal(s.status,'completed')
    assert.deepEqual(s.runIds.map(id=>engine.run(id).config.tile_size),[4,8])
    assert.ok(s.runIds.every(id=>engine.run(id).codeHash===s.codeHash && engine.run(id).resolvedImageId===digest))
    assert.throws(()=>engine.experiments.conclude(s.id,0,'Conclusion','Limits'))
    assert.throws(()=>engine.experiments.conclude(s.id,s.revision,'Conclusion',''))
    const saved=engine.experiments.conclude(s.id,s.revision,'Conclusion','Limits')
    const raw=engine.exportData(), corrupt=JSON.parse(raw)
    corrupt.sweeps[0].values.reverse()
    assert.throws(()=>target.importData(JSON.stringify(corrupt)))
    assert.equal(target.store.runs().length,0)
    target.importData(raw)
    assert.deepEqual(target.store.sweep(s.id),saved)
    assert.deepEqual(target.importData(raw),{importedRuns:0,importedEvidence:0})
  } finally {await engine.close();await target.close();await rm(root,{recursive:true,force:true})}
})
