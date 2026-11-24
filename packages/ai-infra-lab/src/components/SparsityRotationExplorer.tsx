import { label } from '../model-explorer.ts'
import { completedRotation, rotationAxes, rotationDefault, rotationLedger, type RotationSettings } from '../sim-stage-u.ts'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'

const names = {channels:label('输入通道', 'Input channels'), spike:label('首通道尖峰', 'First-channel spike'),
  rotate:label('正交旋转', 'Orthogonal rotation'), bits:label('激活量化位宽', 'Activation bits'),
  sparse:label('权重按 2:4 剪枝', 'Prune weights to 2:4')}
export function SparsityRotationExplorer(props: ExplorerProps) {
  const {input,select,observations} = useObservations<RotationSettings>(rotationDefault)
  const r = rotationLedger(input)
  const amplitude = label('绝对幅值','Magnitude')
  return <ModelExplorer {...props} title={label('尖峰旋转与稀疏权重账本','Outlier rotation and sparse weight storage')}
    names={names} axes={rotationAxes} input={input} select={select} observations={observations}
    options={{0:label('关闭','Off'),1:label('启用','On')}} complete={completedRotation(observations)}
    presets={[
      {label:label('直接四位量化','Direct four-bit'),value:rotationDefault},
      {label:label('旋转后四位量化','Rotate then quantize'),value:{...rotationDefault,rotate:1}},
      {label:label('保留稠密权重','Keep dense weights'),value:{...rotationDefault,rotate:1,sparse:0}},
    ]} ledger={[[label('峰值与均方根之比','Peak / RMS'),r.crest,'×'],[label('激活重建信噪比','Activation reconstruction SNR'),r.snr,'dB'],
      [label('存储的权重值','Stored weight values'),r.valueBytes,'B'],[label('打包列索引','Packed column indices'),r.metadataBytes,'B'],
      [label('占稠密 FP16 字节数','Fraction of dense FP16 storage'),100*r.compression,'%'],
      [label('每个输入所需乘加数','Required MACs per input'),r.retainedMacs,'']]}>
    <Plot locale={props.locale} xLabel={label('通道号','Channel index')[props.locale]} yLabel={amplitude[props.locale]}
      series={[{name:label('量化前','Before rounding'),points:r.transformed.map((x,i)=>[i,Math.abs(x)])},
        {name:label('反量化后','Reconstructed'),points:r.restored.map((x,i)=>[i,Math.abs(x)])}]}/>
  </ModelExplorer>
}
