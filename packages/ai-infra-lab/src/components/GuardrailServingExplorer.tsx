import { label } from '../model-explorer.ts'
import {
  completedGuardrail,
  guardrailAxes,
  guardrailDefault,
  guardrailLedger,
  type GuardrailSettings,
} from '../sim-stage-ae.ts'
import { useObservations, type ExplorerProps } from './ExplorerPanel.tsx'
import { ModelExplorer, Plot } from './ModelExplorer.tsx'

const names = {
  mode: label('安全约束与护栏模式', 'Guardrail & FSM policy'),
  concurrency: label('并发租户连接数', 'Concurrent streams'),
  seqTokens: label('平均生成长度', 'Mean output tokens'),
  windowTokens: label('护栏滑窗大小', 'Lookahead holdback window'),
  fsmVocabMaskRatio: label('合法语法词表占比', 'Valid grammar ratio'),
}

export function GuardrailServingExplorer(props: ExplorerProps) {
  const { input, select, observations } = useObservations<GuardrailSettings>(guardrailDefault)
  const r = guardrailLedger(input)
  const loc = props.locale
  const gpLabel = label('SLA 达标产出率 %', 'SLA goodput %')
  return (
    <ModelExplorer
      {...props}
      axes={guardrailAxes}
      names={names}
      options={{
        sync_post_check: label('全句后置审查 + 动态解析', 'Sync post-check + runtime parse'),
        pipelined_shield: label('滑窗流水护栏 + 预编译掩码', 'Pipelined shield + precompiled mask'),
      }}
      title={label('流式安全护栏与 FSM 约束解码权衡', 'Streaming guardrail lookahead & FSM bitmask trade-off')}
      input={input}
      select={select}
      observations={observations}
      complete={completedGuardrail(observations)}
      presets={[
        { label: label('全句后置审查基线', 'Sync post-check baseline'), value: guardrailDefault },
        { label: label('流式滑窗并行护栏', 'Pipelined shield mode'), value: { ...guardrailDefault, mode: 'pipelined_shield' } },
        {
          label: label('128 并发稳态防护', '128-stream SLA protection'),
          value: { ...guardrailDefault, mode: 'pipelined_shield', concurrency: 128, windowTokens: 16 },
        },
      ]}
      ledger={[
        [label('首字审核附加时延', 'Added TTFT guard delay'), r.ttftGuardDelayMs, 'ms'],
        [label('单步约束掩码开销', 'Per-step mask overhead'), r.fsmMaskOverheadMs, 'ms'],
        [label('租户 SLA 达标产出', 'Tenant SLA goodput'), r.slaGoodputPct, '%'],
        [label('受护吞吐效率', 'Guarded cluster throughput'), r.clusterTokPerSec, 'tok/s'],
      ]}
    >
      <Plot
        locale={loc}
        xLabel={names.concurrency[loc]}
        yLabel={gpLabel[loc]}
        series={guardrailAxes.mode.map(mode => ({
          name: mode === 'sync_post_check' ? label('同步后置', 'Sync check') : label('流水滑窗', 'Pipelined'),
          points: guardrailAxes.concurrency.map(concurrency => [
            concurrency,
            guardrailLedger({ ...input, mode, concurrency }).slaGoodputPct,
          ]),
        }))}
      />
    </ModelExplorer>
  )
}
