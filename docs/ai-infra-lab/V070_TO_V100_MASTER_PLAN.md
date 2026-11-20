# AI Infra Lab：从 `v0.7.0` 到 `v1.0.0` 连续开发主规划（Full-Stack AI Systems & War-Room Master Plan）

> [!IMPORTANT]
> **当前起点**：工作树 `.worktrees/ai-infra-lab`（分支 `codex/ai-infra-lab-v0.1`，基线提交 `47dd1c6`，包版本 `dsh-plugin-ai-infra-lab@0.6.1`，课程/归档版本 `0.6.0`，已通过 9 道全量自动化门禁与官方 Desktop `0.2.2-rc.5` 原生窗口验收）。
> **总体目标**：按 **`v0.7.0` → `v0.8.0` → `v0.9.0` → `v1.0.0` 四个连续大版本**推进，将 AI Infra Lab 扩建为涵盖 **38 个双语单元、34 道容器实训/多文件排障工程、10 个单源架构模拟器、受控参数扫描实验组（Sweeps）、线上故障排障战情室（Incident War-Room）、代码离线自动补全、全局检索面板与八维实证能力诊断** 的 `1.0.0` 正式版实验室。

---

## 0. 全局不变量与升级红线（四个版本全程严守）

1. **宿主兼容与依赖边界**：
   - 保持 `package.json` 中 `engines.dsh` 与 DSH 服务 peers 为 `">=0.2.1-rc.2 <0.3.0-0 || 0.2.2-rc.5"`，`@deepseek-ai/cordis` 为 `"4.0.5 || 4.1.0"`，`@deepseek-ai/schemastery` 为 `"3.18.5 || 3.19.0"`。
   - 浏览器包运行时外部 `require` 严格仅限 `react`、`react/jsx-runtime`、`react-dom`；严禁 `dangerouslySetInnerHTML`、`.innerHTML =`、`eval` 或 `new Function`。
   - 全部新增讲义、提示、诊断、故障工单、UI 文案均须提供完整中英双语 `{ zh, en }`；全部新增讲义必须满足 `tests/curriculum-quality.test.ts` 的五段式结构、图表/ASCII 图解、字数下限与提示去重标准。
2. **SQLite 存储与归档向后兼容（关键代码契约）**：
   - `store.ts` **保持 `PRAGMA application_id = 1229734210` 与 `PRAGMA user_version = 1` 不变**，确保旧版与新版可平滑读写，不触发 `version > 1` 拒绝错误；新增结构统一使用 `CREATE TABLE IF NOT EXISTS sweeps(...)` 或既有 `kv` / `drafts` 键空间（如多文件草稿键 `"file:" + exerciseId + ":" + fileName`）。
   - `catalog.ts` 的 `counts` 随版本精确演进：`{ '0.1.0': 8, '0.2.0': 13, '0.3.0': 17, '0.4.0': 22, '0.5.0': 26, '0.6.0': 26, '0.7.0': 30, '0.8.0': 34, '0.9.0': 38, '1.0.0': 38 }`。
   - `archive.ts` 的 `released(v, lesson, ceiling)` **必须由原有的 `'ABCDE'.indexOf(...)` 升级为显式阶段最低版本映射表**：`{ A: '0.1.0', B: '0.2.0', C: '0.3.0', D: '0.4.0', E: '0.5.0', X: '0.5.0', F: '0.7.0', G: '0.8.0', H: '0.9.0' }`，防止新增阶段 `F/G/H` 在 `indexOf` 中返回 `-1` 破坏归档时间线校验。
3. **单机纯 CPU Docker 100% 确定性可测**：
   - 本机无 NVIDIA GPU，继续复用现有锁定镜像 `dsh-ai-infra-lab-cpu:0.1`（Python 3.12 + NumPy 2.2.6 + PyTorch 2.7.1+cpu，内置 `torch.fx`、`torch.profiler` 与 `torch.distributed` Gloo），**不修改 Dockerfile 也不重新联网拉取外部 wheel**。
   - 工作区仅限 `.worktrees/ai-infra-lab`，不触碰主仓库根目录未提交修改，不改动用户实际 `DSH_HOME`，不推送远端或发布 npm。

---

## 阶段一：`v0.7.0` —— 阶段 F（AI 编译器、图融合、内存池规划与剖析器）+ 受控参数扫描实验组（Sweeps）

### 1.1 平台新特性：有界参数扫描实验组（`ExperimentSweeps`）
- **设计目标**：让学习者在单次运行与双运行对照之上，掌握系统工程的核心方法——**固定随机种子与环境，只扫描一个自变量（Parameter Sweep），观察吞吐/流量/延迟拐点并总结规律**。
- **后端实现（`src/sweeps.ts`、`src/store.ts`、`src/engine.ts`、`src/index.ts`）**：
  - 在 `Store` 初始化中执行 `CREATE TABLE IF NOT EXISTS sweeps(id TEXT PRIMARY KEY, exercise TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL)`。
  - 支持在具有可调数值参数的容器代码练习（服务端白名单定义每个练习允许扫描的参数名与取值域，如 `stride: [1, 4, 16, 32]`、`tile_size: [4, 8, 16]`、`world_size: [2, 3, 4]`、`seq_len: [16, 48, 96]`、`batch_size: [1, 4, 16, 32]`，单组最多 `4` 个点、总时间预算 `<= 120s`）发起扫描：
    1. 强制学习者先填写非空的 `hypothesis`（实验假设）；
    2. 锁定同一份代码快照（`codeHash`）、固定 `seed` 与当前镜像摘要 `resolvedImageId`，串行执行各参数点 `RunRecord`（支持中途 `cancelSweep(sweepId)` 立即中止当前及后续点，插件 `close()` 时同步中止所有活跃扫描）；
    3. 全部点完成后，学习者提交 `conclusion` 与 `limitations`（CAS 校验 `revision`），写入 `'sweep'` 类型的学习证据。
  - 新增 RPC 方法：`sweeps(exerciseId)`、`startSweep(exerciseId, code, paramName, values, hypothesis)`、`cancelSweep(sweepId)`、`concludeSweep(sweepId, revision, conclusion, limitations)`，并纳入 `archive.ts` 可选字段 `sweeps` 导出/幂等导入。
- **前端实现（`src/components/SweepPanel.tsx`）**：
  - 在支持参数扫描的代码练习页签下提供“参数扫描实验组（Parameter Sweep）”面板：选择扫描轴、填写假设、实时进度条、自动生成 SVG 折线/柱状参数响应图（横轴为扫描参数值，纵轴可切换本次产出的任意数值 `metric`），以及结论归档表单。

### 1.2 单源模拟器：`src/sim-stage-f.ts` + `src/components/GraphFusionExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'F'`，`SimulatorWidgetKind` 新增 `'graph-fusion'`。
- **计算图融合与静态内存池模拟器（`sim-stage-f.ts`）**：
  - 建模典型 Transformer 前馈/归一化子图（如 `RMSNorm -> Q/K/V Projections -> Bias -> SiLU -> Mul -> Residual Add`）：
    - 模式 1 `eager`：每个算子独立启动一次 Kernel，中间张量全量落盘读写 HBM，按动态分配器即时申请内存；
    - 模式 2 `vertical_fusion`：合并连续逐元素算子链（`Bias + SiLU + Mul + Residual` 融合为单次读写 Kernel），统计消除的 HBM 往返字节与发射气泡（Launch Bubble $\mu s$）；
    - 模式 3 `horizontal_qkv_fusion`：将同输入的 `W_q, W_k, W_v` 合并为单次大矩阵乘 `W_qkv`，提升算术强度并减少启动次数；
    - 模式 4 `arena_reuse`：对所有中间张量执行活跃区间 `[birthStep, deathStep]` 分析，采用 First-Fit / Best-Fit 静态偏移规划（Memory Offset Planning），输出不重叠二维矩形条块布局（时间轴 × 地址偏移轴）及峰值 Arena 字节节省率。
- **`GraphFusionExplorer.tsx`**：上半部分渲染算子融合簇 DAG 图与 HBM 读写流量/启动开销对比卡；下半部分渲染二维静态内存池（Memory Arena）时空矩形排布图，悬停显示每个张量的起止步与地址区间 `[offset, offset + size)`。

### 1.3 阶段 F 双语课程与容器评测规格（`F01–F04`，累计 30 单元 / 26 容器题）
新增 `runtime/infra_sim/stage_f.py` 与 `runtime/oracle_f.py`：

| 单元 | 前置 | 练习清单 | 核心工程内容与容器验证标准 |
| --- | --- | --- | --- |
| **F01** 计算图捕获与调度气泡 | `["A04", "C01"]` | `F01-estimate` (`estimate`, `time`)<br>`F01-code` (`code`, `cpu_measured`, `f01-fx-capture-v1`) | 为什么 20 个 `1 µs` 的碎算子串联会被 `8 µs/次` 的发射开销拖慢近 9 倍；使用 `torch.fx.symbolic_trace` 遍历 `GraphModule`：微步骤 ① `count_op_categories(gm)`、② `estimate_graph_io_bytes(gm, example_input)`（利用 `ShapeProp` 或前向钩子统计每节点读写字节与总启动次数） |
| **F02** 算子垂直与水平融合 | `["B05", "F01"]` | `F02-sim` (`simulator`, `graph-fusion`)<br>`F02-code` (`code`, `cpu_measured`, `f02-fx-fusion-v1`, `requiresPrediction: true`) | 手写 `torch.fx` 图重写优化 Pass：微步骤 ① `fuse_linear_bias_relu`（匹配子图并原地替换为单节点融合算子，调用 `graph.lint()` 与 `recompile()`）、② `pack_qkv_projections(x, wq, wk, wv)`（水平拼接权重一次 `matmul` 再 `split`），Oracle 验证数值误差 `< 1e-6`、图节点数严格减少且统计流量下降 |
| **F03** 张量生命周期与静态内存池 | `["E02", "F02"]` | `F03-estimate` (`estimate`, `bytes`)<br>`F03-code` (`code`, `simulated`, `f03-memory-planner-v1`) | 编译器静态显存规划算法：微步骤 ① `compute_liveness(ops)` 计算每个中间张量的 `[first_step, last_step]`、② `plan_arena_offsets(tensors, alignment=64)` 实现 64B 对齐的区间复用偏移分配器；Oracle 严测：**任意时间步同时存活的两个张量字节区间绝不重叠**，且总峰值 Arena 严格小于无复用累加和！ |
| **F04** 算子剖析（Profiler Trace）与瓶颈归因 | `["A07", "D03", "F01"]` | `F04-quiz` (`quiz`)<br>`F04-code` (`code`, `simulated`, `f04-trace-attribution-v1`) | 解析结构化 Chrome/PyTorch Trace 事件流（包含 `cpu_op`、`kernel`、`memcpy`、`nccl_gloo` 时间段）：微步骤 ① `timeline_breakdown(events)` 计算有效计算、暴露通信、空闲发射气泡与内存搬运占比（正确处理重叠区间合并！）、② `diagnose_dominant_bottleneck(summary, ridge_ai)` 自动归因瓶颈类别并给出首要优化动作 |

- **术语表新增**：`Kernel Launch Overhead`、`Operator Fusion`、`torch.fx`、`Liveness Analysis`、`Memory Arena`、`Exposed Communication`。

---

## 阶段二：`v0.8.0` —— 阶段 G（现代前沿架构系统：MLA 压缩、MoE 专家并行、Ring Attention 与容错检查点）

### 2.1 单源模拟器：`src/sim-stage-g.ts` + `src/components/MoeRoutingExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'G'`，`SimulatorWidgetKind` 新增 `'moe-routing'`。
- **MoE 路由偏斜、Capacity 丢包与 KV 架构对比模拟器（`sim-stage-g.ts`）**：
  - 对比四种注意力缓存架构（`MHA`、`GQA-8`、`MQA`、`MLA` 低秩潜在向量 $d_c + d_R$）在不同上下文长度下的每 token KV 字节数与最大可承载并发倍增效应；
  - 模拟 `E` 个专家分布于 `EP` 张卡上、Top-$K$ 路由在不同偏斜度（均匀 vs 轻度热点 vs 极端热点 Zipf 分布）与 `capacityFactor`（`1.0 / 1.25 / 1.5 / 2.0`）下的各专家实际负载、被截断丢弃（Dropped Tokens）比例、有效算力浪费（Padding Waste）及跨卡 `All-to-All` 通信字节矩阵。
- **`MoeRoutingExplorer.tsx`**：提供直观的专家负载热力柱状图（带 Capacity 截断红线）、跨卡 All-to-All 流量矩阵与 MHA/GQA/MLA 显存对比条。

### 2.2 阶段 G 双语课程与容器评测规格（`G01–G04`，累计 34 单元 / 30 容器题）
新增 `runtime/infra_sim/stage_g.py` 与 `runtime/oracle_g.py`（其中 `G02` 与 `G03` 均在真实 `distributed-gloo` 4 进程沙箱中运行！）：

| 单元 | 前置 | 练习清单 | 核心工程内容与容器验证标准 |
| --- | --- | --- | --- |
| **G01** GQA 与 MLA（多头潜在注意力）显存革命 | `["E01", "F02"]` | `G01-estimate` (`estimate`, `bytes`)<br>`G01-code` (`code`, `cpu_measured`, `g01-mla-absorption-v1`, `requiresPrediction: true`) | 算清为什么 DeepSeek 式 MLA 只缓存低秩压缩向量 $c_t^{KV} \in \mathbb{R}^{d_c}$ 却不在推理时乘回 $W_{UK}, W_{UV}$ 还原大 K/V（**矩阵吸收 Matrix Absorption**）：微步骤 ① `mla_naive_decode_step`（显式解压）、② `mla_absorbed_decode_step`（将 $W_{UK}$ 吸收进查询投影、$W_{UV}$ 吸收进输出投影，直接对压缩缓存做点积与加权），Oracle 验证两者输出 `torch.allclose`（`< 1e-5`）且缓存张量字节缩减 `>= 4x`！ |
| **G02** 混合专家（MoE）路由与跨卡 All-to-All | `["D02", "G01"]` | `G02-sim` (`simulator`, `moe-routing`)<br>`G02-code` (`code`, `cpu_measured`, `distributed-gloo`, `g02-moe-ep-v1`) | 剖析稀疏激活账本（总参大、单步 FLOPs 小）与跨卡专家并行（EP）的两阶段变长通信：在 **4 进程 Gloo** 中实现微步骤 ① `topk_capacity_dispatch`（按 `capacity` 截断超载专家并记录路由权重与丢弃掩码）、② `ep_all_to_all_exchange`（先同步 `[4, 4]` token 计数矩阵，再用非阻塞 `isend/irecv` 交换变长 token 分片，经本地专家 MLP 计算后逆向归位加权合并），验证与单进程全专家参考解数值完全一致！ |
| **G03** 超长上下文与因果 Ring Attention | `["C04", "D02", "G01"]` | `G03-estimate` (`estimate`, `scalar`)<br>`G03-code` (`code`, `cpu_measured`, `distributed-gloo`, `g03-ring-attention-v1`) | 单序列切分到 4 个 rank 时，如何不汇总完整 K/V 完成全局因果 Attention？在 **4 进程 Gloo** 中结合 `C04` 的 Online Softmax `(m, l, o)` 状态：每轮边算当前持有的 K/V 分块（严格遵守全局位置 `q_idx >= kv_idx` 因果掩码！），边将 K/V 块沿环传给下一跳（共 4 轮）；同时实现微步骤 `striped_ vs_contiguous_load_ratio` 定量计算为什么朴素按顺序切分导致首尾卡算力负载相差数倍，而交错/对称切分实现完美均衡！ |
| **G04** 集群容错、慢节点检测与分片检查点 | `["D04", "F04"]` | `G04-estimate` (`estimate`, `scalar`)<br>`G04-code` (`code`, `cpu_measured`, `g04-checkpoint-goodput-v1`) | 算清千卡集群 `MTBF`（平均无故障间隔）、检查点保存耗时与有效算力比（Goodput）的最优保存周期公式；代码题实现带分片元数据清单与 SHA-256 完整性校验的分布式状态序列化/损坏检测恢复器，以及从各 rank 耗时矩阵中揪出计算慢节点（Compute Straggler）与链路慢节点（Comm Straggler）的定位算法 |

- **术语表新增**：`GQA (Grouped-Query Attention)`、`MLA (Multi-Head Latent Attention)`、`Matrix Absorption`、`MoE (Mixture of Experts)`、`Expert Parallelism`、`Capacity Factor`、`Ring Attention`、`Goodput`。

---

## 阶段三：`v0.9.0` —— 阶段 H：线上故障排障战情室与多文件沙箱工程（Incident War-Room & Multi-File Projects）

### 3.1 平台新特性：多文件沙箱工程与故障排障战情室（`IncidentWarRoom`）
- **类型与存储扩展（`src/types.ts`、`src/engine.ts`、`src/runner.ts`）**：
  - 扩展 `Lesson.stage` 支持 `'H'`。
  - 在 `Exercise` 新增两个向后兼容可选字段：
    1. `projectFiles?: { name: string; editable: boolean; starter: string; reference: string }[]`：文件命名严格限制匹配 `^[a-z][a-z0-9_]{0,28}\.py$`（不允许 `/`、`\`、`..` 或覆盖 `controller.py` / `student.py`）。单文件旧题完全不受影响；多文件工程题将各可编辑文件以 JSON 映射（或分文件键）保存在草稿与 `RunRecord.code` 中（保持 `codeHash` SHA-256 确定性），`Runner` 执行前在 `/work/project/` 下写入只读文件（可编辑文件取用户提交内容，不可编辑的只读基础设施文件取服务端 `catalog` 权威内容，防止篡改测试桩！），`controller.py` 将其拷贝至 `/tmp` 只读沙箱供 `65534` 子进程导入联调。
    2. `incident?: { severity: 'P0' | 'P1'; symptoms: BilingualText; telemetry: { label: BilingualText; value: string; bad?: boolean }[]; rootCauseQuiz: QuizSpec }`：线上事故简报卡。
  - **两阶段排障流**：在排障题中，学习者先阅读告警现象、监控遥测与多文件源码，通过“第 1 步：定位根因（Root-Cause Diagnosis）”单选检定（记录排障诊断证据），再动手修改一个或多个可编辑 `.py` 文件运行容器回归，验证所有故障症状消除且性能/数值达标！
- **前端组件（`src/components/IncidentWarRoom.tsx` & `src/components/MultiFileEditor.tsx`）**：
  - 故障告警横幅（P0/P1 徽章、异常遥测指标高亮卡、根因假设检定器）；
  - 多文件标签栏编辑器（清晰区分 `✏️ 可修改模块` 与 `🔒 只读调用方/契约模块`，支持单文件恢复初始缺陷代码）。

### 3.2 阶段 H 四大线上事故排障工程规格（`H01–H04`，累计 38 单元 / 34 容器题）
新增 `runtime/infra_sim/stage_h.py` 与 `runtime/oracle_h.py`：

| 单元 | 前置 | 事故代号与多文件结构 | 埋入的真实工程 Bug 与排障验收门禁 |
| --- | --- | --- | --- |
| **H01** 训练第 3 步 `NaN` 爆炸与权重污染事故 | `["C03", "C04"]` | `H01-code` (`h01-nan-incident-v1`)<br>文件：`attention.py` (✏️), `amp_step.py` (✏️), `model_harness.py` (🔒) | **症状**：开启 FP16 混合精度后第 3 步 loss 变 `NaN`，且后续即使缩小 lr 权重也永久损坏。<br>**双根因**：① `attention.py` 对因果掩码填了 `-1e9` 转 `float16` 直接溢出为 `-inf` 且某全掩码边角行未减安全最大值产生 `NaN`；② `amp_step.py` 在检测到梯度含 `Inf/NaN` 缩小 `scale` 时，漏写了 `return` 跳过分支，仍把 `NaN` 梯度加进了 FP32 主权重！<br>**验收**：修复两文件后连续 8 步训练 loss 稳定单调下降且无非有限值 |
| **H02** 四卡分布式训练偶发死锁与梯度静默失步 | `["D03", "D04", "G02"]` | `H02-code` (`distributed-gloo`, `h02-deadlock-incident-v1`)<br>文件：`ddp_sync.py` (✏️), `sharded_eval.py` (✏️), `cluster_driver.py` (🔒) | **症状**：验证集样本数不能被 4 整除时训练卡死 25 秒超时；能整除时训练不卡死但 4 张卡算出的模型权重数步后分道扬镳。<br>**双根因**：① `sharded_eval.py` 当某 rank 本地分片为空时提前 `return` 跳过了全局指标 `dist.all_reduce` 引发死锁；② `ddp_sync.py` 用无序集合/按本地激活大小动态排序打包梯度桶，导致不同 rank 在同一 `all_reduce` 中把不同层的梯度混加在一起！<br>**验收**：真实 4 进程 Gloo 在非整除样本下零死锁跑通，且 4 个 rank 权重逐元素严格相等 |
| **H03** 推理服务 P99 首字延迟飙升 15 倍与 KV 页泄漏 | `["E02", "G01"]` | `H03-code` (`h03-serving-incident-v1`)<br>文件：`paged_cache.py` (✏️), `chunked_scheduler.py` (✏️), `workload_trace.py` (🔒) | **症状**：线上混入少量 2048-token 长文档请求后，同机短对话TPOT/TTFT 飙升 15 倍（队头阻塞），运行半小时后空闲状态可用 KV 页归零报 OOM。<br>**双根因**：① `chunked_scheduler.py` 把超长 Prefill 一次性塞满单拍预算，未按 `max_prefill_chunk` 切片与活跃 Decode 请求交错执行（Chunked Prefill）；② `paged_cache.py` 在请求超时取消（`abort_request`）路径中只删除了请求表项，漏了对前缀共享块执行引用计数递减与归还空闲池！<br>**验收**：压测轨迹跑完后 `free_pages == total_pages` 零泄漏，且短请求 P95 延迟降低 `>= 4x` |
| **H04** 算子吞吐跌至理论带宽 5% 的隐式拷贝惨案 | `["A05", "F02", "F03"]` | `H04-code` (`cpu_measured`, `h04-perf-incident-v1`)<br>文件：`kv_assembler.py` (✏️), `rope_layout.py` (✏️), `bench_harness.py` (🔒) | **症状**：一段看似简洁的张量拼接与旋转位置编码预处理占用了整个推理步 80% 的 CPU/内存时间。<br>**双根因**：① `kv_assembler.py` 在每步解码循环内调用 `torch.cat([history, new_tok], dim=1)` 触发 $O(S^2)$ 反复全量内存拷贝（应改为写入预分配缓冲切片）；② `rope_layout.py` 在非连续转置视图上反复构造临时切片拷贝而非向量化原地/广播操作。<br>**验收**：输出数值与慢速基准完全一致（`< 1e-6`），分配字节数呈线性 $O(S)$ 且实测中位数耗时提速 `>= 3x` |

---

## 阶段四：`v1.0.0` —— 全栈能力诊断雷达、全局命令检索、离线自动补全与 `1.0` 正式版封版

### 4.1 四大产品级收官体验（无新后端外部依赖，纯本地高性能实现）
1. **起点自测与八维实证能力图谱（`src/diagnostics.ts` + `src/components/MasteryRadar.tsx`）**：
   - **可选入门快速诊断**：提供 8 道涵盖阶段 A–G 核心概念的轻量诊断题，完成后为用户高亮推荐起始单元（遵循“只推荐起点、绝不伪造已掌握证据”原则）。
   - **八维能力 SVG 雷达与掌握度分级**：将 38 个单元映射至八大能力域（`数值与硬件基础`、`加速器访存`、`训练显存账本`、`编译与图优化`、`分布式通信`、`前沿模型系统`、`推理服务调度`、`线上故障排障`），在记录与总览页严格分三层着色统计：**未完成** / **辅助通过（曾查看 `code` 或 `answer` 提示）** / **独立实证掌握（`help` 最高不超过 `formula`/`steps` 且一次程序判定 `passed`）**。
2. **代码编辑器离线词法自动补全（扩展 `src/components/CodeEditor.tsx` + `src/components/completions.ts`）**：
   - 为 Python 实训编辑器增加零延迟本地词法补全（覆盖 Python 关键字、`numpy`、`torch`、`torch.nn.functional`、`torch.fx`、`torch.distributed` 常用函数以及当前多文件工程中的函数/变量标识符）：输入 `>= 2` 个字符或按 `Ctrl/Cmd + Space` 弹出候选列表，`↑/↓` 切换，`Tab/Enter` 上屏，`Esc` 关闭，严格兼容中文输入法 `compositionstart/compositionend`（IME 组合期间绝不劫持按键！）。
3. **全局快捷键检索面板（`src/components/CommandPalette.tsx`）**：
   - 支持 `Ctrl/Cmd + K`（及顶部搜索按钮）呼出模态检索框，毫秒级本地检索全部 **38 节讲义标题与正文摘要、所有练习 ID、50+ 个中英专业术语、全部 10 个架构模拟器及历史参数扫描实验**，支持键盘上下选择回车直达。
4. **自定义硬件沙盘预设与可复现实验履历导出（`src/hardware-profiles.ts` + Markdown Report）**：
   - 在 Roofline、显存瀑布与容量规划台中支持切换典型硬件代际模型（`Laptop CPU`、`Workstation 24GB`、`Training 80GB HBM`、`Inference 141GB HBM` 及用户自定义算力/带宽档位）；
   - 在 `RecordsView` 新增“导出 Markdown 学习与实验履历报告”按钮，基于真实本地证据与运行哈希生成结构化中英双语 Markdown 报告（明确标注每项成果是独立完成还是辅助完成，以及对应数据来源徽章）。

### 4.2 `v1.0.0` 全链路十重门禁（`node scripts/check.mjs --full`）
在 `0.6.1` 原有 9 道门禁基础上升级为 **10 道全自动硬核门禁**：
1. **严格 TypeScript 编译 + 单元/行为/参数扫描/多文件工程/自动补全/SSR 无 XSS 测试**；
2. **全量 38 节双语课程质量审计**（`curriculum-quality.test.ts`：五段式、图解/表格、字数、提示去重、术语全覆盖）；
3. **`npm pack --ignore-scripts` 打包与零泄漏路径/依赖审计**；
4. **`0.2.1-rc.2` 与 `0.2.1-rc.5` 双旧宿主空缓存离线安装与重复启停（38 单元挂载可读、卸载 404）**；
5. **真实 Docker 容器全量 34 道代码与多文件排障工程回归**（全部 `reference=passed`、全部原样 `starter=failed`，且多文件只读契约文件不可被学生代码篡改）；
6. **Gloo 分布式专项对抗与 Sweep 中途取消/卸载回收门禁**（含 `G02` 变长 MoE、`G03` Ring Attention、`H02` 死锁排障及 Sweep 运行途中卸载插件零残留容器）；
7. **十一代同库无损升级链与归档幂等重放门禁**（`0.1.0` → `0.2.0` → `0.3.0` → `0.4.0` → `0.5.0` → `0.6.0` → `0.6.1` → `0.7.0` → `0.8.0` → `0.9.0` → `1.0.0` 逐代打开同一 SQLite 核对，含 `sweeps` 与多文件运行记录归档往返）；
8. **真实 Edge 浏览器全视口交互门禁**（覆盖全部 **10 个可视化探索器**、参数扫描面板、多文件排障战情室、`Ctrl+K` 检索面板、代码补全弹层与八维雷达图，在 `1x/2x` DPR × 亮暗主题 × 中英双语下零横向溢出、零控制台报错）；
9. **官方 `0.2.1-rc.5` 七插件离线共存门禁**；
10. **目标官方原生 Desktop `0.2.2-rc.5` 端到端离线安装、侧栏渲染 38 节课与真实容器执行门禁**（`tests/desktop-022-rc5.mjs`）。

---

## 五、 连续推进与提交规范

请严格按顺序分 **4 个独立里程碑提交**，**每完成一个版本必须完整跑通当时的 `node scripts/check.mjs --full` 与 `git diff --cached --check`、确认 `docker ps -a --filter "name=ai-infra-lab-"` 为空后提交 Git commit，不中断地自动进入下一版本**，直至 `v1.0.0` 完成：

1. `feat(ai-infra-lab): deliver v0.7.0 stage F compiler fusion labs, memory planner and experiment sweeps`
2. `feat(ai-infra-lab): deliver v0.8.0 stage G MLA, MoE all-to-all, ring attention and fault tolerance`
3. `feat(ai-infra-lab): deliver v0.9.0 stage H multi-file incident war-room debugging projects`
4. `feat(ai-infra-lab): ship v1.0.0 mastery diagnostics, command palette, editor completions and full gates`

最终在 `docs/ai-infra-lab/V100_RELEASE_VERIFICATION.md` 汇总 `v0.7.0`–`v1.0.0` 四个版本的 tarball 字节数、SHA-256、10 道门禁耗时与实测边界。
