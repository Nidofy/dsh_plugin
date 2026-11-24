import { paired, type Settings } from './model-explorer.ts'
export const axesS={length:[12,24,48],window:[2,4,8],block:[2,4],topK:[0,1,2,4],segments:[1,2,3],guard:[0,1]} as const
export type PatternSettings=Settings<typeof axesS>
export const patternDefault:PatternSettings={length:24,window:4,block:4,topK:1,segments:2,guard:1}
export function attentionPatterns(s:PatternSettings){
  const n=s.length
  return (['causal','packed','window','sparse'] as const).map(kind=>{
    let visible=0,future=0
    const cells=Array.from({length:n},(_,q)=>{
      const current=Math.floor(q/s.block)
      const scores=Array.from({length:s.guard?current:Math.ceil(n/s.block)},(_,k)=>({k,score:Math.cos((k+1)*(q+3))})).filter(x=>x.k!==0&&x.k!==current).sort((a,b)=>b.score-a.score||a.k-b.k)
      const blocks=new Set([0,current,...scores.slice(0,s.topK).map(x=>x.k)])
      return Array.from({length:n},(_,k)=>{
        let on=k<=q
        if(kind==='packed')on=on&&Math.floor(q*s.segments/n)===Math.floor(k*s.segments/n)
        if(kind==='window')on=on&&(k<s.block||k>q-s.window)
        if(kind==='sparse')on=blocks.has(Math.floor(k/s.block))&&(s.guard===0||on)
        if(on){visible++;if(k>q)future++}
        return on
      })
    })
    return {kind,cells,visible,future,density:100*visible/n**2}
  })
}
export const completedPattern=(v:unknown)=>paired(axesS,v,'guard',(a,b)=>a.guard===0&&b.guard===1&&attentionPatterns(a)[3]!.future>0&&attentionPatterns(b)[3]!.future===0)
