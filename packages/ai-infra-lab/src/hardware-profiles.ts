import type {BilingualText} from './types.ts'

export interface Hardware {gflops:number;bandwidthGBps:number;capacityGiB:number}
interface Preset extends Hardware {id:string;name:BilingualText}
export const hardwareProfiles:Preset[]=[
  {id:'cpu',name:{zh:'笔记本 CPU',en:'Laptop CPU'},gflops:128,bandwidthGBps:32,capacityGiB:16},
  {id:'workstation',name:{zh:'24 GiB 工作站',en:'Workstation 24GB'},gflops:35000,bandwidthGBps:930,capacityGiB:24},
  {id:'training',name:{zh:'80 GiB HBM 训练卡',en:'Training 80GB HBM'},gflops:200000,bandwidthGBps:2000,capacityGiB:80},
  {id:'inference',name:{zh:'141 GiB HBM 推理卡',en:'Inference 141GB HBM'},gflops:500000,bandwidthGBps:4800,capacityGiB:141}
]
export function validHardware(v:unknown):v is Hardware {
  if(!v||typeof v!=='object')return false
  const h=v as Hardware
  return [[h.gflops,1e7],[h.bandwidthGBps,1e5],[h.capacityGiB,8192]].every(([n,max])=>
    typeof n==='number'&&Number.isFinite(n)&&n>=0.1&&n<=max!)
}
export function hardwareValues(h:Hardware):Hardware {
  if(!validHardware(h))throw Error('硬件参数超出模型范围 / Hardware parameters outside model limits')
  return {gflops:h.gflops,bandwidthGBps:h.bandwidthGBps,capacityGiB:h.capacityGiB}
}
