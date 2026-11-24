import {trackOptions,type TrackId} from './tracks.ts'
import type {SavedBlueprint} from './blueprint.ts'
import type {BilingualText,Catalog,Sweep} from './types.ts'
export interface SearchTarget {key:string;kind:'lesson'|'exercise'|'term'|'simulator'|'sweep'|'track'|'bookmark'|'blueprint';track?:TrackId;blueprint?:string;lesson:string;exercise?:string;term?:string;sweep?:string;label:BilingualText;search:string}
export const kinds={track:{zh:'路径',en:'Track'},bookmark:{zh:'收藏',en:'Bookmark'},blueprint:{zh:'推演方案',en:'Blueprint'},lesson:{zh:'讲义',en:'Lesson'},exercise:{zh:'练习',en:'Exercise'},term:{zh:'术语',en:'Term'},simulator:{zh:'模拟器',en:'Simulator'},sweep:{zh:'扫描',en:'Sweep'}}
export function buildSearchIndex(c:Catalog,sweeps:Pick<Sweep,'id'|'exerciseId'|'paramName'|'hypothesis'>[],bookmarks:readonly string[]=[],blueprints:readonly SavedBlueprint[]=[]) {
  const items:SearchTarget[]=[]
  const add=(t:Omit<SearchTarget,'search'>,...extra:string[])=>items.push({...t,search:[t.key,t.label.zh,t.label.en,kinds[t.kind].zh,kinds[t.kind].en,...extra].join(' ').normalize('NFKC').toLowerCase()})
  for(const l of c.lessons){
    add({key:l.id,kind:'lesson',lesson:l.id,label:l.title},l.summary.zh,l.summary.en)
    for(const e of l.exercises)add({key:e.id,kind:'exercise',lesson:l.id,exercise:e.id,label:e.title})
    if(l.simulatorWidget)add({key:l.simulatorWidget,kind:'simulator',lesson:l.id,label:l.title},l.id)
  }
  for(const g of c.glossary)add({key:g.term,kind:'term',lesson:g.firstLessonId,term:g.term,label:g.title},g.short.zh,g.short.en,...(g.aliases??[]))
  for(const s of sweeps)add({key:s.id,kind:'sweep',lesson:s.exerciseId.split('-')[0]!,exercise:s.exerciseId,sweep:s.id,label:{zh:s.hypothesis,en:s.hypothesis}},s.paramName,s.exerciseId)
  for(const t of trackOptions)add({key:t.id,kind:'track',track:t.id,lesson:'',label:t.name},t.units)
  for(const l of c.lessons.filter(l=>bookmarks.includes(l.id)))add({key:l.id,kind:'bookmark',lesson:l.id,label:l.title})
  for(const p of blueprints)add({key:p.name,kind:'blueprint',blueprint:p.name,lesson:'',label:{zh:p.name,en:p.name}},p.config.architecture,p.config.precision,p.config.workload)
  return items
}
export function searchIndex(index:SearchTarget[],q:string) {
  const query=q.trim().normalize('NFKC').toLowerCase()
  const terms=query.split(/\s+/)
  return index.filter(t=>terms.every(p=>t.search.includes(p))).sort((a,b)=>{
    const rank=(t:SearchTarget)=>t.key.toLowerCase()===query?0:t.key.toLowerCase().startsWith(query)?1:2
    return rank(a)-rank(b)
  }).slice(0,80)
}
