import { label } from '../model-explorer.ts'
import {
  completedRlRollout,
  rlRolloutAxes,
  rlRolloutDefault,
  rlRolloutLedger,
  type RlRolloutSettings,
} from '../sim-stage-ab.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  mode: label('Rollout 调度策略', 'Rollout scheduling policy'),
  promptBatch: label('每轮提示数', 'Prompt batch size'),
  groupSizeG: label('组采样大小 G', 'Group size G'),
  tailRatio: label('长尾长度倍率', 'Tail length multiplier'),
  maxStaleness: label('最大陈旧度窗口', 'Max staleness window'),
}

export function RlRolloutExplorer(props: ExplorerProps) {
  const { input, select, observations } = useObservations<RlRolloutSettings>(rlRolloutDefault)
  const r = rlRolloutLedger(input)
  const loc = props.locale
  const utilLabel = label('Rollout 有效利用率 %', 'Rollout utilization %')
  return (
    <ModelExplorer
      {...props}
      axes={rlRolloutAxes}
      names={names}
      options={{
        sync_barrier: label('同步屏障等待', 'Sync barrier'),
        partial_rollout: label('抢占续跑回填', 'Partial rollout + backfill'),
      }}
      title={label('GRPO 异步采样与长尾气泡权衡', 'GRPO rollout tail bubble & staleness trade-off')}
      input={input}
      select={select}
      observations={observations}
      complete={completedRlRollout(observations)}
      presets={[
        { label: label('同步屏障基线', 'Sync barrier baseline'), value: rlRolloutDefault },
        { label: label('抢占续跑模式', 'Partial rollout mode'), value: { ...rlRolloutDefault, mode: 'partial_rollout' } },
        {
          label: label('8x 极端长尾续跑', '8x extreme-tail resume'),
          value: { ...rlRolloutDefault, mode: 'partial_rollout', tailRatio: 8, maxStaleness: 4 },
        },
      ]}
      ledger={[
        [label('单轮采样时延', 'Step rollout latency'), r.stepLatencySec, 's'],
        [label('采样引擎有效率', 'Rollout utilization'), r.rolloutUtilPct, '%'],
        [label('尾部同步空等', 'Tail sync bubble'), r.idleBubblePct, '%'],
        [label('轨迹产出吞吐', 'Trajectory throughput'), r.trajPerMin, 'traj/m'],
      ]}
    >
      <Plot
        locale={loc}
        xLabel={names.tailRatio[loc]}
        yLabel={utilLabel[loc]}
        series={rlRolloutAxes.mode.map(mode => ({
          name: mode === 'sync_barrier' ? label('同步屏障', 'Sync barrier') : label('抢占续跑', 'Partial rollout'),
          points: rlRolloutAxes.tailRatio.map(tailRatio => [
            tailRatio,
            rlRolloutLedger({ ...input, mode, tailRatio }).rolloutUtilPct,
          ]),
        }))}
      />
    </ModelExplorer>
  )
}
