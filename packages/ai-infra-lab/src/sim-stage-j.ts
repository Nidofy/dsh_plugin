import {paired,type Settings} from './model-explorer.ts'
export const axesJ={gamma:[1,2,3,4,5,6,7,8],acceptance:[.3,.5,.7,.85,.95],draftCost:[.05,.15,.3],batch:[1,8,32,128],prefill:[1,2,4],decode:[1,2,4],length:[1024,8192,32768],kv:['MHA','GQA','MLA'],rdma:[25,100,400]} as const
export type SpecSettings=Settings<typeof axesJ>
export const specDefault:SpecSettings={gamma:4,acceptance:.85,draftCost:.15,batch:1,prefill:2,decode:2,length:8192,kv:'GQA',rdma:100}
export function serving(v:SpecSettings){
  const curve=axesJ.gamma.map(g=>{
    const tokens=(1-v.acceptance**(g+1))/(1-v.acceptance)
    const verify=1+g*Math.min(1,v.batch/128)
    return {gamma:g,tokens,speed:tokens/(verify+g*v.draftCost)}
  })
  const row=curve[v.gamma-1]!, perToken=32*2*(v.kv==='MLA'?576:2*(v.kv==='MHA'?32:8)*128)
  const kvBytes=v.length*perToken, transferMs=kvBytes/(v.rdma*1e6)
  const prefillMs=v.length/96, decodeMs=6*(1+v.batch/192)
  const arrivals=Math.min(v.prefill*1000/prefillMs,v.decode*1000*v.batch/(decodeMs*64))
  const saturation=arrivals*kvBytes/(v.rdma*1e9)
  return {...row,curve,kvBytes,transferMs,saturation,splitTtft:prefillMs+transferMs,splitTpot:decodeMs,
    colocatedTtft:prefillMs+decodeMs*v.decode/v.prefill,colocatedTpot:decodeMs+prefillMs*v.prefill/(v.decode*8)}
}
export const completedSpec=(raw:unknown)=>paired(axesJ,raw,'batch',(a,b)=>a.batch<b.batch&&serving(a).speed>serving(b).speed)
