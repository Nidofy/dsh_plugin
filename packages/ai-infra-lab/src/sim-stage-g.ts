export type CacheKind = 'MHA'|'GQA-8'|'MQA'|'MLA'
export const cacheKinds: readonly CacheKind[] = ['MHA','GQA-8','MQA','MLA']
export function cacheLedger(sequence:number, budgetGiB:number) {
  if (!Number.isInteger(sequence)||sequence<1||sequence>131072||!Number.isFinite(budgetGiB)||budgetGiB<=0||budgetGiB>1024)
    throw Error('检查上下文长度与容量 / Check context length and memory budget')
  // 32 query heads, head width 128, 32 layers, BF16 (2 bytes). MLA stores one joint latent and positional key.
  return cacheKinds.map(kind=>{
    const features = kind==='MLA'?512+64:2*({MHA:32,'GQA-8':8,MQA:1}[kind])*128
    const perToken=32*features*2, perRequest=sequence*perToken
    return {kind,perToken,perRequest,concurrency:Math.floor(budgetGiB*2**30/perRequest)}
  })
}
export interface RoutingInput {experts:number;cards:number;topK:number;tokens:number;skew:number;capacity:number}
export const routingExample:RoutingInput={experts:8,cards:4,topK:2,tokens:128,skew:0,capacity:1}
function valid(c:unknown):c is RoutingInput {
  const x=c as RoutingInput
  return !!x && [4,8,16].includes(x.experts) && [2,4].includes(x.cards) && [1,2].includes(x.topK) &&
    [64,128,256].includes(x.tokens) && [0,1,3].includes(x.skew) && [1,1.25,1.5,2].includes(x.capacity)
}
// Deterministic weighted sampling without replacement per token, with the same random stream across presets.
export function routeTokens(input:RoutingInput) {
  if (!valid(input)) throw Error('路由参数超出范围 / Unsupported routing parameters')
  const {experts,cards,topK,tokens,skew,capacity}=input
  const cap=Math.ceil(tokens*topK*capacity/experts),demand=Array<number>(experts).fill(0),kept=[...demand]
  const matrix=Array.from({length:cards},()=>Array<number>(cards).fill(0))
  let state=89371,dropped=0
  const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return (state+1)/4294967297}
  for(let token=0;token<tokens;token++){
    const order=demand.map((_,e)=>({e,key:-Math.log(rand())*(e+1)**skew})).sort((a,b)=>a.key-b.key)
    for(const {e} of order.slice(0,topK)){
      demand[e]!++
      if(kept[e]!>=cap){dropped++;continue}
      kept[e]!++
      const src=token%cards,dst=Math.floor(e/(experts/cards))
      if(src!==dst) matrix[src]![dst]!+=128*2
    }
  }
  return {cap,demand,kept,dropped,dropRate:dropped/(tokens*topK),padding:1-(tokens*topK-dropped)/(cap*experts),matrix}
}
export function completedRouting(observations:unknown) {
  if(!Array.isArray(observations)||observations.length>32||!observations.every(valid))return false
  return observations.some(a=>observations.some(b=>a.skew===b.skew&&a.capacity<b.capacity&&a.experts===b.experts&&
    a.cards===b.cards&&a.topK===b.topK&&a.tokens===b.tokens&&routeTokens(a).dropped>routeTokens(b).dropped))
}
