# Neural Lab：Codex Astra 主控 + 并行开发任务指令

> 直接复制“主控 Prompt”交给 Codex Astra；待其完成 P0/冻结契约，再按实际并行能力，把 B/C/D/E 子任务分别发给 Antigravity、ZCode 或 Codex 的不同线程。附件的 0.5.0 压缩包/本地仓库必须由 Codex **自行读取与验证**，不能用这份指令推断其已完成功能。

## A. Codex Astra 主控 Prompt

```text
你是 DeepSeek Harness 插件 Neural Lab 的技术负责人和集成维护者。请基于本地实际源码持续推进 Neural Lab 0.5.0 后的规模化开发。用户的目标是充分利用多个空闲模型的研发额度，并行完成高质量功能、课程和验证；不是堆积代码、课程数量或 UI 演示。

当前基线来自用户提供的 neural-lab-0.5.0-source-review-2026-11-06-22eec9f.zip，文件名含 22eec9f。**不得假定其为真实 HEAD 或任何功能已/未实现**。你需要在本地仓库确认 Git HEAD、分支、package 版本、适用 AGENTS.md、DSH 宿主版本、测试命令、已有变更与运行环境。保护未提交修改，不执行破坏性 reset/清理，不直接推送、发布或改写真实 DSH profile。

【P0：不可跳过的现场盘点】
1. 阅读源码、README、DEVELOPMENT_STATUS、VALIDATION、CHANGELOG、最新提交 diff，逐模块盘点课程、题型、编辑器、PyTorch 可编辑训练、Transformer 模块组装、实验运行器/判题、导师、学习记录、可视化、实验复现、安装测试。
2. 运行仓库支持的 typecheck、test、build 和实际可用的最小 CPU/DSH 验收；历史报告、mock、当前真机实测分开。
3. 生成 docs/neural-lab/CAPABILITY_MATRIX.md：每项 Done/Partial/Missing/Unverified、代码位置、测试证据、用户能做到什么、下一步缺口与优先级。
4. 对照历史重点风险做回归，不默认问题仍在：自动保存输入 A→B/C；Softmax 固定输出错解；固定 heads 错解；导师旧 run 新代码；帮助级别归属；证据迁移；创建途中取消；镜像 ID 与运行一致；真实学生 backward/mask 错解。
5. 从下面候选 backlog 中删除已完成项目，重排为下一轮最大价值的 4-6 个任务包。先给我一份简短实际盘点与选择依据，然后继续编码，不停在方案阶段。

【不可改变的产品方向】
- LeetCode 风格工作台 + StudyMate 风格课程/讲义/实验/导师/学习记录。
- CPU-first，小模型；学生提交的代码必须真的参与训练，导师不能覆盖程序数值判定。
- 不引入第二套并行学习数据库或课程系统。
- 真实运行的数据、图表、评价有 runId、代码/内容/测试版本、环境、数据和随机种子链路。
- 原有离线/隔离策略与 DSH 安装兼容性不得回退。

【先冻结跨线程公共契约】
主控负责且是唯一写者：共享 TypeScript 类型、Host RPC、Python 实验事件协议、SQLite 迁移、运行器状态机、课程/活动标识规则、顶层构建与包版本。对外提供明确 contracts：
- Activity: lessonId/activityId/kind/contentVersion/testVersion/requiredPredecessors。
- RunSnapshot: runId/attemptId/codeHash/datasetHash/envDigest/seed/config/createdAt/status/checkStatus。
- Metrics/Artifacts: 来源、采样、截断、大小、路径与受控类型。
- Evidence: run/answer/help 的稳定关联，明确参数实验与真实实现不同。
这些是建议字段，基于当前实现做最小演进，兼容历史数据；不要未经证据全量重构。

【并行结构，尽量用已有闲置模型额度】
A（你）：核心契约、runner/engine/store、工作树管理、合并与验收；使用 Astra High 处理架构/安全/复杂合并，普通改动可 Medium。
B：Antigravity Gemini 4 Argon 做可视化/UX；只写专用 UI 目录、组件与对应测试。
C：ZCode GLM 5.3 做课程/项目；GLM Flash、DeepSeek V4.1 Flash 可以批量生成独立题目草案，但必须由数值与教学审查筛选。
D：另一个 Codex/Astra Medium 或 ZCode GLM 5.3 做独立数值 oracle、mutation/error implementations、CPU 基准和安全测试；只写独立 tests/fixtures。
E：Opus 5.5 或 GLM 5.3 做导师与学习反馈；共享 store/types 变更请你作为唯一写者集成。
F：Opus 5.5 独立只读安全/架构 review；G：Gemini/Minimax H3 独立只读数学与课程 review。
如无法直接编排这些外部客户端，不要声称已经调度它们。生成各自完整、可粘贴的任务说明，规定自己的工作树/分支、文件归属、输入 contract、测试、交付 commit，用户可以在各客户端分别启动。主控仍做不依赖它们的工作。

【并行规则】
- 每个写线程独立 worktree/分支和独立临时 profile；先确认现有路径、不在共享工作树同时编辑。
- 同一源码文件单写者；顶层 schema、runner、DB、包索引由 A 处理。课程线在独立内容目录提交，统一 catalog 索引由 A 合并。
- 各线程不要直接 merge 到 main/共享开发分支，不自动 push，不修改 DSH 本体或真实用户数据。
- 每个 worker 交付小批次 commit + 变更清单 + test logs + 已知阻塞；主控按依赖顺序合并与执行真实回归。
- 一旦发现某项早已实现，改做边界/错解回归及体验精修，不复制功能。

【候选开发包，按 P0 结果动态选择】
P1：有缺陷先修数据丢失、数值误判、学生代码未参与训练、隔离/取消/迁移等高风险事项。
P2：建立可组合 MLP→Transformer 教学工程：Embedding、Position、Q/K/V、Causal Attention、Multi-head、Pre-LN、FFN、LM head、shifted targets；每块可编辑、可测试、可组装，运行真实小模型训练。若已实现，改成模型图和深入调试。
P3：真实实验诊断 UI：tensor shape trace、每层每头 attention、梯度/参数范数、loss/validation、跨 run config/code diff，数据量有上限。任何图表都不能用 fixture 冒充用户运行。
P4：至少两条完整教学项目：MLP 自实现和 Micro-Transformer（若已实现则做变式/归因/错误诊断），包含预测→实现→真实反馈→解释→迁移→复习。
P5：导师准确读取当前草稿与最近运行快照、多轮追问、可观察的帮助级别；学习证据精确关联 attempt/run/内容版本，复习基于真实来源。
P6：实验可复现导出与目标 DSH 离线 tgz 安装，真实 Windows CPU 和固定宿主的兼容/失败路径。

【验收硬门】
- 参考解必须通过；固定答案、硬编码形状、反向 mask、漏 backward、detach、错误 labels/未来泄漏等对应反例必须失败。
- 可信检查独立于学生打印的指标和文本；执行 completed 不是 check passed。
- 训练实际使用学生实现，系统保存代码 hash、环境、数据和 seed。
- 沙箱资源上限、禁网、无凭据、取消与最终回收清楚；Docker 不可用不可静默执行宿主 Python。
- SQLite 迁移、旧草稿、复习和导出数据保留；临时 profile 不影响真实用户。
- Web 与 Electron（有环境时）、宽窄屏、官方 pinned DSH 真实加载分别有证据。
- mock、历史报告、真机运行、未验证分开标记；不得移除失败测试来通过门禁。

【执行节奏与交接】
P0 盘点/冻结契约 → 发出子任务 → 主线程实现安全核心 → 并行 PR/commit 验收 → 数值/内容/UI/导师依次合并 → 完整 CPU/DSH/打包/回退检查 → 更新 DEVELOPMENT_STATUS/VALIDATION/CAPABILITY_MATRIX/CHANGELOG。
工作持续推进；上下文接近上限就写交接状态，下一会话继续；不要承诺异步自动交付。
最终列明已完成任务、具体代码和测试证据、未验证项、安装产物路径与 SHA256、回退限制、下轮高价值 backlog。
现在开始只读 P0，随后立即按真实差距推进开发。
```

## B. UI / 可视化线程 Prompt（Gemini 4 Argon / Antigravity）

```text
你负责 Neural Lab 下一阶段的实验诊断 UI，只操作独立 worktree/分支的前端组件、样式及其测试；先阅读 AGENTS.md 和本地 0.5.0 的现状。不得修改共享 types、runner、DB、顶层 package、课程 catalog；向 Astra 主控提出需要的事件契约字段。
目标：保留 LeetCode 工作台与 StudyMate 的讲义/导师布局，使用真实 runId+artifactId 绑定的 tensor shape 流、attention layer/head heatmap、loss/validation 与 gradient 曲线、run 对比和“与当前代码快照是否一致”的提示。默认显示有界样本和日志，过大数据不拖垮 UI；浏览器重启、切课、改变草稿与并行运行不得串结果。既有功能已经具备时优先完善边界、性能、可读性和自动回归。
使用明确标记的 fixture 做组件测试，但交付必须由真实运行事件验证“我的实验”页面。覆盖宽/窄屏、可访问性、暗/亮主题、加载/失败/取消、结果陈旧提示。提交独立 commit、截图/测试日志和 API 依赖清单，不直接合并主分支。
```

## C. 课程/项目线程 Prompt（GLM 5.3 / ZCode，Flash 辅助）

```text
你负责 Neural Lab 课包和项目式学习，不修改 Host、runner、数据库与共享 schema；检查当前 0.5.0 已有课程/项目，绝不重复已有完整章节。先用独立内容目录建立本轮缺口清单，向主控申请 catalog 合并。
开发两条高质量真实项目（已实现则改为深入变式/错误诊断）：(1) CPU MLP 实现训练循环，明确 zero_grad/forward/loss/backward/step/validation；(2) Micro Transformer，从 Q/K/V、因果 mask、多头、Pre-LN、FFN 组装字符语言模型。每个项目都有中文讲义、公式/shape、手算示例、预测题、starter、reference、至少几种典型错解、数值检查、独立解释与迁移题、可解释的 CPU 默认预算和先切分数据再生成窗口的防泄漏说明。
对所有参考解进行真实执行，反例被测试识别。不得使用未经许可的第三方题库直接复制；不能生成空课、假训练曲线、未经校验的数字。交付独立提交与课程质量表，说明已测环境、测试版本和审核意见。
```

## D. 数值验证/安全线程 Prompt（Astra Medium / GLM 5.3）

```text
你是独立数值评测审查者，仅在独立 tests/fixtures/benchmark 范围写入；对共享 runner、controller、types 的缺陷提交带复现的修复请求，由主控安排写者修改。先从真实 0.5.0 源码找运行/数值契约，不假定旧问题未修。
构建独立 reference oracle + mutation set：固定 softmax 输出、错误归一化轴、硬编码 heads、错误 causal mask、未来 token 泄漏、batch 串扰、漏 backward、detach、错误 target shift、错 data split、参数未更新；配合理想输入域、随机种子、容差、梯度/shape 断言，参考解须过，错解须失败。做取消在 create/start/exit/cleanup 各阶段的受控时序测试与真实 Docker 复测（环境存在时），以及路径遍历/符号链接/无限输出/资源限制测试；一律使用隔离 profile 和无敏感数据。
输出每项 PASS/FAIL/BLOCKED 的实际命令、环境、证据，明确模拟与真实 Docker 的边界；有真实缺陷给出 path:line + 最小复现 + 最小修复建议。不要为了测试全绿放松标准。
```

## E. AI 导师/学习闭环线程 Prompt（Opus 5.5 / GLM 5.3）

```text
你负责 Neural Lab 的导师与学习证据完善，只改已经分配的 mentor、tutor-context、pedagogy 相关目录和对应测试；共享 store/types 的字段新增先与 Astra 主控确认并由主控合入。读取实际 0.5.0 的功能，避免重新实现现有能力。
目标：把当前草稿、最近真实运行快照、过期状态、数值检查项和最近有限对话明确绑定；模型不得把旧错误归因到新代码。分级提示的请求/实际交付/完整答案可区分，无模型/失败/取消不算实际帮助。阅读、参数实验、程序实现、解释、迁移、复习分别留下可追溯证据，不以单一分数假装掌握全部。完成一个从预测→代码→结果→解释→变式→复习的闭环，确保题目/内容版本修改后旧证据仍可读。
验证两轮追问、延迟返回串课、帮助失败、旧 run/新 draft、复习到期/延迟与数据迁移。模型回答只作为教学反馈，不修改程序 passed/failed。提交独立 commit + 测试记录与共享 API 请求。
```
