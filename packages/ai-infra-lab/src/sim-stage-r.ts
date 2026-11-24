import { paired, type Settings } from './model-explorer.ts'
export const axesR={cards:[64,512,4096,16384],mtbf:[10000,50000,100000],restart:[30,300,900],hot:[0,1],size:[256,1024,4096],bandwidth:[8,32,128],mode:['sync','async'],minutes:[1,5,15,30,60]} as const
export type ReliabilitySettings=Settings<typeof axesR>
export const reliabilityDefault:ReliabilitySettings={cards:4096,mtbf:50000,restart:300,hot:0,size:1024,bandwidth:32,mode:'sync',minutes:15}
export function reliability(s:ReliabilitySettings){
  const mtbfSec=s.mtbf*3600/s.cards, write=s.size/s.bandwidth, pause=s.mode==='sync'?write:s.size/512
  const lag=s.mode==='async'?Math.max(0,write-pause):0
  const good=(seconds:number)=>seconds<write?0:100*Math.max(0,1-pause/seconds-(seconds/2+lag+(s.hot?s.restart*.1:s.restart))/mtbfSec)
  const optimal=Math.max(write,Math.sqrt(2*pause*mtbfSec))
  const intervals=[...new Set([1,2,5,10,15,30,60,120,240,optimal/60])].sort((a,b)=>a-b)
  return {mtbfSec,write,pause,optimal,atSelected:good(s.minutes*60),atOptimal:good(optimal),curve:intervals.map(m=>[m,good(m*60)] as [number,number])}
}
export const completedReliability=(v:unknown)=>paired(axesR,v,'mode',(a,b)=>a.mode==='sync'&&b.mode==='async'&&reliability(b).pause<reliability(a).pause)
