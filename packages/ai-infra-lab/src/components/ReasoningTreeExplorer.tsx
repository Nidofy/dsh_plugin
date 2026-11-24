import { label } from '../model-explorer.ts'
import {
  completedReasoningTree,
  reasoningTreeAxes,
  reasoningTreeDefault,
  reasoningTreeLedger,
  type ReasoningTreeSettings,
} from '../sim-stage-aa.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  mode: label('缓存与剪枝策略', 'Tree & pruning policy'),
  branches: label('并发分支数 N', 'Concurrent branches N'),
  prefixRatio: label('共享前缀比例', 'Shared prefix ratio'),
  prmThreshold: label('PRM 早停阈值', 'PRM prune threshold'),
  thinkBudget: label('思考预算 (词元)', 'Think budget (tokens)'),
}

export function ReasoningTreeExplorer(props: ExplorerProps) {
  const { input, select, observations } = useObservations<ReasoningTreeSettings>(reasoningTreeDefault)
  const r = reasoningTreeLedger(input)
  const loc = props.locale
  const memLabel = label('KV 树显存 GiB', 'KV tree GiB')
  return (
    <ModelExplorer
      {...props}
      axes={reasoningTreeAxes}
      names={names}
      options={{
        independent: label('独立分支缓存', 'Independent caches'),
        cow_tree: label('写时复制树与早停', 'CoW tree + PRM'),
      }}
      title={label('推理链 KV 块树与早停权衡', 'Reasoning KV block tree & PRM pruning')}
      input={input}
      select={select}
      observations={observations}
      complete={completedReasoningTree(observations)}
      presets={[
        { label: label('独立分支基线', 'Independent baseline'), value: reasoningTreeDefault },
        { label: label('写时复制树早停', 'CoW tree + PRM'), value: { ...reasoningTreeDefault, mode: 'cow_tree' } },
        {
          label: label('高共享 16 路搜索', 'High-sharing 16-beam'),
          value: { ...reasoningTreeDefault, mode: 'cow_tree', branches: 16, prefixRatio: 0.75 },
        },
      ]}
      ledger={[
        [label('KV 树总显存', 'Total KV tree memory'), r.kvGiB, 'GiB'],
        [label('有效输出吞吐', 'Effective throughput'), r.effectiveTokPerSec, 'tok/s'],
        [label('单题相对算力', 'Relative compute units'), r.costPerQuestion, 'k-tok'],
        [label('显存节省比例', 'KV memory saved'), r.savingPct, '%'],
      ]}
    >
      <Plot
        locale={loc}
        xLabel={names.branches[loc]}
        yLabel={memLabel[loc]}
        series={reasoningTreeAxes.mode.map(mode => ({
          name: mode === 'independent' ? label('独立分支缓存', 'Independent') : label('写时复制树', 'CoW tree'),
          points: reasoningTreeAxes.branches.map(branches => [
            branches,
            reasoningTreeLedger({ ...input, mode, branches }).kvGiB,
          ]),
        }))}
      />
    </ModelExplorer>
  )
}
