import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir,mkdtemp,rm } from 'node:fs/promises'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Engine as Candidate } from '../src/engine.ts'

const pkg=resolve(import.meta.dirname,'..')
const repo=resolve(pkg,'../..')
const root=await mkdtemp(join(pkg,'.build/upgrade-chain-'))
const profile=join(root,'synthetic-profile')
const snapshot=e=>['kv','drafts','runs','history'].map(t=>e.store.db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all())
const archives = new Map()
let original, runId, archivedSweep, oldestEngine
try {
  for (const [version,revision,contentVersion = version] of [
    ['0.1.0','145f85e'], ['0.2.0','58492c3'], ['0.3.0','3d0f63b'],
    ['0.4.0','e689c13'], ['0.5.0','f88bad2'], ['0.6.0','31d3a4b'], ['0.6.1','47dd1c6','0.6.0'], ['0.7.0','93ca5df'], ['0.8.0','9fff27f'], ['0.9.0','44df5f4'], ['1.0.0','4671267'], ['1.0.1','4ad4ee5','1.0.0'], ['2.0.0','8294e91'], ['2.0.1','315de2d','2.0.0'], ['3.0.0','9c0e5f3'], ['4.0.0','c80ac1f'], ['5.0.0',null],
  ]) {
    let Engine=Candidate
    if (revision) {
      const dir=join(root,version), tar=join(dir,'source.tar')
      await mkdir(dir)
      execFileSync('git',['archive','-o',tar,revision,'--','packages/ai-infra-lab'],{cwd:repo,windowsHide:true})
      execFileSync('tar',['-xf',tar,'-C',dir],{windowsHide:true})
      Engine=(await import(pathToFileURL(join(dir,'packages/ai-infra-lab/src/engine.ts')).href)).Engine
    }
    if(version==='0.1.0')oldestEngine=Engine
    const engine=await Engine.open(profile,'dsh-ai-infra-lab-cpu:0.1')
    try {
      assert.equal(engine.catalog.version,contentVersion)
      engine.overview()
      if (!original) {
        engine.readLesson('A00')
        engine.hint('A00-code','concept')
        engine.saveDraft('A00-code','# synthetic saved draft',0)
        engine.saveNote('A00-code','合成升级样本 / upgrade fixture',0)
        engine.answer('A01-fasttrack',engine.exercise('A01-fasttrack').quiz.correctOptionId)
        engine.answer('A02-estimate','0 B')
        const run=await engine.start('A00-code',engine.exercise('A00-code').reference,{seed:42})
        assert.equal((await engine.waitRun(run.id)).check_status,'passed')
        runId=run.id
        original=snapshot(engine)
      }
      assert.deepEqual(snapshot(engine),original,version+' changed learner rows')
      assert.equal(engine.workspace('A00-code').noteRevision,1)
      assert.equal(engine.run(runId).contentVersion,'0.1.0')
      assert.deepEqual(engine.overview().fastTrackedLessons,['A01'])
      assert.ok(engine.overview().reviews.length>0)
      assert.equal(engine.store.db.prepare('PRAGMA application_id').get().application_id,1229734210)
      assert.equal(engine.store.db.prepare('PRAGMA user_version').get().user_version,1)
      if (version==='0.7.0') {
        const ex=engine.exercise('B05-code')
        const started=await engine.experiments.start(ex.id,ex.reference,'tile_size',[4,16],'Larger tiles should read fewer bytes from HBM.')
        const deadline=Date.now()+120000
        let sweep=engine.store.sweep(started.id)
        while(sweep.status==='running' && Date.now()<deadline) {
          await new Promise(resolve=>setTimeout(resolve,100)); sweep=engine.store.sweep(started.id)
        }
        assert.equal(sweep.status,'completed')
        const points=sweep.runIds.map(id=>engine.run(id))
        assert.equal(points.length,2)
        assert.ok(points.every(r=>r.check_status==='passed' && r.codeHash===sweep.codeHash && r.resolvedImageId===sweep.resolvedImageId))
        const bytes=points.map(r=>r.events.find(e=>e.name==='hbm_reads_bytes' && e.step==='tiled_matmul_step').value)
        assert.equal(bytes[0],4*bytes[1])
        archivedSweep=engine.experiments.conclude(sweep.id,sweep.revision,'The wider tile reduced HBM reads by four.','Traffic model, not device wall time.')
        original=snapshot(engine)
      }
      if (version==='0.9.0') {
        const ex=engine.exercise('H01-code')
        assert.equal(engine.answer(ex.id,ex.incident.rootCauseQuiz.correctOptionId).status,'passed')
        engine.saveDraft(ex.id,ex.reference,0)
        const fixed=await engine.waitRun((await engine.start(ex.id,ex.reference)).id)
        assert.equal(fixed.check_status,'passed')
        assert.deepEqual(JSON.parse(fixed.code),JSON.parse(ex.reference))
        original=snapshot(engine)
      }
      if(version==='1.0.0'){
        const before=engine.overview().evidence
        engine.savePlacement([1,0,2,1,0,2,1,0],0)
        assert.deepEqual(engine.overview().evidence,before)
        const report=engine.learningReport()
        assert.ok(report.includes(engine.run(runId).codeHash))
        assert.equal(engine.learningReport(),report)
        original=snapshot(engine)
      }
      if(version==='2.0.0'){
        assert.deepEqual(engine.overview().placement,{answers:[1,0,2,1,0,2,1,0],revision:1})
        engine.toggleBookmark('M04');engine.setActiveTrack('incident')
        const {defaults}=await import('../src/blueprint.ts');engine.saveBlueprint('legacy-study',defaults,0)
        original=snapshot(engine)
      }
      if(version==='2.0.1'){
        assert.deepEqual(engine.overview().placement,{answers:[1,0,2,1,0,2,1,0],revision:1})
        engine.savePlacement([1,1,2,1,0,2,1,0,0,2,0,1],1)
        original=snapshot(engine)
      }
      if(version==='3.0.0'){
        assert.deepEqual(engine.overview().placement,{answers:[1,1,2,1,0,2,1,0,0,2,0,1],revision:2})
        assert.deepEqual(engine.overview().bookmarks,['M04'])
        assert.equal(engine.overview().blueprints[0].name,'legacy-study')
        engine.savePlacement([1,1,2,1,0,2,1,0,0,2,0,1,0,1,2,1],2)
        original=snapshot(engine)
      }
      if(version==='4.0.0'){
        assert.equal(engine.overview().placement.answers.length,16)
        const drill=engine.beginDrill({count:6,seed:7,domain:'all',track:'all'}).active
        assert.ok(drill.questions.length)
        const q=drill.questions[0],ex=engine.exercise(q.id)
        const answer=ex.incident?.rootCauseQuiz.correctOptionId??ex.quiz?.correctOptionId??ex.estimate?.canonicalDisplay
        const result=engine.submitDrill(drill.attempt.id,q.id,answer,true)
        assert.equal(result.history[0].session.score,1)
        original=snapshot(engine)
      }
      if(version==='5.0.0'){
        assert.equal(engine.overview().placement.answers.length,16)
        engine.savePlacement([1,1,2,1,0,2,1,0,0,2,0,1,0,1,2,1,1,0,2,1,0,1,2,0],3)
        engine.saveStudyPlan(8,0)
        original=snapshot(engine)
      }
      if (archivedSweep) assert.deepEqual(engine.store.sweep(archivedSweep.id),archivedSweep)
      archives.set(version,{raw:engine.exportData(),contentVersion})
      console.log('PASS '+version+' opened the same v0.1.0 database and preserved every learner row')
    } finally { await engine.close() }
  }
  // A downgrade can still edit an old unit; the current engine must retain newer data.
  const old=await oldestEngine.open(profile)
  const snapshotBefore=snapshot(old)
  try{
    assert.equal(old.workspace('A00-code').noteRevision,1)
    assert.equal(old.saveNote('A00-code','旧版回写 / Legacy edit',1),2)
    assert.deepEqual(old.run(runId).check_status,'passed')
  }finally{await old.close()}
  const latest=await Candidate.open(profile)
  try{
    const after=snapshot(latest)
    for(const i of [0,2,3])assert.deepEqual(after[i],snapshotBefore[i])
    assert.equal(after[1].length,snapshotBefore[1].length)
    assert.equal(latest.workspace('A00-code').note,'旧版回写 / Legacy edit')
    assert.equal(latest.workspace('H01-code').draft,latest.exercise('H01-code').reference)
    assert.equal(latest.workspace('H01-code').runs[0].check_status,'passed')
    assert.deepEqual(latest.store.sweep(archivedSweep.id),archivedSweep)
    assert.deepEqual(latest.overview().placement.answers,[1,1,2,1,0,2,1,0,0,2,0,1,0,1,2,1,1,0,2,1,0,1,2,0]);assert.equal(latest.overview().placement.revision,4)
    assert.equal(latest.overview().studyPlan.hoursPerWeek,8);assert.equal(latest.overview().studyPlan.revision,1);assert.ok(Date.parse(latest.overview().studyPlan.updatedAt)>0)
    assert.equal(latest.drillStatus().history[0].session.score,1)
    assert.deepEqual(latest.overview().bookmarks,['M04']);assert.equal(latest.overview().blueprints[0].name,'legacy-study');assert.equal(latest.overview().activeTrack,'incident')
  }finally{await latest.close()}
  console.log('PASS 0.1.0 wrote the final database; 5.0.0 retained the new note revision, projects, placement, study plan and sweep')
  const ordered = items => items.slice().sort((a,b)=>a.id.localeCompare(b.id))
  for (const [version,{raw,contentVersion}] of archives) {
    const restored=await Candidate.open(join(root,'restore-'+version))
    try {
      const source=JSON.parse(raw)
      assert.equal(source.contentVersion,contentVersion)
      assert.deepEqual(restored.importData(raw),{importedRuns:source.runs.length,importedEvidence:source.evidence.length})
      const copy=JSON.parse(restored.exportData())
      assert.deepEqual(ordered(copy.sweeps??[]),ordered(source.sweeps??[]))
      for (const field of ['runs','answers','evidence']) {
        assert.deepEqual(ordered(copy[field]),ordered(source[field] ?? []),version+' '+field)
      }
      assert.deepEqual(copy.drillSessions??[],source.drillSessions??[])
      assert.deepEqual(copy.bookmarks,source.bookmarks??[]);assert.deepEqual(copy.blueprints,source.blueprints??[])
      assert.deepEqual(copy.studyPlan??null,source.studyPlan??null)
      assert.deepEqual(copy.readLessons,source.readLessons)
      assert.deepEqual(copy.fastTrackedLessons,source.fastTrackedLessons ?? [])
      assert.deepEqual(restored.importData(raw),{importedRuns:0,importedEvidence:0})
      assert.deepEqual(restored.importData(restored.exportData()),{importedRuns:0,importedEvidence:0})
      console.log('PASS restored '+version+' archive twice: '+copy.runs.length+' run, '+copy.answers.length+' answers, '+copy.evidence.length+' evidence')
    } finally { await restored.close() }
  }
} finally { await rm(root,{recursive:true,force:true}) }
