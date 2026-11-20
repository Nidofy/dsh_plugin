import {useEffect} from 'react'
import {HardwarePanel,useHardware} from './HardwarePanel.tsx'
import { capacityExample, completedCapacity, evaluateCapacityPlan } from '../sim-stage-e.ts'
import { Choice, ExplorerPanel, Presets, useObservations, type ExplorerProps } from './ExplorerPanel.tsx'

export function CapacityPlannerExplorer(props: ExplorerProps) {
  const {locale} = props
  const hw=useHardware().selected?.model
  const capacity=hw?.capacityGiB??80
  const {input,select:observe,observations} = useObservations({...capacityExample,hardware:hw})
  const select=(next:typeof capacityExample)=>observe({...next,hardware:hw})
  useEffect(()=>{if(input.hardware!==hw)select(input)},[hw])
  const r = evaluateCapacityPlan(input)
  const labels = {weights:{zh:'权重与量化比例',en:'Weights and group scales'},gradients:{zh:'梯度',en:'Gradients'},
    optimizer:{zh:'主权重和矩',en:'Master and moments'},kv:{zh:'KV 缓存',en:'KV cache'},
    activations:{zh:'激活',en:'Activations'},reserve:{zh:'工作区预留',en:'Workspace reserve'}}
  const checks = {topology:{zh:'TP×PP 整除 8',en:'TP×PP divides eight'},precision:{zh:'精度和分片适用于任务',en:'Precision and sharding suit the task'},
    memory:{zh:'每卡 ≤'+capacity+' GiB',en:'At most '+capacity+' GiB per device'},batch:{zh:'达到批量目标',en:'Batch target met'},
    latency:{zh:'达到时间目标',en:'Time target met'},link:{zh:'通信处于预算内',en:'Within link budget'}}
  return <ExplorerPanel {...props} title={{zh:'八卡容量规划台',en:'Eight-GPU capacity planner'}}
    observations={observations} complete={completedCapacity(observations)}>
    <HardwarePanel locale={locale}/>
    <Presets<typeof capacityExample> locale={locale} value={input} onSelect={select} items={[
      { label: {zh:'70B FP16 单卡超限', en:'70B FP16 over budget'}, value: capacityExample },
      { label: {zh:'70B INT4，TP8', en:'70B INT4, TP8'}, value: { ...capacityExample, precision:'int4', tp:8 } },
      { label: {zh:'13B 训练，ZeRO-1', en:'13B training, ZeRO-1'}, value: { ...capacityExample, scenario:'train13b', tp:2, zero:1, batch:8 } },
    ]}/>
    <div className="ail-controls">
      <Choice label={{zh:'任务',en:'Workload'}[locale]} values={['serve70b','train13b'] as const} value={input.scenario}
        format={s=>s==='serve70b'?{zh:'70B 推理',en:'70B serving'}[locale]:{zh:'13B 训练',en:'13B training'}[locale]} onChange={scenario=>select({...input,scenario})}/>
      <Choice label={{zh:'权重精度',en:'Weight precision'}[locale]} values={['fp16','bf16','int8','int4'] as const} value={input.precision} onChange={precision=>select({...input,precision})}/>
      <Choice label="TP" values={[1,2,4,8]} value={input.tp} onChange={tp=>select({...input,tp})}/>
      <Choice label="PP" values={[1,2,4,8]} value={input.pp} onChange={pp=>select({...input,pp})}/>
      <Choice label="ZeRO" values={[0,1,2,3]} value={input.zero} onChange={zero=>select({...input,zero})}/>
      <Choice label={{zh:'总批量',en:'Total batch'}[locale]} values={[1,8,16,32,64,128]} value={input.batch} onChange={batch=>select({...input,batch})}/>
    </div>
    <p>{input.scenario==='serve70b'?
      {zh:'目标为 32 路并发、首 token ≤500 ms、通信 ≤100 ms。提示词 128，KV 按 2048 个位置计。',en:'Target 32 concurrent requests, TTFT ≤500 ms and communication ≤100 ms. Prefill uses 128 tokens and KV budgets 2,048 positions.'}[locale]:
      {zh:'目标为总批量 ≥8、训练步 ≤2 s、通信 ≤500 ms。序列长 512，混合精度 AdamW。',en:'Target batch ≥8, step ≤2 s and communication ≤500 ms. Sequence length is 512 with mixed AdamW.'}[locale]}</p>
    <p>{{zh:'设备算力',en:'Device compute'}[locale]} {(hw?.gflops??200000)/1000} TFLOP/s · {capacity} GiB × 8 · {{zh:'单向链路',en:'One-way link'}[locale]} 400 GB/s · 3 μs</p>
    <dl>{(Object.keys(labels) as (keyof typeof labels)[]).map(k=><div key={k}><dt>{labels[k][locale]}</dt><dd>{(r[k]/2**30).toFixed(2)} GiB</dd></div>)}</dl>
    <div className="ail-capacity-budget" data-over={!r.checks.memory}>
      <label>{{zh:'每卡显存使用量', en:'Memory used per GPU'}[locale]}
        <progress max={capacity} value={Math.min(capacity,r.totalBytes/2**30)} />
      </label>
      <strong>{(r.totalBytes/2**30).toFixed(2)} / {capacity} GiB · {(100*r.totalBytes/(capacity*2**30)).toFixed(1)}%</strong>
      <span>{r.checks.memory ? {zh:'剩余',en:'Remaining'}[locale] : {zh:'超出',en:'Over budget by'}[locale]} {Math.abs(capacity-r.totalBytes/2**30).toFixed(2)} GiB</span>
    </div>
    <p>{{zh:'计算',en:'Compute'}[locale]} {r.computeMs.toFixed(1)} ms · {{zh:'内存搬运',en:'Memory transfer'}[locale]} {r.memoryMs.toFixed(1)} ms · max +
      {' '}{{zh:'通信',en:'Communication'}[locale]} {r.linkMs.toFixed(1)} ms = {r.latencyMs.toFixed(1)} ms</p>
    <ul>{(Object.keys(checks) as (keyof typeof checks)[]).map(k=><li key={k}>
      {r.checks[k]?'✓':'×'} {checks[k][locale]}</li>)}</ul>
  </ExplorerPanel>
}
