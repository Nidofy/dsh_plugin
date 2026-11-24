import { paired, type Settings } from './model-explorer.ts'
export const axesP={tile:[8,16],bits:[0,1,2,3],stages:[1,2,3,4],tiles:[4,8,16],latency:[4,8,16],compute:[4,8],fused:[0,1]} as const
export type SwizzleSettings=Settings<typeof axesP>
export const swizzleDefault:SwizzleSettings={tile:8,bits:0,stages:2,tiles:8,latency:8,compute:4,fused:1}
export function swizzlePipeline(s:SwizzleSettings){
  const grid=Array.from({length:s.tile},(_,r)=>Array.from({length:s.tile},(_,c)=>(r*s.tile+(c^(r&((1<<s.bits)-1))))%32))
  const conflicts=(v:number[])=>Math.max(...v.map(bank=>v.filter(x=>x===bank).length))
  const row=Math.max(...grid.map(conflicts)), col=Math.max(...grid[0]!.map((_,i)=>conflicts(grid.map(r=>r[i]!))))
  const slots=Array<number>(s.stages).fill(0)
  let issue=0,previous=0
  const timeline=Array.from({length:s.tiles},(_,i)=>{
    const slot=i%s.stages,load=Math.max(issue,slots[slot]!),ready=load+s.latency
    issue=load+1
    const start=Math.max(previous,ready);previous=start+s.compute;slots[slot]=previous
    return {slot,load,ready,start,end:previous}
  })
  const elems=s.tiles*s.tile*s.tile
  return {grid,row,col,timeline,cycles:previous,util:100*s.tiles*s.compute/previous,bytes:elems*(s.fused?1:9),saved:s.fused?8*elems:0}
}
export const completedSwizzle=(v:unknown)=>paired(axesP,v,'bits',(a,b)=>a.bits===0&&swizzlePipeline(b).col<swizzlePipeline(a).col)
