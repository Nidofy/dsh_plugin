import {useMemo,useState} from 'react'
import {diffFiles} from '../diff.ts'
import type {Locale} from '../types.ts'
export function CodeDiffView({before,after,locale,project=false,runs=false}:{before:string;after:string;locale:Locale;project?:boolean;runs?:boolean}){
  const [open,setOpen]=useState(false)
  const files=useMemo(()=>open?diffFiles(before,after,project):[],[open,before,after,project])
  const t=(zh:string,en:string)=>({zh,en})[locale]
  return <details className="ail-card ail-diff" onToggle={e=>setOpen(e.currentTarget.open)}><summary>{runs?t('对比两次运行的源码','Compare run snapshots'):t('对比起始代码','Compare with starter')}</summary>
    {files.map(f=><section key={f.name}><h4>{f.name} <small>+{f.rows.filter(r=>r.kind==='add').length} / −{f.rows.filter(r=>r.kind==='remove').length}</small></h4>
      {f.coarse&&<p>{t('变更区间较长，已按整段显示增删。','Large changed region shown as a block replacement.')}</p>}
      {f.rows.every(r=>r.kind==='same')?<p>{t('两份源码相同。','The sources are identical.')}</p>:<pre tabIndex={0}>{f.rows.map((row,i)=><span className={'ail-diff-'+row.kind} key={i}><small>{row.before??'·'} {row.after??'·'}</small>{row.kind==='add'?'+ ':row.kind==='remove'?'− ':'  '}{row.text}{'\n'}</span>)}</pre>}</section>)}</details>
}
