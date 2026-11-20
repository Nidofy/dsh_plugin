import assert from 'node:assert/strict'
import {it} from 'node:test'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Engine} from '../src/engine.ts'
import {validateProject,canonicalProject} from '../src/projects.ts'
import {completesActivity} from '../src/progress.ts'

it('requires a fresh diagnosis, preserves module identity and protects authoritative contract files',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ail-project-contract-'))
  const e=await Engine.open(dir)
  try{
    const ex=e.exercise('H01-code')
    const files=ex.projectFiles!
    for(const name of ['../driver.py','a/b.py','a\\b.py','student.py','controller.py','A.py','a'.repeat(30)+'.py'])
      assert.throws(()=>validateProject([{...files[0]!,name},...files.slice(1)]))
    assert.throws(()=>validateProject([...files,files[0]!]))
    const reversed=JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(ex.starter)).reverse()))
    assert.equal(canonicalProject(ex,reversed),ex.starter)
    const edit=JSON.parse(ex.starter)
    for(const name of ['model_harness.py','../other.py','controller.py'])
      assert.throws(()=>canonicalProject(ex,JSON.stringify({...edit,[name]:'x'})))
    delete edit['attention.py']
    assert.throws(()=>canonicalProject(ex,JSON.stringify(edit)))
    const publicEx=e.workspace(ex.id).exercise
    assert.ok(publicEx.projectFiles!.every(f=>!f.reference))
    assert.equal(publicEx.incident!.rootCauseQuiz.correctOptionId,'')
    await assert.rejects(e.start(ex.id,ex.reference),/Diagnose/)
    assert.equal(e.answer(ex.id,'lr').status,'failed')
    assert.throws(()=>e.saveDraft(ex.id,ex.reference,0),/Diagnose/)
    assert.equal(e.answer(ex.id,'mask-skip').status,'passed')
    assert.equal(e.saveDraft(ex.id,reversed,0),1)
    assert.equal(e.workspace(ex.id).draft,ex.starter)
    assert.ok(e.overview().evidence.every(ev=>!completesActivity(ev)))
    e.beginIndependent(ex.id)
    await assert.rejects(e.start(ex.id,ex.reference),/Diagnose/)
  }finally{await e.close();await rm(dir,{recursive:true,force:true})}
})
