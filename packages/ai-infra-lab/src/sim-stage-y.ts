import {paired, type Settings} from './model-explorer.ts'
export const powerAxes={work:['prefill','decode'],frequency:[.8,1,1.2,1.5,1.8],cap:[200,300,450,700],
  utilization:[.25,.5,.75,1],hit:[0,.25,.5,.75],hourly:[1,2,4],pue:[1.1,1.3,1.6]} as const
export type PowerSettings=Settings<typeof powerAxes>
export const powerDefault:PowerSettings={work:'decode',frequency:1.8,cap:450,utilization:.75,hit:.25,hourly:2,pue:1.3}

// A reference card has 160 TFLOP/s/GHz and 1.2 TB/s, on a fixed synthetic workload.
// One request has 512 input tokens and 128 output tokens. A prefix hit saves
// 90% of prefill work. Include PUE-adjusted electricity as well as card rental.
export function powerEconomics(s:PowerSettings) {
  const staticW=80, cubic=80
  const frequency=Math.min(s.frequency,Math.cbrt((s.cap-staticW)/cubic))
  const watt=staticW+cubic*frequency**3
  const seconds=(flops:number,bytes:number)=>Math.max(flops/(160e12*frequency),bytes/1.2e12)
  const prefill=seconds(1.6e11,12e6),decode=seconds(1.6e11,1.2e9)
  const activeSeconds=s.work==='prefill'?prefill:decode
  const requestSeconds=512*(1-.9*s.hit)*prefill+128*decode
  const hourlyCost=s.hourly+(watt*s.utilization+staticW*(1-s.utilization))/1000*s.pue*.12
  const costPerMillion=hourlyCost*requestSeconds*1e6/(3600*128*s.utilization)
  return {frequency,watt,tokensPerJoule:1/(activeSeconds*watt),tokensPerSecond:1/activeSeconds,
    costPerMillion,energyPerToken:activeSeconds*watt,wallW:watt*s.pue}
}
export const completedPower=(raw:unknown)=>paired(powerAxes,raw,'cap',(a,b)=>
  a.work==='decode' && powerEconomics(a).watt>powerEconomics(b).watt &&
  Math.abs(powerEconomics(a).tokensPerSecond-powerEconomics(b).tokensPerSecond)<1e-8)
