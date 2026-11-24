import { label } from '../model-explorer.ts'
import {
  completedStorage,
  storageAxes,
  storageDefault,
  storageLedger,
  type StorageSettings,
} from '../sim-stage-ad.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  mode: label('检查点落盘模式', 'Checkpoint pipeline mode'),
  modelGiB: label('单卡状态体积 GiB', 'State size GiB'),
  ckptIntervalSteps: label('落盘触发间隔 (步)', 'Checkpoint interval (steps)'),
  nvmeGBs: label('本地 NVMe 写入 GB/s', 'Local NVMe write GB/s'),
  objectGBs: label('对象存储上传 GB/s', 'Object upload GB/s'),
}

export function StoragePipelineExplorer(props: ExplorerProps) {
  const { input, select, observations } = useObservations<StorageSettings>(storageDefault)
  const r = storageLedger(input)
  const loc = props.locale
  const gpLabel = label('训练有效产出率 %', 'Training goodput %')
  return (
    <ModelExplorer
      {...props}
      axes={storageAxes}
      names={names}
      options={{
        sync_ckpt: label('同步阻断上传', 'Blocking sync upload'),
        async_3tier: label('三级异步流水', '3-tier async pipeline'),
      }}
      title={label('三级异步检查点落盘与训练有效产出', '3-tier async checkpoint drain & training goodput')}
      input={input}
      select={select}
      observations={observations}
      complete={completedStorage(observations)}
      presets={[
        { label: label('同步阻断基线', 'Sync blocking baseline'), value: storageDefault },
        { label: label('三级异步落盘', '3-tier async mode'), value: { ...storageDefault, mode: 'async_3tier' } },
        {
          label: label('高频 128GiB 压力', '128GiB high-freq stress'),
          value: { ...storageDefault, mode: 'async_3tier', modelGiB: 128, ckptIntervalSteps: 100, objectGBs: 1 },
        },
      ]}
      ledger={[
        [label('单次检查点 GPU 停顿', 'GPU stall per checkpoint'), r.stallSecPerCkpt, 's'],
        [label('集群训练有效产出率', 'Cluster goodput'), r.goodputPct, '%'],
        [label('对象带宽占用率', 'Object link duty cycle'), r.drainUtilPct, '%'],
        [label('主机锁页缓冲峰值', 'Host pinned RAM peak'), r.pinnedPeakGiB, 'GiB'],
      ]}
    >
      <Plot
        locale={loc}
        xLabel={names.ckptIntervalSteps[loc]}
        yLabel={gpLabel[loc]}
        series={storageAxes.mode.map(mode => ({
          name: mode === 'sync_ckpt' ? label('同步阻断', 'Sync ckpt') : label('三级异步', 'Async 3-tier'),
          points: storageAxes.ckptIntervalSteps.map(ckptIntervalSteps => [
            ckptIntervalSteps,
            storageLedger({ ...input, mode, ckptIntervalSteps }).goodputPct,
          ]),
        }))}
      />
    </ModelExplorer>
  )
}
