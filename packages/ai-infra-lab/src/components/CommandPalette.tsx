import {useEffect,useMemo,useRef,useState} from 'react'
import type {SavedBlueprint} from '../blueprint.ts'
import type {Catalog,Locale,Sweep} from '../types.ts'
import {formulaPreview} from '../scratchpad.ts'
import {SearchIcon} from './Icons.tsx'

import {buildSearchIndex,searchIndex,kinds,type SearchTarget} from '../search.ts'
export type {SearchTarget} from '../search.ts'

export function CommandPalette({catalog,sweeps,bookmarks,blueprints,locale,onPick,onClose}:{bookmarks:string[];blueprints:SavedBlueprint[];catalog:Catalog;sweeps:Sweep[];locale:Locale;onPick:(r:SearchTarget)=>void;onClose:()=>void}) {
  const [query,setQuery]=useState(''),[active,setActive]=useState(0)
  const input=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null)
  const index=useMemo(()=>buildSearchIndex(catalog,sweeps,bookmarks,blueprints),[catalog,sweeps,bookmarks,blueprints])
  const expression=query.trimStart().startsWith('=')?query.trimStart().slice(1):null
  const calc=expression===null?null:formulaPreview(expression,locale)
  const [copied,setCopied]=useState(false)
  const results=useMemo(()=>expression===null?searchIndex(index,query):[],[index,query,expression])
  useEffect(()=>{const before=document.activeElement;input.current?.focus();return ()=>{if(before instanceof HTMLElement&&before.isConnected)before.focus()}},[])
  useEffect(()=>{list.current?.children[active]?.scrollIntoView({block:'nearest'})},[active])
  const title={zh:'搜索课程、术语与实验',en:'Search courses, terms and experiments'}[locale]
  const placeholder={zh:'输入单元号（如 B05）、练习 ID、术语或实验标题…',en:'Type lesson ID (e.g. B05), exercise ID, term, or sweep…'}[locale]
  return <div className="ail-palette-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="ail-palette ail-card" role="dialog" aria-modal="true" aria-label={title}
    onKeyDown={e=>{if(e.nativeEvent.isComposing||e.keyCode===229)return
      if(e.key==='Escape'){e.preventDefault();onClose()}
      if(e.key==='Tab'){e.preventDefault();input.current?.focus()}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,Math.min(results.length-1,i+(e.key==='ArrowDown'?1:-1))))}
      if(e.key==='Enter'&&calc?.text){e.preventDefault();void navigator.clipboard.writeText(calc.text).then(()=>setCopied(true)).catch(()=>setCopied(false));return}
      if(e.key==='Enter'&&results[active]){e.preventDefault();onPick(results[active])}}}>
    <div className="ail-palette-head"><span>{title}</span><span className="ail-kbd">Esc</span></div>
    <div className="ail-palette-search">
      <SearchIcon size={14}/>
      <input type="search" ref={input} value={query} placeholder={placeholder} aria-label={title} role="combobox" aria-expanded="true" aria-controls="ail-search-results" aria-activedescendant={results.length?'ail-search-'+active:undefined} onChange={e=>{setQuery(e.target.value);setActive(0);setCopied(false)}}/>
    </div>
    <div ref={list} role="listbox" id="ail-search-results">{results.map((r,i)=><button type="button" tabIndex={-1} role="option" aria-selected={i===active} id={'ail-search-'+i} key={r.kind+r.key} onClick={()=>onPick(r)}>
      <span>{r.label[locale]}</span>
      <span className="ail-pill">{kinds[r.kind][locale]} · {r.key}</span></button>)}</div>
    {calc&&<output className="ail-inline-calc">{'error' in calc?calc.error:calc.text} {copied?{zh:'已复制',en:'Copied'}[locale]:calc.text?{zh:'回车复制',en:'Enter to copy'}[locale]:{zh:'输入带单位的算式',en:'Enter an expression with units'}[locale]}</output>}
    {!calc&&!results.length&&<p className="ail-muted">{{zh:'没有匹配项，试试练习编号或一个术语。',en:'No matches. Try an exercise ID or a term.'}[locale]}</p>}
  </div></div>
}
