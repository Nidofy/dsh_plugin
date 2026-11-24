import type { Exercise } from './types.ts'

const timed=new Set(['A02-code','A04-code','A05-code','A06-code','H04-code','J04-code','L04-code'])
export function parallelGrade(ex:Pick<Exercise,'id'|'resourceProfile'>) {
  return (ex.resourceProfile??'scalar-cpu')==='scalar-cpu'&&!timed.has(ex.id)
}

/** Wait for every member, including failures, before an exclusive timing or Gloo run starts. */
export async function gradeBatches<T>(items:readonly T[],eligible:(item:T)=>boolean,grade:(item:T)=>Promise<void>) {
  let batch:T[]=[]
  async function flush(){
    const results=await Promise.allSettled(batch.map(grade))
    batch=[]
    const failures=results.filter(r=>r.status==='rejected')
    if(failures.length)throw new AggregateError(failures.map(f=>f.reason),'判题批次失败 / Grading batch failed')
  }
  for(const item of items){
    if(!eligible(item)){await flush();await grade(item);continue}
    batch.push(item)
    if(batch.length===3)await flush()
  }
  await flush()
}
