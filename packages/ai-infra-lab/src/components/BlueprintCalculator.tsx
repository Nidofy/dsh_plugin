import {useState} from 'react'
import {architectures,bottlenecks,blueprint,blueprintReview,compareBlueprints,comparisonReview,defaults,templates,validBlueprint,type BlueprintConfig,type SavedBlueprint} from '../blueprint.ts'
import type {InfraLabApi,Locale} from '../types.ts'
import {label} from '../model-explorer.ts'
import {downloadText} from './download.ts'
const numericFields = {
  paramsB:label('参数量（十亿）','Parameters (billions)'),layers:label('层数','Layers'),hidden:label('隐藏宽度','Hidden width'),experts:label('专家数','Experts'),
  sequence:label('序列长度','Sequence length'),batch:label('副本批量','Batch per replica'),devices:label('总卡数','Devices'),local:label('每机卡数','Devices per node'),
  tp:label('张量并行','Tensor parallel'),pp:label('流水线并行','Pipeline parallel'),zero:label('ZeRO 阶段','ZeRO stage'),
  capacity:label('单卡容量 GiB','Capacity GiB'),hbm:label('显存带宽 GB/s','HBM GB/s'),rdma:label('机间带宽 GB/s','RDMA GB/s'),nvlink:label('机内带宽 GB/s','NVLink GB/s'),tflops:label('单卡峰值 TFLOP/s','Peak TFLOP/s per device')
}
function PlanFields({c,set,locale}:{c:BlueprintConfig;set:(next:BlueprintConfig)=>void;locale:Locale}){
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  return <><div className="ail-presets">{templates.map(p=><button key={p.name} className="ail-btn ail-btn-xs" onClick={()=>set({...p.config})}>{p.name}</button>)}</div>
    <div className="ail-blueprint-fields"><label>{t('模型架构','Architecture')}<select value={c.architecture} onChange={e=>set({...c,architecture:e.target.value as BlueprintConfig['architecture']})}>
      {architectures.map(k=><option key={k} value={k}>{({dense:'Dense MHA',gqa:'Dense GQA',mla:'Dense MLA',moe:'MoE + MLA'})[k]}</option>)}</select></label>
      <label>{t('精度','Precision')}<select value={c.precision} onChange={e=>set({...c,precision:e.target.value as BlueprintConfig['precision']})}>{['bf16','fp8','w4a16'].map(k=><option key={k} value={k}>{k.toUpperCase()}</option>)}</select></label>
      <label>{t('工作负载','Workload')}<select value={c.workload} onChange={e=>set({...c,workload:e.target.value as BlueprintConfig['workload']})}><option value="pretrain">{t('四维预训练','4D pretraining')}</option><option value="grpo">{t('GRPO 后训练','GRPO post-training')}</option><option value="pd">{t('预填充解码分离','PD-disaggregated serving')}</option></select></label>
      {(Object.keys(numericFields) as (keyof typeof numericFields)[]).map(k=><label key={k}>{numericFields[k][locale]}<input type="number" step={k==='paramsB'?.01:1} value={c[k]} onChange={e=>set({...c,[k]:Number(e.target.value)})}/></label>)}</div></>
}
export function BlueprintCalculator({locale,saved,initial,api,refresh}:{locale:Locale;saved:SavedBlueprint[];initial?:SavedBlueprint;api:InfraLabApi;refresh:()=>Promise<unknown>}){
  const [c,set]=useState<BlueprintConfig>(initial?.config??defaults),[name,setName]=useState(initial?.name??''),[base,setBase]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const t=(zh:string,en:string)=>label(zh,en)[locale],result=validBlueprint(c)?blueprint(c):null
  const [comparing,setComparing]=useState(false),[other,setOther]=useState<BlueprintConfig>({...templates[2]!.config})
  const compare=comparing&&result&&validBlueprint(other)?compareBlueprints(c,other):null
  const load=(s:SavedBlueprint)=>{setBase(s);setName(s.name);set(s.config);setError('')}
  const mutate=async(remove:boolean)=>{setBusy(true);setError('')
    try{if(remove&&base){await api.deleteBlueprint(base.name,base.revision);setBase(undefined);setName('')}
      else{const next=await api.saveBlueprint(name.trim(),c,base?.name===name.trim()?base.revision:0);setBase(next);setName(next.name)}
      await refresh()
    }catch(e){setError(String(e));await refresh().catch(()=>{})}finally{setBusy(false)}}
  return <section className="ail-card ail-blueprint"><h2>{t('架构推演台','System Blueprint')}</h2>
    <label><input type="checkbox" checked={comparing} onChange={e=>setComparing(e.target.checked)}/>{t('开启方案 B 对照','Compare Plan B')}</label>
    <div className={comparing?'ail-plans':''}><section>{comparing&&<h3>{t('方案 A','Plan A')}</h3>}<PlanFields c={c} set={set} locale={locale}/></section>
      {comparing&&<section><h3>{t('方案 B','Plan B')}</h3><PlanFields c={other} set={setOther} locale={locale}/></section>}</div>
    {comparing&&(compare?<div className="ail-plan-deltas"><table className="ail-table"><thead><tr><th>{t('指标','Measure')}</th><th>A</th><th>B</th></tr></thead><tbody>
      {[[t('每卡峰值 GiB','Peak GiB'),compare.left.peak,compare.right.peak],[t('跨机字节 GB','Fabric GB'),compare.left.networkBytes/1e9,compare.right.networkBytes/1e9],[t('步时或首词 ms','Step or first token ms'),compare.left.stepMs,compare.right.stepMs]].map(([n,l,r])=><tr key={n}><th>{n}</th><td>{Number(l).toFixed(2)}</td><td>{Number(r).toFixed(2)}</td></tr>)}</tbody></table>
      <p>{t('每卡差值','Peak change')} {compare.deltaGiB.toFixed(2)} GiB · {t('流量比 B/A','Traffic B/A')} {compare.trafficRatio?.toFixed(2)??'—'} · {t('同类延迟比 A/B','Comparable latency A/B')} {compare.timeRatio?.toFixed(2)??'—'}</p><p>{t('主导资源','Limiting resource')} {bottlenecks[compare.left.bottleneck][locale]} → {bottlenecks[compare.right.bottleneck][locale]}</p>
      <button className="ail-btn" onClick={()=>downloadText('blueprint-comparison.md',comparisonReview(c,other),'text/markdown')}>{t('导出双栏评审单','Export comparison review')}</button></div>:<p role="status">{t('请检查两个方案的并行度与设备数。','Check parallel degrees and device counts in both plans.')}</p>)}
    {result?<><p>DP {result.dp} · {t('有效参数','Active parameters')} {(result.active/1e9).toFixed(2)} B</p><table className="ail-table"><tbody>{result.ledger.map(([n,v,u])=><tr key={n.en}><th>{n[locale]}</th><td>{v.toLocaleString(locale,{maximumFractionDigits:3})} {u}</td></tr>)}</tbody></table>
      <p>{t('估算按每副本批量、理想分片与串行链路计算。','Estimates use per-replica batches, ideal sharding and serialized link costs.')}</p>{result.warnings.map(w=><p className="ail-inline-warn" key={w.en}>{w[locale]}</p>)}</>:<p role="status">{t('检查并行度是否整除设备数，以及各项参数的范围。','Check divisibility of parallel degrees and the allowed parameter ranges.')}</p>}
    <div className="ail-controls"><label>{t('方案名称','Plan name')} <input value={name} maxLength={64} onChange={e=>setName(e.target.value)}/></label>
      <button className="ail-btn" disabled={!result||!name.trim()||busy} onClick={()=>void mutate(false)}>{t('保存方案','Save plan')}</button>
      <button className="ail-btn" disabled={!base||base.name!==name.trim()||busy} onClick={()=>void mutate(true)}>{t('删除所选方案','Delete selected plan')}</button>
      <button className="ail-btn" disabled={!result} onClick={()=>downloadText('ai-infra-blueprint.md',blueprintReview(name,c),'text/markdown')}>{t('导出双语评审单','Export bilingual review')}</button></div>
    {saved.length>0&&<div className="ail-presets">{saved.map(s=><button className="ail-btn" key={s.name} onClick={()=>load(s)}>{s.name} · r{s.revision}</button>)}</div>}{error&&<p role="alert">{error}</p>}</section>
}
