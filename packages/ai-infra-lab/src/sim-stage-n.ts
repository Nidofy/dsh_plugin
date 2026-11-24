import { paired, type Settings } from './model-explorer.ts'

export const axesN = {layers:[16,32,64], every:[1,2,4,8], local:['window','linear','blocks'], window:[512,2048,8192], topK:[2,8,32], length:[4096,16384,65536,131072,524288], pcie:[16,32,64], lookahead:[0,1,4]} as const
export type HybridSettings = Settings<typeof axesN>
export const hybridDefault:HybridSettings={layers:32,every:4,local:'window',window:2048,topK:8,length:65536,pcie:32,lookahead:1}

export function hybridAttention(s:HybridSettings, length:number=s.length) {
  const heads=8, width=128, elem=2, block=128, global=Math.floor(s.layers/s.every), local=s.layers-global
  const kvToken=2*heads*width*elem, state=heads*width*width*4
  const window=Math.min(length,s.window), selected=Math.min(length,(s.topK+2)*block)
  const localReads=s.local==='linear'?state:kvToken*(s.local==='window'?window:selected)
  const localResident=s.local==='linear'?state:kvToken*(s.local==='window'?window:length)
  const triangular=(n:number)=>n*(n+1)/2
  const limited=(n:number,cap:number)=>triangular(Math.min(n,cap))+Math.max(0,n-cap)*cap
  const localWork=s.local==='linear'?4*heads*width*width*length:
    4*heads*width*limited(length,s.local==='window'?window:selected)
  const prefillFlops=4*heads*width*global*triangular(length)+local*localWork
  const resident=global*length*kvToken+local*localResident
  const decodeBytes=global*length*kvToken+local*localReads
  const coldBytes=local*(s.local==='blocks'?selected*kvToken:0)
  const transferMs=coldBytes/(s.pcie*1e6)
  return {resident,decodeBytes,prefillFlops,stallMs:Math.max(0,transferMs-s.lookahead*local*.15),global,local}
}
export const completedHybrid=(raw:unknown)=>paired(axesN,raw,'every',(a,b)=>a.every<b.every&&hybridAttention(a).resident>hybridAttention(b).resident)
