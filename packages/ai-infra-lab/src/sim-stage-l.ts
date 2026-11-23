import {paired,type Settings} from './model-explorer.ts'
export const axesL={racks:[2,4,8],placement:['interleaved','local'],oversub:[1,2,4],rail:[1,2,4],mib:[.001,.016,.25,4,64,256],fabric:[25,50,100],intra:[64,400,900]} as const
export type TopologySettings=Settings<typeof axesL>
export const topologyDefault:TopologySettings={racks:4,placement:'interleaved',oversub:4,rail:1,mib:64,fabric:50,intra:900}
export function topology(v:TopologySettings){
  const nodes=v.racks*2,world=nodes*4,ranks=Array.from({length:world},(_,i)=>v.placement==='local'?i:(i%v.racks)*8+Math.floor(i/v.racks))
  const links=Array<number>(v.racks).fill(0)
  let local=0,leaf=0,spine=0
  ranks.forEach((a,i)=>{const b=ranks[(i+1)%world]!
    if(Math.floor(a/4)===Math.floor(b/4))local++
    else if(Math.floor(a/8)===Math.floor(b/8))leaf++
    else{spine++;links[Math.floor(a/8)]!++}})
  const message=v.mib*2**20, congestion=Math.max(1,Math.max(...links)*v.oversub/v.rail)
  function latency(bytes:number){
    const us=bytes/1000, link=v.fabric/congestion
    return {flat:2*(world-1)*2+2*(1-1/world)*us/link,
      hierarchical:2*3*.6+2*(nodes-1)*2+1.5*us/v.intra+2*(1-1/nodes)*us/(Math.min(4,v.rail)*v.fabric/v.oversub),
      tree:2*Math.ceil(Math.log2(world))*2+2*us/(.65*link)}
  }
  return {local,leaf,spine,links,congestion,...latency(message),curve:axesL.mib.map(m=>({m,...latency(m*2**20)}))}
}
export const completedTopology=(raw:unknown)=>paired(axesL,raw,'placement',(a,b)=>a.placement==='interleaved'&&topology(a).spine>topology(b).spine&&topology(a).flat>topology(b).flat)
