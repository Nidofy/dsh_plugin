import type {Lesson} from './types.ts'
import {label} from './model-explorer.ts'
export const tracks=[
  {id:'serving',name:label('推理与服务引擎','Inference and serving'),units:'A03 A04 E01 E02 E03 X01 G01 J01 J02 J03 J04 H03 M02 Q01 Q02 Q03 Q04 S03'},
  {id:'training',name:label('分布式训练与编译器','Distributed training and compilers'),units:'A06 C01 C02 C04 D01 D02 D03 D04 D05 F01 F02 F03 F04 G02 G03 G04 K04 L03'},
  {id:'quant',name:label('低比特量化与算子核','Low-bit quantization and kernels'),units:'A03 A05 B01 B03 B04 B05 C03 F02 F03 I01 I02 I03 I04 L04 M01'},
  {id:'post',name:label('后训练与强化学习系统','Post-training and RL systems'),units:'C02 C04 E02 G01 K01 K02 K03 K04 L01 L02 M04'},
  {id:'incident',name:label('线上故障排查与全栈演练','Production incident response & capstones'),units:'F04 G04 H01 H02 H03 H04 M01 M02 M03 M04 S01 S02 S03 S04 Z01 Z02 Z03 Z04 AF01 AF02 AF03 AF04'},
  {id:'capacity',name:label('性能分析与容量规划','Performance and capacity planning'),units:'A04 A05 A07 B05 C02 E02 X01 F04 G04 J03 L03 N02 Q03 Q04 R02'},
  {id:'context',name:label('长上下文与多模态系统','Long-context and multimodal systems'),units:'C04 E01 G01 N01 N02 N03 N04 O01 O02 O03 O04 S01 S02'},
  {id:'reliability',name:label('底层内核与集群高可用','Low-level kernels and cluster reliability'),units:'B04 B05 F03 L03 P01 P02 P03 P04 R01 R02 R03 R04 S04'},
  {id:'compiler-quant',name:label('编译后端与低比特推理','Compiler backends and low-bit inference'),units:'B03 F01 F02 I01 I03 P01 P04 T01 T02 T03 T04 U01 U02 U03 U04 Z01 Z02'},
  {id:'rag-finops-sre',name:label('检索服务与算力成本','Retrieval operations and FinOps'),units:'E02 Q03 Q04 R02 V01 V02 V03 V04 W01 W02 W03 W04 Y01 Y02 Y03 Y04 Z03 Z04'},
  {id:'reasoning-rl',name:label('推理链与大规模强化学习','Test-time compute and RLVR'),units:'C04 E02 G01 J01 K02 K03 K04 M04 AA01 AA02 AA03 AA04 AB01 AB02 AB03 AB04 AF01 AF02'},
  {id:'media-storage-sec',name:label('视频生成、存储与安全推理','Video systems, storage and safe serving'),units:'E02 L01 N01 O01 O04 Q01 Q02 R03 AC01 AC02 AC03 AC04 AD01 AD02 AD03 AD04 AE01 AE02 AE03 AE04 AF03 AF04'},
] as const
export const trackOptions=[{id:'all',name:label('全部路径','All tracks'),units:''},...tracks] as const
export type TrackId=typeof trackOptions[number]['id']
export const validTrack=(v:unknown):v is TrackId=>trackOptions.some(t=>t.id===v)
export function trackLessons(lessons:readonly Lesson[],id:TrackId){const track=tracks.find(t=>t.id===id)
  return !track||id==='all'?[...lessons]:lessons.filter(l=>(track.units as string).split(' ').includes(l.id))}
