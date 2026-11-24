import { label } from '../model-explorer.ts'
import {
  completedDiffusion,
  diffusionAxes,
  diffusionDefault,
  diffusionLedger,
  type DiffusionSettings,
} from '../sim-stage-ac.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  mode: label('去噪执行策略', 'Denoise execution policy'),
  frames: label('视频帧数', 'Video frames'),
  patchSeqK: label('时空块序列 (K)', 'Patch sequence (K)'),
  steps: label('采样总步数', 'Sampling steps'),
  cacheThreshold: label('TeaCache 漂移阈值', 'TeaCache drift threshold'),
}

export function DiffusionPipelineExplorer(props: ExplorerProps) {
  const { input, select, observations } = useObservations<DiffusionSettings>(diffusionDefault)
  const r = diffusionLedger(input)
  const loc = props.locale
  const latLabel = label('单条视频生成时延 s', 'Video generation latency s')
  return (
    <ModelExplorer
      {...props}
      axes={diffusionAxes}
      names={names}
      options={{
        full_denoise: label('全步完整去噪', 'Full-step denoise'),
        teacache: label('TeaCache 条件跳步', 'TeaCache skip reuse'),
      }}
      title={label('扩散视频 DiT 步间缓存跳步权衡', 'DiT TeaCache skip reuse & residual drift trade-off')}
      input={input}
      select={select}
      observations={observations}
      complete={completedDiffusion(observations)}
      presets={[
        { label: label('全步去噪基线', 'Full-step baseline'), value: diffusionDefault },
        { label: label('TeaCache 条件跳步', 'TeaCache conditional skip'), value: { ...diffusionDefault, mode: 'teacache' } },
        {
          label: label('128 帧高分长序列', '128-frame long-seq skip'),
          value: { ...diffusionDefault, mode: 'teacache', frames: 128, patchSeqK: 64, cacheThreshold: 0.1 },
        },
      ]}
      ledger={[
        [label('端到端生成时延', 'Generation latency'), r.generateSec, 's'],
        [label('有效加速倍率', 'Effective speedup'), r.speedup, 'x'],
        [label('缓存命中跳步率', 'Cache skip rate'), r.cacheHitPct, '%'],
        [label('累积特征漂移度', 'Residual drift estimate'), r.residualDriftPct, '%'],
      ]}
    >
      <Plot
        locale={loc}
        xLabel={names.steps[loc]}
        yLabel={latLabel[loc]}
        series={diffusionAxes.mode.map(mode => ({
          name: mode === 'full_denoise' ? label('全步去噪', 'Full denoise') : label('TeaCache 跳步', 'TeaCache'),
          points: diffusionAxes.steps.map(steps => [
            steps,
            diffusionLedger({ ...input, mode, steps }).generateSec,
          ]),
        }))}
      />
    </ModelExplorer>
  )
}
