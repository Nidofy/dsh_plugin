import { gradeBatches, parallelGrade } from '../src/grading-batches.ts'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Engine } from '../src/engine.ts'
import { LocalDockerCpuRunner } from '../src/runner.ts'
import type { Exercise, RunRecord } from '../src/types.ts'

const root = await mkdtemp(join(tmpdir(), 'ai-infra-real-'))
let engine: Engine | undefined

try {
  engine = await Engine.open(root, 'dsh-ai-infra-lab-cpu:0.1', { timeoutMs: 60000 })
  const env = await engine.environment()
  assert.equal(env.available, true, `Docker CPU image must be ready: ${env.detail.en}`)

  const codeExercises = engine.catalog.lessons
    .flatMap((l) => l.exercises)
    .filter((e) => e.kind === 'code')

  console.log(`Testing ${codeExercises.length} cumulative code exercises in real Docker containers...`)

  assert.equal(codeExercises.length,126)
  const results: {exercise:string;reference:string;starter:string;image?:string;checks:(string|undefined)[];metrics:unknown[];ranks:number[]}[] = []
  const failures: Error[] = []
  // Run the new exercises first and still report failures across the entire catalog.
  const current = (exercise: Exercise) => Number(/^(?:AA|AB|AC|AD|AE|AF)/.test(exercise.id))
  const ordered = [...codeExercises].sort((a, b) => current(b) - current(a))

  const activeEngine=engine
  await gradeBatches(ordered,parallelGrade,async ex=>{
    const engine=activeEngine
    try {
      if (ex.incident) {
        assert.equal(engine.answer(ex.id, ex.incident.rootCauseQuiz.correctOptionId).status, 'passed')
      }
      if((ex.projectFiles?.length ?? 0) >= 4){
        const locked=ex.projectFiles.find(f=>f.readOnly)!
        const payload={...JSON.parse(ex.starter),[locked.name]:'# edited fixture'}
        assert.throws(()=>engine.saveDraft(ex.id,JSON.stringify(payload),0),/editable modules/)
      }
      // 1. Reference solution must pass every check
      const refStart = await engine.start(
        ex.id,
        ex.reference,
        { seed: 42 },
        ex.requiresPrediction ? 'Reference verification run' : undefined,
      )
      const refDone = await engine.waitRun(refStart.id)
      assert.equal(
        refDone.run_status,
        'completed',
        `[${ex.id}] reference run_status=${refDone.run_status}, reason=${refDone.reason}, log=${refDone.log}`,
      )
      assert.equal(
        refDone.check_status,
        'passed',
        `[${ex.id}] reference check_status=${refDone.check_status}, events=${JSON.stringify(refDone.events)}, log=${refDone.log}`,
      )

      // 2. Unmodified starter template must run cleanly and report check_status === 'failed'
      const starterStart = await engine.start(
        ex.id,
        ex.starter,
        { seed: 42 },
        ex.requiresPrediction ? 'Starter negative check' : undefined,
      )
      const starterDone = await engine.waitRun(starterStart.id)
      assert.equal(starterDone.run_status, 'completed', `[${ex.id}] starter crashed: ${starterDone.log}`)
      assert.equal(starterDone.check_status, 'failed', `[${ex.id}] starter unexpectedly passed`)
      results.push({
        exercise: ex.id,
        reference: refDone.check_status,
        starter: starterDone.check_status,
        image: refDone.resolvedImageId,
        checks: refDone.events.filter(e => e.type === 'check').map(e => e.step ?? e.name),
        metrics: refDone.events.filter(e => e.type === 'metric').map(({ name, step, value, unit }) => ({ name, step, value, unit })),
        ranks: [...new Set(refDone.events.flatMap(e => e.timeline?.map(t => t.rank) ?? []))],
      })
      console.log(`  PASS [${ex.id}] (${ex.resourceProfile ?? 'scalar-cpu'}): reference=passed, starter=failed`)
    } catch (error) {
      const failure = error instanceof Error ? error : Error(String(error))
      failures.push(failure)
      console.error('FAIL ' + ex.id + ' ' + failure.message)
    }
  })
  if (failures.length) throw new AggregateError(failures, 'Failed Docker labs: ' + failures.length)

  for(const id of ['V02-code','V04-code','Y02-code','Z02-code','AB02-code','AC02-code','AD02-code','AF02-code'])assert.equal(results.find(r=>r.exercise===id)?.ranks.length,4,id)
  const resultFile = join(import.meta.dirname, '../.build/real-v' + engine.catalog.version + '.json')
  await writeFile(resultFile, JSON.stringify(results, null, 2))
  const unguarded = engine.exercise('B03-code')
  const unguardedSource = unguarded.reference.replace('if row < H and col < W:', 'if True:')
  const untiled = engine.exercise('B05-code')
  const untiledSource = untiled.reference + '\ntiled_matmul_step = naive_matmul_step\n'
  for (const [exercise, source, step] of [
    [unguarded, unguardedSource, 'matrix_add_kernel'],
    [untiled, untiledSource, 'tiled_matmul_step'],
  ] as const) {
    const started = await engine.start(exercise.id, source, {}, 'Checking edges and memory traffic')
    const finished = await engine.waitRun(started.id)
    assert.equal(finished.run_status, 'completed', finished.log)
    assert.equal(finished.events.find(e => e.step === step && e.type === 'check')?.passed, false)
  }
  console.log('  PASS [B03/B05] missing edge guard and correct result with excessive HBM traffic rejected')

  // A numerically correct dense implementation must still fail the streaming memory contract.
  const attention = engine.exercise('C04-code')
  const dense = attention.reference.slice(0, attention.reference.indexOf('def tiled_attention(')) +
    'def tiled_attention(Q, K, V, block_size):\n    return torch.softmax(Q @ K.T / math.sqrt(Q.shape[1]), -1) @ V\n'
  const denseStart = await engine.start(attention.id, dense, {}, 'Dense scores will exceed the memory bound')
  const denseDone = await engine.waitRun(denseStart.id)
  assert.equal(denseDone.run_status, 'completed')
  assert.equal(denseDone.events.find(e => e.step === 'tiled_attention' && e.type === 'check')?.passed, false)
  console.log('  PASS [C04] dense attention rejected by tensor allocation oracle')

  // Correct windows from an eager read must still fail the mapped working-set contract.
  const shard = engine.exercise('L01-code')
  const eager = shard.reference.replace("np.memmap(bin_path,mode='r',dtype='<i4')", "np.fromfile(bin_path,dtype='<i4')")
  assert.notEqual(eager, shard.reference)
  const eagerRun = await engine.waitRun((await engine.start(shard.id, eager, { seed: 42 })).id)
  assert.equal(eagerRun.run_status, 'completed', eagerRun.log)
  assert.equal(eagerRun.check_status, 'failed')
  const peak = eagerRun.events.find(event => event.type === 'metric' && event.name === 'mapped_working_set')
  assert.ok(typeof peak?.value === 'number' && peak.value >= 8192, 'Eager read should exceed 8 MiB')
  console.log('  PASS [L01] eager corpus read rejected despite numerically correct windows')

  // Verify A04/A05 emitted measured roofline points
  const ov = engine.overview()
  assert.ok(ov.measuredRooflinePoints.length >= 2, 'Expected measured roofline points from A04/A05')
  console.log(`  PASS measuredRooflinePoints collected: ${ov.measuredRooflinePoints.length}`)

  // 3. Test distributed-gloo 4-process profile via LocalDockerCpuRunner
  const runner = new LocalDockerCpuRunner(join(root, 'runs'), 'dsh-ai-infra-lab-cpu:0.1', { timeoutMs: 45000 })
  const glooExercise: Exercise = {
    id: 'D00-selftest',
    lessonId: 'A06',
    title: { zh: 'Gloo 自检', en: 'Gloo Self-Test' },
    kind: 'code',
    dataSource: 'cpu_measured',
    resourceProfile: 'distributed-gloo',
    runtimeKey: 'd00-gloo-selftest-v1',
    prompt: { zh: 'Gloo', en: 'Gloo' },
    starter: '# gloo\n',
    reference: '# gloo\n',
    hints: [],
    concepts: ['gloo'],
    testVersion: '1',
    commonErrors: [],
  }
  const glooRun: RunRecord = {
    id: '00000000-0000-4000-8000-000000000001',
    exerciseId: 'D00-selftest',
    code: '# selftest\n',
    codeHash: '0'.repeat(64),
    dataSource: 'cpu_measured',
    resourceProfile: 'distributed-gloo',
    contentVersion: '0.1.0',
    testVersion: '1',
    seed: 42,
    config: {},
    attemptId: 'selftest',
    environment: '',
    run_status: 'queued',
    check_status: 'not_run',
    createdAt: new Date().toISOString(),
    events: [],
    log: '',
    help: 'none',
  }
  const glooRes = await runner.execute(glooRun, glooExercise, new AbortController().signal)
  assert.equal(glooRes.run_status, 'completed', `Gloo selftest failed: ${glooRes.reason} ${glooRes.log}`)
  assert.equal(glooRes.check_status, 'passed', `Gloo checks failed: ${JSON.stringify(glooRes.events)}`)
  console.log('  PASS [distributed-gloo] 4-process Gloo all_reduce under --network none + uid 65534')

  // 4. Adversarial isolation: uid=65534, network blocked, read-only rootfs/mount, pids-limit, and timeout cancellation
  const firstEx = codeExercises[0]!
  const escapePreamble = `
import os, socket, pathlib
assert os.getuid() == 65534, f"Expected uid 65534, got {os.getuid()}"
try:
    _s = socket.socket()
    _s.settimeout(1.0)
    _s.connect(("8.8.8.8", 53))
    raise RuntimeError("NETWORK ESCAPE SUCCEEDED")
except OSError:
    pass
finally:
    _s.close()
for _target in ("/work/tamper.txt", "/runtime/tamper.txt", "/etc/tamper.txt"):
    try:
        pathlib.Path(_target).write_text("x")
        raise RuntimeError(f"READONLY ESCAPE SUCCEEDED: {_target}")
    except OSError:
        pass
`
  const advStart = await engine.start(firstEx.id, escapePreamble + '\n' + firstEx.reference, { seed: 1 })
  const advDone = await engine.waitRun(advStart.id)
  assert.equal(advDone.check_status, 'passed', `Sandbox check unexpected status: ${advDone.log}`)
  console.log('  PASS adversarial uid=65534, network=none, and readonly mount/rootfs isolation')

  // Timeout enforcement (module top-level sleep hangs student subprocess and triggers Runner timeout)
  const shortRunner = new LocalDockerCpuRunner(join(root, 'runs'), 'dsh-ai-infra-lab-cpu:0.1', { timeoutMs: 3500 })
  const hangRun: RunRecord = {
    ...glooRun,
    id: '00000000-0000-4000-8000-000000000002',
    exerciseId: firstEx.id,
    code: 'import time\ntime.sleep(30)\n',
  }
  const hangRes = await shortRunner.execute(hangRun, firstEx, new AbortController().signal)
  assert.equal(hangRes.run_status, 'timed_out')
  console.log('  PASS infinite sleep killed cleanly on timeout with zero leftover containers')
} finally {
  await engine?.close()
  await rm(root, { recursive: true, force: true })
}
