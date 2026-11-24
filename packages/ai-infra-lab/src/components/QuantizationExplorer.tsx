import {axesI, quantization, quantDefault, completedQuant, type QuantSettings} from '../sim-stage-i.ts'
import {label} from '../model-explorer.ts'
import {useObservations, type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer, Plot} from './ModelExplorer.tsx'
const names = {
  scheme: label("量化方案","Quantization method"),
  outlierScale: label("异常通道倍率","Outlier multiplier"),
  outlierPercent: label("异常通道占比 %","Outlier channels %"),
  alpha: label("迁移指数 α","Migration exponent α"),
  groupSize: label("权重组宽","Weights per group"),
  format: label("浮点编码","Float encoding"),
  zeroPoint: label("额外零点字节 / 组","Extra zero-point bytes per group"),
}
export function QuantizationExplorer(props:ExplorerProps) {
  const {locale}=props
  const t=(zh:string,en:string)=>label(zh,en)[locale]
  const {input,select,observations}=useObservations<QuantSettings>(quantDefault)
  const r=quantization(input)

  return <ModelExplorer {...props} axes={axesI} names={names} options={{
      per_tensor_int8:label('整张量 INT8','Per-tensor INT8'),
      per_channel_int8:label('逐词元激活 + 逐列权重','Per-token act + per-col weight'),
      smoothquant_w8a8:label('SmoothQuant W8A8','SmoothQuant W8A8'),
      w4a16_group:label('分组 W4A16','Grouped W4A16'),
      fp8_blockwise:label('分块 FP8','Blockwise FP8'),
    }} input={input} select={select} observations={observations}
    title={label("量化误差与缩放","Quantization error and scaling")} complete={completedQuant(observations)}
    presets={[
      {label:label("原始异常通道","Raw outliers"),value:{...quantDefault}},
      {label:label("平滑迁移","Smooth migration"),value:{...quantDefault,scheme:'smoothquant_w8a8'}},
      {label:label("细粒度 FP8","Fine-grained FP8"),value:{...quantDefault,scheme:'fp8_blockwise'}},
    ]} ledger={[
      [label("信噪比","Signal-to-quantization-noise"),r.sqnr,"dB"],
      [label("最大绝对误差","Maximum absolute error"),r.maxError,""],
      [label("截断率","Clipping"),r.clipping,"%"],
      [label("下溢为零","Underflow to zero"),r.underflow,"%"],
      [label("有效权重位宽","Effective weight bits"),r.bits,"bit"],
      [label("权重含元数据","Weights and metadata"),r.weightBytes,"B"],
      [label("输入流量","Input traffic"),r.inputBytes,"B"],
      [label("基线算术强度","Baseline intensity"),r.baselineIntensity,"FLOP/B"],
      [label("量化算术强度","Quantized intensity"),r.intensity,"FLOP/B"],
      [label("带宽 1 TB/s 时的算力上界","Roof at 1 TB/s"),r.roofline,"TFLOP/s"],
    ]}><Plot locale={locale} xLabel={t('输入通道','Input channel')} yLabel={t('峰值幅度','Peak magnitude')} series={[{name:label('校准前','Before calibration'),points:r.channels.map((y,i)=>[i,y])},{name:label('迁移后','After migration'),points:r.moved.map((y,i)=>[i,y])},{name:label('折叠后权重','Folded weight'),points:r.weightPeaks.map((y,i)=>[i,y])}]}/><Plot locale={locale} xLabel={t('首行通道','First-row channel')} yLabel={t('绝对幅度','Absolute magnitude')} series={[{name:label('连续输入','Continuous input'),points:r.grid.map((p,i)=>[i,p.actual])},{name:label('最近量化刻度','Nearest representable level'),points:r.grid.map((p,i)=>[i,p.represented])}]}/><p>{t('按同一矩阵的输入、权重和输出流量计算；示例算力与带宽比为 8 FLOP/B。','Traffic includes inputs, weights and outputs of the same matrix product. The example ridge point is 8 FLOP/B.')}</p></ModelExplorer>
}
