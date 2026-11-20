import {createContext,useContext,useState,type ReactNode} from 'react'
import {hardwareProfiles,hardwareValues,validHardware,type Hardware} from '../hardware-profiles.ts'
import type {Locale} from '../types.ts'

type Selection={id:string;model:Hardware}
const context=createContext<{selected?:Selection;select:(v?:Selection)=>void}>({select:()=>{}})
export const useHardware=()=>useContext(context)
export function HardwareProvider({profileId,children}:{profileId:string;children:ReactNode}){
  const key='ai-infra-lab:hardware:'+profileId
  const [selected,set]=useState<Selection|undefined>(()=>{
    try{const v=JSON.parse(localStorage.getItem(key)??'null');if(v&&validHardware(v.model)&&(v.id==='custom'||hardwareProfiles.some(h=>h.id===v.id)))return v}catch{}
  })
  const select=(next?:Selection)=>{set(next);try{if(next)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key)}catch{}}
  return <context.Provider value={{selected,select}}>{children}</context.Provider>
}
export function HardwarePanel({locale}:{locale:Locale}){
  const {selected,select}=useHardware()
  const [custom,setCustom]=useState(false),[form,setForm]=useState<Hardware>(()=>selected?.model??hardwareValues(hardwareProfiles[2]!))
  const fields:{key:keyof Hardware;zh:string;en:string}[]=[{key:'gflops',zh:'算力',en:'Compute'},{key:'bandwidthGBps',zh:'内存带宽',en:'Memory bandwidth'},{key:'capacityGiB',zh:'容量',en:'Capacity'}]
  const t=(zh:string,en:string)=>({zh,en})[locale]
  return <div className="ail-hardware"><label>{t('硬件模型','Hardware model')} <select value={custom?'custom':selected?.id??''} onChange={e=>{
    const id=e.target.value;setCustom(id==='custom')
    if(id==='custom'){setForm(selected?.model??hardwareValues(hardwareProfiles[2]!));return}
    const p=hardwareProfiles.find(v=>v.id===id);select(p?{id,model:hardwareValues(p)}:undefined)
  }}><option value="">{t('本题默认模型','Exercise default')}</option>{hardwareProfiles.map(h=><option key={h.id} value={h.id}>{h.name[locale]}</option>)}<option value="custom">{t('自定义','Custom')}</option></select></label>
  {(custom||selected?.id==='custom')&&<><div className="ail-controls">{fields.map((f,i)=><label key={f.key}>{f[locale]} ({['GFLOP/s','GB/s','GiB'][i]}) <input type="number" size={8} step="any" min=".1" value={Number.isFinite(form[f.key])?form[f.key]:''} onChange={e=>setForm({...form,[f.key]:e.target.valueAsNumber})}/></label>)}</div>
    <button className="ail-btn" disabled={!validHardware(form)} onClick={()=>{select({id:'custom',model:hardwareValues(form)});setCustom(false)}}>{t('应用自定义档位','Apply custom profile')}</button></>}
  {selected&&<small> {selected.model.gflops} GFLOP/s · {selected.model.bandwidthGBps} GB/s · {selected.model.capacityGiB} GiB</small>}</div>
}
