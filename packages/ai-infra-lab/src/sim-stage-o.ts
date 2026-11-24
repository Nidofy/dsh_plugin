import { paired, type Settings } from './model-explorer.ts'
export const axesO={tiles:[1,4,9,16],merge:[0,1],hit:[0,25,50,75],ranks:[2,4,8],policy:['shuffled','balanced']} as const
export type VisionSettings=Settings<typeof axesO>
export const visionDefault:VisionSettings={tiles:9,merge:1,hit:25,ranks:4,policy:'shuffled'}
export function visionPipeline(s:VisionSettings){
  const busy=Array<number>(s.ranks).fill(0), vitByRank=busy.slice()
  let vitMs=0, llmMs=0, visualTokens=0, maxSequence=0
  const jobs=Array.from({length:32},(_,i)=>{
    const count=i%4===0?s.tiles:i%5===0?Math.min(2,s.tiles):0
    const tokens=count*256/(s.merge?4:1), sequence=96+(i*67)%480+tokens
    const cached=(i*37%100)<s.hit, vit=cached?0:count*2.8, llm=sequence**2/1e5
    vitMs+=vit; llmMs+=llm; visualTokens+=tokens;maxSequence=Math.max(maxSequence,sequence)
    return {i,vit,ms:vit+llm}
  })
  if(s.policy==='balanced')jobs.sort((a,b)=>b.ms-a.ms||a.i-b.i)
  for(const job of jobs){
    const r=s.policy==='balanced'?busy.indexOf(Math.min(...busy)):(job.i*13+Math.floor(job.i/8))%s.ranks
    busy[r]!+=job.ms;vitByRank[r]!+=job.vit
  }
  const makespan=Math.max(...busy)
  return {busy,vitByRank,vitMs,llmMs,visualTokens,maxSequence,makespan,wait:100*(1-(vitMs+llmMs)/(s.ranks*makespan))}
}
export const completedVision=(v:unknown)=>paired(axesO,v,'policy',(a,b)=>a.policy==='shuffled'&&b.policy==='balanced'&&visionPipeline(b).makespan<visionPipeline(a).makespan)
