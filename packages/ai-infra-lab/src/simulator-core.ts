import { completedOverlap } from './sim-stage-v.ts'
import { completedRotation } from './sim-stage-u.ts'
import { completedRegisters } from './sim-stage-t.ts'
import { completedVectorIndex } from './sim-stage-w.ts'
import { completedPower } from './sim-stage-y.ts'
import { completedCascade } from './sim-stage-z.ts'
import { completedReasoningTree } from './sim-stage-aa.ts'
import { completedRlRollout } from './sim-stage-ab.ts'
import { completedDiffusion } from './sim-stage-ac.ts'
import { completedStorage } from './sim-stage-ad.ts'
import { completedGuardrail } from './sim-stage-ae.ts'
import { completedFullStackCapstone } from './sim-stage-af.ts'
import { label } from './model-explorer.ts'

export const simulatorEvidence = {
  'reasoning-tree': {
    verify: completedReasoningTree,
    summary: label('已在同等分支与前缀规模下比较独立缓存与写时复制 KV 树早停的内存收益。', 'Compared independent caches against CoW KV trees with PRM pruning under matched branches and prefix ratios.'),
  },
  'rl-rollout': {
    verify: completedRlRollout,
    summary: label('已在同批提示与长尾倍率下核对同步屏障与抢占续跑回填的利用率改善。', 'Verified rollout utilization gains from partial rollout preemption and backfill over sync barriers.'),
  },
  'diffusion-pipeline': {
    verify: completedDiffusion,
    summary: label('已在相同帧数与步数下核对全步去噪和 TeaCache 跳步复用的生成时延差距。', 'Compared full-step denoising against TeaCache residual skip latency at matching clip dimensions.'),
  },
  'storage-pipeline': {
    verify: completedStorage,
    summary: label('已在同状态大小与触发频率下对比同步上传和三级异步检查点的有效产出率。', 'Compared blocking checkpoint uploads against 3-tier async draining under matched save cadence.'),
  },
  'guardrail-serving': {
    verify: completedGuardrail,
    summary: label('已在同等并发流与生成长度下验证滑窗流水护栏较同步后置检查的时延收益。', 'Verified lower TTFT delay and higher SLA goodput for pipelined lookahead shields over post-checks.'),
  },
  'fullstack-capstone': {
    verify: completedFullStackCapstone,
    summary: label('已在同并发租户负载下对比未协同默认堆叠与全栈协同优化的 P99 时延及 SLA 产出。', 'Compared uncoordinated stacks against full-stack coordinated tuning for P99 TTFT and SLA goodput.'),
  },
  'cascade-timeline': {
    verify: completedCascade,
    summary: label("已按同一到达轨迹比较立即重试与有界策略的尝试放大。", "Compared attempt amplification under immediate and bounded retries on the same arrival trace."),
  },
  'finops-power': {
    verify: completedPower,
    summary: label("相同带宽瓶颈下已核对降瓦数后每焦耳的词元增益。", "Verified the tokens-per-joule gain at lower watts for the same bandwidth-limited decode."),
  },
  'ann-index': {
    verify: completedVectorIndex,
    summary: label("已在原索引上核对两档桶数的扫描工作量。", "Verified the change in query work for two probe counts on the same index."),
  },
  'dualpipe-overlap': {
    verify: completedOverlap,
    summary: label('已在相同微批与链路条件下对照单向流水和拆分反传的双向时序。', 'Compared the unidirectional and split-backward schedules at matching batch and link settings.'),
  },
  'sparsity-rotation': {
    verify: completedRotation,
    summary: label('已核对同一尖峰在旋转前后的峰值与均方根之比。', 'Verified the change in crest factor for the same outlier before and after rotation.'),
  },
  'register-pressure': {
    verify: completedRegisters,
    summary: label('已固定分块与流水级数，核对改变寄存器上限时的溢出字节和驻留线程束。', 'Verified spill bytes and resident warps across register limits with the tile and pipeline held fixed.'),
  },
}
