# AI Infra Lab：`v3.0.0` 深度缺口梳理与 `v3.1.0` → `v4.0.0` 六阶段连续开发主规划

> [!IMPORTANT]
> **基线身份**：工作树 `D:\Documents\FeiyangChen\devApps\dsh_plugin\.worktrees\ai-infra-lab`，分支 `codex/ai-infra-lab-v0.1`，基线提交 `9c0e5f3`（`dsh-plugin-ai-infra-lab@3.0.0`，82 个双语单元、165 道练习、78 道容器题、12 套双可编辑文件排查工程、21 个单源模拟器、154 个术语，工作树干净）。
> **总体目标**：针对现有 82 单元课程版图与 Workbench 3.0 的真实教学与工程短板，按 **六个连续阶段（`v3.1.0` → `v3.2.0` → `v3.3.0` → `v3.4.0` → `v3.5.0` → `v4.0.0`）** 一气呵成推进至 **`v4.0.0`**：扩建至 **106 个双语单元、213 道练习（含 102 道容器题与 16 套多文件故障排查工程，其中新增 4 套三层跨模块级联故障工程）、27 个单源模拟器、202 个独立类比术语**，并落地 **Workbench 4.0 六大工程升级与容器门禁有界并发加速**。

---

## 一、现有 `v3.0.0`（82 单元 + Workbench 3.0）教学与工程缺口梳理

### 1.1 课程知识版图的六大空白（Pedagogical & Systems Gaps）
盘点现有阶段 `A–S`（及 `X01`）共 82 个单元，仍存在六个工业界核心 AI 基础设施断层：

1. **编译器后端降级与寄存器分配断层（缺口 C1 → 规划阶段 `T`）**：
   - `F01–F03` 停留在高层 `torch.fx` 算子图改写，`P01–P04` 直接给出了手写分块混洗与流水结论，但学习者从未亲手实现过 **Triton/MLIR 风格编译器后端如何将多维块坐标降级为一维仿射指针偏移与边界谓词掩码、何时满足 `float4`（16 字节对齐）向量化加载条件、活跃区间冲突图如何做线性扫描寄存器分配（Linear-Scan Register Allocation）与溢出插入（Spill/Reload），以及双发射指令重排隐藏读取延迟**。
2. **非均匀模型压缩与正交消峰技术缺失（缺口 C2 → 规划阶段 `U`）**：
   - `I01–I04` 仅覆盖均匀标量/分组 INT8、W4A16、SmoothQuant 与块级 FP8。现代高性能推理广泛使用的 **Sparse Tensor Core `2:4` 半结构化稀疏编码与位元数据压缩**、**正交 Hadamard 旋转消峰（$Y = (X H)(H^\top W)$，QuaRot/SpinQuant 核心机制）**、**二维向量码本量化（Vector Quantization / AQLM 查表求和）**，以及 **非对称 2-bit KV 缓存压缩（KIVI：Key 按通道量化、Value 按词元量化）** 完全空白。
3. **细粒度通算重叠与双向流水并行缺失（缺口 C3 → 规划阶段 `V`）**：
   - `D03` 仅建模了反向梯度分桶重叠，`D05` 仅涵盖单向 GPipe / 1F1B，`G02` 为同步串行 All-to-All。前沿大模型训练赖以生存的 **张量并行分块 `All-Gather + GEMM` 与 `GEMM + Reduce-Scatter` 环上细粒度流水重叠**、**DeepSeek-V3 式 DualPipe 前反向双向交织消除流水气泡与掩盖跨节点专家通信**，以及 **ZeRO-3 前向/反向双缓冲参数预取与立即释放状态机** 均未涉及。
4. **检索增强（RAG）与向量检索引擎基础设施缺失（缺口 C4 → 规划阶段 `W`）**：
   - 真实企业级推理有一半算力与内存花在检索层，而现有 82 课完全没有涉及 **十亿级向量索引的内存压缩与检索系统**：缺乏 **乘积量化（Product Quantization, PQ）子空间码本与非对称距离查表（ADC）**、**倒排文件分桶路由（IVF `nprobe` 召回率-延迟帕累托权衡）**、**HNSW 分层小世界图贪心波束搜索（Beam Search）**，以及 **向量检索 + Cross-Encoder 重排 + LLM 预填充三级级联流水线的尾延迟预算分配**。
5. **算力经济学（FinOps）、功耗封顶（DVFS）与弹性跨区调度缺失（缺口 C5 → 规划阶段 `Y`）**：
   - `X01` 与架构推演台只算静态单集群硬件配额，缺少真实生产运营视角：**GPU 频率-电压-功耗三次方非线性曲线（DVFS Power Capping：为何功耗限制下调 20% 对访存受限解码几乎不降吞吐却大幅省电）**、**竞价实例（Spot）抢占回收下的动态世界大小弹性重分片（Elastic World-Size Resharding）**、**百万词元单位成本（\$/1M Tokens：区分输入、前缀缓存命中与输出词元的盈亏平衡利用率）**，以及 **潮汐流量下的多地域溢流路由（Geo-Distributed Spillover）**。
6. **多文件故障排查局限于“双文件平面缺陷”（缺口 C6 → 规划阶段 `Z`）**：
   - 现有 `H/M/S` 共 12 套工程全部固定为“2 个可编辑模块 + 1 个只读驱动”。真实线上重大故障往往跨越 **三个协作层级**（例如旋转消峰 + `2:4` 稀疏掩码 + 尾声反缩放同时交互，或 IVF-PQ 距离表 + 重排批处理器 + 前缀缓存耦合失步），需要引入 **3 可编辑模块 + 1 只读驱动** 的跨层联调工程。

### 1.2 工作台与验证架构的六大工程短板（Workbench & Engineering Gaps）
1. **依赖拓扑图 `PrereqGraph.tsx` 在百课规模下缺乏路径追踪与可学推荐**：当单元数增至 82（即将达 106）时，全量 SVG 节点密集，无法一键高亮某个目标单元的**完整前置祖先链与下游解锁链**，也未标出“前置已全部通过、当前可直接攻克”的推荐节点，且未与专项学习路径联动过滤。
2. **缺乏无提示限时自测演练模式（Timed Diagnostic Drill）**：现有起点自测固定为静态题目，而日常练习可随时点开四级提示，缺少面向面试自检与阶段验收的**抽题限时闭卷演练、错因分类归因（量纲错误 / 2 进制倍率偏差 / 边界遗漏 / 并发协议混淆）与针对性补强清单**。
3. **跨单元实测指标分散孤立**：`collectMeasuredRooflinePoints` 仅收集 `roofline_point`，而 `B`～`S` 各容器题产出的数十项核心工程指标（信噪比、采样 TVD、稀疏访存字节、掩码加速比、映射工作集等）散落在各题运行记录中，学习档案页缺少统一的 **全课程实测基准汇总墙（Empirical Benchmark Wall）**。
4. **代码编辑器缺少微步骤函数导航与行注释快捷键**：在包含多个微步骤函数的长文件中，`CodeEditor.tsx` 缺少顶部一键跳到指定 `def step_name` 的锚点按钮、缺少当前光标所在行号高亮及 `Ctrl+/`（`Cmd+/`）单行或多行注释切换。
5. **AI 导师上下文 `tutor-context.ts` 语言硬编码且缺少多文件调用契约**：当前 `tutor-context.ts` 第 58 行固定读取 `lesson?.summary.zh`（英文界面下仍拼入中文摘要），且在多文件排障题中未传入只读驱动文件的接口上下文与相对起始模板的紧凑差异摘要。
6. **全量容器门禁纯串行耗时过长（`check.mjs --full` 达 33 分 20 秒）**：`runner-real.ts`（912 秒）与 `desktop-022-rc5.mjs`（721 秒）对全部单核 `scalar-cpu` 容器完全串行等待。在 16 核宿主机上，对不测墙钟加速比的纯功能/计数型 `scalar-cpu` 练习采用有界小并发（如 `concurrency = 3`），而对 `multicore-cpu`、`distributed-gloo` 及计时加速比题严格保持独占串行（`concurrency = 1`），可在零精度损失与零容器泄漏前提下显著压缩最终门禁等待时间。

---

## 二、开发纪律、命名避让与反模板硬约束（全程严守）

1. **阶段字母避让规则（关键代码契约）**：
   - `src/archive.ts` 通过 `firstRelease[lesson[0]!]` 判断单元所属首发版本，而 `'X'` 已被 `X01` 占用（映射至 `'0.5.0'`）！因此本次新增的六个阶段严格使用 **`T`、`U`、`V`、`W`、`Y`、`Z`** 六个未占用大写字母，绝不使用 `'X'` 作为新阶段前缀。
2. **开发中途禁止运行测试、禁止打包与中间 SHA 校验**：
   - 以 `9c0e5f3`（`v3.0.0`）干净工作树为起点，连续编码完成阶段一至阶段六的全部 TypeScript 模块、React 组件、Python 评测核与双语课程 JSON；
   - **在阶段一至阶段六开发期间，不要运行** `npm test`、`node scripts/check.mjs`、Docker 容器跑批、浏览器自动化、`upgrade-chain.mjs`、`coexistence-rc5.mjs`、`desktop-022-rc5.mjs` 或 `npm pack`；**不要**新建多余的中间测试脚本，**不要**生成中间 `.tgz` 或记录中间 SHA-256；
   - **仅在全部六个阶段编码完成后的最后收尾阶段（第八节）**，统一更新既有测试断言并执行唯一一次最终验证。
3. **反模板与去 AI 化文风铁律（沿用并扩展 `curriculum-quality.test.ts` 门禁）**：
   - 严禁使用脚本拼接模板句：英文禁用 `means the following in this lab.`、`reproduce the calculation in ... steps.`、`\b(?:imagine|crucially|unlocks?|delve|leverage|seamlessly|game-changing)\b`；中文禁用 `在练习中分两步复现。`、`战情室`、`灵魂拷问`、`核心铁律`、`放之四海皆准`、`杀手锏`、`完美`、`彻底`、`灾难`、`惨案`、`革命`、`欢迎来到` 及中文句号后半角空格 `"。 "`；
   - 每课 `summary`、`objectives[0]` 与讲义末尾小结首条三者必须互不相同；讲义预测段不得复制任何 `hint`；同课各练习 `hints[0]` 不得重复；代码题 `hints[3]` 须为 3～7 行缩进合法的核心逻辑伪代码；全表 **202 个术语** 的中英文 `analogy` 必须 202 项全部互异。
4. **宿主、数据库与镜像不变量**：
   - 保持 `PRAGMA application_id = 1229734210`、`PRAGMA user_version = 1` 不变；复用本机镜像 `dsh-ai-infra-lab-cpu:0.1`，不改 `Dockerfile`、不联网拉包、不触碰主仓库根目录与用户真实 `DSH_HOME`；保持官方 DSH `0.5px` 细边框、`--dsw-*` 主题令牌、`corner-shape: round` 与 `Icons.tsx` 单色 `1.6px` 线性图标体系。

---

## 三、阶段一（`v3.1.0` 层）：阶段 T —— 编译器后端降级、向量化访存与线性扫描寄存器分配（`T01–T04`）

### 3.1 单源寄存器压力与向量化访存模拟器：`src/sim-stage-t.ts` + `src/components/RegisterAllocationExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'T'`，`SimulatorWidgetKind` 新增 `'register-pressure'`（挂载于 `T03` 讲义与 `T03-sim`）。
- **模型内容**：输入算子分块尺寸、累加器展开因子、软件流水级数、每线程物理寄存器上限（如 `64 / 128 / 255`）与访存向量宽度（`float1 / float2 / float4`），精确计算每线程峰值活跃寄存器数、每个 SM 可驻留活跃线程束数（Occupancy Waves）、寄存器溢出到本地显存（Local Memory Spill/Reload）产生的额外 HBM 流量，以及指令级读取延迟掩盖率。

### 3.2 阶段 T 课程与容器评测标准（`T01–T04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_t.py` 与 `runtime/oracle_t.py`，`sweep-axes.ts` 新增 `'T03-code': { max_regs: [8, 12, 16, 24] }`：

| 单元 | 前置 | 练习清单 | 容器评测标准（Oracle 独立核验） |
| --- | --- | --- | --- |
| **T01** 多维张量分块指针算术降级与边界谓词掩码生成 | `["B03", "F01"]` | `T01-estimate` (`estimate`, `bytes`)<br>`T01-code` (`code`, `simulated`, `t01-pointer-lowering-v1`) | 微步骤 ① `lower_2d_tile_ptrs(base_offset, row_stride, col_stride, pid_m, pid_n, block_m, block_n)` 生成 `[block_m, block_n]` 线性元素地址矩阵与越界布尔掩码 `(row < M) & (col < N)`；② `masked_tile_load_store(mem, ptrs, mask, other)` 按掩码安全读写一维线性内存池而不触碰越界地址（Oracle 在有效区紧邻尾部放置哨兵毒值，越界读写立即判败） |
| **T02** 128-bit 向量化访存对齐判定（`float4` Alignment）与尾段剥离 | `["B04", "T01"]` | `T02-quiz` (`quiz`)<br>`T02-code` (`code`, `simulated`, `t02-vectorized-ldst-v1`) | 微步骤 ① `max_vector_width_elems(base_byte_addr, leading_stride_elems, contig_len, elem_bytes)` 根据起始字节对齐度、行步长整除性与长度最大公约数返回合法向量宽度（`1 / 2 / 4`）；② `split_prologue_body_epilogue(start_idx, length, vec_width)` 将非对齐一维区间切分为标量前导段、对齐向量主体段与标量尾段，核验三段无重叠完整拼接回原区间且主体段每起点均对齐 `vec_width` |
| **T03** 活跃区间干涉与线性扫描寄存器分配器（Linear-Scan & Spilling） | `["F03", "L04"]` | `T03-sim` (`simulator`, `register-pressure`)<br>`T03-code` (`code`, `simulated`, `t03-linear-scan-regalloc-v1`, `requiresPrediction: true`) | 微步骤 ① `linear_scan_allocate(intervals, num_regs)` 按起点排序扫描SSA虚拟寄存器活跃区间 `[start, end]`，寄存器耗尽时按最远结束点（Furthest-End）溢出到栈槽并返回 `(reg_map, spill_slots, spill_traffic_bytes)`；② `verify_register_coloring(intervals, reg_map)` 核验任意两个生命周期重叠且均未溢出的变量绝不占用同一物理寄存器号，支持 `max_regs` 扫描 |
| **T04** 指令列表调度（List Scheduling）隐藏长延迟访存停顿 | `["A04", "P02"]` | `T04-estimate` (`estimate`, `scalar`)<br>`T04-code` (`code`, `simulated`, `t04-instruction-sched-v1`) | 给定带指令延迟（如 `LDG=24` 拍、`FMA=4` 拍）的有向无环依赖图（DAG）：微步骤 ① `critical_path_heights(nodes, deps, latencies)` 逆拓扑求每个节点到底部的最长延迟高度；② `list_schedule_cycles(nodes, deps, latencies)` 每拍优先发射所有前驱已就绪且关键路径高度最高的指令，核验拓扑顺序合法且总拍数相比朴素程序顺序显著缩短 |

- **新增术语（8 项）**：`affine-pointer-lowering`、`predicated-load-mask`、`vector-alignment-peeling`、`linear-scan-allocation`、`register-spill-slot`、`occupancy-cliff`、`latency-weighted-height`、`instruction-list-scheduling`。

---

## 四、阶段二（`v3.2.0` 层）：阶段 U —— 2:4 结构化稀疏、Hadamard 正交消峰、向量码本与非对称 2-bit KV（`U01–U04`）

### 4.1 单源稀疏与正交旋转量化模拟器：`src/sim-stage-u.ts` + `src/components/SparsityRotationExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'U'`，`SimulatorWidgetKind` 新增 `'sparsity-rotation'`（挂载于 `U02` 讲义与 `U02-sim`）。
- **模型内容**：对比直接低比特量化（W4A4 / INT4 KV）与施加正交 Walsh-Hadamard 旋转消峰后的通道峰均比（Crest Factor）、量化信噪比增益，并叠加 `2:4` 半结构化稀疏（每 4 个连续权重剪去绝对值最小的 2 个 + 2-bit 索引位图）核算真实压缩后权重字节与稀疏算力倍增有效率。

### 4.2 阶段 U 课程与容器评测标准（`U01–U04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_u.py` 与 `runtime/oracle_u.py`：

| 单元 | 前置 | 练习清单 | 容器评测标准（Oracle 独立核验） |
| --- | --- | --- | --- |
| **U01** 2:4 半结构化稀疏剪枝、压缩值表与两位索引编码核 | `["I03", "P04"]` | `U01-estimate` (`estimate`, `bytes`)<br>`U01-code` (`code`, `cpu_measured`, `u01-2to4-sparse-gemm-v1`) | 微步骤 ① `compress_2to4_semi_structured(w)` 在每行每 4 个连续元素块内保留绝对值最大的 2 个（等值按较小下标优先保序），输出形状 `[M, K//2]` 的紧凑非零值与每组 4-bit（两个 2-bit 下标）打包进 `uint8` 的元数据张量；② `sparse_2to4_matmul(x, compressed_w, meta_uint8)` 按元数据双下标从 `x` 聚集对应激活与紧凑权重相乘，验证与剪枝后稠密矩阵乘误差 `< 1e-6` 且权重加元数据总字节恰为稠密 FP16 的 `56.25%` |
| **U02** 正交 Walsh-Hadamard 旋转消除激活尖峰（QuaRot 恒等变换） | `["I01", "I02"]` | `U02-sim` (`simulator`, `sparsity-rotation`)<br>`U02-code` (`code`, `cpu_measured`, `u02-hadamard-quarot-v1`, `requiresPrediction: true`) | 利用归一化正交矩阵 $H H^\top = I$ 将单通道尖峰均匀摊平至全部通道：微步骤 ① `fast_walsh_hadamard_transform(x)` 用 $O(D \log D)$ 原地蝶形加减法（无需显式构造 $D \times D$ 矩阵）对末维 2 的幂向量执行归一化正交变换；② `rotated_w4a4_linear(x, w)` 对 $X H$ 与 $W H$ 分别做对称 4-bit（`[-7, 7]`）逐行量化内积，Oracle 在含 `80x` 尖峰输入上核验正交还原无损且 W4A4 相对误差比未旋转直接量化降低 `>= 4x` |
| **U03** 二维向量码本量化（Vector Quantization）与非对称查表内积 | `["I03", "U02"]` | `U03-quiz` (`quiz`)<br>`U03-code` (`code`, `cpu_measured`, `u03-vector-codebook-vq-v1`) | 标量量化独立切分每个坐标，而向量量化联合编码 $d$ 维短子向量：微步骤 ① `encode_subvectors_nearest_codebook(w, codebook)` 将权重切为子向量并映射到欧氏距离最近的码字编号 `uint8`；② `vq_lookup_gemv(x_vec, codes, codebook)` 先预计算输入子向量与容量 `C=256` 码本的内积查找表 `[G, C]`，再通过整数查表求和替代逐权重浮点乘法，核验结果与显式解压向量内积一致（`< 1e-5`） |
| **U04** 非对称极低比特 KV 缓存（KIVI：Key 按通道、Value 按词元 2-bit 量化） | `["G01", "I01"]` | `U04-estimate` (`estimate`, `bytes`)<br>`U04-code` (`code`, `cpu_measured`, `u04-kivi-2bit-kv-v1`) | 实测发现 Key 的离群值固定出现在特定特征通道，而 Value 无固定离群通道：微步骤 ① `kivi_quantize_kv_2bit(k_hist, v_hist, group_len)` 对完整块内的 `K` 沿时间分组按通道做非对称 2-bit（`[0..3]`）量化、对 `V` 沿特征分组按词元做非对称 2-bit 量化；② `streaming_kivi_append_and_attend(q_t, state, k_new, v_new, residual_window)` 维护末尾未满 `residual_window` 的全精度滑动缓冲，满窗时整块压入 2-bit 归档并合并计算注意力，验证比对称统一方向 2-bit 量化注意力误差显著更低 |

- **新增术语（8 项）**：`semi-structured-2to4-sparsity`、`sparse-index-metadata`、`walsh-hadamard-rotation`、`channel-crest-factor`、`vector-codebook-quantization`、`precomputed-lut-gemv`、`channel-wise-key-quantization`、`fp16-residual-tail-window`。

---

## 五、阶段三（`v3.3.0` 层）：阶段 V —— 细粒度通算重叠、张量分块流水、DualPipe 双向流水与 ZeRO-3 预取（`V01–V04`）

### 5.1 单源双向流水与通算重叠模拟器：`src/sim-stage-v.ts` + `src/components/DualPipeOverlapExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'V'`，`SimulatorWidgetKind` 新增 `'dualpipe-overlap'`（挂载于 `V03` 讲义与 `V03-sim`）。
- **模型内容**：对比单向 `1F1B`、交错 `1F1B` 与双向对向馈入 `DualPipe`（将反向拆分为对输入的 `B_x` 与对权重的 `B_w`，并用计算块完整包裹跨节点专家 `All-to-All` 通信）的阶段空闲气泡块数、峰值常驻激活份数与暴露通信占比。

### 5.2 阶段 V 课程与容器评测标准（`V01–V04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_v.py` 与 `runtime/oracle_v.py`（其中 `V02-code` 与 `V04-code` 均在真实 **4 进程 Gloo** 中运行）：

| 单元 | 前置 | 练习清单 | 容器评测标准（Oracle 独立核验） |
| --- | --- | --- | --- |
| **V01** 通信分块流水掩盖（Chunked Ring Overlap）最优分块粒度权衡 | `["D01", "D03", "F04"]` | `V01-estimate` (`estimate`, `time`)<br>`V01-code` (`code`, `simulated`, `v01-chunked-overlap-v1`) | 把单次大通信拆得太粗会留下首尾长气泡，拆得太碎又会被每次固定启动延迟 $\alpha$ 吞噬：微步骤 ① `pipelined_gemm_comm_makespan(total_compute_us, total_comm_bytes, bw_gbps, alpha_us, num_chunks)` 推演第 $c$ 块通信完成才触发第 $c$ 块计算的精确双轨时间线总跨度；② `optimal_overlap_chunk_count(total_compute_us, total_comm_bytes, bw_gbps, alpha_us, candidates)` 在候选切分数中选出端到端总耗时最小且暴露通信最低的分块数 |
| **V02** 四进程张量并行环上分块 `All-Gather` 与矩阵乘异步交叠核 | `["D02", "D05"]` | `V02-quiz` (`quiz`)<br>`V02-code` (`code`, `cpu_measured`, `distributed-gloo`, `v02-async-tp-ag-gemm-v1`) | 在 **4 进程 Gloo** 中消除列并行前先等整张输入聚集完才启动矩阵乘的同步停顿：微步骤 ① `ring_step_partner_ranks(rank, world_size)` 返回环上前驱与后继；② `overlapped_ring_ag_matmul(x_shard, w_local)` 每轮先对刚收到的行分片发起下一跳非阻塞 `isend/irecv`，在等待网络传输期间立即计算当前已就绪行分片的局部矩阵乘 `x_cur @ w_local` 并填入对应输出行段，Oracle 核验非阻塞通信调用数且 4 卡结果与全量聚集后矩阵乘误差 `< 1e-5` |
| **V03** 双向对向流水线（DualPipe）零气泡条件与权重梯度延迟调度 | `["D05", "G02"]` | `V03-sim` (`simulator`, `dualpipe-overlap`)<br>`V03-code` (`code`, `simulated`, `v03-dualpipe-schedule-v1`, `requiresPrediction: true`) | 理解为何把反向传播拆成“向上游传激活梯度 `B_input`”与“本地算权重梯度 `B_weight`”能够填平剩余流水气泡：微步骤 ① `split_backward_dependency_dag(stages, microbatches)` 验证所有 `(stage, mb)` 的 `F -> B_input -> B_weight` 拓扑优先约束与双向对向配对无资源冲突；② `schedule_zb_weight_grad_fill(events, stages)` 在空闲气泡槽内延迟插入就绪的 `B_weight` 任务并统计峰值未释放激活数与气泡缩减率 |
| **V04** 四进程 ZeRO-3 全分片参数双缓冲异步预取与梯度归约散射 | `["D04", "K04"]` | `V04-estimate` (`estimate`, `bytes`)<br>`V04-code` (`code`, `cpu_measured`, `distributed-gloo`, `v04-zero3-prefetch-v1`) | 在 **4 进程 Gloo** 中实现 FSDP / ZeRO-3 的核心省显存闭环——每层仅保留 `1/4` 权重分片，算第 $l$ 层时预取第 $l+1$ 层完整权重，用完立即释放：微步骤 ① `zero3_layer_memory_trace(layer_numel, world_size, num_layers, prefetch_depth)` 核算任意时刻驻留完整参数缓冲区上限（双缓冲恒为 `2` 层而非 `L` 层）；② `zero3_allgather_forward_reducescatter_step` 在 4 进程中按层执行 `all_gather_into_tensor` 前向、释放临时完整权重、反向重聚集并 `reduce_scatter_tensor` 分片梯度更新，核验更新后拼回的 3 层权重与单机全参数训练完全相等（`< 1e-5`） |

- **新增术语（8 项）**：`fine-grained-comm-overlap`、`ring-ag-gemm-pipelining`、`bidirectional-dualpipe`、`activation-weight-grad-split`、`zero3-parameter-sharding`、`double-buffered-param-prefetch`、`reduce-scatter-grad-sync`、`transient-full-weight-cap`。

---

## 六、阶段四（`v3.4.0` 层）：阶段 W —— 检索增强（RAG）向量索引、乘积量化（IVF-PQ）与混合重排管线（`W01–W04`）

### 6.1 单源十亿级向量索引召回-延迟-内存模拟器：`src/sim-stage-w.ts` + `src/components/VectorIndexExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'W'`，`SimulatorWidgetKind` 新增 `'ann-index'`（挂载于 `W02` 讲义与 `W02-sim`）。
- **模型内容**：对比精确暴力扫描（Flat FP16）、倒排分桶（IVF-Flat）、倒排乘积量化（IVF-PQ，可调子空间数 $M$ 与探测桶数 `nprobe`）及分层图索引（HNSW `efSearch`）在千万至十亿向量规模下的索引常驻内存 GiB、每次查询距离计算次数、内存随机跳读带宽占比与端到端 RAG 首字延迟预算。

### 6.2 阶段 W 课程与容器评测标准（`W01–W04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_w.py` 与 `runtime/oracle_w.py`，`sweep-axes.ts` 新增 `'W02-code': { nprobe: [1, 2, 4, 8] }`：

| 单元 | 前置 | 练习清单 | 容器评测标准（Oracle 独立核验） |
| --- | --- | --- | --- |
| **W01** 乘积量化（Product Quantization）子空间码本与非对称距离查表（ADC） | `["I03", "U03"]` | `W01-estimate` (`estimate`, `bytes`)<br>`W01-code` (`code`, `cpu_measured`, `w01-pq-adc-scan-v1`) | 把 `768` 维 FP32 向量（`3072 B`）压成 `M=48` 个字节编码（`48 B`，压缩 `64x`）：微步骤 ① `build_pq_distance_table(query, codebooks)` 预计算未量化查询子向量到各子空间 `K=256` 质心的平方欧氏距离表 `[M, K]`；② `adc_topk_search(dist_table, pq_codes, top_k)` 仅凭整数高级索引查表求和选出距离最小的 `top_k` 文档 ID（同距按较小 ID 稳定排序），核验内存压缩倍数且查表距离与显式解码向量距离逐项相等 |
| **W02** 倒排列表分桶路由（IVF `nprobe`）与残差编码召回率权衡 | `["A05", "W01"]` | `W02-sim` (`simulator`, `ann-index`)<br>`W02-code` (`code`, `cpu_measured`, `w02-ivf-nprobe-recall-v1`, `requiresPrediction: true`) | 避免全库线性扫描：微步骤 ① `assign_ivf_lists_and_residuals(vectors, coarse_centroids)` 将全库向量归入最近粗质心桶并计算残差向量 $r = x - c_{\text{id}}$；② `ivf_probe_topk(query, coarse_centroids, invlists, nprobe, top_k)` 先选出最近的 `nprobe` 个粗桶，仅扫描命中桶内条目返回全局 `top_k` 并计算相对于精确暴力搜索的 `Recall@K`，支持 `nprobe` 参数扫描观察扫描比例与召回率拐点 |
| **W03** 分层可导航小世界图（HNSW）贪心束搜索（Beam Search）路由核 | `["B01", "W02"]` | `W03-quiz` (`quiz`)<br>`W03-code` (`code`, `cpu_measured`, `w03-hnsw-beam-search-v1`) | 剖析图索引为何受限于随机指针追逐（Pointer Chasing）缓存缺失：微步骤 ① `greedy_upper_layer_descent(query, vectors, upper_adj, entry_id)` 在稀疏上层执行 `ef=1` 单步最速下降直达局部极小入口；② `base_layer_beam_search(query, vectors, base_adj, entry_id, ef_search, top_k)` 在底层维护容量为 `ef_search` 的有序动态候选集与已访问集合，统计精确距离求值次数（远小于库规模 $N$）并核验高召回输出 |
| **W04** RAG 检索-重排-生成（Retrieve-Rerank-Prefill）三级异构流水线批调度 | `["E02", "Q04", "W02"]` | `W04-estimate` (`estimate`, `time`)<br>`W04-code` (`code`, `simulated`, `w04-rag-pipeline-sched-v1`) | 在端到端 `TTFT <= 500 ms` 预算下协同调配 CPU 向量检索、小模型 Cross-Encoder 重排动态攒批窗口与大模型前缀拼接：微步骤 ① `size_reranker_batch_timeout(arrival_rate, single_rerank_ms, batch_overhead_ms, budget_ms)` 计算满足尾延迟上限的最大攒批等待窗口；② `simulate_rag_three_stage_queue(requests, ann_ms, rerank_batch_cap, prefill_ms_per_doc, top_m_keep)` 推演三级队列并核验经过重排截断送入 LLM 的文档数缩减对总预填充延迟的净收益 |

- **新增术语（8 项）**：`product-quantization`、`asymmetric-distance-computation`、`inverted-file-nprobe`、`coarse-centroid-residual`、`hnsw-beam-search`、`pointer-chasing-latency`、`cross-encoder-reranking`、`rag-stage-budgeting`。

---

## 七、阶段五（`v3.5.0` 层）：阶段 Y —— 算力经济学、功耗封顶（DVFS）、弹性 Spot 重分片与跨地域路由（`Y01–Y04`）

### 7.1 单源集群功耗能效与词元成本模拟器：`src/sim-stage-y.ts` + `src/components/PowerEconomicsExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'Y'`，`SimulatorWidgetKind` 新增 `'finops-power'`（挂载于 `Y01` 讲义与 `Y01-sim`）。
- **模型内容**：结合静态漏电功率 + 动态立方频率功率模型 $P(f) = P_{\text{static}} + k f^3$ 与算子算术强度（区分算力受限预填充与带宽受限解码），交互推演下调频率/功耗上限对每焦耳生成词元数（Tokens/Joule）的提升；同时联算按卡时租赁单价、前缀缓存命中率、有效批次利用率下的 **每百万输出词元真实硬件成本（\$/1M Tokens）**。

### 7.2 阶段 Y 课程与容器评测标准（`Y01–Y04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_y.py` 与 `runtime/oracle_y.py`（其中 `Y02-code` 接入 4 进程 Gloo）：

| 单元 | 前置 | 练习清单 | 容器评测标准（Oracle 独立核验） |
| --- | --- | --- | --- |
| **Y01** 加速器频率-功耗曲线（DVFS）与机柜功率封顶能效优化 | `["A07", "X01"]` | `Y01-sim` (`simulator`, `finops-power`)<br>`Y01-code` (`code`, `simulated`, `y01-dvfs-power-cap-v1`) | 算力频率线性决定峰值 FLOP/s，而核心动态功耗近似随频率高次幂增长，且 HBM 带宽基本独立于核心频率：微步骤 ① `dvfs_step_time_and_joules(flops, bytes_io, core_ghz, hbm_gbps, static_w, dyn_coeff)` 按 Roofline 耗时与功率积分计算单步能耗（焦耳）与每瓦吞吐；② `allocate_rack_power_budget(workloads, freq_grid, rack_power_limit_w)` 在机柜总功率硬上限下为混合计算/访存任务分配最优频率档位以最小化总完成时长 |
| **Y02** 竞价实例（Spot）抢占回收与任意并行度弹性检查点重分片 | `["D04", "G04", "R03"]` | `Y02-estimate` (`estimate`, `scalar`)<br>`Y02-code` (`code`, `cpu_measured`, `distributed-gloo`, `y02-elastic-reshard-v1`) | 当云上 4 卡 Spot 节点被回收缩容为 2 卡或扩容时，固定按旧 `world_size` 切片的优化器检查点无法直接加载：微步骤 ① `compute_reshard_slice_plan(total_numel, old_world, new_world, new_rank)` 计算目标新分片 `[lo, hi)` 需要从哪些旧分片文件各自截取哪段字节区间；② `elastic_gloo_checkpoint_resume` 在真实 Gloo 进程组中将 `old_world=3` 保存的分片权重与一阶动量精确重分片恢复到 `new_world=4` 并继续训练一步，核验与不中断全量训练逐元素一致（`< 1e-6`） |
| **Y03** 推理服务词元经济学（Token FinOps）：缓存命中折扣与盈亏平衡利用率 | `["J02", "Q04"]` | `Y03-estimate` (`estimate`, `scalar`)<br>`Y03-code` (`code`, `simulated`, `y03-token-finops-ledger-v1`, `requiresPrediction: true`) | 从 GPU 每小时成本反推百万词元定价底线：微步骤 ① `unit_cost_per_million_tokens(gpu_hour_usd, num_gpus, prefill_tps, decode_tps, cache_hit_ratio, avg_utilization)` 分别核算未命中输入、缓存命中输入（仅收显存驻留与注意力尾段成本）与自回归输出的单位成本；② `break_even_batch_utilization(gpu_hour_usd, price_per_1m_out, peak_decode_tps_at_batch)` 求给定售价与延迟约束下不亏本的最低有效并发水位 |
| **Y04** 跨地域多集群联邦路由（Geo-Spillover）：潮汐流量、广域网延迟与主权约束 | `["L03", "Q03"]` | `Y04-quiz` (`quiz`)<br>`Y04-code` (`code`, `simulated`, `y04-geo-federation-router-v1`) | 白天东区流量过载而西区闲置时，哪些请求可跨广域网（WAN RTT `60 ms`）溢流，哪些受数据合规（Data Residency）锁定本地：微步骤 ① `eligible_spillover_regions(request, regions, max_ttft_ms)` 过滤同时满足数据驻留白名单且 `WAN_RTT + remote_queue_ttft <= max_ttft_ms` 的候选区域；② `dispatch_diurnal_federated_traffic(requests, regions)` 在优先消化本地预留保底算力（Reserved Instance）后再按最低边际成本溢流至异地按需池，核验零合规越界且总支出与违约率双降 |

- **新增术语（8 项）**：`dvfs-cubic-power`、`rack-power-capping`、`elastic-checkpoint-resharding`、`spot-preemption-recovery`、`cost-per-million-tokens`、`reserved-vs-ondemand-pool`、`wan-rtt-budget`、`data-residency-constraint`。

---

## 八、阶段六（`v4.0.0` 旗舰封版层）：阶段 Z 三层跨模块故障排查第四季（`Z01–Z04`）+ Workbench 4.0 六大系统升级

### 8.1 阶段 Z：三可编辑模块级联故障排查工程（`Z01–Z04`）+ 单源级联故障传播探索器
- 扩展 `Lesson.stage` 支持 `'Z'`，`SimulatorWidgetKind` 新增 `'cascade-timeline'`（`src/sim-stage-z.ts` + `src/components/CascadeFaultExplorer.tsx`，挂载于 `Z04` 讲义：模拟重试风暴 Retry Storm、慢节点反压 Backpressure、连接池耗尽与超时早停熔断 Circuit Breaker 在三层微服务/推理集群间的级联放大与恢复曲线）。
- 新增 `runtime/infra_sim/stage_z.py` 与 `runtime/oracle_z.py`，打造 **4 套包含 3 个可编辑 `.py` 模块 + 1 个只读驱动契约模块（每可编辑文件 1 个核心微步骤函数，即每题 3 个微步骤）的跨栈级联故障排查工程（全课程多文件工程增至 16 套）**：

| 单元 | 前置 | 四文件工程结构（3 ✏️ + 1 🔒） | 三层复合缺陷与修复验收门禁 |
| --- | --- | --- | --- |
| **Z01** 故障排查：正交旋转未配对、2:4 稀疏索引错位与尾声漏除缩放 | `["M01", "P04", "U01", "U02"]` | `Z01-code` (`z01-rot-sparse-epilogue-v1`)<br>`hadamard_prep.py` (✏️), `sparse_pack.py` (✏️), `epilogue_scale.py` (✏️), `quant_driver.py` (🔒) | ① `hadamard_prep.py` 正交蝶形变换漏除了归一化因子 $\sqrt{D}$，每过一层幅值放大 $\sqrt{D}$ 倍；② `sparse_pack.py` 打包高 4 位双索引时位移位数写成了 `<< 2` 覆盖了低半组高索引；③ `epilogue_scale.py` 反量化还原时只乘了权重比例漏乘了输入行比例。三处全修后输出余弦相似度 `> 0.995` |
| **Z02** 故障排查：四卡分块环异步竞态、ZeRO-3 提前释放与双流梯度漏同步 | `["M03", "V02", "V04"]` | `Z02-code` (`distributed-gloo`, `z02-async-zero3-race-v1`)<br>`ring_pipe.py` (✏️), `param_lifecycle.py` (✏️), `grad_shard.py` (✏️), `dist_engine.py` (🔒) | ① `ring_pipe.py` 在 `irecv` 尚未 `wait()` 完成前就直接读取接收缓冲参与下一步矩阵乘；② `param_lifecycle.py` 在不保存重算钩子的情况下前向结束误把需参与反向梯度的活跃权重缓冲提前清零；③ `grad_shard.py` 在 `reduce_scatter` 后漏除以 `world_size`。修复后 4 进程 Gloo 连续 4 步权重与单卡基准误差 `< 1e-5` |
| **Z03** 故障排查：RAG 残差漏减粗质心、重排器批次越界掩码与前缀树脏键 | `["M02", "J02", "W01", "W02"]` | `Z03-code` (`z03-rag-cache-cascade-v1`)<br>`ivf_residual.py` (✏️), `rerank_batch.py` (✏️), `doc_prefix_key.py` (✏️), `rag_harness.py` (🔒) | ① `ivf_residual.py` 建库编码了粗质心残差，查询构造 ADC 距离表时却直接用原始查询而非 `query - centroid` 导致召回崩盘；② `rerank_batch.py` 对不同长度候选文档补零攒批打分时未屏蔽补齐位；③ `doc_prefix_key.py` 构造前缀缓存键时只哈希了用户问题漏拼入检索出的文档版本号，旧文档更新后仍返回过期缓存！修复后 `Recall@5 >= 0.9` 且版本更新立即失效旧前缀 |
| **Z04** 故障排查：重试风暴击穿准入、功耗超限降频死锁与弹性分片越界 | `["S03", "Q04", "Y01", "Y02"]` | `Z04-code` (`z04-overload-cascade-v1`)<br>`retry_guard.py` (✏️), `power_governor.py` (✏️), `shard_remap.py` (✏️), `cluster_sim.py` (🔒) | ① `retry_guard.py` 对已超时请求无限无退避立即重发，把集群入队负载放大 4 倍触发雪崩；② `power_governor.py` 在机柜功率超限时把所有实例频率降到 `0` 而非最低运行档位导致队列永久停摆；③ `shard_remap.py` 在缩容重分片遇到不能整除尾数时丢弃了末尾余数参数。修复后压测轨迹 SLO Goodput 恢复 `>= 85%` 且参数守恒零丢失 |

- **新增术语（8 项）**：`unnormalized-hadamard-gain`、`premature-buffer-reuse`、`query-residual-mismatch`、`stale-context-cache-key`、`unbounded-retry-storm`、`circuit-breaker-budget`、`remainder-shard-truncation`、`cascade-amplification-factor`。

---

### 8.2 Workbench 4.0 六大平台工程升级与门禁并发优化

1. **交互式依赖路径高亮与“可立即学习”拓扑导航（`src/prereq-paths.ts` + 升级 `src/components/PrereqGraph.tsx`）**：
   - 支持点击或勾选“聚焦当前单元依赖链 / Trace Active Dependency Chain”：高亮当前选中单元的全部传递前置祖先（Upstream Ancestors）与后续解锁单元（Downstream Dependents），其余无关节点柔和降暗；
   - 自动计算并标记 **“前置已就绪 / Ready Next”** 徽章（所有直接前置已完成但本单元尚未完成的推荐学习点），并支持按 10 条专项学习路径一键筛选子图。
2. **无提示限时实战自测与错因归因系统（`src/drill.ts` + `src/components/DrillView.tsx`）**：
   - 在 `.ail-main-tabs` **末尾第 5 位（索引 `4`，保持索引 `0..3` 完全不变！）** 新增主标签页 **`实战自测 / Timed Drill`**；
   - 支持按专项路径或能力域抽取 `5 / 10 / 15` 道定量估算、概念辨析与线上根因诊断题（固定种子可复现或随机抽题），闭卷限时作答后自动生成 **错因分类诊断（量纲与单位换算错误 / 二进制与十进制倍率偏差 / 边界与零值遗漏 / 分布式并发语义混淆）**，记录保存在 `kv` 表 `'drillSessions'`（支持归档导入导出），并可一键跳转薄弱前置单元。
3. **全课程实测基准对照墙（`src/benchmark-wall.ts` + 升级 `src/components/RecordsView.tsx`）**：
   - 在学习档案页聚合学习者在 `A00`～`Z04` 所有已完成容器运行中产出的真实 `metric` 与 `roofline_point` 记录，支持按阶段、数据来源徽章与关键词检索排序，展示实测数值、单位、代码 SHA-256 与运行时间，支持一键导出 CSV / Markdown 基准表。
4. **代码编辑器微步骤函数快速定位与行注释快捷键（升级 `src/components/CodeEditor.tsx`）**：
   - 自动提取当前源码中的 `def <name>(` 函数行号，在编辑器顶部工具栏渲染紧凑的函数跳转胶囊（点击自动滚动并定位光标至对应微步骤函数），高亮行号栏中的当前光标行，并新增 `Ctrl+/`（`Cmd+/`）单行与选区多行 `# ` 注释切换（严格避开 `readOnly` 与中文输入法 `isComposing` 状态）。
5. **AI 导师双语上下文对齐与多文件契约感知（升级 `src/tutor-context.ts` + `src/index.ts` + `src/client-api.ts` + `MentorDrawer.tsx`）**：
   - 将当前界面 `locale`（可选默认 `'zh'`，保持旧签名兼容）传入 `askInfraTutor`，按界面语言选取 `lesson.summary[locale]`；在多文件工程中自动附带只读调用驱动文件名与公开函数签名，以及学习者草稿相对 `starter` 的受限行级变更摘要（绝不附带 `reference` 答案代码！），大幅提升三模块级联故障题的启发准确度。
6. **二十二维能力图谱、20 题分层自测、10 条岗位路径与门禁有界并发加速**：
   - `src/diagnostics.ts`：加入 `T, U, V, W, Y` 五个新能力域并将 `H + M + S + Z`（共 16 套故障工程）统一归入 `线上故障排查`，构成覆盖全部 **106 单元** 的 **22 维实证能力雷达**；起点自测扩至 **20 题**（完整兼容已保存的 `8`、`12`、`16` 题旧版记录）；`src/tracks.ts` 扩至 **10 条专项学习路径**；
   - **容器验收门禁有界并发优化（`tests/runner-real.ts` + `tests/desktop-022-rc5.mjs`）**：对不依赖墙钟加速比判定的纯 `scalar-cpu` 练习采用 `concurrency = 3` 有界工作池并行执行（各自拥有独立 `runId` 与临时目录），而对 `multicore-cpu`、`distributed-gloo` 以及涉及耗时比判定的练习（如 `A02`、`A04`、`A05`、`A06`、`H04`、`J04`、`L04`）严格保持单任务独占串行（`concurrency = 1`），显著缩短 102 道容器题全量验收墙钟时间。

---

## 九、最终验收门禁清单（仅在全部 6 个阶段开发完毕后一次性执行）

全部编码完成后，一次性同步既有测试中的定量常量，并完整跑通 `node scripts/check.mjs --full` 十项门禁：

| 门禁编号 | 验收脚本 / 门禁项 | `v4.0.0` 通过标准 |
| --- | --- | --- |
| **G1** | `scripts/build.mjs` + 行为与平台单测 | 严格 TypeScript 零错误，`esbuild` 产出 `lib/index.js` 与 `lib/client.js`，覆盖 `scratchpad`、`drill`、`prereq-paths`、`benchmark-wall`、27 个模拟器模型及双语导师上下文 |
| **G2** | `tests/curriculum-quality.test.ts` | **106 单元、213 道练习、94 道非 A 代码题、194 个微步骤签名与双语脚手架注释头、16 套多文件工程（含 4 套四文件工程）、202 个术语且中英类比 202 项零重复、反模板与去 AI 化正则零命中** |
| **G3** | `npm pack` + `tests/pack-audit.mjs` | 打包条目全部符合白名单（含 `oracle_t..z.py` 与 `stage_t..z.py`），零绝对开发路径，客户端外部依赖仅限 React 三模块，零 `innerHTML`/`eval`/`new Function` |
| **G4** | `tests/install-check.mjs` | 官方 `0.2.1-rc.2` 与 `0.2.1-rc.5` 空缓存离线安装，重复挂载/卸载 Host 与 Client 零泄漏，106 课可读、卸载后返回 `404` |
| **G5** | `tests/runner-real.ts` | 真实 Docker 镜像下 **102/102 `reference=passed`**、**102/102 原样 `starter=failed`**，含全部四进程 Gloo 新增题（`V02`、`V04`、`Y02`、`Z02`）及四文件只读保护校验 |
| **G6** | `tests/runner-distributed-adversarial.ts` | PID 上限、单 rank 漏调超时定位、并发输出预算与运行中途热卸载容器清理全部通过 |
| **G7** | `tests/upgrade-chain.mjs` | `0.1.0` → … → `3.0.0`（`9c0e5f3`）→ `4.0.0` **共 16 代同库逐代打开与归档幂等重放**，`8/12/16` 题旧自测、草稿、笔记、扫描、书签、方案及新增 `drillSessions` 无损保留 |
| **G8** | `tests/ui-browser-real.mjs` | 真实 Edge 在 `1×/2×` DPR × `light/dark` × `zh/en` 八种组合下核验 **全部 27 个模拟器（216 次图形断言）**、22 维雷达、20 题自测、路径追踪拓扑图、第 5 标签页 `DrillView` 与基准墙，横向溢出 `0`、中英混排泄漏 `0`、控制台错误 `0` |
| **G9** | `tests/coexistence-rc5.mjs` | 官方 `0.2.1-rc.5` 七离线包共存挂载、路由与浏览器渲染无冲突 |
| **G10** | `tests/desktop-022-rc5.mjs` + 收尾检查 | 隔离 profile 下官方 **Desktop `0.2.2-rc.5`** 离线安装 `4.0.0`，侧栏逐一打开并完成 **106/106 单元判题（含 102 道容器参考解）**，`docker ps -a --filter "name=ai-infra-lab-"` 残留容器为 `0`，`git diff --check` 零告警 |
