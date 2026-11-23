import {useState} from 'react'
import type {Exercise,Locale} from '../types.ts'
import {CodeEditor, type CodeEditorProps} from './CodeEditor.tsx'
import {FileEditIcon, LockIcon} from './Icons.tsx'

export function MultiFileEditor({exercise,locale,value,onChange,...editor}: CodeEditorProps & {exercise:Exercise;locale:Locale}) {
  const files=exercise.projectFiles!
  const [name,setName]=useState(files[0]!.name)
  const file=files.find(f=>f.name===name)??files[0]!
  let contents:Record<string,string>=JSON.parse(exercise.starter)
  // The previous exercise can still be displayed while its replacement workspace loads.
  try {
    const next=JSON.parse(value)
    if (next && files.filter(f=>f.editable).every(f=>typeof next[f.name]==='string')) contents=next
  } catch { /* The previous activity may be a single Python file. */ }
  const text=file.editable ? contents[file.name]??file.starter : file.starter
  const change=(s:string)=>onChange(JSON.stringify(Object.fromEntries(Object.entries({...contents,[file.name]:s}).sort(([a],[b])=>a.localeCompare(b)))))
  const t=(zh:string,en:string)=>({zh,en})[locale]
  return <div className="ail-project"><div className="ail-presets" role="tablist" aria-label={t('工程模块','Project modules')}>
    {files.map(f=><button type="button" role="tab" aria-selected={f.name===file.name} key={f.name} onClick={()=>setName(f.name)}>
      {f.editable?<FileEditIcon size={12}/>:<LockIcon size={12}/>}<span>{f.name}</span></button>)}</div>
    <p>{file.editable?t('可修改模块','Editable module'):t('服务端提供的只读调用契约','Read-only caller supplied by the host')}</p>
    <CodeEditor key={file.name} {...editor} locale={locale} projectSources={files.map(f=>f.editable?contents[f.name]??'':f.starter)} label={file.name} value={text} onChange={change} readOnly={editor.readOnly||!file.editable}/>
    {file.editable && <div><button type="button" disabled={editor.readOnly} className="ail-btn ail-btn-sm" onClick={()=>change(file.starter)}>{t('恢复本文件的初始故障','Restore this file’s initial defect')}</button></div>}</div>
}
