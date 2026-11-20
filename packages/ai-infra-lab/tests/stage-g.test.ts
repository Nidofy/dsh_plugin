import assert from 'node:assert/strict'
import {it} from 'node:test'
import {cacheLedger,completedRouting,routeTokens,routingExample} from '../src/sim-stage-g.ts'
it('counts per-token, per-request and budget-limited cache capacity independently',()=>{
  const rows=cacheLedger(4096,24)
  assert.deepEqual(rows.map(r=>r.perToken),[524288,131072,16384,36864])
  assert.equal(rows[0]!.concurrency,12)
  assert.deepEqual(rows.map(r=>r.perRequest*2),cacheLedger(8192,24).map(r=>r.perRequest))
})
it('conserves routed slots across truncation, padding and cross-rank traffic',()=>{
  const hot={...routingExample,skew:3}, longer={...hot,capacity:2}
  const r=routeTokens(hot)
  assert.deepEqual(r,routeTokens(hot))
  assert.equal(r.demand.reduce((s,n)=>s+n,0),256)
  assert.equal(r.kept.reduce((s,n)=>s+n,0)+r.dropped,256)
  assert.ok(r.kept.every(n=>n<=r.cap))
  assert.ok(r.matrix.every((row,i)=>row[i]===0 && row.every(v=>v%256===0)))
  assert.ok(completedRouting([hot,longer]))
  assert.equal(completedRouting([hot,{...longer,tokens:64}]),false)
  assert.throws(()=>routeTokens({...hot,topK:50}))
})
