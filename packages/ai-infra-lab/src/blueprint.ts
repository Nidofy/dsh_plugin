import {label,type Ledger} from './model-explorer.ts'
export const bottlenecks={
  compute:label('计算单元','Compute'),hbm:label('显存带宽','HBM bandwidth'),
  nvlink:label('机内互连','Node interconnect'),rdma:label('机间网络','Network fabric'),
}
export const architectures=['dense','gqa','mla','moe'] as const
export const precisions=['bf16','fp8','w4a16','fp4'] as const
export const workloads=['pretrain','grpo','pd'] as const
export interface BlueprintConfig {
  architecture:typeof architectures[number]; precision:typeof precisions[number]; workload:typeof workloads[number];
  paramsB:number; layers:number; hidden:number; experts:number; sequence:number; batch:number; devices:number;
  local:number; tp:number; pp:number; zero:number; capacity:number; hbm:number; rdma:number; nvlink:number; tflops:number;
  cp?:number; ep?:number; pdPrefillShare?:number; powerWPerGpu?:number; usdPerGpuHour?:number;
}
export interface SavedBlueprint {name:string;revision:number;config:BlueprintConfig}
export const defaults:BlueprintConfig={architecture:'gqa',precision:'bf16',workload:'pretrain',paramsB:7,layers:32,hidden:4096,experts:1,sequence:4096,batch:4,devices:8,local:8,tp:2,pp:1,zero:1,capacity:80,hbm:2000,rdma:50,nvlink:900,tflops:312}
export const templates=[
  {name:'7B Dense GQA',config:defaults},
  {name:'32B Dense GQA',config:{...defaults,paramsB:32,layers:64,hidden:5120,tp:4}},
  {name:'70B Dense GQA',config:{...defaults,paramsB:70,layers:80,hidden:8192,tp:8,devices:32}},
  {name:'236B MoE + MLA',config:{...defaults,architecture:'moe',paramsB:236,layers:60,hidden:5120,experts:160,tp:8,pp:4,devices:128}},
  {name:'671B MoE + MLA + FP8',config:{...defaults,architecture:'moe',precision:'fp8',paramsB:671,layers:61,hidden:7168,experts:256,tp:8,pp:8,devices:256}},
  {name:'671B MoE + FP4 + CP2 + EP8',config:{...defaults,architecture:'moe',precision:'fp4',paramsB:671,layers:61,hidden:7168,experts:256,tp:8,pp:4,cp:2,ep:8,devices:256,powerWPerGpu:1000,usdPerGpuHour:4.5}},
] satisfies {name:string;config:BlueprintConfig}[]
const ranges={paramsB:[.01,4096],layers:[1,512],hidden:[128,65536],experts:[1,1024],sequence:[1,1048576],batch:[1,4096],devices:[1,65536],local:[1,256],tp:[1,1024],pp:[1,512],zero:[0,3],capacity:[1,2048],hbm:[1,1e5],rdma:[1,1e4],nvlink:[1,1e5],tflops:[1,1e5]} as const
const optRanges={cp:[1,256],ep:[1,256],pdPrefillShare:[10,90],powerWPerGpu:[100,2000],usdPerGpuHour:[.1,100]} as const
export function validBlueprint(input:unknown):input is BlueprintConfig {
  if(!input||typeof input!=='object'||Array.isArray(input))return false
  const v=input as BlueprintConfig
  const keys=Object.keys(v)
  if(!Object.keys(defaults).every(k=>Object.hasOwn(v,k)))return false
  if(!keys.every(k=>Object.hasOwn(defaults,k)||Object.hasOwn(optRanges,k)))return false
  if(!architectures.includes(v.architecture)||!precisions.includes(v.precision)||!workloads.includes(v.workload))return false
  if(!Object.entries(ranges).every(([key,[lo,hi]])=>{const n=v[key as keyof typeof ranges];return Number.isFinite(n)&&n>=lo&&n<=hi&&(key==='paramsB'||Number.isInteger(n))}))return false
  for(const [key,[lo,hi]] of Object.entries(optRanges)){
    const n=v[key as keyof typeof optRanges]
    if(n!==undefined && (!Number.isFinite(n)||n<lo||n>hi||(key!=='usdPerGpuHour'&&!Number.isInteger(n))))return false
  }
  const cp=v.cp??1, ep=v.ep??1
  return v.devices%(v.tp*v.pp*cp)===0 && v.local<=v.devices && v.pp<=v.layers &&
    (v.architecture!=='moe' ? ep===1 : (v.experts>=2 && v.experts%ep===0 && v.devices%ep===0))
}
export const validBlueprintName=(v:unknown):v is string=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=64&&!/[\u0000-\u001f\u007f]/.test(v)
export function validSavedBlueprint(v:unknown):v is SavedBlueprint{
  if(!v||typeof v!=='object')return false
  const row=v as SavedBlueprint
  return Object.keys(row).length===3&&validBlueprintName(row.name)&&Number.isSafeInteger(row.revision)&&row.revision>=1&&validBlueprint(row.config)
}
export function blueprint(c:BlueprintConfig){
  if(!validBlueprint(c))throw Error('检查参数范围、专家数及 TP×PP×CP/EP 整除关系 / Check ranges, expert count and TP×PP×CP/EP divisibility')
  const cp=c.cp??1, ep=c.ep??1, prefillShare=c.pdPrefillShare??50, powerW=c.powerWPerGpu??700, usdHr=c.usdPerGpuHour??3.2
  const dp=c.devices/(c.tp*c.pp*cp),serving=c.workload==='pd',rl=c.workload==='grpo'
  const params=c.paramsB*1e9, active=c.architecture==='moe'?params*(.08+.92*Math.min(8,c.experts)/c.experts):params
  const bytesPerWeight=c.precision==='bf16'?2:c.precision==='fp8'?1+4/(128*128):c.precision==='w4a16'?.5+2/128:.5+1/16
  const baseShard=params/(c.tp*c.pp), shard=c.architecture==='moe'&&ep>1?baseShard*(.08+.92/ep):baseShard
  const tokens=c.batch*c.sequence,GiB=2**30
  const weights=shard*bytesPerWeight/(serving||c.zero<3?1:dp)
  const grads=serving?0:2*shard/(c.zero>=2?dp:1),optimizer=serving?0:12*shard/(c.zero>=1?dp:1)
  const activations=tokens*c.hidden*2*(serving?2:8)*Math.ceil(c.layers/c.pp)/(c.tp*cp)
  const kvWidth=c.architecture==='moe'||c.architecture==='mla'?576:c.architecture==='gqa'?2*c.hidden/4:2*c.hidden
  const kvBytes=tokens*Math.ceil(c.layers/c.pp)*kvWidth*2/(kvWidth===576?cp:c.tp*cp)
  const kv=serving||rl?kvBytes:0, reference=rl?weights:0,peak=weights+grads+optimizer+activations+kv+reference
  const flops=(serving?2:6)*active*tokens, workers=c.tp*c.pp*cp
  const computeMs=flops/(workers*c.tflops*1e9),hbmMs=(weights+grads+activations+kv)/(c.hbm*1e6)
  const tensorBytes=4*(1-1/c.tp)*tokens*c.hidden*2*Math.ceil(c.layers/c.pp)/cp
  const cpBytes=cp>1?2*tokens*kvWidth*2*Math.ceil(c.layers/c.pp)*(cp-1)/cp:0
  const epBytes=c.architecture==='moe'&&ep>1?2*Math.min(8,c.experts)*tokens*c.hidden*2*Math.ceil(c.layers/c.pp)*(ep-1)/ep:0
  const dpBytes=serving?0:2*(1-1/dp)*grads, ppBytes=c.pp>1?tokens*c.hidden*2:0
  const localTensor=c.tp<=c.local?tensorBytes:0
  const localCp=c.tp*cp<=c.local?cpBytes:0
  const localEp=ep<=c.local?epBytes:0
  const localBytes=localTensor+localCp+localEp
  const networkBytes=(tensorBytes-localTensor)+(cpBytes-localCp)+(epBytes-localEp)+dpBytes+ppBytes+(serving?kvBytes:0)
  const nvMs=localBytes/(c.nvlink*1e6),rdmaMs=networkBytes/(c.rdma*1e6)
  const pFrac=prefillShare/100, dFrac=1-pFrac
  const rawStepMs=(Math.max(computeMs,hbmMs)+nvMs+rdmaMs)*(rl?1.5:1)
  const stepMs=serving?rawStepMs/(2*pFrac):rawStepMs
  const rawTpotMs=Math.max(2*active*c.batch/(workers*c.tflops*1e9),(weights+kv)/(c.hbm*1e6))+nvMs/c.sequence
  const tpotMs=serving?rawTpotMs/(2*dFrac):rawTpotMs
  const clusterPowerKw=c.devices*powerW/1000
  const tokPerSec=serving?dp*c.batch*(dFrac*1000/Math.max(tpotMs,1e-6)):dp*tokens*1000/Math.max(stepMs,1e-6)
  const costPerMTokens=c.devices*usdHr*1e6/(Math.max(1e-6,tokPerSec)*3600)
  const ledger:Ledger=[
    [label('权重','Weights'),weights/GiB,'GiB'],[label('梯度','Gradients'),grads/GiB,'GiB'],[label('优化器','Optimizer'),optimizer/GiB,'GiB'],
    [label('激活','Activations'),activations/GiB,'GiB'],[label('键值缓存','KV cache'),kv/GiB,'GiB'],[label('参考策略','Reference policy'),reference/GiB,'GiB'],
    [label('每卡峰值预算','Per-device peak budget'),peak/GiB,'GiB'],[label('机内通信量','Node-local traffic'),localBytes/1e9,'GB'],
    [label('机间通信量','Fabric traffic'),networkBytes/1e9,'GB'],[label('机内链路占用','NVLink occupancy'),100*nvMs/Math.max(1e-9,rawStepMs),'%'],[label('机间链路占用','RDMA occupancy'),100*rdmaMs/Math.max(1e-9,rawStepMs),'%'],
    [label('Roofline 利用率上界','Roofline MFU ceiling'),100*computeMs/Math.max(computeMs,hbmMs),'%'],
    [label('集群总功耗','Cluster IT power'),clusterPowerKw,'kW'],
    [label('百万词元估算成本','Estimated cost per 1M tokens'),costPerMTokens,'USD'],
    ...(serving?[[label('首词延迟','TTFT'),stepMs,'ms'],[label('词间延迟','TPOT'),tpotMs,'ms']] as Ledger:[[label('训练步时','Training step time'),stepMs,'ms']] as Ledger)]
  const warnings=[]
  if(c.tp>c.local)warnings.push(label('张量组跨机，层内归约占用 RDMA 链路。','The tensor group crosses nodes. Layer reductions use RDMA.'))
  if(cp>1&&c.tp*cp>c.local)warnings.push(label('上下文并行组跨机，环传或 All-to-All 占用 RDMA 链路。','Context parallel group crosses nodes and consumes RDMA bandwidth.'))
  if(ep>1&&ep>c.local)warnings.push(label('专家并行组跨机，All-to-All 分派占用 RDMA 链路。','Expert parallel group crosses nodes and uses RDMA links.'))
  if(peak>c.capacity*GiB)warnings.push(label('每卡分项合计超过容量，请减少序列、批量或增加分片。','Per-device allocations exceed capacity. Reduce length or batch, or increase sharding.'))
  if(kv>0&&kv>c.capacity*GiB-weights-activations-reference)warnings.push(label('KV 超出实例可用余量。','KV exceeds the instance headroom.'))
  const costs = {compute:computeMs,hbm:hbmMs,nvlink:nvMs,rdma:rdmaMs}
  const bottleneck = (Object.keys(costs) as (keyof typeof costs)[]).reduce((a,b)=>costs[a]>=costs[b]?a:b)
  return {dp,cp,ep,active,clusterPowerKw,costPerMTokens,ledger,warnings,peak:peak/GiB,stepMs,tpotMs,networkBytes,bottleneck}
}
export function compareBlueprints(a:BlueprintConfig,b:BlueprintConfig){
  const left=blueprint(a),right=blueprint(b)
  return {left,right,deltaGiB:right.peak-left.peak,trafficRatio:left.networkBytes?right.networkBytes/left.networkBytes:null,
    timeRatio:(a.workload==='pd')===(b.workload==='pd')?left.stepMs/right.stepMs:null,
    powerDeltaKw:right.clusterPowerKw-left.clusterPowerKw,
    costRatio:left.costPerMTokens?right.costPerMTokens/left.costPerMTokens:null}
}
export function comparisonReview(a:BlueprintConfig,b:BlueprintConfig){
  const r=compareBlueprints(a,b), right=new Map(r.right.ledger.map(row=>[row[0].en,row]))
  const left=new Map(r.left.ledger.map(row=>[row[0].en,row]))
  return ['# 双方案架构评审 / Architecture comparison','| 指标 / Metric | A | B |','| --- | ---: | ---: |',
    ...[...new Set([...left.keys(),...right.keys()])].map(k=>{const x=left.get(k),y=right.get(k),n=(x??y)![0];return '| '+n.zh+' / '+n.en+' | '+(x?x[1].toFixed(3)+' '+x[2]:'—')+' | '+(y?y[1].toFixed(3)+' '+y[2]:'—')+' |'}),
    '', '每卡差值 / Per-device change (B − A) · '+r.deltaGiB.toFixed(3)+' GiB','功耗差值 / Power change (B − A) · '+r.powerDeltaKw.toFixed(3)+' kW','机间流量 / Inter-node traffic B/A · '+(r.trafficRatio?.toFixed(3)??'—'),'百万词元成本比 / Cost ratio B/A · '+(r.costRatio?.toFixed(3)??'—'),'同类延迟 / Comparable latency A/B · '+(r.timeRatio?.toFixed(3)??'—'),
    '主导资源 / Limiting resource · '+bottlenecks[r.left.bottleneck].zh+' / '+bottlenecks[r.left.bottleneck].en+' → '+bottlenecks[r.right.bottleneck].zh+' / '+bottlenecks[r.right.bottleneck].en,'','A · '+JSON.stringify(a),'','B · '+JSON.stringify(b)].join('\n')
}
export function blueprintReview(name:string,c:BlueprintConfig){
  const r=blueprint(c), safe=name.replace(/[\\`*_<>#[\]|]/g,'\\$&').replace(/[\r\n]+/g,' ')
  return ['# AI 基础设施容量与并行架构评审单 / Infrastructure capacity and parallelism review','',safe,'',
    '## 配置 / Configuration','```json',JSON.stringify(c,null,2),'```','',
    '| 指标 / Metric | 数值 / Value |','| --- | ---: |',...r.ledger.map(([n,v,u])=>'| '+n.zh+' / '+n.en+' | '+v.toFixed(3)+' '+u+' |'),'',
    ...r.warnings.map(w=>'- '+w.zh+' / '+w.en),'',
    '模型假设 / Assumptions: 每副本批量、理想分片，通信串行计费。Batch is per replica. Idealized shards, serialized link costs. GRPO reserves a frozen reference. CPU/GPU timings are not measured here.'].join('\n')
}
