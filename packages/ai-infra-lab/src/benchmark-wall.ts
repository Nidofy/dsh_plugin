import { stageOf } from './stage-id.ts'
import type { DataSourceKind, RunRecord, Sweep } from './types.ts'

export interface BenchmarkRow {
  runId:string;exercise:string;at:string;hash:string;source:DataSourceKind;step?:string;name:string;value:number;unit:string
  bandwidth?:number;intensity?:number;speedup?:number;baseline?:string;sweep?:string;axis?:string;setting?:number
}
export function benchmarkRows(runs:RunRecord[],sweeps:Sweep[]):BenchmarkRow[] {
  const membership=new Map<string,{sweep:string;axis:string;setting:number}>()
  for(const s of sweeps)for(const [i,id] of s.runIds.entries()){
    const setting=s.values[i]
    if(setting!==undefined)membership.set(id,{sweep:s.id,axis:s.paramName,setting})
  }
  const rows:BenchmarkRow[]=[]
  const first=new Map<string,BenchmarkRow>()
  for(const run of [...runs].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))){
    if(run.run_status!=='completed'||run.check_status!=='passed')continue
    const samples=new Map<string,number>()
    for(const e of run.events){
      if(e.type!=='metric'&&e.type!=='roofline_point')continue
      const roof=e.type==='roofline_point'
      const value=roof?e.gflops:e.value,unit=roof?'GFLOP/s':e.unit??''
      if(typeof value!=='number'||!Number.isFinite(value))continue
      const row:BenchmarkRow={runId:run.id,exercise:run.exerciseId,at:run.finishedAt??run.createdAt,hash:run.codeHash,
        source:run.dataSource,step:e.step,name:e.name,value,unit,...membership.get(run.id)}
      if(roof){
        row.intensity=e.arithmeticIntensity
        row.bandwidth=e.bandwidthGBps??(e.arithmeticIntensity&&e.arithmeticIntensity>0?value/e.arithmeticIntensity:undefined)
      }else if(unit==='GB/s')row.bandwidth=value
      const higher=/\/s$/i.test(unit)
      if(value>0 && (higher || /^(ns|us|µs|ms|s)$/.test(unit))){
        const series=JSON.stringify([e.type,e.step,e.name,unit])
        const sample=(samples.get(series)??0)+1
        samples.set(series,sample)
        const key=JSON.stringify([run.exerciseId,run.testVersion,run.resolvedImageId,run.seed,Object.entries(run.config).sort(),series,sample])
        const baseline=first.get(key)
        if(baseline&&baseline.runId!==row.runId){row.speedup=higher?value/baseline.value:baseline.value/value;row.baseline=baseline.runId}
        else if(!baseline)first.set(key,row)
      }
      if(/speedup/i.test(e.name)&&['','x','×','ratio'].includes(unit))row.speedup=value
      rows.push(row)
    }
  }
  return rows
}
export function filterBenchmarks(rows:BenchmarkRow[],stage:string,source:string,keyword:string,order:string) {
  const term=keyword.trim().toLowerCase()
  return rows.filter(r=>(!stage||stageOf(r.exercise)===stage)&&(!source||r.source===source)&&
    [r.exercise,r.name,r.step??'',r.unit,r.hash,r.axis??''].some(v=>v.toLowerCase().includes(term)))
    .sort((a,b)=>order==='name'?a.name.localeCompare(b.name):order==='value'?b.value-a.value:b.at.localeCompare(a.at))
}
export function benchmarkReport(rows:BenchmarkRow[],peak:number,format:'csv'|'md') {
  const table:(string|number)[][]=[['练习 / Exercise','来源 / Source','步骤 / Step','指标 / Metric','数值 / Value','单位 / Unit','运行时间 / Finished',
    '代码 / SHA-256','带宽 / GB/s','对标上限 / GB/s','达成率 / %','强度 / FLOP/B','加速 / Speedup','基线 / Baseline','扫描 / Sweep','参数 / Axis','取值 / Setting','运行 / Run']]
  for(const r of rows)table.push([r.exercise,r.source,r.step??'',r.name,r.value,r.unit,r.at,r.hash,r.bandwidth??'',peak,r.bandwidth!==undefined&&peak>0?100*r.bandwidth/peak:'',
    r.intensity??'',r.speedup??'',r.baseline??'',r.sweep??'',r.axis??'',r.setting??'',r.runId])
  if(format==='csv')return table.map(row=>row.map(cell=>{
    const str=String(cell),safe=typeof cell==='string'&&/^\s*[=+@-]/.test(str)?"'"+str:str
    return '"'+safe.replaceAll('"','""')+'"'
  }).join(',')).join('\r\n')
  const line=(row:(string|number)[])=>'| '+row.map(v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('|','\\|').replace(/[\r\n]/g,' ')).join(' | ')+' |'
  return [line(table[0]!),line(table[0]!.map(()=>'---')),...table.slice(1).map(line)].join('\n')
}
