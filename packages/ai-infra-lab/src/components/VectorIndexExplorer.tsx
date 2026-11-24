import {label} from '../model-explorer.ts'
import {vectorAxes,vectorDefault,vectorLedger,completedVectorIndex,type VectorSettings} from '../sim-stage-w.ts'
import {useObservations,type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer,Plot} from './ModelExplorer.tsx'

const names={kind:label('索引类型','Index'),millions:label('向量数（百万）','Vectors (millions)'),dim:label('向量维度','Dimension'),
  groups:label('PQ 子空间数','PQ subspaces'),nprobe:label('探测桶数','Probed lists'),ef:label('图搜索宽度','Graph search width'),keep:label('送入预填充的文档数','Documents sent to prefill')}
export function VectorIndexExplorer(props:ExplorerProps) {
  const {input,select,observations}=useObservations<VectorSettings>(vectorDefault)
  const r=vectorLedger(input),loc=props.locale, recall=label('小型固定语料召回率','Recall on the fixed small corpus')
  return <ModelExplorer {...props} axes={vectorAxes} names={names} title={label('向量索引与首词预算','Vector index and first-token budget')}
    input={input} select={select} observations={observations} complete={completedVectorIndex(observations)}
    presets={[{label:label('仅查首桶','Probe one list'),value:vectorDefault},
      {label:label('扩大到八桶','Probe eight lists'),value:{...vectorDefault,nprobe:8}},
      {label:label('精确顺序扫描','Exact sequential scan'),value:{...vectorDefault,kind:'Flat'}},
      {label:label('图上随机读取','Random graph reads'),value:{...vectorDefault,kind:'HNSW'}}]}
    ledger={[[label('索引常驻容量','Resident index'),r.indexGiB,'GiB'],[label('每次查询距离评估数','Distance evaluations per query'),r.distances,''],
      [label('跳读字节占比','Random-access bytes'),r.randomPct,'%'],[label('检索时长模型','Modeled retrieval'),r.annMs,'ms'],
      [label('检索、重排与首词预算','Retrieve, rerank and first token'),r.ttftMs,'ms'],[recall,r.recallPct,'%']]}>
    <Plot locale={loc} xLabel={names.nprobe[loc]} yLabel={recall[loc]} series={[
      {name:label('倒排精确距离','IVF exact distances'),points:vectorAxes.nprobe.map(nprobe=>[nprobe,vectorLedger({...input,nprobe,kind:'IVF-Flat'}).recallPct])},
      {name:label('倒排量化距离','IVF quantized distances'),points:vectorAxes.nprobe.map(nprobe=>[nprobe,vectorLedger({...input,nprobe,kind:'IVF-PQ'}).recallPct])}
    ]}/>
  </ModelExplorer>
}
