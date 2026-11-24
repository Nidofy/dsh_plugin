import { VectorIndexExplorer } from './VectorIndexExplorer.tsx'
import { ReasoningTreeExplorer } from './ReasoningTreeExplorer.tsx'
import { RlRolloutExplorer } from './RlRolloutExplorer.tsx'
import { DiffusionPipelineExplorer } from './DiffusionPipelineExplorer.tsx'
import { StoragePipelineExplorer } from './StoragePipelineExplorer.tsx'
import { GuardrailServingExplorer } from './GuardrailServingExplorer.tsx'
import { FullStackCapstoneExplorer } from './FullStackCapstoneExplorer.tsx'
import { PowerEconomicsExplorer } from './PowerEconomicsExplorer.tsx'
import { CascadeFaultExplorer } from './CascadeFaultExplorer.tsx'
import { HybridAttentionExplorer } from './HybridAttentionExplorer.tsx'
import { RegisterAllocationExplorer } from './RegisterAllocationExplorer.tsx'
import { SparsityRotationExplorer } from './SparsityRotationExplorer.tsx'
import { DualPipeOverlapExplorer } from './DualPipeOverlapExplorer.tsx'
import { MultimodalPipelineExplorer } from './MultimodalPipelineExplorer.tsx'
import { SwizzlePipelineExplorer } from './SwizzlePipelineExplorer.tsx'
import { ClusterRouterExplorer } from './ClusterRouterExplorer.tsx'
import { ReliabilityGoodputExplorer } from './ReliabilityGoodputExplorer.tsx'
import { AttentionPatternExplorer } from './AttentionPatternExplorer.tsx'
import { QuantizationExplorer } from './QuantizationExplorer.tsx'
import { SpeculativeRadixExplorer } from './SpeculativeRadixExplorer.tsx'
import { Parallelism4DExplorer } from './Parallelism4DExplorer.tsx'
import { TopologyTrafficExplorer } from './TopologyTrafficExplorer.tsx'
import { RlPipelineExplorer } from './RlPipelineExplorer.tsx'
import type { Overview, SimulatorWidgetKind } from '../types.ts'
import { BitLayoutExplorer } from './BitLayoutExplorer.tsx'
import type { ExplorerProps } from './ExplorerPanel.tsx'
import { GpuCoalescingExplorer } from './GpuCoalescingExplorer.tsx'
import { MemoryWaterfallExplorer } from './MemoryWaterfallExplorer.tsx'
import { PipelineScheduleExplorer } from './PipelineScheduleExplorer.tsx'
import { CapacityPlannerExplorer } from './CapacityPlannerExplorer.tsx'
import { ServingSchedulerExplorer } from './ServingSchedulerExplorer.tsx'
import { KvArchitectureExplorer, MoeRoutingExplorer } from './MoeRoutingExplorer.tsx'
import { GraphFusionExplorer } from './GraphFusionExplorer.tsx'
import { RooflineExplorer } from './RooflineExplorer.tsx'

export function LessonExplorer({ widget, measuredPoints, ...props }: ExplorerProps &
  { widget: SimulatorWidgetKind; measuredPoints: Overview['measuredRooflinePoints'] }) {
  switch (widget) {
    case 'reasoning-tree': return <ReasoningTreeExplorer {...props}/>
    case 'rl-rollout': return <RlRolloutExplorer {...props}/>
    case 'diffusion-pipeline': return <DiffusionPipelineExplorer {...props}/>
    case 'storage-pipeline': return <StoragePipelineExplorer {...props}/>
    case 'guardrail-serving': return <GuardrailServingExplorer {...props}/>
    case 'fullstack-capstone': return <FullStackCapstoneExplorer {...props}/>
    case 'cascade-timeline': return <CascadeFaultExplorer {...props}/>
    case 'finops-power': return <PowerEconomicsExplorer {...props}/>
    case 'ann-index': return <VectorIndexExplorer {...props}/>
    case 'register-pressure': return <RegisterAllocationExplorer {...props}/>
    case 'sparsity-rotation': return <SparsityRotationExplorer {...props}/>
    case 'dualpipe-overlap': return <DualPipeOverlapExplorer {...props}/>
    case 'hybrid-attention': return <HybridAttentionExplorer {...props}/>
    case 'multimodal-pipeline': return <MultimodalPipelineExplorer {...props}/>
    case 'swizzle-pipeline': return <SwizzlePipelineExplorer {...props}/>
    case 'cluster-router': return <ClusterRouterExplorer {...props}/>
    case 'reliability-goodput': return <ReliabilityGoodputExplorer {...props}/>
    case 'attention-pattern': return <AttentionPatternExplorer {...props}/>
    case 'quantization-error': return <QuantizationExplorer {...props}/>
    case 'speculative-radix': return <SpeculativeRadixExplorer {...props}/>
    case 'parallelism-4d': return <Parallelism4DExplorer {...props}/>
    case 'topology-traffic': return <TopologyTrafficExplorer {...props}/>
    case 'rl-pipeline': return <RlPipelineExplorer {...props}/>
    case 'kv-architecture': return <KvArchitectureExplorer {...props}/>
    case 'moe-routing': return <MoeRoutingExplorer {...props}/>
    case 'graph-fusion': return <GraphFusionExplorer {...props}/>
    case 'roofline': return <RooflineExplorer {...props} measuredPoints={measuredPoints} />
    case 'memory-waterfall': return <MemoryWaterfallExplorer {...props} />
    case 'pipeline-schedule': return <PipelineScheduleExplorer {...props} />
    case 'capacity-planner': return <CapacityPlannerExplorer {...props} />
    case 'serving-scheduler': return <ServingSchedulerExplorer {...props} />
    case 'bit-layout': return <BitLayoutExplorer {...props} />
    case 'gpu-coalescing': return <GpuCoalescingExplorer {...props} />
  }
}
