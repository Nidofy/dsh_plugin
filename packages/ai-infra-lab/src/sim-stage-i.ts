import {paired,type Settings} from './model-explorer.ts'
export const axesI={scheme:['per_tensor_int8','per_channel_int8','smoothquant_w8a8','w4a16_group','fp8_blockwise'],outlierScale:[1,8,32,128],outlierPercent:[1,4,12],alpha:[0,.25,.5,.75,1],groupSize:[32,64,128],format:['E4M3','E5M2'],zeroPoint:[0,1]} as const
export type QuantSettings=Settings<typeof axesI>
export const quantDefault:QuantSettings={scheme:'per_tensor_int8',outlierScale:32,outlierPercent:4,alpha:.5,groupSize:128,format:'E4M3',zeroPoint:0}
function fpRound(x:number, e5:boolean) {
  if (!x) return 0
  const bits=e5?2:3, minExp=e5?-14:-6, limit=e5?57344:448
  const ulp=2**(Math.max(minExp,Math.floor(Math.log2(Math.abs(x))))-bits)
  const r=Math.abs(x)/ulp, lo=Math.floor(r)
  const n=r-lo===.5?lo+(lo%2):Math.round(r)
  return Math.sign(x)*Math.min(limit,n*ulp)
}
export function quantization(v:QuantSettings){
  const T=8,K=256,N=12, fp=v.scheme==='fp8_blockwise',w4=v.scheme==='w4a16_group'
  const x=Array.from({length:T*K},(_,i)=>Math.sin(i*1.72+.6)*(i%K<Math.ceil(K*v.outlierPercent/100)?v.outlierScale:1))
  const w=Array.from({length:K*N},(_,i)=>Math.cos(i*.673+.3)*(Math.floor(i/N)<Math.ceil(K*v.outlierPercent/100)?.25:1))
  const peak=(a:number[])=>Math.max(1e-12,...a.map(Math.abs))
  const channels=Array.from({length:K},(_,k)=>peak(x.filter((_,i)=>i%K===k)))
  const migrated=channels.map((m,k)=>v.scheme==='smoothquant_w8a8'?m**v.alpha/peak(w.slice(k*N,k*N+N))**(1-v.alpha):1)
  const a=x.map((n,i)=>n/migrated[i%K]!),b=w.map((n,i)=>n*migrated[Math.floor(i/N)]!)
  const xMax=peak(a), wMax=peak(b), fpLim=v.format==='E5M2'?57344:448
  let zero=0,clip=0,count=0
  function round(n:number,m:number,lim:number) {
    const scaled=n/m*lim, q=fp?fpRound(scaled,v.format==='E5M2'):Math.min(lim,Math.max(-lim,Math.round(scaled)))
    count++;if(q===0&&n!==0)zero++;if(Math.abs(scaled)>lim+1e-8)clip++
    return q*m/lim
  }
  const rowPeaks=Array.from({length:T},(_,t)=>peak(a.slice(t*K,(t+1)*K)))
  const qa=a.map((n,i)=>{const t=Math.floor(i/K),k=i%K,start=i-k+Math.floor(k/128)*128
    return w4?n:round(n,fp?peak(a.slice(start,start+128)):v.scheme==='per_channel_int8'?rowPeaks[t]!:xMax,fp?fpLim:127)})
  const qb=b.slice()
  for(let col=0;col<N;col++) for(let k=0;k<K;){
    const width=fp?128:w4?v.groupSize:K,end=Math.min(K,k+width)
    const group=Array.from({length:end-k},(_,i)=>b[(k+i)*N+col]!)
    const m=fp?peak(b.slice(k*N,end*N)):w4||v.scheme==='per_channel_int8'?peak(group):wMax
    const low=Math.min(0,...group),high=Math.max(0,...group),scale=(high-low)/15||1,z=Math.round(-low/scale)
    for(let j=k;j<end;j++){const i=j*N+col
      if(w4&&v.zeroPoint){const raw=Math.round(b[i]!/scale)+z,q=Math.min(15,Math.max(0,raw));qb[i]=(q-z)*scale;count++;if(q!==raw)clip++;if(q===z&&b[i])zero++}
      else qb[i]=round(b[i]!,m,fp?fpLim:w4?7:127)}
    k=end
  }
  let signal=0,noise=0,maxError=0
  for(let t=0;t<T;t++) for(let n=0;n<N;n++){
    let exact=0,approx=0
    for(let k=0;k<K;k++){exact+=x[t*K+k]!*w[k*N+n]!;approx+=qa[t*K+k]!*qb[k*N+n]!}
    signal+=exact**2;noise+=(exact-approx)**2;maxError=Math.max(maxError,Math.abs(exact-approx))
  }
  const weightBytes=w4?K*N/2+Math.ceil(K/v.groupSize)*N*(2+v.zeroPoint):K*N+(fp?Math.ceil(K/128)*Math.ceil(N/128)*4:v.scheme==='per_channel_int8'?N*4:4)
  const inputBytes=T*K*(w4?2:1)+(fp?T*Math.ceil(K/128)*4:w4?0:v.scheme==='per_channel_int8'?T*4:4)
  const intensity=2*T*K*N/(inputBytes+weightBytes+2*T*N)
  return {sqnr:10*Math.log10(signal/Math.max(noise,1e-25)),maxError,clipping:100*clip/count,underflow:100*zero/count,
    bits:weightBytes*8/(K*N),weightBytes,inputBytes,intensity,baselineIntensity:2*T*K*N/(2*(T*K+K*N+T*N)),roofline:Math.min(8,intensity),grid:Array.from({length:32},(_,k)=>({actual:Math.abs(a[k]!),represented:Math.abs(qa[k]!)})),weightPeaks:channels.map((_,k)=>peak(b.slice(k*N,k*N+N))),channels,moved:channels.map((c,k)=>c/migrated[k]!)}
}
export const completedQuant=(raw:unknown)=>paired(axesI,raw,'scheme',(a,b)=>a.scheme==='per_tensor_int8'&&b.scheme==='smoothquant_w8a8'&&a.outlierScale>1&&quantization(b).sqnr>quantization(a).sqnr)
