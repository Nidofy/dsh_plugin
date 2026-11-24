# AI Infra Lab `v4.1.0` → `v5.0.0` 连续开发与验收总规划

- **基线版本**：`dsh-plugin-ai-infra-lab@4.0.0`（分支 `codex/ai-infra-lab-v0.1`，提交 `c80ac1f`，工作树 `D:\Documents\FeiyangChen\devApps\dsh_plugin\.worktrees\ai-infra-lab`）
- **规划目标**：在保持 `dsh-ai-infra-lab-cpu:0.1` 容器镜像不变、SQLite `user_version=1` 与 16 代历史数据完全兼容的前提下，突破单字母阶段编号上限，补齐 **6 个生产级前沿 AI Infra 课程阶段（`AA`–`AF`，+24 单元）**，完成 **Workbench 5.0 六项工程升级**，最终封版交付 **`v5.0.0`**。
- **执行纪律**：Phase 1（`v4.1.0`）到 Phase 6（`v5.0.0`）全部编码一次性连续推进。**开发中途禁止运行单测、Docker 判题、Edge 检查或 `npm pack`，禁止引入多余的阶段性校验脚本或中途 `.tgz` SHA-256 核对**；仅在全部编码完成后集中运行一次 `node scripts/check.mjs --full`（门禁 G1–G10）。

---

## 一、`v4.0.0` 现状盘点与架构/教学缺口

`v4.0.0` 已覆盖 106 单元、213 道练习、102 道 Docker 题、16 套多文件排障工程、27 个同源模拟器与 202 条唯一类比术语，但在向下一代规模扩展前存在 6 项工程瓶颈与 6 项核心教学空白。

### 1. 工程与工作台瓶颈

| 编号 | 现状问题与源码定位 | 升级方案（Workbench 5.0） |
| --- | --- | --- |
| E1 | **单字母阶段编号已用尽（A–Z 全满）**：`archive.ts:29`（`lesson[0]`）、`authoring.ts:102`（`id[0]`）、`benchmark-wall.ts:47`（`startsWith(stage)`）、`BenchmarkWall.tsx:19`（`r.exercise[0]`）、`RecordsView.tsx:49,253`（`startsWith(stage)` / `l.id[0]`）均假设阶段码只有 1 位；`archive.ts:97` 将 `drillSessions` 硬编码为 `version==='4.0.0'`。 | 新增共享解析工具 `src/stage-id.ts`（`stageOf(id)` 正则提取前缀 `/^[A-Z]+/`），全仓替换单字符切片与前缀误匹配；将 `archive.ts:97` 改为 `versions.indexOf(version)>=versions.indexOf('4.0.0')`；启用双字母阶段码 **`AA, AB, AC, AD, AE, AF`**（与 `0.1.0`–`4.0.0` 100% 兼容）。 |
| E2 | **雷达图 22 轴已接近拥挤上限**：`MasteryRadar.tsx` 在 `220×220` SVG 中绘制 22 轴，扩到 27 域后标签会发生视觉重叠。 | 升级 `MasteryRadar.tsx` 为双层视图：**8 大工程支柱宏观雷达 SVG**（数值与硬件 / 编译与内核 / 量化与压缩 / 分布式与重叠 / 推理服务与护栏 / 长上下文与多模态媒体 / 检索与强化学习 / 存储容错与成本）+ 可按支柱筛选的 **27 域掌握度矩阵表**（含进度条与一键跳转该域下一未完成单元）。 |
| E3 | **架构推演台缺少现代并行维与成本功耗项**：`blueprint.ts` 当前不支持上下文并行 `cp`、专家并行 `ep`、`fp4` 精度、PD 分离节点配比及机柜功耗（kW）/ 百万 Token 成本估算。 | 在 `blueprint.ts` 中以向后兼容的可选扩展字段（旧版 48 份存档自动补默认值）新增 `cp`、`ep`、`fp4` 精度、`pdPrefillShare` 与 `powerWPerGpu` / `usdPerGpuHour`，输出集群总功耗（kW）与单百万 Token 成本估算，并在 `BlueprintCalculator.tsx` 提供双方案对比导出。 |
| E4 | **多文件工程排障缺少“模块级红绿定位”**：Stage `Z` 已有 4 文件工程，Stage `AF` 将扩至 5 文件工程，当前 `MultiFileEditor.tsx` 切换标签时看不到各 `.py` 模块对应哪些失败 `check` 步骤。 | 解析最新运行的 `run.events` 与各模块可编辑函数签名，在 `MultiFileEditor.tsx` 每个可编辑文件标签上展示步骤通过数与状态圆点（`pass / fail / pending`），并在失败摘要条提供“跳转到首个失败模块与函数”按钮。 |
| E5 | **超百节课程缺少结构化学习节奏与周计划**：130 单元规模下，学员缺少与岗位路径和遗忘曲线联动的短期冲刺队列。 | 新增 `src/study-plan.ts` 并在 `RecordsView.tsx` 接入 **周学习冲刺与就绪度面板**：按当前 `activeTrack`、先修拓扑序、间隔复习队列与薄弱支柱生成“下一批 5 个优先任务”，支持保存每周目标学时（存入 SQLite `kv` 键 `'studyPlan'`，纳入导出/导入归档与 `learningReport()`）。 |
| E6 | **126 道 Docker 题门禁吞吐**：`v4.0.0` 用 `concurrency=3` 将 G1–G10 压到 20 分 43 秒，新增 24 道 Docker 题需保持总耗时稳定在 25 分钟以内。 | 在 `grading-batches.ts` 与 `engine.ts` 中对无时序敏感断言的纯单核 `scalar-cpu` 题将有界并发上限提升至 `Math.min(4, Math.max(2, Math.floor(availableParallelism()/2)))`（本机 16 核即 `4`），所有 `multicore-cpu`、`distributed-gloo` 与耗时比值题维持严格串行（`concurrency = 1`）。 |

### 2. 核心教学空白（2025–2026 生产级 AI Infra 必考领域）

1. **Test-Time Compute 与推理链服务引擎（Stage `AA`）**：长思维链变长预算、Best-of-N / 束搜索写时复制 KV 树、PRM 过程奖励早停剪枝与按难度分配测试时算力。
2. **大规模 RLVR / GRPO 分布式训练系统（Stage `AB`）**：Rollout 与 Actor 共置显存潮汐切换、FSDP→Rollout 分布式权重重装广播、长尾 Rollout 抢占续跑（Partial Rollout）与异步陈旧度/重要性采样治理。
3. **扩散模型与视频生成基础设施（Stage `AC`）**：DiT 3D 时空 Patchify 与 CFG 合批、Ulysses `All-to-All` 序列并行、TeaCache 步间特征复用与 3D VAE 时空分块羽化解码。
4. **高性能训练存储与三级异步检查点（Stage `AD`）**：分片数据湖索引与顺序读放大、跨 Rank 确定性断点续训数据采样、HBM→Pinned RAM→NVMe→对象存储三级检查点与分布式 KV 卸载淘汰。
5. **推理安全隔离、结构化语法约束与护栏流水线（Stage `AE`）**：FSM/语法位掩码约束解码、多租户前缀缓存零泄露与时序侧信道防护、流式安全护栏并行滑窗与抗 DoS 多维配额控制。
6. **五文件全栈生产系统综合工程（Stage `AF`）**：每题 4 个可编辑业务模块 + 1 个只读压测/混沌入口，贯通推理链服务、分布式 RLVR、视频生成服务与多租户安全网关四套端到端系统。

---

## 二、六阶段连续开发路线图（`v4.1.0` → `v5.0.0`）

> 所有新增课程均复用 `src/curriculum/authoring.ts` 的 `defineUnit`，严格满足双语 5 节结构、ASCII 图表/表格、4 级渐进提示、反 AI 腔断言及输入/边界/思路注释脚手架。每个非 Stage `AF` 单元含 **2 个微步骤函数**，每个 Stage `AF` 单元含 **4 个可编辑 `.py` 模块（每模块 1 个微步骤函数，共 4 个微步骤）+ 1 个只读入口（共 5 文件）**。

### Phase 1（`v4.1.0` · Stage `AA`）：Test-Time Compute、推理链调度与树搜索服务

- **源码文件**：`src/curriculum/lessons-aa.ts`、`src/sim-stage-aa.ts`、`src/components/ReasoningTreeExplorer.tsx`、`runtime/oracle_aa.py`、`runtime/infra_sim/stage_aa.py`
- **新增 4 个双语单元（累计 110 单元）**：

| 单元 | 主题 | 配套活动 | 容器代码题评测目标（`resourceProfile`） |
| --- | --- | --- | --- |
| `AA01` | 变长思维链与自适应 Think-Budget 截断 | 定量估算（思考步数与 KV 峰值字节） | 实现思考预算账本与强制收尾标记注入，在尾延迟上界内返回完整答案（`scalar-cpu`） |
| `AA02` | Best-of-N 与束搜索写时复制 KV 块树 | 选择题（引用计数与共享前缀释放时机） | 实现带引用计数的 KV Block Tree 分叉（Fork）与分支剪枝回收，校验零泄漏且物理页数精确匹配共享度（`scalar-cpu`） |
| `AA03` | PRM 过程奖励异步打分与分支早停剪枝 | 交互模拟器 `'reasoning-tree'` | 实现步级 PRM 分数更新与低分分支早停，并在 `parameter-sweeps.ts` 接入 `'AA03-code': { beam_width: [2, 4, 8, 16] }` 扫描（`scalar-cpu`） |
| `AA04` | 测试时算力自适应难度路由器 | 定量估算（异构难度混合队列的平均算力节省） | 按问题不确定度与剩余 SLA 预算分配并发分支数与最大思考步数，多核并发回放校验高难题准确率预算与 P99 延迟达标（`multicore-cpu`） |

- **同源模拟器 #28（`'reasoning-tree'`）**：输入并发分支数 `N`、共享前缀比例、平均思考长度、PRM 早停阈值与 Think-Budget，实时绘制 KV 树显存对比（独立缓存 vs. CoW 共享树）、有效产出 Token/s 与单题算力成本；服务端 `simulator-core.ts` 复算两组受控对照并写证据。
- **新增术语**：8 条唯一类比双语术语（累计 210 条）。

---

### Phase 2（`v4.2.0` · Stage `AB`）：大规模 RLVR / GRPO 分布式训练系统

- **源码文件**：`src/curriculum/lessons-ab.ts`、`src/sim-stage-ab.ts`、`src/components/RlRolloutExplorer.tsx`、`runtime/oracle_ab.py`、`runtime/infra_sim/stage_ab.py`
- **新增 4 个双语单元（累计 114 单元）**：

| 单元 | 主题 | 配套活动 | 容器代码题评测目标（`resourceProfile`） |
| --- | --- | --- | --- |
| `AB01` | Actor 与 Rollout 共置显存潮汐切换（Sleep/Wake） | 定量估算（卸载权重/KV 后的可回收显存） | 实现训练态与采样态的显存池释放、冻结参数恢复与峰值水位校验，确保切换前后无碎片溢出（`scalar-cpu`） |
| `AB02` | FSDP 分片权重 Bucket 化广播重装（Weight Refit） | 选择题（同步广播屏障与权重版本一致性） | 真实 **4 进程 `distributed-gloo`**（加入 `fourRankLabs`）：将分散在 4 个 Rank 的优化器更新权重按分桶 `all_gather` 重装到推理视图，校验版本号单调递增、总字节账本与四进程参数比特级一致 |
| `AB03` | 长尾 Rollout 抢占续跑（Partial Rollout）与微批回填 | 交互模拟器 `'rl-rollout'` | 实现超时长尾样本的状态冻结、已完成槽位动态回填与跨步续跑拼接，校验 GPU 气泡率严格低于同步阻塞基线（`scalar-cpu`） |
| `AB04` | 异步 Rollout 队列陈旧度窗口与截断重要性采样 | 定量估算（最大版本差 `max_lag` 下的有效样本率） | 实现策略版本差校验、截断重要性采样比值（Clipped IS）与 KL 漂移熔断，拦截超窗陈旧轨迹（`scalar-cpu`） |

- **同源模拟器 #29（`'rl-rollout'`）**：模拟 Pareto 长尾响应长度下，同步等待、Partial Rollout 抢占续跑与异步陈旧度队列三种模式的 Rollout-Train 甘特图、GPU 有效利用率与策略版本偏移量。
- **新增术语**：8 条唯一类比双语术语（累计 218 条）。

---

### Phase 3（`v4.3.0` · Stage `AC`）：扩散模型与视频生成基础设施（DiT / Ulysses / TeaCache / 3D VAE）

- **源码文件**：`src/curriculum/lessons-ac.ts`、`src/sim-stage-ac.ts`、`src/components/DiffusionPipelineExplorer.tsx`、`runtime/oracle_ac.py`、`runtime/infra_sim/stage_ac.py`
- **新增 4 个双语单元（累计 118 单元）**：

| 单元 | 主题 | 配套活动 | 容器代码题评测目标（`resourceProfile`） |
| --- | --- | --- | --- |
| `AC01` | 3D 时空 Patchify 与 CFG 双分支合批显存账本 | 定量估算（视频帧×高×宽打包后的双向注意力序列长度与 FLOPs） | 实现 `(T, H, W)` 潜空间 3D Patch 切分还原与 CFG 条件/无条件双分支合并推理，校验张量对齐与双分支组合误差（`scalar-cpu`） |
| `AC02` | Ulysses 序列并行（Sequence-to-Head `All-to-All`） | 选择题（Ulysses 与 Ring Attention 通信量对比） | 真实 **4 进程 `distributed-gloo`**（加入 `fourRankLabs`）：通过 `dist.all_to_all` 完成序列维切分到注意力头维切分的双向转置、局部全双向注意力计算与还原，校验与单卡全序列输出误差 `< 1e-5` |
| `AC03` | 去噪步间特征缓存复用（TeaCache）与质量护栏 | 交互模拟器 `'diffusion-pipeline'` | 实现相邻去噪步相对 L1 漂移累计器与条件跳步复用，并在 `parameter-sweeps.ts` 接入 `'AC03-code': { cache_threshold: [0.02, 0.05, 0.1, 0.2] }` 扫描（`scalar-cpu`） |
| `AC04` | 3D VAE 时空分块解码与重叠羽化拼接 | 定量估算（分块解码相对整帧解码的峰值显存压缩比） | 实现带空间/时间重叠区的分块解码与线性羽化权重（Overlap-Add），校验无边界接缝且瞬时缓冲不超限（`scalar-cpu`） |

- **同源模拟器 #30（`'diffusion-pipeline'`）**：输入视频分辨率、帧数、去噪步数、Ulysses 并行度与步间缓存阈值，实时计算序列长度、双向注意力 FLOPs、`All-to-All` 通信占比、峰值显存与单条视频端到端延迟。
- **新增术语**：8 条唯一类比双语术语（累计 226 条）。

---

### Phase 4（`v4.4.0` · Stage `AD`）：高性能训练存储、三级异步检查点与分布式数据湖

- **源码文件**：`src/curriculum/lessons-ad.ts`、`src/sim-stage-ad.ts`、`src/components/StoragePipelineExplorer.tsx`、`runtime/oracle_ad.py`、`runtime/infra_sim/stage_ad.py`
- **新增 4 个双语单元（累计 122 单元）**：

| 单元 | 主题 | 配套活动 | 容器代码题评测目标（`resourceProfile`） |
| --- | --- | --- | --- |
| `AD01` | 分片数据湖（Shard-Indexed Tar）字节偏移索引与顺序读放大 | 定量估算（小文件随机读 vs. 大分片顺序吞吐倍率） | 实现分片边界二分查找与预取窗口合并，校验零越界读取且 I/O 请求合并率达标（`scalar-cpu`） |
| `AD02` | 跨 Rank 确定性断点续训数据采样器 | 选择题（扩缩容后避免样本重复或遗漏的状态设计） | 真实 **4 进程 `distributed-gloo`**（加入 `fourRankLabs`）：基于全局样本偏移与确定性置换，在模拟中段断点恢复后输出无重无漏的跨 Rank 样本流，校验与无中断连续跑完全一致 |
| `AD03` | 三级异步检查点落盘（HBM → Pinned RAM → NVMe → Object） | 交互模拟器 `'storage-pipeline'` | 实现三级落盘阶段时间戳与背压门控（前一次 NVMe 未刷完时阻断下一次 HBM 拷贝），校验零覆盖损坏且训练停顿仅等于拷贝窗口（`scalar-cpu`） |
| `AD04` | 分布式分层 KV Cache 卸载与准入淘汰策略 | 定量估算（NVMe 读回带宽与重算 Prefill 的盈亏交叉长度） | 实现内容哈希块索引、热冷访问频率准入与带宽受限淘汰调度，多线程并发回放校验有效命中率高于盲目全写策略（`multicore-cpu`） |

- **同源模拟器 #31（`'storage-pipeline'`）**：配置模型大小、检查点间隔、PCIe / NVMe / 对象存储带宽与同步 vs. 三级异步落盘模式，展示各层级队列水位、训练停顿占比（Stall %）与故障回退损失时间（RPO）。
- **新增术语**：8 条唯一类比双语术语（累计 234 条）。

---

### Phase 5（`v4.5.0` · Stage `AE`）：推理安全隔离、结构化语法约束与多租户 SLA 防护

- **源码文件**：`src/curriculum/lessons-ae.ts`、`src/sim-stage-ae.ts`、`src/components/GuardrailServingExplorer.tsx`、`runtime/oracle_ae.py`、`runtime/infra_sim/stage_ae.py`
- **新增 4 个双语单元（累计 126 单元）**：

| 单元 | 主题 | 配套活动 | 容器代码题评测目标（`resourceProfile`） |
| --- | --- | --- | --- |
| `AE01` | 有限状态机位掩码预编译与结构化约束解码 | 选择题（语法掩码在采样管线中的位置与词表位图压缩） | 实现 FSM 状态转移位掩码缓存与 Logit `-inf` 屏蔽，校验生成序列 100% 合法 JSON 语法且单步掩码命中预编译表（`scalar-cpu`） |
| `AE02` | 多租户前缀缓存安全隔离与命中时间侧信道防护 | 定量估算（独立租户缓存池与共享池的命中率/内存代价） | 实现带租户盐值的前缀哈希隔离与受控填充延迟抹平，校验跨租户零 KV 块复用且同前缀不同租户无法通过耗时区分（`scalar-cpu`） |
| `AE03` | 流式安全护栏（Guardrail）并行滑窗流水线 | 交互模拟器 `'guardrail-serving'` | 实现生成流与审核滑窗并行缓冲、违规触发即时截断回滚与已放行字节审计，校验零违规外泄且正常请求额外延迟不超过滑窗宽度（`scalar-cpu`） |
| `AE04` | 抗长输出洪泛与缓存驱逐攻击的多维配额限流器 | 定量估算（恶意超长输出对并发 KV 槽位的占用放大倍率） | 实现按 Prefill 算力、Decode 活跃页数与租户令牌桶联合准入与公平降级，校验攻击租户被精确限速而正常租户 SLA 达标（`scalar-cpu`） |

- **同源模拟器 #32（`'guardrail-serving'`）**：对比同步事后审核 vs. 流式滑窗并行护栏 + 语法位掩码开启时，在不同拦截率、滑窗长度与审核模型延迟下的 P99 TTFT、词间抖动与额外算力开销。
- **新增术语**：8 条唯一类比双语术语（累计 242 条）。

---

### Phase 6（`v5.0.0` · Stage `AF` + Workbench 5.0）：五文件全栈系统毕业工程与工作台 5.0

- **源码文件**：`src/curriculum/lessons-af.ts`、`src/sim-stage-af.ts`、`src/components/FullStackCapstoneExplorer.tsx`、`runtime/oracle_af.py`、`runtime/infra_sim/stage_af.py`
- **新增 4 套 5 文件端到端综合排障工程（每题 4 个可编辑 `.py` 模块 + 1 个只读压测驱动，每题 4 个微步骤，累计 130 单元 / 20 套多文件工程）**：

| 单元 | 综合排障场景 | 4 个可编辑模块 + 1 个只读入口 | 评测标准（`resourceProfile`） |
| --- | --- | --- | --- |
| `AF01` | 推理链服务栈全链路事故（预算失控 + KV 树泄漏 + PRM 误剪 + 配额击穿） | `budget_ctrl.py`、`kv_tree.py`、`prm_pruner.py`、`quota_guard.py` + 只读 `capstone_driver.py` | 4 模块联调通过：零 KV 页泄漏、高分推理路径保留、恶意租户隔离且正常请求 P99 达标（`scalar-cpu`） |
| `AF02` | 分布式 RLVR 训练集群全链路事故（权重撕裂 + 长尾阻塞 + IS 溢出 + 断点重样） | `refit_sync.py`、`partial_rollout.py`、`staleness_is.py`、`ckpt_resume.py` + 只读 `rl_cluster_driver.py` | 真实 **4 进程 `distributed-gloo`**（加入 `fourRankLabs`）：四进程权重版本严格同步、Partial Rollout 提升吞吐、IS 截断无 NaN、断点续训样本精确无重漏 |
| `AF03` | 多模态视频生成服务全链路事故（CFG 错位 + 缓存崩坏 + VAE 接缝 + 卸载 Thrashing） | `dit_patch.py`、`step_cache.py`、`vae_tile.py`、`nvme_offload.py` + 只读 `video_service_driver.py` | 4 模块联调通过：CFG 双分支一致、跳步 PSNR 达标、分块解码无边界误差、卸载池命中率与并发吞吐达标（`multicore-cpu`） |
| `AF04` | 高并发多租户安全推理网关综合修复（语法非法 + 跨租户串缓存 + 护栏漏放 + 成本击穿） | `fsm_mask.py`、`tenant_kv.py`、`guard_stream.py`、`finops_router.py` + 只读 `gateway_driver.py` | 4 模块联调通过：100% 合法 JSON、0 跨租户缓存复用、0 违规外泄且单位百万 Token 成本低于预算线（`scalar-cpu`） |

- **同源模拟器 #33（`'fullstack-capstone'`）**：联合调节推理链分支数、护栏滑窗、异步检查点/卸载带宽与多租户配额，实时联动计算端到端 SLA 达成率、集群 Goodput 与单位业务成本。
- **新增术语**：8 条唯一类比双语术语（累计 **250** 条）。
- **同步交付 Workbench 5.0 全部 6 项升级**：
  1. `src/stage-id.ts` 统一阶段前缀解析，彻底消除全仓 `id[0]` / `startsWith(stage)` 单字符假设，并修复 `archive.ts:97` 版本比较；
  2. `MasteryRadar.tsx` 升级为 **8 大支柱宏观雷达 SVG + 27 域掌握度矩阵表**（`H/M/S/Z/AF` 合并为 `线上故障与综合工程` 域）；
  3. `blueprint.ts` + `BlueprintCalculator.tsx` 向后兼容扩展 `cp`、`ep`、`fp4`、`pdPrefillShare` 与集群功耗（kW）/ 百万 Token 成本核算；
  4. `MultiFileEditor.tsx` 接入模块级步骤红绿徽章与“定位首个失败模块”跳转；
  5. `src/study-plan.ts` + `RecordsView.tsx` 接入周学习冲刺与就绪度面板（持久化 `studyPlan` 并纳入归档与 `learningReport()`）；
  6. `diagnostics.ts` 升级至 **27 域**、**24 道起点自测题**（向后兼容 `8 / 12 / 16 / 20 / 24` 题存档），`tracks.ts` 升级至 **12 条岗位路径**，`grading-batches.ts` 对无时序敏感单核题启用最高 `4` 路有界并发。

---

## 三、`v5.0.0` 全量数量不变量与十项集中验收门禁（G1–G10）

编码全部完成后，**仅在最后集中运行一次 `node scripts/check.mjs --full`**，全部不变量与门禁要求如下：

| 指标 / 门禁 | `v4.0.0` 基线 | `v5.0.0` 目标值与验收断言 |
| --- | ---: | --- |
| 双语课程单元 | 106 | **130**（`A–Z` 除 `X` 共 25 阶段 + `X01` + `AA–AF` 6 阶段） |
| 练习总数 | 213 | **261**（含每题 4 级低重叠渐进提示） |
| Docker 容器代码题 | 102 | **126**（非 Stage A 共 **118** 道；参考实现 126/126 `passed`，原样 `starter` 126/126 `failed`） |
| 非 Stage A 可编辑微步骤 `def` | 194 | **250**（`194 + 5×4×2 + 4×4×1`） |
| 真实 4 进程 Gloo 分布式题 | 16 | **20**（新增 `AB02-code`、`AC02-code`、`AD02-code`、`AF02-code` 加入 `fourRankLabs`） |
| 多文件工程 | 16 | **20**（`H/M/S` 12 套 3 文件 + `Z` 4 套 4 文件 + `AF` 4 套 5 文件） |
| 同源交互模拟器 | 27 | **33**（真实 Edge `33 × 8 = 264` 次布局检查，横向溢出与报错均为 0） |
| 唯一类比双语术语 | 202 | **250**（250 条 `analogy.zh` 与 `analogy.en` 严格两两不重复） |
| 能力域 / 起点自测 / 岗位路径 | 22 / 20 / 10 | **27 域（8 支柱宏观雷达） / 24 题（兼容 8/12/16/20） / 12 条路径** |
| SQLite 同库升级链（G7） | 16 代 | **17 代**（新增 `['4.0.0', 'c80ac1f']` + `['5.0.0', null]`，含 `drillSessions` 与 `studyPlan` 幂等归档重放及 `0.1.0` 回写验证） |
| 打包与路径审计（G3） | 66 条目 | `pack-audit.mjs` 纳入 `oracle_aa..af.py` 与 `infra_sim/stage_aa..af.py`，零绝对路径/不安全 DOM/非法依赖 |
| 双宿主离线安装与七包共存（G4/G9） | 通过 | 官方 `0.2.1-rc.2` / `0.2.1-rc.5` 空缓存安装 + 七包共存通过 |
| 官方 Desktop `0.2.2-rc.5` 验收（G10） | 106/106 | 原生面板逐一打开并判题 **130/130** 单元，页面错误与状态重试均为 0 |
| 收尾清洁度 | 0 残留 | `docker ps -aq --filter label=ail.managed=1` 为空、`git diff --check` 通过、记录最终 `.tgz` 大小与 SHA-256 至 `docs/ai-infra-lab/V500_RELEASE_NOTES.md` |
