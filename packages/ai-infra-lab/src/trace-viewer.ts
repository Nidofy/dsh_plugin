import type {RunEvent} from './types.ts'
export const traceCategories=['compute','communication','memory','idle'] as const
export type TraceCategory=typeof traceCategories[number]
export interface Span {track:string;category:TraceCategory;op:string;start:number;end:number;exposed:number}
export function traceSpans(events:readonly RunEvent[]) {
  const spans:Span[]=[]
  for(const event of events){
    if(!event.timeline?.length)continue
    const origin=Math.min(...event.timeline.map(t=>t.startMs))
    const groups=new Map<number,Span[]>()
    for(const t of event.timeline){
      const op=t.op.toLowerCase()
      const category:TraceCategory=/idle|bubble|stall/.test(op)?'idle':/mem|copy|load|prefetch/.test(op)?'memory':/comput|gemm|kernel|matmul/.test(op)?'compute':'communication'
      const row:Span={track:(event.step??event.name)+' #'+event.seq+' / R'+t.rank,op:t.op,category,start:t.startMs-origin,end:t.endMs-origin,exposed:0}
      const group=groups.get(t.rank)??[];group.push(row);groups.set(t.rank,group)
    }
    const compute=[...groups.values()].flat().filter(s=>s.category==='compute').sort((a,b)=>a.start-b.start)
    for(const group of groups.values()){
      let cursor=0
      for(const s of group.sort((a,b)=>a.start-b.start||a.end-b.end)){
        if(s.start>cursor)spans.push({...s,op:'idle',category:'idle',start:cursor,end:s.start,exposed:s.start-cursor})
        if(s.category==='communication'){
          let covered=0,until=s.start
          for(const c of compute){const a=Math.max(until,c.start),b=Math.min(s.end,c.end);if(b>a){covered+=b-a;until=b}}
          s.exposed=Math.max(0,s.end-s.start-covered)
        }else if(s.category==='idle')s.exposed=s.end-s.start
        spans.push(s);cursor=Math.max(cursor,s.end)
      }
    }
  }
  return spans
}
export function chromeTrace(spans:readonly Span[]){
  const tracks=[...new Set(spans.map(s=>s.track))]
  return {displayTimeUnit:'ms',traceEvents:[
    ...tracks.map((name,tid)=>({name:'thread_name',ph:'M',pid:1,tid,args:{name}})),
    ...spans.map(s=>({name:s.op,cat:s.category,ph:'X',pid:1,tid:tracks.indexOf(s.track),ts:Math.round(s.start*1000),dur:Math.round((s.end-s.start)*1000),args:{exposed_ms:s.exposed}}))]}
}
