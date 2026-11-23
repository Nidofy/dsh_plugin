# AI Infra Lab：从 `v1.0.1` 到 `v2.0.0` 连续开发主规划（Next-Gen Quantization, Disaggregated Serving, RL Systems & Workbench 2.0）

> [!IMPORTANT]
> **当前起点**：工作树 `.worktrees/ai-infra-lab`（分支 `codex/ai-infra-lab-v0.1`，HEAD 提交 `4671267` 叠加工作区已验证的 `1.0.1` 官方 DSH 界面风格重构：38 节双语单元、77 道练习、34 道 Docker 评测题、10 个交互式探索器、68 个术语词条）。
> **总体目标**：在保留当前 `1.0.1` 全部官方 DSH 设计规范修改的基础上，按 **五个连续大阶段（`Phase 1 / v1.1.0` → `Phase 2 / v1.2.0` → `Phase 3 / v1.3.0` → `Phase 4 / v1.4.0` → `Phase 5 / v2.0.0`）** 不间断推进，将 AI Infra Lab 扩建为涵盖 **58 个双语单元、117 道练习（含 54 道容器实训与 8 套多文件线上排障工程）、15 个单源交互模拟器、106 个专业术语，以及源码 Diff 对比器、多轨 Trace 时间线剖析器、岗位学习路径与书签、全栈集群架构推演台（System Blueprint）、十二维实证能力雷达** 的 **`v2.0.0` 旗舰版实验室**。

---

## 0. 开发节奏红线与全局不变量（全程严守）

### 0.1 仅在最后收尾阶段执行测试（核心执行纪律）
1. **保护现有 `1.0.1` 工作区修改**：当前工作树中含有未提交的 `1.0.1` 官方 DSH UI 改造（`src/components/Icons.tsx`、`src/style.css`、`src/workbench.tsx` 等），严禁执行 `git reset --hard` 或 `git checkout --` 丢弃现有改动。可在正式开始阶段一前先将当前 `1.0.1` 状态直接提交为一个基线 commit（无需跑测试），随后连续编码推进至 `v2.0.0`。
2. **开发中途禁止运行测试、打包与 SHA-256 校验**：
   - 在阶段一至阶段五的全部功能模块、模拟器、UI 组件、课程 JSON 与 Python 评测脚本编写期间，**不要运行** `npm test`、`node scripts/check.mjs`、Docker 容器跑批、Playwright 浏览器测试、`upgrade-chain.mjs`、`coexistence-rc5.mjs`、`desktop-022-rc5.mjs` 或 `npm pack`；
   - **不要在开发中途新建零散的中间测试脚本**，**不要**生成中间版本 `.tgz` 包，**不要**计算或核对任何中间产物 SHA-256 摘要清单；
   - 将全部精力投入高质量生产代码与双语教学内容实现，**仅在阶段五全部编码完毕后的最后一步（第 6 节）**，一次性更新既有测试断言并运行验证。

### 0.2 宿主兼容、视觉规范与存储向后兼容契约
1. **官方 DSH 视觉与安全边界**：
   - 新增的所有探索器、面板、弹窗、标签栏与图表必须复用 `src/style.css` 的 `--ail-*`（映射 `--dsw-alias-*` / `--dsw-specific-*`）变量、`0.5px` 细边框、胶囊/圆形 `corner-shape: round` 配对，以及 `src/components/Icons.tsx` 的 `strokeWidth={1.6}` 单色线性 SVG 图标（严禁重新引入彩色 Emoji）。
   - 保持 `package.json` 的 `engines.dsh` 与 DSH peers（`">=0.2.1-rc.2 <0.3.0-0 || 0.2.2-rc.5"`）不变；客户端外部 `require` 严格仅限 `react`、`react/jsx-runtime`、`react-dom`；严禁 `dangerouslySetInnerHTML`、`.innerHTML =`、`eval` 或 `new Function`。
2. **SQLite 同库无损兼容**：
   - `src/store.ts` **保持 `PRAGMA application_id = 1229734210` 与 `PRAGMA user_version = 1` 绝不改变**；新增状态（书签 `bookmarks`、当前学习路径 `activeTrack`、已保存架构推演方案 `blueprints`）统一存入既有 `kv` 表，确保 `0.1.0`～`2.0.0` 任意版本双向打开不报错、不丢行。
   - `src/catalog.ts` 的 `counts` 扩展为：`{ '0.1.0': 8, '0.2.0': 13, '0.3.0': 17, '0.4.0': 22, '0.5.0': 26, '0.6.0': 26, '0.7.0': 30, '0.8.0': 34, '0.9.0': 38, '1.0.0': 38, '1.1.0': 42, '1.2.0': 46, '1.3.0': 50, '1.4.0': 54, '2.0.0': 58 }`（最终 `content/catalog.json` 的 `version` 与 `package.json` 的 `version` 统一设为 `"2.0.0"`）。
   - `src/archive.ts` 的 `versions` 数组同步加入 `'1.1.0'`, `'1.2.0'`, `'1.3.0'`, `'1.4.0'`, `'2.0.0'`；`firstRelease` 映射表扩充 `{ I: '1.1.0', J: '1.2.0', K: '1.3.0', L: '1.4.0', M: '2.0.0' }`；归档可选顶层字段允许 `bookmarks` 与 `blueprints`（保持旧版无此字段的归档 100% 可导入）。
3. **纯 CPU Docker 镜像零改动**：
   - 继续复用本机已就绪的 `dsh-ai-infra-lab-cpu:0.1`（Python 3.12 + NumPy 2.2.6 + PyTorch 2.7.1+cpu + Gloo），**严禁修改 `Dockerfile` 或联网拉包**。
   - 所有新增 Python 模块放在 `runtime/`（`oracle_i.py`～`oracle_m.py`）与 `runtime/infra_sim/`（`stage_i.py`～`stage_m.py`），文件名遵守 `^[a-z_][a-z0-9_]*\.py$` 以自然通过 `pack-audit.mjs` 白名单。
   - 所有新增讲义与代码微步骤必须严格满足既有的双语五段式结构（`### 为什么学这一节` / `### Why Learn This` 等五节、含代码块图解或 Markdown 表格、中英字数下限、4 级提示两两 4-gram 重叠率 `<= 0.70`）及微步骤注释头（`# 输入 · `、`# 边界 · `、`# 思路 · `、`# Input · `、`# Edge · `、`# Guide · `）。

---

## 1. 阶段一（`v1.1.0` 内容层）：阶段 I —— 低比特量化、SmoothQuant 与细粒度 FP8 训练/推理核（`I01–I04`）

### 1.1 单源量化误差与块缩放模拟器：`src/sim-stage-i.ts` + `src/components/QuantizationExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'I'`，`SimulatorWidgetKind` 新增 `'quantization-error'`（挂载于 `I02` 讲义与 `I02-sim`）。
- **核心数值模型（`src/sim-stage-i.ts`）**：
  - 生成固定确定性含异常值通道的二维激活矩阵 $X \in \mathbb{R}^{T \times K}$ 与权重矩阵 $W \in \mathbb{R}^{K \times N}$，支持调节：
    1. 异常值通道强度 `outlierScale`（`1x / 8x / 32x / 128x`）与占比；
    2. 量化方案切换：`per_tensor_int8`、`per_channel_int8`、`smoothquant_w8a8`（可调迁移指数 $\alpha \in [0, 1]$）、`w4a16_group`（`groupSize = 32 / 64 / 128`，含 FP16 scale 与 zero-point 元数据开销核算）、`fp8_blockwise`（DeepSeek-V3 式 `1x128` 激活 tile × `128x128` 权重 block，`E4M3` vs `E5M2`）；
  - 输出：信噪比 `SQNR (dB)`、最大绝对误差、截断饱和率（Clipping %）与下溢归零率（Underflow %）、计入缩放因子后的真实每参数有效比特数（Effective Bits/Weight，例如 `g=128` 配 FP16 scale 时为 $4 + 16/128 = 4.125\text{ bits}$），以及量化后算术强度提升对 Roofline 瓶颈区的跨界影响。
- **前端组件（`QuantizationExplorer.tsx`）**：
  - 提供 3 个预设场景按钮（`.ail-presets button`，带 `aria-pressed`）、通道幅度与量化网格对比 SVG 图（直观展示 SmoothQuant 如何削平激活尖峰并温和转移给权重）、有效字节账本与误差分解表。

### 1.2 阶段 I 双语课程与容器评测规格（`I01–I04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_i.py` 与 `runtime/oracle_i.py`，并在 `runtime/student.py` 与 `runtime/lab_checks.py` 接入分发；在 `src/sweep-axes.ts` 新增 `'I03-code': { group_size: [32, 64, 128] }`：

| 单元 | 前置 | 练习清单 | 核心工程内容与容器验证标准 |
| --- | --- | --- | --- |
| **I01** 对称/非对称量化与异常值（Outlier）坍塌 | `["A03", "B04"]` | `I01-estimate` (`estimate`, `bytes`)<br>`I01-code` (`code`, `cpu_measured`, `i01-int8-outlier-v1`) | 算清组量化元数据字节开销；代码实现微步骤 ① `symmetric_per_tensor_int8(x)`、② `per_token_group_int8(x, group_size)`；Oracle 注入单列 `100x` 激活离群值，验证全张量量化使普通通道有效量化级跌破 3 个而分组量化保持 `SQNR > 32 dB` |
| **I02** SmoothQuant 激活尖峰平滑与零开销算子吸收 | `["I01", "F02"]` | `I02-sim` (`simulator`, `quantization-error`)<br>`I02-code` (`code`, `cpu_measured`, `i02-smoothquant-v1`, `requiresPrediction: true`) | 推导数学恒等式 $Y = (X \operatorname{diag}(s)^{-1}) \cdot (\operatorname{diag}(s) W)$：微步骤 ① `compute_migration_scale(x_absmax, w_absmax, alpha)`、② `smooth_w8a8_linear(x, ln_weight, ln_bias, w_linear, alpha)` 将 $s^{-1}$ 离线融合进前序 LayerNorm 参数、$s$ 融合进权重后再执行 INT8 矩阵乘；验证无额外运行时逐元素乘法且误差相对直接 W8A8 下降 `>= 5x` |
| **I03** W4A16 分组权重量化、4-bit 位打包与反量化核 | `["A05", "I01"]` | `I03-estimate` (`estimate`, `scalar`)<br>`I03-code` (`code`, `cpu_measured`, `i03-w4a16-pack-v1`) | 理解 Decode 访存受限阶段为何只压权重（W4A16）即可换取近 `3.5x` 带宽提速：微步骤 ① `pack_uint4_pairs(q_weights)` 将两个 `[0, 15]` 4-bit 整数紧凑打包进单个 `uint8` 字节（校验物理 `nbytes` 恰好缩减一半）、② `w4a16_grouped_matmul(x_fp16, packed_w, scales, zeros, group_size)` 解包反量化并计算矩阵乘，支持 `group_size` 参数扫描 |
| **I04** FP8（`E4M3`/`E5M2`）细粒度块级缩放训练前向与反向 | `["C03", "I02"]` | `I04-quiz` (`quiz`)<br>`I04-code` (`code`, `cpu_measured`, `i04-fp8-block-gemm-v1`) | 剖析为何前向用 `E4M3`（尾数精）、反向梯度用 `E5M2`（动态范围宽）以及 DeepSeek-V3 的 `1x128` × `128x128` 块缩放高精度累加：微步骤 ① `quantize_fp8_e4m3_tile(x, tile_k=128)`（精确模拟 `E4M3` 最大表示值 `448` 与舍入）、② `blockwise_fp8_gemm(x, w, tile_k=128)` 按 K 维分块量化乘并在 FP32 累加器汇总，对比延迟全张量缩放在突发激活尖峰下的溢出失真 |

---

## 2. 阶段二（`v1.2.0` 内容层）：阶段 J —— 投机采样、Radix 前缀树缓存、PD 分离与结构化受限解码（`J01–J04`）

### 2.1 单源投机解码与 PD 分离调度模拟器：`src/sim-stage-j.ts` + `src/components/SpeculativeRadixExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'J'`，`SimulatorWidgetKind` 新增 `'speculative-radix'`（挂载于 `J01` 讲义与 `J01-sim`）。
- **核心系统模型（`src/sim-stage-j.ts`）**：
  - 上半区建模 **投机解码（Speculative Decoding）加速比拐点**：输入草稿步数 $\gamma \in [1, 8]$、词元平均接受率 $\alpha \in [0.3, 0.95]$、草稿与目标模型单步耗时比 $c = T_{\text{draft}}/T_{\text{target}}$ 以及并发请求数 $B$（展示大 Batch 下验证阶段逼近算力墙导致加速比衰减的真实物理现象！），精确计算期望生成词元数 $E[\tau] = \frac{1 - \alpha^{\gamma+1}}{1 - \alpha}$ 与净端到端加速倍率；
  - 下半区建模 **Prefill-Decode（PD）分离架构跨机 KV 传输账本**：输入实例配比 $N_P : N_D$、上下文长度 $L$、KV 架构（`MHA / GQA / MLA`）与 RDMA 互联带宽（`25 / 100 / 400 GB/s`），计算 KV 块跨节点传输耗时、链路饱和度及与混部（Colocated）架构的 TTFT / TPOT 干扰对比。
- **前端组件（`SpeculativeRadixExplorer.tsx`）**：含 3 个预设档位、期望步长与加速比曲线 SVG、PD 互联水位进度条（包含 `<progress>` 或直观 SVG 仪表盘，确保 `svg` 非零尺寸）。

### 2.2 阶段 J 双语课程与容器评测规格（`J01–J04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_j.py` 与 `runtime/oracle_j.py`（其中 `J03-code` 接入 `dist_harness.py` 在真实 4 进程 Gloo 下运行），`sweep-axes.ts` 新增 `'J01-code': { draft_gamma: [1, 3, 5, 7] }`：

| 单元 | 前置 | 练习清单 | 核心工程内容与容器验证标准 |
| --- | --- | --- | --- |
| **J01** 投机采样（Speculative Decoding）无损拒绝采样核 | `["E01", "E03"]` | `J01-sim` (`simulator`, `speculative-radix`)<br>`J01-code` (`code`, `cpu_measured`, `j01-spec-decode-v1`, `requiresPrediction: true`) | 证明为何草稿模型猜错绝不损害目标模型输出分布：微步骤 ① `verify_draft_chain(target_probs, draft_probs, draft_ids, uniforms)` 按 $\min(1, p(x)/q(x))$ 顺序核验草稿前缀、② `sample_residual_bonus(p_row, q_row, u)` 在首处拒绝位从归一化残差分布 $\operatorname{norm}(\max(0, p - q))$ 重采样（全通过则采额外 bonus token）；Oracle 用数千次固定种子蒙特卡洛核对输出经验分布与纯目标模型采样的总变差距离（TVD）`< 0.025`！ |
| **J02** RadixAttention 前缀树缓存与引用计数 LRU 驱逐 | `["E02", "G01"]` | `J02-estimate` (`estimate`, `bytes`)<br>`J02-code` (`code`, `simulated`, `j02-radix-cache-v1`) | 实现 SGLang 核心数据结构：多轮对话、System Prompt 与 Few-Shot 共享自动最长前缀匹配树：微步骤 ① `radix_insert_and_match(tree, token_ids, kv_pages)`（当公共前缀停在边中间时精确执行 **节点分裂 Edge Split**）、② `radix_evict_lru(tree, needed_pages)`（仅从 `ref_count == 0` 的叶子节点按最久未访问时间戳向上级联回收，绝不驱逐活跃请求锁定的祖先页！） |
| **J03** Prefill-Decode（PD）分离与跨节点 KV 异步传输 | `["D02", "E02", "J02"]` | `J03-estimate` (`estimate`, `bandwidth`)<br>`J03-code` (`code`, `cpu_measured`, `distributed-gloo`, `j03-pd-disagg-v1`) | 在 **4 进程 Gloo** 中构建 **2P2D（Rank 0/1 为 Prefill 节点，Rank 2/3 为 Decode 节点）** 分离式推理微引擎：微步骤 ① `prefill_pack_kv_transfer(q, k, v)` 计算首字 logits 并打包分层 KV 块与请求元数据、② `pd_disagg_step` 通过非阻塞 `isend/irecv` 将完成的 Prefill KV 交付目标 Decode 节点，Decode 节点将其挂入本地 KV 表继续自回归步进，核对端到端生成结果与单机全量执行逐元素一致 |
| **J04** 结构化输出（JSON Schema）有限状态机词表位掩码 | `["F01", "J01"]` | `J04-quiz` (`quiz`)<br>`J04-code` (`code`, `cpu_measured`, `j04-fsm-constrained-v1`) | 剖析推理服务如何在每步 `< 50 µs` 内保证 100% 合法 JSON 输出而不必每步遍历十万词表跑正则：微步骤 ① `precompile_state_token_masks(dfa_transitions, vocab_strings)` 离线预编译每个 DFA 状态的合法 token 布尔/位掩码表与状态跳转表、② `apply_fsm_mask_and_advance(logits, state, mask_table, next_state_table)` 在解码时 $O(1)$ 查表屏蔽非法 logits（置 `-inf`）并推进状态，验证生成序列 100% 满足语法且耗时比在线逐词过滤快 `>= 15x` |

---

## 3. 阶段三（`v1.3.0` 内容层）：阶段 K —— 后训练 RLHF/GRPO 系统、变长装箱与 4D 混合并行规划（`K01–K04`）

### 3.1 单源多维混合并行与集群拓扑规划器：`src/sim-stage-k.ts` + `src/components/Parallelism4DExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'K'`，`SimulatorWidgetKind` 新增 `'parallelism-4d'`（挂载于 `K04` 讲义与 `K04-sim`）。
- **核心系统模型（`src/sim-stage-k.ts`）**：
  - 输入总卡数 $W \in \{8, 16, 32, 64, 128\}$、每机卡数（默认 `8` 卡 NVLink 域，机间 IB/RoCE 慢速域）、模型规模与并行切分三元组 $(TP, PP, DP)$（满足 $TP \times PP \times DP = W$）及 ZeRO 阶段（`0 / 1 / 2 / 3`）与 Micro-batch 数 $M$；
  - 独立核算：① 单卡静态显存 + 峰值激活显存（校验是否 OOM）；② TP 层内 All-Reduce 跨机惩罚（当 $TP > 8$ 跨出单机 NVLink 时暴露延迟陡增！）；③ PP 1F1B 气泡率 $\frac{PP - 1}{PP - 1 + M}$；④ DP 梯度归约与反向计算重叠后暴露时间；⑤ 综合单步耗时与 **MFU（Model FLOPs Utilization %）**，同时枚举全部合法分解方案绘制“单卡显存 vs MFU%”帕累托散点 SVG 图。

### 3.2 阶段 K 双语课程与容器评测规格（`K01–K04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_k.py` 与 `runtime/oracle_k.py`（在 `dist_harness.py` 的 `OPS` 末尾追加 `"new_group"` 以支持 `K04` 正交通信组追踪），`sweep-axes.ts` 新增 `'K01-code': { pack_capacity: [64, 128, 256] }`：

| 单元 | 前置 | 练习清单 | 核心工程内容与容器验证标准 |
| --- | --- | --- | --- |
| **K01** SFT/预训练变长样本装箱（Sequence Packing）与段隔离注意力 | `["C04", "F03"]` | `K01-estimate` (`estimate`, `scalar`)<br>`K01-code` (`code`, `cpu_measured`, `k01-varlen-packing-v1`) | 解决长短悬殊指令数据 Padding 浪费 60%+ 算力的核心技术：微步骤 ① `ffd_pack_batches(lengths, capacity)` 用 First-Fit Decreasing 将多条短序列紧凑拼入定长行并输出累积边界 `cu_seqlens` 与重置 `position_ids`、② `varlen_packed_causal_attention(q, k, v, cu_seqlens)` 在同一行内严格构造块对角因果掩码，确保不同文档间零注意力串扰且结果与逐条独立前向误差 `< 1e-6` |
| **K02** PPO 与 GRPO（群组相对策略优化）显存账本与无偏 KL 核 | `["C02", "G01"]` | `K02-quiz` (`quiz`)<br>`K02-code` (`code`, `cpu_measured`, `k02-grpo-loss-v1`) | 算清为何 DeepSeek-R1 采用的 GRPO 省去同尺寸 Critic 模型即可砍掉近 40% 训练态显存：微步骤 ① `compute_grpo_group_advantages(rewards, group_size)` 按同一 Prompt 采样的 $G$ 条回答做组内均值/标准差归一化（处理全同分零方差边界）、② `grpo_clipped_surrogate_loss(logp_new, logp_old, logp_ref, advantages, response_mask, clip_eps, beta_kl)` 仅在有效生成 token（排除 Prompt 与 Padding）上聚合策略裁剪目标与非负无偏 KL 估计器 $e^{\Delta} - \Delta - 1$ |
| **K03** 强化学习长尾思维链 Rollout 气泡与连续重分片调度 | `["E02", "K02"]` | `K03-estimate` (`estimate`, `time`)<br>`K03-code` (`code`, `simulated`, `k03-rl-rollout-sched-v1`, `requiresPrediction: true`) | 推理强化学习中少数 16k 长思维链样本会让全集群 90% 卡在同步屏障空等：微步骤 ① `quantify_rollout_straggler_bubble(lengths, num_workers)` 计算静态均分批次下的空闲 GPU 时长占比、② `dynamic_queue_rollout_scheduler(prompts, num_workers, chunk_budget)` 实现工作窃取式动态拉取与超长序列分段抢占调度，验证集群有效吞吐提升 `>= 2.2x` |
| **K04** 多维混合并行（`2D TP × DP`）正交进程组网格构建 | `["D04", "D05", "G02"]` | `K04-sim` (`simulator`, `parallelism-4d`)<br>`K04-code` (`code`, `cpu_measured`, `distributed-gloo`, `k04-hybrid-2d-mesh-v1`) | 在 **4 进程 Gloo** 中将 `[0, 1, 2, 3]` 划分为 `DP=2 × TP=2` 二维正交网格（TP 组 `[0,1],[2,3]`，DP 组 `[0,2],[1,3]`）：微步骤 ① `build_2d_mesh_coords(rank, dp_size, tp_size)` 计算任意 rank 所属 TP/DP 组全体成员列表、② `hybrid_tp_dp_mlp_step` 使用 `dist.new_group` 分别在行组内做张量并行前反向（含反向对输入梯度的 TP All-Reduce！），再在列组间做分片权重的 DP 梯度平均，验证更新后重构全量权重与单卡全批次训练完全一致（`< 1e-5`） |

---

## 4. 阶段四（`v1.4.0` 内容层）：阶段 L —— 数据加载流水线、胖树网络拓扑路由与算子自动调优（`L01–L04`）

### 4.1 单源胖树集群网络拓扑与集合通信路由模拟器：`src/sim-stage-l.ts` + `src/components/TopologyTrafficExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'L'`，`SimulatorWidgetKind` 新增 `'topology-traffic'`（挂载于 `L03` 讲义与 `L03-sim`）。
- **核心网络模型（`src/sim-stage-l.ts`）**：
  - 建模两层 Leaf-Spine（胖树）集群网络：包含机内 NVSwitch/PCIe 带宽、机架接入交换机（ToR / Leaf）上行收敛比（Oversubscription `1:1 / 2:1 / 4:1`）、轨道优化（Rail-Optimized）拓扑，以及集合通信算法选择（`Flat Ring`、`Hierarchical Two-Level Ring`、`Double Binary Tree`）；
  - 直观对比糟糕的跨机架随机 Rank 放置（每次 Ring 邻跳反复穿过受限 Spine 上行链路导致拥塞降速 4x+）与拓扑感知放置 + 分层 All-Reduce（机内 Reduce-Scatter -> 跨机同号网卡 Rail All-Reduce -> 机内 All-Gather）的跨交换机流量与耗时（随消息大小 $M$ 从小包延迟主导区过渡到大包带宽主导区，对比 Ring 与 Tree 的交叉点）。
- **前端组件（`TopologyTrafficExplorer.tsx`）**：渲染 Leaf-Spine 拓扑链路热度 SVG 图（链路粗细与着色反映拥塞率）、小包/大包延迟对数对比曲线与交换机流量明细表。

### 4.2 阶段 L 双语课程与容器评测规格（`L01–L04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_l.py` 与 `runtime/oracle_l.py`，`sweep-axes.ts` 新增 `'L04-code': { block_m: [16, 32, 64] }`：

| 单元 | 前置 | 练习清单 | 核心工程内容与容器验证标准 |
| --- | --- | --- | --- |
| **L01** BPE 子词合并与零拷贝 `mmap` 确定性断点续训索引 | `["A05", "G04"]` | `L01-estimate` (`estimate`, `bytes`)<br>`L01-code` (`code`, `cpu_measured`, `l01-bpe-mmap-shard-v1`) | 剖析百 TB 预训练语料如何在零内存膨胀下支持任意 `(epoch, step, dp_rank)` 毫秒级精准定位恢复：微步骤 ① `bpe_merge_step(token_ids, pair, new_id)` 实现无重叠贪心左优先字节对合并、② `slice_mmap_token_stream(bin_path, doc_offsets, global_step, micro_batch, seq_len, dp_rank, dp_world)` 使用 `np.memmap` 按步号确定性切出固定长连续训练窗口 `(x, y)`，验证无需全量读盘且断点恢复后与不中断样本序列逐 token 完全相等 |
| **L02** 异步多进程数据预取流水线、I/O 饥饿与双缓冲水线 | `["A06", "F04"]` | `L02-estimate` (`estimate`, `scalar`)<br>`L02-code` (`code`, `simulated`, `l02-prefetch-pipeline-v1`) | 当 CPU 解码/增强速度偶发抖动时，多深的有界预取队列（Bounded Ring Buffer）才能吸收抖动而不撑爆主机内存？微步骤 ① `simulate_dataloader_timeline(io_ms_list, compute_ms_list, prefetch_depth)` 精确推演生产者-消费者有界缓冲区在每步产生的 GPU Data-Stall 空等时间与缓冲区水位曲线、② `minimum_stall_free_workers(avg_prep_ms, gpu_step_ms, host_cores)` 计算消除数据饥饿所需的最小 Worker 并行度与内存上限 |
| **L03** 胖树（Fat-Tree）网络收敛比与拓扑感知分层 All-Reduce | `["D02", "D03"]` | `L03-sim` (`simulator`, `topology-traffic`)<br>`L03-code` (`code`, `simulated`, `l03-topology-routing-v1`, `requiresPrediction: true`) | 揭秘千卡集群为何同样的代码换一套 Rank 映射就能提速 3 倍：微步骤 ① `count_spine_crossings_ring(rank_to_node_rack, world_size)` 统计环形通信每跳跨越机内、同机架跨机与跨 Spine 核心层次数及瓶颈带宽、② `hierarchical_ring_time_us(msg_bytes, nodes, gpus_per_node, intra_bw, inter_bw, alpha_us)` 对比扁平 Ring 与机内收敛后跨机分层 Ring 的端到端耗时 |
| **L04** 算子分块超参空间剪枝与 Triton 式自动调优器（Autotuner） | `["B05", "F03"]` | `L04-quiz` (`quiz`)<br>`L04-code` (`code`, `cpu_measured`, `l04-kernel-autotuner-v1`) | 为什么 `(BLOCK_M, BLOCK_N, BLOCK_K, num_warps, num_stages)` 不能盲目暴力网格搜索？微步骤 ① `prune_invalid_kernel_configs(candidates, sram_limit_bytes, max_regs_per_block)` 根据多级软件流水线（`num_stages`）片上共享内存容量与寄存器溢出（Register Spilling）硬约束剪除非法配置、② `autotune_tiled_kernel(candidates, runner_fn, warmup, rep)` 执行预热后取中位数耗时选出最优分块，验证剪枝准确率 100% 且选出真实最快配置 |

---

## 5. 阶段五（`v2.0.0` 收官层）：阶段 M 战情室第二季（`M01–M04`）+ Workbench 2.0 五大平台级系统

### 5.1 阶段 M：全栈综合线上事故排障战情室第二季（`M01–M04`）+ 单源 RL 流水线模拟器
- 扩展 `Lesson.stage` 支持 `'M'`，`SimulatorWidgetKind` 新增 `'rl-pipeline'`（`src/sim-stage-m.ts` + `src/components/RlPipelineExplorer.tsx`，挂载于 `M04` 讲义：可视化后训练 RLHF / GRPO 单轮中 Actor 生成、Reference 前向、Reward 打分与策略更新四阶段在“分离独占 vs 同卡卸载切换 Colocated”两种引擎架构下的显存水位曲线与集群吞吐效率）。
- 新增 `runtime/infra_sim/stage_m.py` 与 `runtime/oracle_m.py`，打造 **4 套高拟真跨模块线上故障排障工程（每单元配备 1 道热身 `quiz`/`estimate` + 1 道多文件 `IncidentWarRoom` 工程题）**：

| 单元 | 前置 | 事故工单与多文件模块 | 真实工程复合缺陷与修复验收门禁 |
| --- | --- | --- | --- |
| **M01** W4A16 + FP8 量化服务上线后长文困惑度暴涨事故 | `["H01", "I02", "I03"]` | `M01-code` (`m01-quant-collapse-v1`)<br>文件：`group_quant.py` (✏️), `smooth_calib.py` (✏️), `eval_harness.py` (🔒) | **症状**：模型量化后短句尚可，一遇真实含离群通道输入输出乱码，且奇数块边界权重解包错位。<br>**双根因**：① `smooth_calib.py` 计算平滑因子时未对全零/极小权重通道做下界截断 `clamp(min=1e-5)` 产生 `Inf` 污染校准权重；② `group_quant.py` 解包高 4 位时忘记掩码 `& 0x0F` 或有符号零点偏移符号写反！<br>**验收**：修复后校准权重无非有限值，输出与 FP16 基准余弦相似度 `> 0.992` |
| **M02** 投机解码合并 Radix 前缀缓存后偶发乱码与页泄漏事故 | `["H03", "J01", "J02"]` | `M02-code` (`m02-spec-radix-incident-v1`)<br>文件：`spec_verifier.py` (✏️), `radix_manager.py` (✏️), `serving_driver.py` (🔒) | **症状**：开启投机采样 + 前缀缓存复用后，部分请求输出概率分布明显偏离基准且高峰期缓存容量被锁死无法驱逐。<br>**双根因**：① `spec_verifier.py` 在拒绝草稿 token 后直接复用了草稿分布采样而非残差分布 $\max(0, p - q)$，且多回退或少回退了被拒绝草稿步对应的 KV 缓存游标；② `radix_manager.py` 在边分裂（Edge Split）新建中间父节点时，未正确继承子节点的活跃 `ref_count` 导致计数失衡！<br>**验收**：拒绝采样分布核验通过、KV 长度与生成序列严格对齐，请求结束后全部页可被驱逐回收 |
| **M03** 四进程 `2D TP×DP` 混合并行训练损失发散与跨组死锁 | `["H02", "K04", "L03"]` | `M03-code` (`distributed-gloo`, `m03-mesh-incident-v1`)<br>文件：`mesh_groups.py` (✏️), `tp_linear.py` (✏️), `hybrid_trainer.py` (🔒) | **症状**：4 卡 `DP=2, TP=2` 混合并行启动偶发死锁，即便跑通后连续 4 步模型权重与单卡等价训练偏差越来越大。<br>**双根因**：① `mesh_groups.py` 仅在部分 rank 按条件调用了 `dist.new_group`（PyTorch 规定全局所有 rank 必须以完全一致顺序调用全部 `new_group` 否则死锁！）；② `tp_linear.py` 列并行层前向切分了输出，但反向传播时漏掉了输入梯度跨 TP 组的 `all_reduce`！<br>**验收**：真实 4 进程 Gloo 零死锁跑完 5 步，各副本对应分片严格一致且拼回全权重与单卡基准误差 `< 1e-5` |
| **M04** GRPO 后训练 KL 散度变负爆炸与变长装箱跨题串扰事故 | `["H04", "K01", "K02"]` | `M04-code` (`m04-grpo-incident-v1`)<br>文件：`packed_mask.py` (✏️), `grpo_objective.py` (✏️), `rl_loop.py` (🔒) | **症状**：开启 Sequence Packing 训练推理模型 10 步后 KL 散度出现大负数、梯度爆炸，且同一行后半段样本的回答复读前半段题干。<br>**双根因**：① `packed_mask.py` 只构造了全局下三角因果掩码 `i >= j`，漏了同段文档 ID 相等约束 `doc_id[i] == doc_id[j]`，导致跨样本泄漏；② `grpo_objective.py` 使用了一阶对数差 $\log\pi_\theta - \log\pi_{\text{ref}}$ 当作无约束惩罚项且把 Prompt 与 Padding 位也混入了分母均值！<br>**验收**：跨样本注意力权重严格为 `0`、KL 恒非负，6 步策略优化目标稳定上升 |

---

### 5.2 Workbench 2.0 五大工程平台新特性（全部贴合官方 DSH 视觉规范）

1. **纯本地源码差异对比器（`src/diff.ts` + `src/components/CodeDiffView.tsx`）**：
   - 基于确定性 LCS（最长公共子序列）行级对比算法（限制最大行数安全退化，零第三方依赖），在 `ActivityView` 编辑器工具栏与 `RunComparison` 双运行对照面板中支持一键展开：
     - **对比起始代码（Diff vs Starter）**：清晰呈现学习者相对初始脚手架或初始故障工程（支持单文件及多文件 JSON 工程逐模块展开！）的所有增删行；
     - **对比两次运行快照（Diff Run A ↔ Run B）**：在 `RunComparison` 中直接并列查看两次实验的源码修改行与对应的吞吐/显存/通信指标变化倍率。
2. **交互式多轨时间线与关键路径剖析器（`src/trace-viewer.ts` + `src/components/TraceInspector.tsx`）**：
   - 自动识别并增强展示运行产出的 `timeline` 事件与阶段 F/G/H/J/K/L 结构化轨迹指标：
     - 支持按轨道/类别筛选（`Compute` / `Communication` / `Memory` / `Idle Bubble`）、时间轴横向缩放（`1x / 2x / 4x`）、悬停查看起止毫秒与持续时长占比，自动高亮 **暴露通信与空闲气泡**，并支持一键下载标准 Chrome Trace JSON（`chrome://tracing` / Perfetto 兼容格式）供进阶离线分析。
3. **岗位专精学习路径（Learning Tracks）、侧栏快速筛选与单元收藏夹（`src/tracks.ts` + `workbench.tsx`）**：
   - 面对扩充后的 58 个单元，在左侧 `.ail-lesson-nav` 顶部新增紧凑的官方风格筛选控制栏（不改变既有 `.ail-lesson-item` 的默认全量展示与 DOM 结构）：
     - **岗位路径下拉筛选**（默认 `'all'` 展示全部 58 单元，确保所有既有导航选择器零影响！可选：`推理与服务引擎路径`、`分布式训练与编译器路径`、`低比特量化与算子核路径`、`后训练与强化学习系统路径`、`线上排障战情室路径`），切换路径时显示该路径专属完成进度条；
     - **侧栏即时过滤输入框**与**单元星标书签（Bookmarks）**：点击单元旁或讲义头部的单色星标 SVG 图标即可收藏重点单元（通过新增 RPC `toggleBookmark(lessonId)` 持久化在 `kv` 表 `'bookmarks'`），支持“仅看收藏”与通过 `Ctrl+K` 快速检索全部收藏。
4. **全栈集群架构推演台（`src/blueprint.ts` + `src/components/BlueprintCalculator.tsx`）**：
   - 在 `.ail-main-tabs` **末尾追加第 4 个主标签页**（保持前三个标签页 `[0]=讲义`、`[1]=实验与练习`、`[2]=学习档案` 索引顺序 100% 不变）：**`架构推演台 / System Blueprint`**（配单色线性架构图标）。
   - 提供工业级端到端算账沙盘：
     - 可选架构模板（`7B Dense GQA`、`32B Dense GQA`、`70B Dense GQA`、`236B MoE + MLA`、`671B MoE + MLA + FP8` 或自定义层数/隐藏维/专家数）、数值精度（`BF16` / `FP8 Blockwise` / `W4A16`）、工作负载模式（`Pretraining 4D` / `GRPO Post-Training` / `PD-Disaggregated Serving`）、序列长度与硬件集群规模；
     - 实时联算：权重/梯度/优化器/激活/KV Cache 分项显存账本、机内 NVLink 与机间 RDMA 通信带宽占用、Roofline 理论 MFU 上界、单步训练时长或服务 TTFT/TPOT 估算、自动风险告警（如 `TP 跨机通信劣化`、`KV 超出单实例剩余显存`）；
     - 支持将推演配置 **命名保存至本地 SQLite**（新增 RPC `saveBlueprint` / `deleteBlueprint`，纳入 `Overview.blueprints` 与归档导入导出），并支持一键导出《AI 基础设施容量与并行架构评审单（Markdown）》。
5. **十二维实证能力雷达、12 题全栈起点自测、词法补全扩容与 `Ctrl+K` 检索升级**：
   - `src/diagnostics.ts` 从 8 个能力域平滑扩展为 **12 个能力域**（`A` 数值与硬件、`B` 加速器访存、`C` 训练显存、`F` 编译与图优化、`I` 低比特量化、`D` 分布式通信、`G` 前沿模型架构、`K` 后训练与混合并行、`E` 推理服务基础、`J` 投机与分离式推理、`L` 数据与网络拓扑、`H+M` 线上故障排障），起点自测升级为覆盖全栈的 **12 题可选诊断**（对既有已存 8 题历史自测存档做长度兼容读取，绝不崩溃！）；
   - `src/components/completions.ts` 扩充 `np.memmap`、位运算打包、`torch.distributed.new_group`、量化/投机/装箱高频 API 与多文件跨模块符号补全；
   - `src/search.ts`（`Ctrl+K` 命令面板）同步索引全部 **58 单元、117 练习、106 术语、15 模拟器、历史参数扫描、岗位学习路径与已保存架构推演方案**。

---

## 6. 最终收尾：统一更新测试断言与一次性验证（仅在全部开发完成后执行！）

在阶段一至阶段五的所有代码、样式、课程与 Python 运行时全部编写完毕后，**仅在此刻执行一次集中校验与测试更新**：

1. **同步更新既有测试中的定量常量断言（不新增冗余测试脚本）**：
   - `tests/curriculum-quality.test.ts`：更新单元总数 `58`、练习总数 `117`、非 Stage A 代码题总数 `46` 及对应的微步骤 `def` 签名总数；自动覆盖全部 58 课双语五段式结构、提示去重与 106 个术语可达性审计；
   - `tests/search-completions-radar.test.ts`（或既有对应单测文件）：同步 12 个能力域（58 单元）与 12 题起点自测断言，补充对 `diff.ts`、`blueprint.ts`、`sim-stage-i/j/k/l/m.ts` 的核心纯函数断言；
   - `tests/ui-browser-real.mjs`：`visualSelector` 补齐新增 5 个模拟器（`'quantization-error'`、`'speculative-radix'`、`'parallelism-4d'`、`'topology-traffic'`、`'rl-pipeline'`，使 `widgets` 去重数量为 `15`），将 `.ail-radar tbody tr` 行数断言同步为 `12`，将 12 题起点自测点击循环同步为 12 项，并验证第 4 主标签页 `BlueprintCalculator` 与 `CodeDiffView` 无横向溢出与中英混排泄漏；
   - `tests/upgrade-chain.mjs`：在版本链末尾将候选版本更新为 `['2.0.0', null]`（保留 `0.1.0`～`1.0.0` 历史修订，核对旧版 8 题 `placement` 在 `2.0.0` 下无损读取）。
2. **一次性执行最终门禁验证**：
   - 运行 `node scripts/check.mjs --full`（或依次跑通构建单测、54 道真实 Docker `reference=passed`/`starter=failed`、分布式边界、SQLite 升级链、Edge 真实浏览器 15 模拟器全视口检查、双宿主离线安装与 Desktop `0.2.2-rc.5` 验收）；
   - 确认 `docker ps -a --filter "name=ai-infra-lab-"` 为空，执行 `git diff --check` 确认零格式告警，提交清晰的里程碑 Git commit，并撰写简洁的 `docs/ai-infra-lab/V200_RELEASE_NOTES.md` 记录最终功能清单与测试结果。
