import {paired,type Settings} from './model-explorer.ts'
export const axesK={world:[8,16,32,64,128],local:[4,8],tp:[1,2,4,8,16,32,64,128],pp:[1,2,4,8,16],zero:[0,1,2,3],micro:[2,4,8,16,32],billions:[7,32,70],capacity:[40,80,141]} as const
export type MeshSettings=Settings<typeof axesK>
export const meshDefault:MeshSettings={world:32,local:8,tp:4,pp:2,zero:1,micro:8,billions:32,capacity:80}
export function mesh(v:MeshSettings) {
  const dp=v.world/(v.tp*v.pp)
  if(!Number.isInteger(dp)||dp<1) throw Error('并行度须整除卡数 / Parallel degrees must divide the device count')
  const params=v.billions*1e9/(v.tp*v.pp),state=params*(2/(v.zero>=3?dp:1)+2/(v.zero>=2?dp:1)+12/(v.zero>=1?dp:1))
  const activation=2048*4096*2*12*Math.min(v.pp,v.micro)/v.tp
  const memory=(state+activation)/2**30, bubble=(v.pp-1)/(v.pp-1+v.micro)
  const flops=6*v.billions*1e9*2048*v.micro*dp,computeMs=flops/(v.world*312e12*.64)*1000
  const tpMs=2*(1-1/v.tp)*2048*4096*2*64*v.micro/(v.pp*(v.tp>v.local?50:900)*1e6)
  const dpMs=2*(1-1/dp)*params*2/50e6,exposed=Math.max(0,dpMs-.55*computeMs)
  const stepMs=computeMs/(1-bubble)+tpMs+exposed
  return {dp,memory,bubble,exposed,tpMs,stepMs,mfu:100*flops/(stepMs/1000*v.world*312e12),oom:memory>v.capacity}
}
export function layouts(v:MeshSettings){return axesK.tp.flatMap(tp=>axesK.pp.filter(pp=>tp*pp<=v.world).map(pp=>({...mesh({...v,tp,pp}),tp,pp})))}
export const completedMesh=(raw:unknown)=>paired(axesK,raw,'tp',(a,b)=>a.tp*a.pp<=a.world&&b.tp*b.pp<=b.world&&a.tp<=a.local&&b.tp>b.local&&mesh(b).tpMs>mesh(a).tpMs)
