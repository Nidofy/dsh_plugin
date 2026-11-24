import { label } from '../model-explorer.ts'
import { registerAxes, registerDefault, registerPressure, completedRegisters, type RegisterSettings } from '../sim-stage-t.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  tile: label('输出块边长', 'Output tile side'), unroll: label('累加器展开倍数', 'Accumulator unroll'),
  stages: label('预取级数', 'Prefetch stages'), cap: label('每线程寄存器上限', 'Registers allowed per thread'),
  width: label('每次读取的 FP32 元素数', 'FP32 elements per load'),
}

export function RegisterAllocationExplorer(props: ExplorerProps) {
  const {input, select, observations} = useObservations<RegisterSettings>(registerDefault)
  const r = registerPressure(input)
  const x = label('每线程寄存器上限', 'Register cap per thread')
  const y = label('每 SM 驻留线程束数', 'Resident warps per SM')
  return <ModelExplorer {...props} title={label('寄存器压力与驻留线程束', 'Register pressure and warp residency')}
    axes={registerAxes} names={names} input={input} select={select} observations={observations}
    complete={completedRegisters(observations)} presets={[
      {label: label('限制为 32 个寄存器', 'Limit to 32 registers'), value: {...registerDefault, cap: 32}},
      {label: label('放宽到 128 个', 'Allow 128 registers'), value: {...registerDefault, cap: 128}},
      {label: label('四级向量预取', 'Four vector prefetch stages'), value: {...registerDefault, stages: 4}},
    ]} ledger={[
      [label('峰值活跃标量 / 线程', 'Peak live scalars / thread'), r.live, ''],
      [label('其中累加器', 'Accumulator registers'), r.accumulators, ''],
      [label('其中待用操作数', 'Prefetched operand registers'), r.operands, ''],
      [y, r.warps, ''], [label('每块溢出往返字节', 'Spill and reload traffic per block'), r.spillBytes, 'B'],
      [label('被预取掩盖的读取延迟', 'Read latency hidden by prefetch'), r.hiddenPct, '%'],
    ]}>
    <Plot locale={props.locale} xLabel={x[props.locale]} yLabel={y[props.locale]} series={[
      {name: y, points: registerAxes.cap.map(cap => [cap, registerPressure({...input, cap}).warps])},
    ]}/>
  </ModelExplorer>
}
