import {paired, type Settings} from './model-explorer.ts'

export const vectorAxes = {
  kind:['Flat','IVF-Flat','IVF-PQ','HNSW'], millions:[10,100,1000], dim:[128,768],
  groups:[16,32,64], nprobe:[1,2,4,8], ef:[16,32,64,128], keep:[2,4,8],
} as const
export type VectorSettings = Settings<typeof vectorAxes>
export const vectorDefault:VectorSettings = {kind:'IVF-PQ',millions:100,dim:768,groups:32,nprobe:1,ef:32,keep:4}

// A small, fixed 2-D corpus supplies an inspectable Recall@5 example. The
// byte/time ledger below independently scales the selected production shape.
const centers = Array.from({length:16},(_,i)=>[2*(i%4),2*Math.floor(i/4)] as const)
const corpus = Array.from({length:256},(_,i)=>{
  const [x,y] = centers[i%16]!
  return [x+Math.sin(3.1*i+.2)*1.28, y+Math.cos(1.91*i+.6)*1.28] as const
})
const distance = (a:readonly number[], b:readonly number[]) => (a[0]!-b[0]!)**2+(a[1]!-b[1]!)**2
const lists = centers.map(()=>[] as number[])
for(let i=0;i<corpus.length;i++) {
  let closest=0
  for(let j=1;j<centers.length;j++) if(distance(corpus[i]!,centers[j]!)<distance(corpus[i]!,centers[closest]!)) closest=j
  lists[closest]!.push(i)
}
const graph = corpus.map((x,i)=>corpus.map((y,j)=>[distance(x,y),j] as const).filter(([,j])=>j!==i)
  .sort((a,b)=>a[0]-b[0] || a[1]-b[1]).slice(0,8).map(([,j])=>j))

function sampleRecall(s: VectorSettings) {
  let hits=0
  for(let q=0;q<12;q++) {
    const query=[.78+1.8*(q%4),.72+2*(q%3)]
    const order=(a:number,b:number)=>distance(corpus[a]!,query)-distance(corpus[b]!,query)||a-b
    const exact=corpus.map((_,i)=>i).sort(order).slice(0,5)
    let candidates:number[]
    if(s.kind==='HNSW') {
      const visited=new Set([0]), frontier=[0]
      for(let k=0;k<s.ef && frontier.length;k++) {
        frontier.sort(order)
        for(const neighbor of graph[frontier.shift()!]!) {
          if(!visited.has(neighbor)) {visited.add(neighbor);frontier.push(neighbor)}
        }
      }
      candidates=[...visited].sort(order)
    } else if(s.kind==='Flat') candidates=exact
    else {
      const buckets=centers.map((_,i)=>i).sort((a,b)=>distance(centers[a]!,query)-distance(centers[b]!,query)||a-b)
      candidates=buckets.slice(0,s.nprobe).flatMap(i=>lists[i]!)
      const grid=4/s.groups
      const score=(i:number)=>distance(corpus[i]!.map(x=>Math.round(x/grid)*grid),query)
      candidates.sort(s.kind==='IVF-PQ' ? (a,b)=>score(a)-score(b)||a-b : order)
    }
    hits+=candidates.slice(0,5).filter(i=>exact.includes(i)).length
  }
  return hits/60
}

export function vectorLedger(s:VectorSettings) {
  const n=s.millions*1e6, row=s.dim*2, coarse=4096, neighbors=32
  const ivf=s.kind.startsWith('IVF'), pq=s.kind==='IVF-PQ', hnsw=s.kind==='HNSW'
  const entries=ivf?Math.ceil(n*s.nprobe/coarse):hnsw?Math.min(n,s.ef*neighbors):n
  const indexBytes=n*(pq?s.groups+4:row+(ivf?4:hnsw?4*neighbors:0)) + (ivf?coarse*row:0) + (pq?256*s.dim*4:0)
  const streamed=ivf?coarse*row+entries*(pq?s.groups+4:row+4):hnsw?0:n*row
  const random=hnsw?entries*(row+4*neighbors):0
  // 80 GB/s sequential vs 6 GB/s pointer chasing. Times are modeled milliseconds.
  const annMs=streamed/80e6 + random/6e6
  return {indexGiB:indexBytes/2**30, distances:entries+(ivf?coarse:0), randomPct:100*random/(streamed+random),
    annMs,ttftMs:annMs+12+3*s.keep,recallPct:100*sampleRecall(s)}
}
export const completedVectorIndex=(raw:unknown)=>paired(vectorAxes,raw,'nprobe',(a,b)=>
  a.kind.startsWith('IVF') && a.nprobe<b.nprobe && vectorLedger(a).distances<vectorLedger(b).distances)
