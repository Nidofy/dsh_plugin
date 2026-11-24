import { paired, type Settings } from './model-explorer.ts'
export const axesQ={policy:['round','least','sticky','bounded'],replicas:[2,4,8],hot:[25,75,95],factor:[1,1.5,2],cap:[2,8,16],arrival:[1,3,6],ttft:[15,35,60],tpot:[2,4,8]} as const
export type RouterSettings=Settings<typeof axesQ>
export const routerDefault:RouterSettings={policy:'sticky',replicas:4,hot:75,factor:1.5,cap:8,arrival:3,ttft:35,tpot:4}
export function clusterRoute(s:RouterSettings){
  const perReplica=()=>Array<number>(s.replicas).fill(0)
  const available=perReplica(),counts=perReplica(),hitsByRank=perReplica()
  const caches=available.map(()=>new Map<number,true>())
  const pendingEnds=available.map(()=>[] as number[])
  const firstTimes:number[]=[]
  let hits=0,good=0,capViolations=0,peakLoadSum=0,meanLoadSum=0
  for(let i=0;i<128;i++){
    const arrival=i*s.arrival
    const prefix=(i*37)%100<s.hot?0:1+(i*7)%19
    const loads=pendingEnds.map(queue=>{
      while(queue.length&&queue[0]!<=arrival)queue.shift()
      return queue.length
    })
    const mean=(loads.reduce((a,b)=>a+b,0)+1)/s.replicas
    const ceiling=Math.ceil(s.factor*mean)
    const wait=available.map(end=>Math.max(0,end-arrival))
    let target=i%s.replicas
    if(s.policy==='least')target=wait.indexOf(Math.min(...wait))
    if(s.policy==='sticky')target=prefix%s.replicas
    if(s.policy==='bounded'){
      let best=-Infinity
      for(let r=0;r<s.replicas;r++){
        if(loads[r]!+1>ceiling)continue
        const score=(caches[r]!.has(prefix)?12:0)-wait[r]!
        if(score>best){target=r;best=score}
      }
    }
    const cache=caches[target]!
    const hit=cache.delete(prefix)
    cache.set(prefix,true)
    if(cache.size>s.cap)cache.delete(cache.keys().next().value!)
    const first=wait[target]!+(hit?2:14)
    const gap=1.5+loads[target]!*.15
    available[target]=arrival+first+6*gap
    pendingEnds[target]!.push(available[target]!)
    const admitted=loads[target]!+1
    loads[target]=admitted
    if(admitted>ceiling)capViolations++
    peakLoadSum+=Math.max(...loads)
    meanLoadSum+=mean
    counts[target]!++
    if(hit){hits++;hitsByRank[target]!++}
    if(first<=s.ttft&&gap<=s.tpot)good++
    firstTimes.push(first)
  }
  firstTimes.sort((a,b)=>a-b)
  return {counts,hitsByRank,hit:100*hits/firstTimes.length,p99:firstTimes[Math.ceil(.99*firstTimes.length)-1]!,
    skew:peakLoadSum/meanLoadSum,good:100*good/firstTimes.length,capViolations}
}
export const completedRouter=(v:unknown)=>paired(axesQ,v,'policy',(a,b)=>a.policy==='sticky'&&b.policy==='bounded'&&clusterRoute(b).p99<clusterRoute(a).p99)
