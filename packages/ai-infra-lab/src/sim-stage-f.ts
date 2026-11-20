export const fusionModes = ['eager','vertical_fusion','horizontal_qkv_fusion','arena_reuse'] as const
export interface FusionInput { mode: typeof fusionModes[number]; tokens: number }
interface Op { name: string; reads: string[]; writes: string[] }

// Each activation is [tokens, 64] FP32. Count activation traffic, excluding weights.
function graph(mode: FusionInput['mode']): Op[] {
  const projections = mode==='horizontal_qkv_fusion'
    ? [{name:'QKV',reads:['N'],writes:['Q','K','V']}]
    : ['Q','K','V'].map(name=>({name,reads:['N'],writes:[name]}))
  const tail = mode==='vertical_fusion'
    ? [{name:'Bias + SiLU + Mul + Add',reads:['Q','K','V','X'],writes:['Y']}]
    : [{name:'Bias',reads:['Q','K'],writes:['B']},{name:'SiLU',reads:['B'],writes:['S']},
       {name:'Mul',reads:['S','V'],writes:['M']},{name:'Add',reads:['M','X'],writes:['Y']}]
  return [{name:'RMSNorm',reads:['X'],writes:['N']},...projections,...tail]
}
function valid(v: unknown): v is FusionInput {
  const c = v as FusionInput | null
  return !!c && fusionModes.includes(c.mode) && [16,64,256].includes(c.tokens)
}
export function fusionLedger(input: FusionInput) {
  if (!valid(input)) throw Error('请选择支持的图与长度 / Choose a supported graph and length')
  const ops=graph(input.mode), bytes=input.tokens*64*4
  const blocks: {name:string;birth:number;death:number;offset:number;size:number}[]=[]
  let peak=0
  ops.forEach((op,birth)=>op.writes.forEach(name=>{
    const death=ops.reduce((last,node,i)=>node.reads.includes(name)?i:last,birth)
    let offset=peak
    if (input.mode==='arena_reuse') {
      offset=0
      for (const block of blocks.filter(b=>b.death>=birth).sort((a,b)=>a.offset-b.offset)) {
        if (offset+bytes<=block.offset) break
        offset=Math.max(offset,block.offset+block.size)
      }
    }
    blocks.push({name,birth,death,offset,size:bytes})
    peak=Math.max(peak,offset+bytes)
  }))
  return {ops,blocks,peak,launchUs:ops.length*8,launches:ops.length,
    traffic:ops.reduce((sum,op)=>sum+bytes*(op.reads.length+op.writes.length),0),
    saving:1-peak/(blocks.length*bytes),bytes}
}
export function completedFusion(observations: unknown) {
  if (!Array.isArray(observations) || observations.length>32 || !observations.every(valid)) return false
  return observations.some(base=>base.mode==='eager' && fusionModes.every(mode=>observations.some(o=>
    o.tokens===base.tokens && o.mode===mode && (mode==='arena_reuse' ? fusionLedger(o).saving>0 :
      mode==='eager' || fusionLedger(o).traffic<fusionLedger(base).traffic))))
}
