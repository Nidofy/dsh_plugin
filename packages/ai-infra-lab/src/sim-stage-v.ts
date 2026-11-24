import {paired, type Settings} from './model-explorer.ts'

export const overlapAxes = {schedule:['1F1B','interleaved','DualPipe'], stages:[2,4,8], batches:[4,8,16], link:[1,2,4]} as const
export type OverlapSettings = Settings<typeof overlapAxes>
export const overlapDefault: OverlapSettings = {schedule:'1F1B',stages:4,batches:8,link:2}
type Op = 'F' | 'B' | 'Bx' | 'Bw'
interface Work {id:string; mb:number; rank:number; op:Op; deps:string[]; duration:number}
interface Slot {rank:number; mb:number; op:Op; start:number; end:number}

export function dualPipeLedger(s: OverlapSettings) {
  const interleaved = s.schedule === 'interleaved', split = s.schedule === 'DualPipe'
  const chunks = interleaved ? 2 : 1, depth = s.stages * chunks, cost = 2 / chunks
  const jobs: Work[] = []
  for (let mb = 0; mb < s.batches; mb++) {
    const id = (layer:number, op:Op) => mb + '/' + layer + '/' + op
    const backward:Op = split ? 'Bx' : 'B'
    for (let layer=0; layer<depth; layer++) {
      const rank = split && mb%2 ? s.stages-1-layer%s.stages : layer%s.stages
      jobs.push({id:id(layer,'F'), mb,rank,op:'F',deps:layer ? [id(layer-1,'F')] : [],duration:cost})
      const deps = [id(layer,'F')]
      if (layer+1 < depth) deps.push(id(layer+1,backward))
      jobs.push({id:id(layer,backward),mb,rank,op:backward,deps,duration:split?cost:2*cost})
      if (split) jobs.push({id:id(layer,'Bw'),mb,rank,op:'Bw',deps:[id(layer,'Bx')],duration:cost})
    }
  }
  const byId = new Map(jobs.map(j=>[j.id,j]))
  const waiting = new Set(jobs), delivery = new Map<string,number>()
  const finish = new Map<string,number>(), links = new Map<string,number>()
  const available = Array<number>(s.stages).fill(0), live = available.slice(), peak = live.slice()
  const slots:Slot[] = [], messages:{start:number;end:number;dst:number}[] = []
  const priority: Record<Op,number> = {B:0,Bx:0,F:1,Bw:2}
  let tick = 0
  // Each dependency crosses its directed link once. A ready compute lane may
  // run local work while another microbatch is in transit on a separate link.
  const successors = new Map<string,Work[]>()
  for (const j of jobs) for (const dep of j.deps) {
    if (byId.get(dep)!.rank !== j.rank) {
      const targets = successors.get(dep) ?? []
      targets.push(j)
      successors.set(dep,targets)
    }
  }
  while (waiting.size) {
    for (let rank=0;rank<s.stages;rank++) {
      if (available[rank]! > tick) continue
      const ready = [...waiting].filter(j=>j.rank===rank && j.deps.every(dep =>
        (byId.get(dep)!.rank===rank ? finish.get(dep) : delivery.get(dep+'>'+j.id))! <= tick))
      ready.sort((a,b)=>priority[a.op]-priority[b.op] || a.mb-b.mb)
      const job = ready[0]
      if (!job) continue
      const end = tick + job.duration
      waiting.delete(job)
      finish.set(job.id,end)
      slots.push({rank,mb:job.mb,op:job.op,start:tick,end})
      available[rank] = end
      if (job.op === 'F') peak[rank] = Math.max(peak[rank]!,++live[rank]!)
      if (job.op === 'B' || job.op === 'Bw') live[rank] = live[rank]! - 1
      for (const next of successors.get(job.id) ?? []) {
        const key = rank+'>'+next.rank
        const start = Math.max(end,links.get(key) ?? 0)
        links.set(key,start+s.link)
        delivery.set(job.id+'>'+next.id,start+s.link)
        messages.push({start,end:start+s.link,dst:next.rank})
      }
    }
    tick++
  }
  const elapsed = Math.max(...available)
  const busy = slots.reduce((sum,e)=>sum+e.end-e.start,0)
  let exposed = 0
  for(let rank=0;rank<s.stages;rank++) {
    const active = new Uint8Array(elapsed), inbound = new Uint8Array(elapsed)
    for (const e of slots) if(e.rank===rank) active.fill(1,e.start,e.end)
    for (const e of messages) if(e.dst===rank) inbound.fill(1,e.start,e.end)
    exposed += inbound.reduce((sum,bit,i)=>sum+(bit && !active[i] ? 1 : 0),0)
  }
  return {slots,elapsed,bubbles:elapsed*s.stages-busy,peak:Math.max(...peak),exposedPct:100*exposed/(elapsed*s.stages)}
}

export const completedOverlap = (raw:unknown) => paired(overlapAxes,raw,'schedule',(a,b)=>
  a.schedule==='1F1B' && b.schedule==='DualPipe' && dualPipeLedger(b).slots.some(s=>s.op==='Bw'))
