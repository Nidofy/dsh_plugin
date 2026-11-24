import { completedOverlap } from './sim-stage-v.ts'
import { completedRotation } from './sim-stage-u.ts'
import { completedRegisters } from './sim-stage-t.ts'
import { completedVectorIndex } from './sim-stage-w.ts'
import { completedPower } from './sim-stage-y.ts'
import { completedCascade } from './sim-stage-z.ts'
import { label } from './model-explorer.ts'

export const simulatorEvidence = {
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
