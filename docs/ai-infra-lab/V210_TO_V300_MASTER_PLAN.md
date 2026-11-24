# AI Infra Lab：从 `v2.0.1` 到 `v3.0.0` 六阶段长周期连续开发主规划

> [!IMPORTANT]
> **当前起点**：工作树 `.worktrees/ai-infra-lab`（分支 `codex/ai-infra-lab-v0.1`，HEAD 提交 `8294e91` 叠加当前工作区已完成校订的 `2.0.1` 量化模型修正与全量去模板化润色：58 个双语单元、117 道练习、54 道容器题、8 套多文件排查工程、15 个单源模拟器、106 个术语）。
> **总体目标**：保留当前工作区未提交的全部校订修改，按 **六个连续阶段（`v2.1.0` → `v2.2.0` → `v2.3.0` → `v2.4.0` → `v2.5.0` → `v3.0.0`）** 不间断编码推进，扩建至 **82 个双语单元、165 道练习（含 78 道容器题与 12 套多文件故障排查工程）、21 个单源模拟器、154 个独立类比术语，以及量纲算账草稿器、双方案 A/B 架构推演对比、多文件调用小地图、自适应错题复盘队列、单次实验复现包导出与 17 维能力图谱**。

---

## 0. 执行纪律、文风铁律与兼容不变量（全程严守）

### 0.1 仅在最后收尾阶段执行一次测试（禁止中途跑测与冗余校验）
1. **保护当前工作区未提交修订**：当前工作树包含对 `2.0.0` 的数值修正与全课程文本校订（`sim-stage-i.ts`、`QuantizationExplorer.tsx`、`BlueprintCalculator.tsx`、`content/*.json` 等）。严禁执行 `git reset --hard` 或 `git checkout --`。开始阶段一前，可先将当前工作区改动直接提交为 `2.0.1` 基线 commit（将 `package.json` 临时记为 `2.0.1` 或直接进入后续开发，**此时不要运行任何测试**）。
2. **开发中途零测试、零打包、零 SHA 对账**：
   - 在阶段一至阶段六的全部代码、模拟器、Python 评测核与双语讲义编写期间，**不要运行** `npm test`、`node scripts/check.mjs`、Docker 容器跑批、Playwright 浏览器脚本、`upgrade-chain.mjs`、`coexistence-rc5.mjs`、`desktop-022-rc5.mjs` 或 `npm pack`；
   - **不要**新增零碎的中间测试运行器，**不要**生成中间阶段 `.tgz`，**不要**计算或核对中间版本 SHA-256；
   - 连续完成全部六个阶段的生产实现后，**仅在最后收尾步骤（第 7 节）一次性更新既有测试断言并运行验证**（若收尾时 Docker Desktop 未启动，先跑通除容器外的全部静态/单测/安装/无容器浏览器测试并明确报告，若已启动则跑完完整 `node scripts/check.mjs --full`）。

### 0.2 去 AI 化与反模板文本硬性规范（写入最终质量门禁）
新增的 24 节讲义、48 道练习、48 个术语及所有新增 UI 文案必须采用平实、准确的工程技术语言，**严禁使用脚本拼凑模板句或空泛修辞**：
1. **禁止定义复读模板**：英文讲义严禁出现 `means the following in this lab.`；中文讲义严禁机械堆砌 `XX指……。 YY指……。`（且中文句号后禁止残留半角空格 `"。 "`）。术语解释应自然融入问题背景或算例推导。
2. **禁止三处逐字复读**：每节课的 `lectures[id].summary`、`lesson.objectives[0]` 与讲义末尾 `本节小结 / Key Takeaways` 首条必须各自独立表述（`summary` 概括实验主线，`objectives` 陈述可检验技能，`小结` 提炼定量边界），不得逐字相同。
3. **禁止拼凑预测段与截断伪代码**：
   - 讲义 `动手前先预测 / Predict Before You Run` 不得复制粘贴练习题 `hints` 凑字数，也严禁在 24 节课里千篇一律照搬 `在练习中分两步复现。` / `Reproduce the calculation in two steps.`；
   - 代码题的 `hints[3]` 必须是语义完整、缩进合法、3～7 行的核心逻辑局部伪代码或关键公式片段，**严禁**用脚本截取参考代码最后两行（如 `return out`）或冠以固定套话；同单元两道练习的 `hints[0]` 不得复制同一句类比。
4. **词典独立类比**：新增的 48 个术语（累计 154 个），每个词条的 `analogy.zh` 与 `analogy.en` 必须针对该概念单独编写贴合机制的工程/日常比喻，**全表 154 个词条不得出现两项共用同一句 `analogy`**。
5. **禁用浮夸词汇与彩色 Emoji**：禁用 `战情室`（统一用 `故障排查` / `线上故障排查`）、`灵魂拷问`、`核心铁律`、`放之四海皆准`、`杀手锏`、`完美`、`彻底`、`灾难`、`惨案`、`革命`、`欢迎来到`，英文禁用 `\bImagine\b`、`\bCrucially\b`、`\bunlocks?\b`、`\bdelve\b`、`\bleverage\b`、`\bseamlessly\b`、`\bgame-changing\b`；所有新增界面元素严禁使用彩色 Emoji，统一使用 `src/components/Icons.tsx` 的 `1.6px` 单色线性 SVG 图标与 `src/style.css` 的 `--ail-*` / `--dsw-*`、`0.5px` 细边框、`corner-shape: round`。

### 0.3 存储、打包与沙箱兼容红线
- 保持 `store.ts` 的 `PRAGMA application_id = 1229734210` 与 `PRAGMA user_version = 1` 不变；新增状态（如 `scratchpadHistory`）存入既有 `kv` 表。
- `catalog.ts` 的 `counts` 扩充：`{ ..., '2.0.0': 58, '2.1.0': 62, '2.2.0': 66, '2.3.0': 70, '2.4.0': 74, '2.5.0': 78, '3.0.0': 82 }`，最终 `content/catalog.json` 与 `package.json` 版本号统一设为 `"3.0.0"`。
- `archive.ts` 的 `versions` 加入 `'2.1.0'`～`'3.0.0'`，`firstRelease` 扩充 `{ N: '2.1.0', O: '2.2.0', P: '2.3.0', Q: '2.4.0', R: '2.5.0', S: '3.0.0' }`。
- 全程复用本机镜像 `dsh-ai-infra-lab-cpu:0.1`，不改 `Dockerfile`、不联网下载外部包；新增 Python 文件命名为 `runtime/oracle_n.py`～`oracle_s.py` 与 `runtime/infra_sim/stage_n.py`～`stage_s.py`。

---

## 1. 阶段一（`v2.1.0` 层）：阶段 N —— 线性/混合注意力、块稀疏选择与分层 KV 换出（`N01–N04`）

### 1.1 单源混合长上下文架构模拟器：`src/sim-stage-n.ts` + `src/components/HybridAttentionExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'N'`，`SimulatorWidgetKind` 新增 `'hybrid-attention'`（挂载于 `N02` 讲义与 `N02-sim`）。
- **模型内容**：输入总层数 $L$、全局注意力层间隔（如每 4 层保留 1 层全注意力，其余层可选滑动窗口 `W` 或固定大小线性递归状态 $d_k \times d_v$）、块稀疏 Top-$K$ 选块数、序列长度（`4K`～`512K`）及 PCIe 主机内存分层带宽；输出各层累计常驻状态字节、预填充计算量、单步解码访存字节与主机换入暴露停顿，绘制随上下文增长的内存斜率对比曲线。

### 1.2 阶段 N 课程与容器评测规格（`N01–N04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_n.py` 与 `runtime/oracle_n.py`，`sweep-axes.ts` 新增 `'N01-code': { chunk_size: [8, 16, 32, 64] }`：

| 单元 | 前置 | 练习清单 | 核心实现与独立验证标准 |
| --- | --- | --- | --- |
| **N01** 线性注意力递归状态与分块并行（Chunkwise Parallel）等价变换 | `["C04", "G01"]` | `N01-estimate` (`estimate`, `bytes`)<br>`N01-code` (`code`, `cpu_measured`, `n01-chunk-linear-attn-v1`) | 核算固定大小状态矩阵 $S \in \mathbb{R}^{H \times d_k \times d_v}$ 与随序列线性增长的标准 KV 缓存的交越长度；实现微步骤 ① `recurrent_linear_step(q, k, v, decay)` 逐拍递推 $S_t = \gamma S_{t-1} + k_t v_t^\top$、② `chunkwise_linear_attention(q, k, v, decay, chunk_size)` 将序列切块，块内用下三角衰减矩阵并行乘加、块间传递状态 $S$；验证不同 `chunk_size` 输出与逐拍递推最大误差 `< 1e-5` |
| **N02** 滑动窗口环形缓存（Rolling Buffer）与混合骨干网显存账本 | `["E01", "N01"]` | `N02-sim` (`simulator`, `hybrid-attention`)<br>`N02-code` (`code`, `cpu_measured`, `n02-rolling-swa-kv-v1`) | 实现固定槽位环形缓存避免整表搬移：微步骤 ① `rolling_kv_ring_step(ring_k, ring_v, step_idx, k_t, v_t)` 以 `step_idx % W` 原地覆写最旧槽位并在有效窗口内计算缩放点积注意力、② `hybrid_backbone_kv_bytes(num_layers, global_every, window_size, seq_len, kv_dim, elem_bytes)` 精确统计全注意力层与滑窗层混合时的总缓存字节 |
| **N03** 块稀疏注意力（Block-Sparse Top-K）地标池化与因果选块 | `["B05", "N02"]` | `N03-estimate` (`estimate`, `scalar`)<br>`N03-code` (`code`, `cpu_measured`, `n03-block-sparse-attn-v1`, `requiresPrediction: true`) | 剖析长序列解码为何无需逐词读取全部历史：微步骤 ① `pool_block_landmarks(k, block_size)` 按块求均值生成压缩地标键、② `causal_block_sparse_attention(q_t, k, v, pos, block_size, top_k)` 强制保留首块（Attention Sink）与当前局部未满块，并在严格早于当前块的候选历史块中按地标内积选出前 `top_k` 块拼接求精确 softmax，验证绝不读取未来位置且稀疏读取字节按比例下降 |
| **N04** 分层 KV 缓存（HBM ↔ Host DRAM）异步预取水线与页置换 | `["E02", "L02"]` | `N04-quiz` (`quiz`)<br>`N04-code` (`code`, `simulated`, `n04-tiered-kv-offload-v1`) | 利用前序层计算窗口提前通过 PCIe 拉取后续层冷会话 KV 页：微步骤 ① `layer_prefetch_exposed_stall(compute_per_layer_ms, page_bytes, pages_per_layer, pcie_gbps, lookahead_layers)` 计算预取跨度下的暴露等待毫秒数、② `two_tier_kv_table_step(hbm_cap, ops)` 模拟 HBM 与主机内存两级页表命中、换入与只读干净页免回写直接丢弃（Clean Eviction） |

- **新增术语（8 项，每项独立类比）**：`linear-attention-state`、`chunkwise-parallel-scan`、`sliding-window-ring-buffer`、`hybrid-attention-schedule`、`attention-sink-block`、`landmark-block-selection`、`pcie-kv-prefetch`、`clean-page-eviction`。

---

## 2. 阶段二（`v2.2.0` 层）：阶段 O —— 多模态视觉语言系统、动态分块折叠与异构负载均衡（`O01–O04`）

### 2.1 单源多模态异构流水线模拟器：`src/sim-stage-o.ts` + `src/components/MultimodalPipelineExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'O'`，`SimulatorWidgetKind` 新增 `'multimodal-pipeline'`（挂载于 `O02` 讲义与 `O02-sim`）。
- **模型内容**：对比不同图像分辨率分块上限、空间 `2×2` 词元折叠开关、视觉特征缓存命中率以及多卡数据并行分配策略（随机分片 vs 按耗时模型贪心均衡）对 ViT 编码耗时、LLM 序列长度二次方开销及 DP 同步屏障等待的影响。

### 2.2 阶段 O 课程与容器评测规格（`O01–O04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_o.py` 与 `runtime/oracle_o.py`（其中 `O03-code` 接入 4 进程 Gloo）：

| 单元 | 前置 | 练习清单 | 核心实现与独立验证标准 |
| --- | --- | --- | --- |
| **O01** 动态高分辨率网格选择与 2×2 空间词元折叠（Pixel-Shuffle Merger） | `["A02", "F02"]` | `O01-estimate` (`estimate`, `scalar`)<br>`O01-code` (`code`, `cpu_measured`, `o01-anyres-merger-v1`) | 防止高清长宽比图像被强行拉伸或产生海量视觉词元：微步骤 ① `choose_anyres_tile_grid(img_h, img_w, tile_edge, max_tiles)` 在候选 `(gh, gw)` 网格中最大化有效覆盖面积并最小化填充浪费、② `pixel_shuffle_merge_2x2(patch_tokens, grid_h, grid_w)` 将 `[grid_h * grid_w, D]` 重排折叠为 `[(grid_h // 2) * (grid_w // 2), 4 * D]`，验证空间邻域 `[2, 2]` 对应顺序无跨行串位 |
| **O02** 多模态三维位置坐标（3D/2D Axial RoPE）与交错序列拼装 | `["C04", "O01"]` | `O02-sim` (`simulator`, `multimodal-pipeline`)<br>`O02-code` (`code`, `cpu_measured`, `o02-multimodal-rope-v1`) | 统一文本一维顺序与图像二维空间网格坐标：微步骤 ① `build_mrope_positions(segments)` 为文本段生成递增 `(p, p, p)`、为 `(H, W)` 图像段生成 `(t0, r, c)` 三轴坐标并正确推进后续文本起点 `t0 + max(H, W)`、② `apply_axial_2d_rope(x, row_pos, col_pos, inv_freq)` 前半通道按行旋转、后半通道按列旋转，核对平移相对内积不变性 |
| **O03** 多模态图文混合批次跨卡贪心均衡与按词元加权归约 | `["D03", "K01", "O01"]` | `O03-estimate` (`estimate`, `time`)<br>`O03-code` (`code`, `cpu_measured`, `distributed-gloo`, `o03-vlm-dp-balance-v1`) | 解决“Rank 0 分到四张大图、Rank 3 只有纯文本短句”导致的严重长尾空等与梯度权重失真：微步骤 ① `greedy_balance_vlm_shards(costs, world_size)` 按预计负载降序贪心分配到当前最轻的 rank、② `weighted_token_dp_step` 在 **4 进程 Gloo** 中对各卡有效目标词元数不等的分片执行全局词元总数归一化 `all_reduce`，确保与单卡全批逐词平均梯度误差 `< 1e-6` |
| **O04** 多轮视觉问答编码特征内容寻址缓存（Embedding Cache） | `["J02", "O01"]` | `O04-quiz` (`quiz`)<br>`O04-code` (`code`, `cpu_measured`, `o04-vision-embed-cache-v1`) | 多轮对话反复携带同一张高分图时无需每轮重跑 ViT：微步骤 ① `vision_cache_lookup_or_store(cache, image_bytes, preprocess_tag, max_bytes, encoder_fn)` 以 `SHA-256(tag + bytes)` 为键维护字节上限 LRU 缓存（超单图上限时不入库直接返回）、② `splice_visual_embeddings(text_embeds, placeholder_spans, image_embeds)` 一次预分配输出张量将多段视觉特征精确嵌回占位区间 |

- **新增术语（8 项，每项独立类比）**：`dynamic-tile-grid`、`spatial-token-merging`、`multimodal-axial-rope`、`modality-load-imbalance`、`token-weighted-allreduce`、`vision-embedding-cache`、`content-addressed-digest`、`placeholder-span-splicing`。

---

## 3. 阶段三（`v2.3.0` 层）：阶段 P —— 底层内核代码生成、共享内存异或混洗与软件流水线（`P01–P04`）

### 3.1 单源共享内存混洗与多级流水模拟器：`src/sim-stage-p.ts` + `src/components/SwizzlePipelineExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'P'`，`SimulatorWidgetKind` 新增 `'swizzle-pipeline'`（挂载于 `P01` 讲义与 `P01-sim`）。
- **模型内容**：上半区展示 `8×8` / `16×16` 共享内存块在不同 `phase_bits`（`0 / 1 / 2 / 3`）异或混洗下的物理 Bank 编号网格，对比按行写入与按列转置读取的 Bank 冲突路数；下半区展示 `num_stages`（`1`～`4`）异步拷贝 `cp.async` 与计算单元重叠的周期甘特图及尾声融合省下的全局显存往返流量。

### 3.2 阶段 P 课程与容器评测规格（`P01–P04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_p.py` 与 `runtime/oracle_p.py`，`sweep-axes.ts` 新增 `'P03-code': { num_sms: [32, 64, 80, 108] }`：

| 单元 | 前置 | 练习清单 | 核心实现与独立验证标准 |
| --- | --- | --- | --- |
| **P01** 共享内存异或混洗（XOR Swizzling）消除转置 Bank 冲突 | `["B04", "B05"]` | `P01-sim` (`simulator`, `swizzle-pipeline`)<br>`P01-code` (`code`, `simulated`, `p01-xor-swizzle-v1`) | 在不浪费 Padding 字节的前提下同时满足按行写与按列读零冲突：微步骤 ① `xor_swizzle_col(row, col, group_rows, mask_bits)` 计算可逆混洗列坐标 `col ^ ((row // group_rows) & ((1 << mask_bits) - 1))`、② `audit_swizzled_tile_banks(tile_h, tile_w, num_banks, mask_bits)` 检验映射在单行内构成双射（无地址覆盖）且同一列跨行读取落在互异 Bank 上 |
| **P02** 异步拷贝多级软件流水线（Multi-Stage `cp.async` Ring）编排 | `["F03", "L04"]` | `P02-estimate` (`estimate`, `scalar`)<br>`P02-code` (`code`, `simulated`, `p02-async-pipeline-v1`) | 生成双缓冲/三缓冲环形槽位预取指令序列：微步骤 ① `emit_software_pipeline_schedule(num_tiles, num_stages)` 按序生成预热段（Prologue）、稳态循环（Steady State）与排空段（Epilogue）的 `(op, k_tile, buf_slot, max_inflight)` 事件表、② `verify_pipeline_hazards(schedule, num_tiles, num_stages)` 严格核验每次 `compute` 前目标块已完成等待（无 RAW 冒险）且每次 `load` 覆写槽位前上一轮消费已结束（无 WAR 冒险） |
| **P03** 波次量化（Wave Quantization）尾波损耗与 Stream-K 均衡分解 | `["B03", "P02"]` | `P03-estimate` (`estimate`, `scalar`)<br>`P03-code` (`code`, `cpu_measured`, `p03-stream-k-split-v1`, `requiresPrediction: true`) | 当输出分块数略超 SM 整数倍时（如 `84` 个块跑在 `80` 个 SM 上），传统按块切分会让第二波 `95%` 的 SM 闲置：微步骤 ① `wave_quantization_utilization(num_output_tiles, num_sms)` 计算传统静态分波有效占用率、② `stream_k_partition_iters(num_output_tiles, k_iters, num_sms)` 将全部 `num_output_tiles * k_iters` 次内积步连续均分给各 SM，并执行跨 SM 局部累加块归并，核对数值与标准矩阵乘一致且最大单 SM 步数差 `<= 1` |
| **P04** 寄存器累加器在线尾声融合（Epilogue Fusion：门控激活与动态量化） | `["F02", "I01"]` | `P04-quiz` (`quiz`)<br>`P04-code` (`code`, `cpu_measured`, `p04-epilogue-fusion-v1`) | 避免把巨大的 FP32 累加结果写回全局显存再重读做激活与量化：微步骤 ① `unfused_linear_gate_quant(x, w_gate, w_up, bias)`、② `tiled_epilogue_swiglu_int8(x, w_gate, w_up, bias, row_block)` 在行分块片上缓冲内完成双路累加、`silu(gate) * up` 及每行对称 INT8 量化直接落盘，通过受监控数组核验全局显存写入字节缩减 `>= 3.5x` 且输出编码完全一致 |

- **新增术语（8 项，每项独立类比）**：`xor-bank-swizzling`、`bijective-tile-mapping`、`software-pipeline-prologue`、`inflight-commit-group`、`wave-quantization`、`stream-k-decomposition`、`epilogue-fusion`、`register-accumulator-residency`。

---

## 4. 阶段四（`v2.4.0` 层）：阶段 Q —— 多租户 LoRA 服务、Agent 挂起缓存决策、亲和路由与 SLO 准入（`Q01–Q04`）

### 4.1 单源多实例前缀亲和路由与 SLO 模拟器：`src/sim-stage-q.ts` + `src/components/ClusterRouterExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'Q'`，`SimulatorWidgetKind` 新增 `'cluster-router'`（挂载于 `Q03` 讲义与 `Q03-sim`）。
- **模型内容**：对比轮询（Round-Robin）、最短队列（Least-Queue）、纯前缀哈希粘滞（Sticky Prefix）与带负载上界前缀亲和（Bounded-Load Prefix Router）四类七层网关策略在热点共享前缀流量下的全局缓存命中率、单实例排队倾斜度、P99 首词延迟与双指标达标率（SLO Goodput %）。

### 4.2 阶段 Q 课程与容器评测规格（`Q01–Q04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_q.py` 与 `runtime/oracle_q.py`：

| 单元 | 前置 | 练习清单 | 核心实现与独立验证标准 |
| --- | --- | --- | --- |
| **Q01** 多租户异构批量（Multi-LoRA SGMV）分段聚集与散射矩阵乘 | `["G02", "I03"]` | `Q01-estimate` (`estimate`, `bytes`)<br>`Q01-code` (`code`, `cpu_measured`, `q01-multi-lora-sgmv-v1`) | 同一连续批处理内混合十余个不同业务微调适配器：微步骤 ① `group_tokens_by_adapter(adapter_ids)` 生成排序置换索引与非负有效适配器的连续区间段 `(adapter_id, start, end)`（`adapter_id == -1` 仅跑共享基座不乘低秩分支）、② `multi_lora_sgmv_forward(x, w_base, a_bank, b_bank, adapter_ids, scales)` 共享一次基座矩阵乘，再按段批量计算 `(x_seg @ A_id) @ B_id * scale` 散射加回原位，验证与逐样本独立推理误差 `< 1e-6` |
| **Q02** Agent 外部工具调用等待期的 KV 留存、换出与丢弃重算决策 | `["J02", "N04"]` | `Q02-estimate` (`estimate`, `time`)<br>`Q02-code` (`code`, `simulated`, `q02-agent-kv-retention-v1`) | 当 Agent 发起网页检索或代码沙箱执行停顿 0.5～30 秒时，死锁占着 HBM 页会挤爆并发，盲目丢弃又会在返回时重算几万词前缀：微步骤 ① `critical_pause_threshold_sec(seq_tokens, kv_bytes_per_tok, prefill_tok_per_s, hbm_byte_sec_cost, compute_sec_cost)` 推导驻留成本与重算成本相等的临界等待秒数、② `simulate_agent_pause_pool(events, hbm_pages, pcie_pages_per_s, prefill_pages_per_s)` 按临界策略执行 `pin` / `swap` / `recompute` 并统计总完成耗时与拒绝率 |
| **Q03** 带负载上界的缓存亲和全局路由器（Bounded-Load Prefix Router） | `["E02", "J02"]` | `Q03-sim` (`simulator`, `cluster-router`)<br>`Q03-code` (`code`, `simulated`, `q03-bounded-prefix-router-v1`, `requiresPrediction: true`) | 兼顾跨实例前缀缓存命中与防热点打爆：微步骤 ① `score_replica_affinity(prefix_blocks, replica_caches, replica_loads, hit_weight, load_penalty)` 计算每个实例的“省下重算收益 − 排队惩罚”净得分、② `route_stream_bounded_load(requests, num_replicas, imbalance_factor, cache_cap_blocks)` 在实例活跃负载不超过 $\lceil c \cdot \text{mean\_load} \rceil$ 的硬约束下选择最高分实例并维护各实例前缀块集合，验证热点请求零过载且缓存命中显著高于轮询 |
| **Q04** 双阶段服务等级目标（TTFT + TPOT Goodput）核算与超时早停准入 | `["E02", "X01"]` | `Q04-quiz` (`quiz`)<br>`Q04-code` (`code`, `simulated`, `q04-slo-admission-v1`) | 区分原始吞吐与真正满足用户体验的有效吞吐（Goodput）：微步骤 ① `compute_slo_goodput_metrics(request_logs, ttft_limit_ms, tpot_limit_ms)` 分别统计首词达标率、词间最大/均值达标率及双达标请求占比、② `deadline_aware_admission(arrivals, service_ms, max_ttft_ms)` 在入队前根据当前队列预计等待时间提前拦截注定违约的请求（Early Shedding），避免无效消耗拖垮后续正常请求 |

- **新增术语（8 项，每项独立类比）**：`segmented-gather-matmul`、`lora-adapter-bank`、`agent-tool-pause`、`memory-byte-second-footprint`、`prefix-affinity-routing`、`bounded-load-cap`、`slo-goodput`、`early-load-shedding`。

---

## 5. 阶段五（`v2.5.0` 层）：阶段 R —— 大规模集群可靠性、静默数据损坏、慢链路隔离与确定性归约（`R01–R04`）

### 5.1 单源千卡集群有效产出与检查点周期模拟器：`src/sim-stage-r.ts` + `src/components/ReliabilityGoodputExplorer.tsx`
- 扩展 `Lesson.stage` 支持 `'R'`，`SimulatorWidgetKind` 新增 `'reliability-goodput'`（挂载于 `R02` 讲义与 `R02-sim`）。
- **模型内容**：输入集群总卡数（`64`～`16384`）、单卡平均无故障小时数、重启与热备接管秒数、检查点总字节与落盘方式（同步停机写盘 vs 主机内存两阶段异步转储），绘制有效训练产出率随检查点间隔分钟数变化的凸峰曲线并标出 Young-Daly 最优周期点。

### 5.2 阶段 R 课程与容器评测规格（`R01–R04`，+4 单元 / +8 练习 / +4 容器题）
新增 `runtime/infra_sim/stage_r.py` 与 `runtime/oracle_r.py`（其中 `R02-code` 接入 4 进程 Gloo）：

| 单元 | 前置 | 练习清单 | 核心实现与独立验证标准 |
| --- | --- | --- | --- |
| **R01** 算法级容错（ABFT 行列校验和）捕获与修复矩阵乘静默位翻转 | `["A03", "G04"]` | `R01-estimate` (`estimate`, `scalar`)<br>`R01-code` (`code`, `cpu_measured`, `r01-abft-sdc-v1`) | 硬件电压波动造成计算单元单点静默算错（SDC）时既不抛异常也不崩溃：微步骤 ① `abft_encode_checksums(a, b)` 构造列求和行向量 $a_c = \mathbf{1}^\top A$ 与行求和列向量 $b_r = B \mathbf{1}$、② `abft_detect_and_repair(c_corrupted, a_c, b_r, a, b, tol)` 利用残差 $\Delta_r = C\mathbf{1} - A b_r$ 与 $\Delta_c = \mathbf{1}^\top C - a_c B$ 在 $O(M+N)$ 内精确定位单元素损坏坐标 `(i, j)` 并用差值原地修复，验证修复后误差 `< 1e-5` |
| **R02** 分布式灰度慢链路（Gray Failure）多轮配对探测与故障边定位 | `["D02", "G04"]` | `R02-sim` (`simulator`, `reliability-goodput`)<br>`R02-code` (`code`, `cpu_measured`, `distributed-gloo`, `r02-gray-link-probe-v1`) | 单条光模块误码重传会让整个全局 Ring All-Reduce 被拖慢十倍却不知哪两张卡之间出了问题：微步骤 ① `generate_round_robin_matchings(world_size)` 为偶数进程构造 $W-1$ 轮无冲突全配对探测表、② `probe_and_locate_slow_pair` 在 **4 进程 Gloo** 中对受测点对点交换计时并汇总矩阵，准确返回被注入延迟退化的唯一进程对 `(u, v)` |
| **R03** 两阶段异步检查点（Async Checkpoint）写时快照栅栏与原子提交 | `["G04", "L01"]` | `R03-quiz` (`quiz`)<br>`R03-code` (`code`, `cpu_measured`, `r03-async-ckpt-fence-v1`) | 后台线程异步写盘期间若主线程直接执行下一步 `optimizer.step()` 原地改写权重，落盘文件会变成“前半张量第 100 步、后半张量第 101 步”的撕裂废片：微步骤 ① `stage_immutable_cpu_snapshot(state_dict)` 在释放训练步栅栏前完成独立内存拷贝并返回深拷贝缓冲与摘要、② `atomic_commit_checkpoint_dir(target_dir, step, staged_buffers)` 先写 `.tmp` 分片并校验字节与 SHA-256，最后原子重命名写入 `manifest.json`，验证并发原地篡改原张量不影响已落盘第 `step` 步快照 |
| **R04** 浮点非结合律与固定分叉树形归约消除训推对数概率偏差 | `["A03", "K02"]` | `R04-estimate` (`estimate`, `scalar`)<br>`R04-code` (`code`, `cpu_measured`, `r04-deterministic-reduce-v1`, `requiresPrediction: true`) | 强化学习中同一条序列在 `batch=1` 与 `batch=8` 或不同分块切分下因浮点加法顺序变化产生 `1e-3` 级 logprob 漂移，触发重要性采样比率震荡：微步骤 ① `measure_reassociation_drift(values)` 对比顺序左结合累加与逆序累加的舍入差、② `fixed_leaf_pairwise_logsumexp(logits_2d, leaf_width=16)` 先以固定叶宽 `16` 分组并按固定二叉树归约最大值与指数和，验证无论输入批次如何重排或拼接旁路样本，单条样本输出的 logprob 逐比特完全一致（`0.0` 差异）！ |

- **新增术语（8 项，每项独立类比）**：`silent-data-corruption`、`abft-checksum-invariant`、`gray-link-degradation`、`round-robin-link-probing`、`torn-checkpoint-hazard`、`two-phase-snapshot-fence`、`floating-point-nonassociativity`、`batch-invariant-reduction`。

---

## 6. 阶段六（`v3.0.0` 旗舰收官层）：阶段 S 综合故障排查第三季（`S01–S04`）+ Workbench 3.0 六大平台工程系统

### 6.1 阶段 S：跨模块综合故障排查工程第三季（`S01–S04`）+ 单源注意力稀疏掩码探索器
- 扩展 `Lesson.stage` 支持 `'S'`，`SimulatorWidgetKind` 新增 `'attention-pattern'`（`src/sim-stage-s.ts` + `src/components/AttentionPatternExplorer.tsx`，挂载于 `S01` 讲义：并排可视化全因果、装箱块对角、滑窗加首块锚点、块稀疏 Top-$K$ 四种 $S \times S$ 可见性网格、有效计算密度占比与越界泄漏检测）。
- 新增 `runtime/infra_sim/stage_s.py` 与 `runtime/oracle_s.py`，完成 **4 套多文件故障排查单元（每单元含 1 道定量/概念题 + 1 道双根因多文件排查工程，全课程多文件工程增至 12 套）**：

| 单元 | 前置 | 多文件工程结构 | 复合工程缺陷与验收门禁 |
| --- | --- | --- | --- |
| **S01** 故障排查：长上下文滑窗回绕错位与块稀疏未来词泄漏 | `["H01", "N02", "N03"]` | `S01-code` (`s01-hybrid-leak-incident-v1`)<br>`ring_kv.py` (✏️), `sparse_topk.py` (✏️), `longctx_harness.py` (🔒) | ① `ring_kv.py` 在序列超过窗口 $W$ 回绕覆写后，仅截取了前 `step` 项而非 `min(step + 1, W)` 个有效槽位导致越界或漏读新词；② `sparse_topk.py` 选块打分时未屏蔽块起始位置 `> pos` 的未来块，造成验证困惑度虚假暴跌而自回归生成完全崩溃。修复后因果扰动测试零敏感且长序列结果与基准精确一致 |
| **S02** 故障排查：多模态空间折叠错行与四卡空图像分片梯度失衡 | `["H02", "O01", "O03"]` | `S02-code` (`distributed-gloo`, `s02-vlm-shard-incident-v1`)<br>`patch_merger.py` (✏️), `vlm_dp_sync.py` (✏️), `vlm_driver.py` (🔒) | ① `patch_merger.py` 执行 `2×2` 折叠时直接按一维连续每 4 个词元分组而非 `(H//2, 2, W//2, 2, D)` 转置，把上一行末尾与下一行开头拼在一起；② `vlm_dp_sync.py` 对各卡本地平均损失直接取 4 卡算术平均，而非按各卡真实有效目标词元数加权归约，导致短文本卡梯度被放大数倍。修复后 4 进程 Gloo 训练与单卡全批逐元素一致 |
| **S03** 故障排查：Multi-LoRA 未排序分段错配与挂起会话重复归还页 | `["H03", "Q01", "Q02"]` | `S03-code` (`s03-lora-agent-incident-v1`)<br>`sgmv_dispatch.py` (✏️), `session_pool.py` (✏️), `router_harness.py` (🔒) | ① `sgmv_dispatch.py` 对交错出现的 `[adapter_1, adapter_2, adapter_1]` 做了排序聚集前向，散射加回时却直接加在了排序下标而非逆置换原位置上；② `session_pool.py` 在会话由 `pin` 降级转入 `swap` 时已释放一次 HBM 页，请求超时终止时又对同一批页号重复归还空闲栈，引发两个新请求分配到同一物理页互相覆写！修复后零页号冲突且多租户输出精确对齐 |
| **S04** 故障排查：异步检查点原地更新撕裂与 ABFT 列校验维转置误报 | `["H04", "R01", "R03"]` | `S04-code` (`s04-ckpt-sdc-incident-v1`)<br>`async_snapshot.py` (✏️), `abft_guard.py` (✏️), `fault_injector.py` (🔒) | ① `async_snapshot.py` 仅复制了字典外壳而保留底层共享内存视图，主线程原地减去学习率更新导致保存出的快照混入半步新权重；② `abft_guard.py` 计算列校验残差时搞混了行求和与列求和轴，在非方阵 `[M, N]` 上触发维度报错或定位坐标 `(i, j)` 颠倒。修复后快照与步边界完全一致且单点位翻转 100% 精准复原 |

- **新增术语（8 项，每项独立类比）**：`ring-wraparound-indexing`、`future-block-leakage`、`row-major-transpose-stride`、`inverse-scatter-permutation`、`double-free-page-aliasing`、`shallow-dict-aliasing`、`non-square-checksum-axes`、`attention-density-ratio`。

---

### 6.2 Workbench 3.0 六大平台工程新特性（严格沿用官方 DSH 视觉规范）

1. **量纲感知算账草稿器（`src/scratchpad.ts` + `src/components/FormulaScratchpad.tsx`）**：
   - 纯 TypeScript 手写递归下降解析器（**严禁 `eval` 或 `new Function`**），原生支持带单位的四则与幂运算（如 `(2 * 32 * 4096 * 128 * 2 B) / (2000 GB/s)`、`6 * 70e9 FLOPs * 4096 / (8 * 312 TFLOP/s)`、`128 * 1 B + 4 * 2 B in B`）：
     - 自动追踪字节、浮点运算次数、算力速率、带宽、时间与词元速率的量纲乘除相消，对不兼容加减（如 `16 GiB + 4 ms`）给出明确量纲诊断；
     - 顶栏新增紧凑的“算账草稿 / Scratchpad”按钮（使用 `Icons.tsx` 新增的单色计算器线性图标），并在 `estimate` 估算题面板内支持折叠展开，支持将最近 20 条算式保存在 `kv` 表 `'scratchpadHistory'` 及一键填入估算输入框；
     - 在 `CommandPalette`（`Ctrl+K`）中输入以 `=` 开头的算式时，直接内联实时显示量纲换算结果并支持回车复制。
2. **架构推演台 A/B 双方案并排对比（升级 `src/blueprint.ts` + `src/components/BlueprintCalculator.tsx`）**：
   - 在第四主标签页 `架构推演台` 增加可选的“开启方案 B 对照 / Compare Plan B”开关：并排对比两套架构（如 `70B Dense BF16 混部` 对照 `236B MoE FP8 PD 分离`），自动输出每卡显存差值、机间流量比值、单步/首词加速倍率与主导瓶颈迁移提示，支持导出双栏对照评审单 Markdown。
3. **多文件工程模块调用图谱栏（`src/project-graph.ts` + 升级 `MultiFileEditor.tsx`）**：
   - 静态扫描多文件工程中各 `.py` 模块间的 `import` / `from <mod> import <fn>` 引用关系，在文件标签栏上方渲染紧凑的单色 SVG 模块调用链条（标明只读驱动如何调用各可编辑模块及跨模块依赖），点击任意模块节点直接切换至对应文件标签（注意保持既有 `.ail-project` 内 `button.ail-btn.last()` 仍为“恢复本文件的初始故障”按钮，避免破坏既有浏览器自动化定位！）。
4. **自适应间隔复习与薄弱域靶向推荐（`src/spaced-review.ts` + 升级 `RecordsView.tsx`）**：
   - 升级复习调度机制：记录连续独立通过次数 `streak`（按 `1h -> 1d -> 3d -> 7d -> 21d` 指数拉长复习间隔，兼容既有无 `streak` 字段的旧 `ReviewItem`），并在学习档案页根据能力雷达自动列出“优先补强建议（基于未完成或仅辅助通过的前置核心单元）”及按阶段/数据来源过滤证据表。
5. **单次实验可复现实验卡导出（`src/repro-bundle.ts` + 升级 `ActivityView.tsx` / `RunComparison.tsx`）**：
   - 在已完成运行面板与双运行对照台增加“导出复现卡 / Export Repro Card”按钮，生成含环境镜像摘要、固定种子、参数配置、与起始模板的源码行级 Diff 及全部检验/指标表的独立 Markdown 实验卡片。
6. **十七维实证能力雷达、16 题分层起点自测与 8 条岗位路径**：
   - `src/diagnostics.ts`：新增 `N`（长上下文与混合注意力）、`O`（多模态视觉语言系统）、`P`（底层内核与流水编排）、`Q`（多租户与 Agent 服务）、`R`（集群容错与确定性计算）5 个能力域，并将 `H + M + S` 共 12 套排障单元归入 `线上故障排查` 域，形成覆盖全部 **82 单元** 的 **17 维能力图谱**；可选起点自测扩充为 **16 题**，同时在 `assessPlacement` 与 `placementDraft` 中完整兼容旧库已保存的 **8 题（`v1.0`）** 与 **12 题（`v2.0`）** 答案数组；
   - `src/tracks.ts`：扩充至 **8 条岗位专精路径**（新增 `长上下文与多模态系统` 与 `底层内核与集群高可用`）。

---

## 7. 最后收尾阶段：统一更新既有测试并执行唯一一次最终验证

仅当阶段一至阶段六的所有代码、样式、Python 运行时与双语课程 JSON 全部编写完成后：

1. **在既有测试文件中一次性同步常量与文风门禁（不新增多余测试运行器）**：
   - `tests/curriculum-quality.test.ts`：同步单元数 `82`、练习数 `165`、非 Stage A 代码题 `70`、微步骤函数签名总数 `142`、多文件工程数 `12`、术语数 `154`；**同时在该文件内新增反模板与去 AI 化断言**：校验全部 82 课 `summary.zh !== objectives[0].zh`、全表 154 个术语 `analogy.zh` 与 `analogy.en` 零重复、英文零 `means the following in this lab.` 与零 `\bImagine\b`、中文零 `在练习中分两步复现。` 与正文零句号后半角空格；
   - `tests/platform.test.ts` & `tests/explorer-ssr.test.ts`：同步 82 单元 / 165 练习 / 154 术语 / 21 模拟器 / 8 路径 / 17 能力域 / 16 题自测断言，补充对 `scratchpad.ts`（含非法量纲拒绝与无 `eval` 校验）、A/B 推演对比、`project-graph.ts` 及 `sim-stage-n/o/p/q/r/s.ts` 的纯函数测试；
   - `tests/ui-browser-real.mjs`：`visualSelector` 补齐 6 个新模拟器使去重总数为 `21`，`.ail-radar tbody tr` 行数更新为 `17`，起点自测点击更新为 `16` 题，并顺手核验顶栏算账草稿器与推演台双方案对比无横向溢出；
   - `tests/upgrade-chain.mjs`：在历史升级链中加入 `2.0.0`（`8294e91`）与 `2.0.1` 基线提交，末尾候选设为 `['3.0.0', null]`，核对 8 题与 12 题历史自测、书签及推演方案无损保留。
2. **执行唯一一次最终验证**：
   - 若本机 Docker Desktop 正在运行，执行完整 `node scripts/check.mjs --full`（覆盖全部 78 道真实容器 `reference=passed` / `starter=failed`、21 模拟器浏览器八组合、15 代同库升级、七包共存与官方 Desktop `0.2.2-rc.5` 全量 82 课验收），确认 `docker ps -a --filter "name=ai-infra-lab-"` 为空；
   - 若执行收尾验证时 Docker Desktop 未启动，则完整跑通 `node scripts/check.mjs`（构建、全量单测与课程/文风门禁、打包审计、双宿主空缓存离线安装）及不依赖容器预热的真实 Edge 浏览器 21×8 布局与交互校验，并在说明中如实标注容器实测待守护进程开启后复核；
   - 运行 `git diff --check` 确保零空白告警，提交清晰的 `v3.0.0` 封版 commit，并编写简明平实的 `docs/ai-infra-lab/V300_RELEASE_NOTES.md`。
