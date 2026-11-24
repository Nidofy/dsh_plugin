import { useState } from 'react'
import { formulaPreview } from '../scratchpad.ts'
import type {Locale} from '../types.ts'
export function FormulaScratchpad({locale,history,onSave,onFill}:{locale:Locale;history:string[];onSave:(v:string)=>Promise<string[]>;onFill?:(v:string)=>void}){
  const [source,setSource]=useState(''),[recent,setRecent]=useState(history),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false)
  const t=(zh:string,en:string)=>({zh,en})[locale], result=formulaPreview(source,locale)
  async function save(){
    setSaving(true)
    try{setRecent(await onSave(source));setNotice(t('算式已保存','Expression saved'))}catch(e){setNotice(String(e))}finally{setSaving(false)}
  }
  return <section className="ail-scratchpad"><label>{t('带单位的算式','Expression with units')}<input maxLength={512} value={source} placeholder="(16 GiB / 32 GB/s) in ms" onChange={e=>{setSource(e.target.value);setNotice('')}}/></label>
    <output aria-live="polite">{'error' in result?result.error:result.text}</output>
    <div className="ail-controls"><button className="ail-btn" disabled={!result.text||saving} onClick={()=>void save()}>{t('保存算式','Save expression')}</button>
      {onFill&&<button className="ail-btn" disabled={!result.text} onClick={()=>onFill(result.text)}>{t('填入估算答案','Use as estimate')}</button>}</div>
    {recent.length>0&&<ul>{recent.map(s=><li key={s}><button className="ail-btn ail-btn-xs" onClick={()=>setSource(s)}>{s}</button></li>)}</ul>}<span role="status">{notice}</span></section>
}
