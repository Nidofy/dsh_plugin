import { completedFusion, fusionLedger, fusionModes, type FusionInput } from '../sim-stage-f.ts'
import { Choice, ExplorerPanel, Presets, useObservations, type ExplorerProps } from './ExplorerPanel.tsx'

const labels = {
  eager:{zh:'逐算子',en:'Eager'},vertical_fusion:{zh:'纵向融合',en:'Vertical fusion'},
  horizontal_qkv_fusion:{zh:'横向 QKV',en:'Horizontal QKV'},arena_reuse:{zh:'复用地址',en:'Reuse arena'},
}
export function GraphFusionExplorer(props: ExplorerProps) {
  const {locale}=props
  const {observations,input,select}=useObservations<FusionInput>({mode:'eager',tokens:64})
  const r=fusionLedger(input), base=fusionLedger({...input,mode:'eager'})
  return <ExplorerPanel {...props} title={{zh:'计算图与静态内存池',en:'Compute graph and static arena'}}
    observations={observations} complete={completedFusion(observations)}>
    <Presets<FusionInput> locale={locale} value={input} onSelect={select} items={fusionModes.slice(0,3).map(mode=>({label:labels[mode],value:{mode,tokens:64}}))}/>
    <div className="ail-controls"><Choice label={{zh:'执行方式',en:'Execution mode'}[locale]} values={fusionModes} value={input.mode}
      format={m=>labels[m][locale]} onChange={mode=>select({...input,mode})}/>
      <Choice label={{zh:'词元数',en:'Tokens'}[locale]} values={[16,64,256]} value={input.tokens} onChange={tokens=>select({...input,tokens})}/></div>
    <p>{{zh:'每行从输入走向输出。同一行表示一次发射。',en:'Follow each row from inputs to outputs. One row is one kernel launch.'}[locale]}</p>
    <div className="ail-sim-grid">{r.ops.map((op,i)=><div key={op.name}><code>{op.reads.join(', ')} → <b>{op.name}</b> → {op.writes.join(', ')}</code> <small>t{i}</small></div>)}</div>
    <p>HBM {r.traffic.toLocaleString()} B ({(r.traffic/base.traffic*100).toFixed(0)}%) ·
      {' '}{{zh:'发射开销',en:'Launch overhead'}[locale]} {r.launchUs} μs · {{zh:'池峰值',en:'Peak arena'}[locale]} {r.peak} B</p>
    <svg role="img" aria-label={{zh:'时间步与字节偏移',en:'Time steps and byte offsets'}[locale]} viewBox="0 0 520 176" width="100%">
      {r.blocks.map((b,i)=>{const x=45+455*b.birth/r.ops.length, y=150-125*(b.offset+b.size)/r.peak
        return <g key={b.name}><title>{b.name} · t[{b.birth},{b.death}] · [{b.offset},{b.offset+b.size}) B</title>
          <rect x={x} y={y} width={455*(b.death-b.birth+1)/r.ops.length-1} height={125*b.size/r.peak-1} fill={i%2?'var(--ail-accent-soft)':'var(--ail-surface-2)'} stroke="currentColor"/>
          <text x={x+3} y={y+12} fill="currentColor" fontSize="11">{b.name}</text></g>})}
      <text x={1} y={22} fill="currentColor" fontSize="11">B ↑</text><text x={430} y={171} fill="currentColor" fontSize="11">t →</text>
    </svg><p>{{zh:'横向为存活步数，纵向为字节地址。悬停查看区间。复用节省',en:'Width spans live steps and height spans byte addresses. Hover for bounds. Reuse saves'}[locale]} {(100*r.saving).toFixed(0)}%</p>
  </ExplorerPanel>
}
