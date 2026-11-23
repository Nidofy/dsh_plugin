import {type Settings} from './model-explorer.ts'
export const axesM={mode:['dedicated','colocated'],devices:[4,8,16],samples:[8,32,128],length:[128,512,2048],capacity:[40,80,141],loadGBps:[16,32,64]} as const
export type PipelineSettings=Settings<typeof axesM>
export const pipelineDefault:PipelineSettings={mode:'dedicated',devices:8,samples:32,length:512,capacity:80,loadGBps:32}
export function rlPipeline(v:PipelineSettings){
  const tokens=v.samples*v.length, split=v.mode==='dedicated'
  const weights=[14,14,7,14], work=[tokens/1600,tokens/7800,tokens/9600,tokens/2800]
  const stages=work.map((deviceSec,i)=>{
    const cards=split?Math.max(1,v.devices/4):v.devices
    const transfer=split?0:weights[i]!/v.loadGBps
    const memory=weights[i]!/cards+(i===3?70/cards:0)+tokens*(i===0?.00024:.00011)/cards
    return {compute:deviceSec/cards,transfer,memory,cards}
  })
  const latency=stages.reduce((t,s)=>t+s.compute+s.transfer,0)
  const cadence=split?Math.max(...stages.map(s=>s.compute)):latency
  return {stages,latency,cadence,throughput:tokens/cadence,utilization:work.reduce((a,b)=>a+b,0)/(v.devices*cadence),peak:Math.max(...stages.map(s=>s.memory))}
}
