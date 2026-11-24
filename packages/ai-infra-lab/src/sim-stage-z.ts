import {paired,type Settings} from './model-explorer.ts'

export const cascadeAxes={policy:['immediate','guarded'],burst:[3,5,8],slots:[8,16,32],slowdown:[2,3,5],deadline:[6,10,16]} as const
export type CascadeSettings=Settings<typeof cascadeAxes>
export const cascadeDefault:CascadeSettings={policy:'immediate',burst:5,slots:16,slowdown:3,deadline:10}
interface Attempt {id:number;number:number;arrival:number;expires:number}
interface Active {job:Attempt;end:number}

export function cascadeTrace(s:CascadeSettings) {
  const queues:Attempt[][]=[[],[],[]], busy:Active[][]=[[],[],[]]
  const retryAt=new Map<number,Attempt[]>(), born=new Map<number,number>(), ended=new Set<number>()
  const capacities=[4,3,2], guarded=s.policy==='guarded'
  const points:{tick:number;queued:number;busy:number;good:number;retries:number;open:number}[]=[]
  let openUntil=0, retries=0, peak=0, good=0, trips=0
  for(let tick=0;tick<100;tick++) {
    const arrivals:Attempt[]=retryAt.get(tick) ?? []
    const count=tick>=40?0:tick>=12 && tick<28?s.burst:1
    for(let j=0;j<count;j++) {
      const id=born.size
      born.set(id,tick)
      arrivals.push({id,number:0,arrival:tick,expires:tick+s.deadline})
    }
    const retry=(job:Attempt)=>{
      if(ended.has(job.id) || job.number >= (guarded?1:3)) return
      const due=tick+(guarded?4:1)
      // Stop retrying work that cannot possibly meet the original user deadline.
      if(guarded && due+3>born.get(job.id)!+s.deadline) return
      const batch=retryAt.get(due) ?? []
      batch.push({...job,number:job.number+1,arrival:due,expires:due+s.deadline})
      retryAt.set(due,batch)
    }
    for(let stage=2;stage>=0;stage--) {
      const running=busy[stage]!
      for(let j=running.length-1;j>=0;j--) {
        const {job,end}=running[j]!
        if(end>tick) continue
        running.splice(j,1)
        if(tick>job.expires) retry(job)
        else if(stage<2) queues[stage+1]!.push(job)
        else if(!ended.has(job.id)) {
          ended.add(job.id)
          if(tick-born.get(job.id)!<=s.deadline) good++
        }
      }
      const retained:Attempt[]=[]
      for(const job of queues[stage]!) {
        if(job.expires<=tick) retry(job)
        else retained.push(job)
      }
      queues[stage]=retained
    }
    let active=busy.flat().length+queues.flat().length
    if(guarded && tick>=openUntil && active>=Math.ceil(.75*s.slots)) {openUntil=tick+3;trips++}
    for(const job of arrivals) {
      if(job.number) retries++
      if(active>=s.slots || (guarded && tick<openUntil)) retry(job)
      else {queues[0]!.push(job);active++}
    }
    peak=Math.max(peak,active)
    for(let stage=0;stage<3;stage++) {
      const queue=queues[stage]!, running=busy[stage]!
      while(queue.length && running.length<capacities[stage]!) {
        const job=queue.shift()!
        const duration=stage===2 && tick>=12 && tick<28?s.slowdown:1
        running.push({job,end:tick+duration})
      }
    }
    points.push({tick,queued:queues.flat().length,busy:busy.flat().length,good,retries,open:Number(guarded&&tick<openUntil)})
  }
  return {points,requests:born.size,retries,amplification:(born.size+retries)/born.size,peak,good,goodPct:100*good/born.size,trips}
}
export const completedCascade=(raw:unknown)=>paired(cascadeAxes,raw,'policy',(a,b)=>
  a.policy==='immediate' && b.policy==='guarded' && cascadeTrace(b).retries<cascadeTrace(a).retries)
