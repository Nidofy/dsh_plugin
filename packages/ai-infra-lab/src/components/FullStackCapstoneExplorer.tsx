import { label } from '../model-explorer.ts'
import {
  completedFullStackCapstone,
  fullstackCapstoneAxes,
  fullstackCapstoneDefault,
  fullstackCapstoneLedger,
  type FullStackCapstoneSettings,
} from '../sim-stage-af.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  mode: label('全栈协同配置', 'Full-stack coordination profile'),
  concurrentTenants: label('并发租户规模', 'Concurrent tenants'),
  kvTreeReuseRate: label('CoW 前缀复用率', 'CoW prefix reuse rate'),
  ckptIntervalMin: label('检查点间隔 (分钟)', 'Checkpoint interval (min)'),
  guardWindowTokens: label('流式护栏滑窗', 'Guardrail holdback window'),
}

export function FullStackCapstoneExplorer(props: ExplorerProps) {
  const { input, select, observations } = useObservations<FullStackCapstoneSettings>(fullstackCapstoneDefault)
  const r = fullstackCapstoneLedger(input)
  const loc = props.locale
  const gpLabel = label('端到端 SLA 有效产出率 %', 'End-to-end SLA goodput %')
  return (
    <ModelExplorer
      {...props}
      axes={fullstackCapstoneAxes}
      names={names}
      options={{
        naive_uncoordinated: label('未协同默认堆叠', 'Naive uncoordinated stack'),
        fullstack_tuned: label('全栈协同防线优化', 'Full-stack coordinated tuning'),
      }}
      title={label('训练/推理/存储/安全全链路协同调优', 'End-to-end training, serving, storage & security tuning')}
      input={input}
      select={select}
      observations={observations}
      complete={completedFullStackCapstone(observations)}
      presets={[
        { label: label('未协同默认基线', 'Uncoordinated baseline'), value: fullstackCapstoneDefault },
        { label: label('全栈协同调优', 'Full-stack tuned'), value: { ...fullstackCapstoneDefault, mode: 'fullstack_tuned' } },
        {
          label: label('128 并发 75% 共享稳态', '128-tenant high-sharing steady'),
          value: { ...fullstackCapstoneDefault, mode: 'fullstack_tuned', concurrentTenants: 128, kvTreeReuseRate: 0.75, ckptIntervalMin: 15 },
        },
      ]}
      ledger={[
        [label('P99 首字延迟', 'P99 TTFT latency'), r.p99TtftMs, 'ms'],
        [label('活跃 HBM 占水率', 'Active HBM occupancy'), r.activeHbmPct, '%'],
        [label('端到端 SLA 产出率', 'End-to-end SLA goodput'), r.slaGoodputPct, '%'],
        [label('有效复合吞吐', 'Effective cluster throughput'), r.clusterTokPerSec, 'tok/s'],
      ]}
    >
      <Plot
        locale={loc}
        xLabel={names.concurrentTenants[loc]}
        yLabel={gpLabel[loc]}
        series={fullstackCapstoneAxes.mode.map(mode => ({
          name: mode === 'naive_uncoordinated' ? label('未协同堆叠', 'Uncoordinated') : label('全栈协同', 'Coordinated'),
          points: fullstackCapstoneAxes.concurrentTenants.map(concurrentTenants => [
            concurrentTenants,
            fullstackCapstoneLedger({ ...input, mode, concurrentTenants }).slaGoodputPct,
          ]),
        }))}
      />
    </ModelExplorer>
  )
}
