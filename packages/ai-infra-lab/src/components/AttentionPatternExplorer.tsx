import { axesS, patternDefault, attentionPatterns, completedPattern, type PatternSettings } from '../sim-stage-s.ts'
import { label } from '../model-explorer.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer } from './ModelExplorer.tsx'

const names = {length:label("序列长度", "Sequence length"),
  window:label("滑窗宽度", "Window width"),
  block:label("块长", "Block length"),
  topK:label("额外历史块", "Extra history blocks"),
  segments:label("文档数", "Document count"),
  guard:label("启用因果裁剪", "Enforce causal bounds")}
export function AttentionPatternExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<PatternSettings>(patternDefault)
  const r=attentionPatterns(input)
  return <ModelExplorer {...props} axes={axesS} names={names} options={{}} title={label("注意力可见性", "Attention visibility")}
    input={input} select={select} observations={observations} complete={completedPattern(observations)}
    presets={[{label:label("查看未来泄漏", "Inspect future leakage"),value:{...patternDefault,guard:0}},
      {label:label("启用因果边界", "Causal boundary"),value:{...patternDefault,guard:1}},
      {label:label("长窗口", "Longer window"),value:{...patternDefault,window:8}}]}
    ledger={[[label("稀疏密度", "Sparse density"),r[3]!.density,"%"],
      [label("越界可见项", "Visible future entries"),r[3]!.future,"pairs"]]}>
    <div className="ail-pattern-grid">{r.map((v,i)=><figure key={v.kind}><svg role="img" aria-label={t(['全因果','文档装箱','滑窗与锚点','地标选块'][i]!,['Causal','Packed','Window and anchor','Landmarks'][i]!)} viewBox={'0 0 '+input.length+' '+input.length}>{v.cells.flatMap((row,q)=>row.map((on,k)=>on?<rect key={q+'-'+k} x={k} y={q} width=".92" height=".92" fill="currentColor" opacity={k>q?.38:1}/>:null))}</svg><figcaption>{t(['全因果','文档装箱','滑窗与锚点','地标选块'][i]!,['Causal','Packed','Window and anchor','Landmarks'][i]!)} · {v.density.toFixed(1)}%</figcaption></figure>)}</div>
  </ModelExplorer>
}
