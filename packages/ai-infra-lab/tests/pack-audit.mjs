import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const root=resolve(import.meta.dirname,'..')
const p=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'))
const tgz=resolve(root,p.name+'-'+p.version+'.tgz')
const options={cwd:root,encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024}
const files=execFileSync('tar',['-tzf',tgz],options).trim().split(/\r?\n/)
const allowed=/^package\/(?:package\.json|README\.md|LICENSE|THIRD_PARTY_NOTICES\.md|cordis\.patch\.yml|lib\/(?:client\.js|index\.js|build-identity\.json)|content\/(?:catalog|lectures|glossary)\.json|runtime\/(?:infra_sim\/)?[a-z_][a-z0-9_]*\.py|scripts\/(?:prepare-image\.ps1|cpu-image\/(?:Dockerfile|requirements\.lock)))$/
assert.equal(new Set(files).size,files.length)
for(const name of files){
  assert.match(name,allowed)
  const raw=execFileSync('tar',['-xOf',tgz,name],options)
  assert.doesNotMatch(raw,/(?:[a-z]:[\\/]+(?:Documents|Users|Software)[\\/]|\/Users\/[^/]+\/|\/home\/[^/]+\/\.codex|\.worktrees[\\/]+ai-infra-lab)/i,name)
  if(name.endsWith('/lib/client.js')){
    assert.doesNotMatch(raw,/\bdangerouslySetInnerHTML\b|\.innerHTML\s*=|\beval\s*\(|\bnew\s+Function\s*\(/)
    for(const [,id] of raw.matchAll(/require\(["']([^"']+)["']\)/g))assert.ok(['react','react-dom','react/jsx-runtime'].includes(id),id)
  }
  if(name==='package/package.json'){
    const manifest=JSON.parse(raw)
    assert.deepEqual(manifest,p)
    for(const group of ['dependencies','devDependencies','peerDependencies'])for(const v of Object.values(manifest[group]??{}))assert.doesNotMatch(v,/^(?:workspace:|link:|file:|[a-z]:|\/)/i)
  }
}
for(const f of ['lib/index.js','lib/client.js','lib/build-identity.json','runtime/controller.py','runtime/oracle_h.py',...[...Array.from('ijklmnopqrstuvwyz'),'aa','ab','ac','ad','ae','af'].flatMap(s=>['runtime/oracle_'+s+'.py','runtime/infra_sim/stage_'+s+'.py']),'content/catalog.json','content/lectures.json','content/glossary.json'])
  assert.ok(files.includes('package/'+f),f)
console.log('PASS tar entry allowlist, payload path audit, dependency declarations and client runtime restrictions across',files.length,'files')
