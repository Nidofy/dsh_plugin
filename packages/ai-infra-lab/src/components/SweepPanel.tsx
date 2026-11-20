import { useEffect, useState } from 'react'
import { sweepAxes } from '../sweep-axes.ts'
import type { InfraLabApi, Locale, RunRecord, Sweep } from '../types.ts'

export function SweepPanel({api,id,code,locale,initialId}:{initialId?:string;api:InfraLabApi;id:string;code:string;locale:Locale}) {
  const axes=sweepAxes[id]!
  const [axis,setAxis]=useState(Object.keys(axes)[0]!)
  const [values,setValues]=useState([...axes[axis]!])
  const [hypothesis,setHypothesis]=useState(''),[conclusion,setConclusion]=useState(''),[limitations,setLimits]=useState('')
  const [sweeps,setSweeps]=useState<Sweep[]>([]),[selected,select]=useState(initialId??''),[runs,setRuns]=useState<RunRecord[]>([])
  const [metric,setMetric]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[tick,refresh]=useState(0)
  const s=sweeps.find(item=>item.id===selected)??sweeps[0]
  useEffect(()=>{
    let live=true, timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const list=await api.sweeps(id)
        const item=list.find(v=>v.id===selected)??list[0]
        const points=await Promise.all((item?.runIds??[]).map(run=>api.run(run)))
        if(live){setSweeps(list);setRuns(points);if(list.some(v=>v.status==='running')) timer=setTimeout(load,450)}
      } catch(e){if(live)setError(String(e))}
    }
    void load()
    return ()=>{live=false;clearTimeout(timer)}
  },[api,id,selected,tick])
  useEffect(()=>{setConclusion(s?.conclusion??'');setLimits(s?.limitations??'')},[s?.id,s?.conclusion,s?.limitations])
  const action=async (f:()=>Promise<unknown>)=>{setBusy(true);setError('');try {await f()} catch(e){setError(String(e))}
    finally {setBusy(false);refresh(n=>n+1)}}
  const metrics=[...new Set(runs.flatMap(r=>r.events.filter(e=>e.type==='metric' && e.value!==undefined).map(e=>[e.step,e.name,e.unit].join(' / '))))]
  const key=metrics.includes(metric)?metric:metrics[0]
  const points=runs.flatMap((r,i)=>{const v=r.events.find(e=>e.type==='metric' && [e.step,e.name,e.unit].join(' / ')===key)?.value
    return v===undefined ? [] : [{x:s!.values[i]!,y:v}]})
  const min=Math.min(0,...points.map(p=>p.y)),max=Math.max(0,...points.map(p=>p.y))
  const lo=Math.min(...(s?.values??[0])),hi=Math.max(...(s?.values??[1]))
  const px=(x:number)=>40+375*(x-lo)/(hi-lo||1),py=(y:number)=>105-85*(y-min)/(max-min||1)
  const t=(zh:string,en:string)=>({zh,en})[locale]
  const states={running:t('运行中','Running'),completed:t('已完成','Completed'),failed:t('运行异常','Execution failed'),cancelled:t('已取消','Cancelled'),interrupted:t('已中断','Interrupted')}
  return <section className="ail-card ail-sweep" aria-label={t('参数扫描实验组','Parameter sweep')}>
    <h3>{t('参数扫描实验组','Parameter sweep')}</h3>
    <p>{t('固定代码、种子和镜像，只改变一个参数。先写下你预计哪个指标会上升或下降。','Hold code, seed and image fixed. Predict which measurement will rise or fall as one setting changes.')}</p>
    <label>{t('扫描轴','Parameter')} <select value={axis} onChange={e=>{setAxis(e.target.value);setValues([...axes[e.target.value]!])}}>{Object.keys(axes).map(k=><option key={k}>{k}</option>)}</select></label>
    <div>{axes[axis]!.map(v=><label key={v}><input type="checkbox" checked={values.includes(v)} onChange={()=>setValues(prev=>prev.includes(v)?prev.filter(x=>x!==v):[...prev,v].sort((a,b)=>a-b))}/>{v} </label>)}</div>
    <label>{t('实验假设','Hypothesis')}<textarea maxLength={2000} value={hypothesis} onChange={e=>setHypothesis(e.target.value)}/></label>
    <button className="ail-btn" disabled={busy||!values.length||!hypothesis.trim()||sweeps.some(v=>v.status==='running')} onClick={()=>void action(async()=>{
      const started=await api.startSweep(id,code,axis,values,hypothesis);select(started.id)
    })}>{t('开始扫描','Start sweep')}</button>
    {s && <><label>{t('实验历史','Experiment history')} <select aria-label={t('实验历史','Experiment history')} value={s.id} onChange={e=>select(e.target.value)}>{sweeps.map(v=><option key={v.id} value={v.id}>{v.createdAt} · {v.paramName}</option>)}</select></label>
      <p>{s.hypothesis} · {states[s.status]} · {runs.filter(r=>!['queued','running'].includes(r.run_status)).length}/{s.values.length}</p>
      <progress max={s.values.length} value={runs.filter(r=>!['queued','running'].includes(r.run_status)).length}/>
      {s.status==='running' && <button onClick={()=>void action(()=>api.cancelSweep(s.id))}>{t('取消扫描','Cancel sweep')}</button>}
      {key && <><label>{t('测量指标','Measurement')} <select value={key} onChange={e=>setMetric(e.target.value)}>{metrics.map(k=><option key={k}>{k}</option>)}</select></label>
        <svg width="100%" viewBox="0 0 460 135" aria-label={t('参数响应曲线','Parameter response curve')} role="img">
          <path d="M40 10V105H430" stroke="currentColor" fill="none"/>
          <polyline points={points.map(p=>px(p.x)+','+py(p.y)).join(' ')} stroke="var(--ail-accent)" fill="none"/>
          {points.map(p=><g key={p.x}><circle cx={px(p.x)} cy={py(p.y)} r={4} fill="currentColor"/><text x={px(p.x)} y={125} fontSize={11} fill="currentColor">{p.x}</text>
            <text x={px(p.x)} y={py(p.y)-6} fontSize={10} fill="currentColor">{Number(p.y.toPrecision(4))}</text></g>)}</svg></>}
      {s.status==='completed' && <><label>{t('结论','Conclusion')}<textarea maxLength={2000} value={conclusion} onChange={e=>setConclusion(e.target.value)}/></label>
        <label>{t('局限','Limitations')}<textarea maxLength={2000} value={limitations} onChange={e=>setLimits(e.target.value)}/></label>
        <button className="ail-btn" disabled={busy||!conclusion.trim()||!limitations.trim()} onClick={()=>void action(()=>api.concludeSweep(s.id,s.revision,conclusion,limitations))}>{t('保存实验结论','Save findings')}</button></>}
    </>}{error && <p role="alert">{error}</p>}
  </section>
}
