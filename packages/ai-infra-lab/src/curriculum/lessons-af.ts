import { defineUnit } from './authoring.ts'

export const af01 = defineUnit({
  id: 'AF01',
  prerequisites: ['AA02', 'AA03', 'AE04'],
  title: ['推理链服务栈全链路排障', 'End-to-end reasoning serving stack troubleshooting'],
  objective: [
    '联调思考预算规划、写时复制块树回收、过程奖励束剪枝与租户配额四个生产模块，消除长链推理 OOM 与内存泄漏。',
    'Coordinate think budgets, copy-on-write KV block reclamation, PRM beam pruning, and tenant quota admission to stop reasoning serving crashes.',
  ],
  summary: [
    '在线测试时算力集群把预算控制、KV 块树、PRM 剪枝器和租户配额串联在同一条关键路径上。任何一环出现引用漏扣、负数溢出或无锁扣费，都会放大为整群显存耗尽与尾延迟飙升。',
    'Production test-time compute clusters couple think budgets, KV trees, PRM pruners, and tenant quotas along one hot serving path. A single negative reserve or leaked refcount triggers cluster-wide OOM.',
  ],
  diagram: `\`\`\`text
request -> [quota_guard] -> [budget_ctrl] -> [kv_tree CoW] <-> [prm_pruner]
                                                                    |
                              capstone_driver integrates all 4 modules under surge load
\`\`\``,
  paragraphs: [
    [
      '独立测试单个模块往往风平浪静，直到高并发长思维链流量同时涌入在线推理服务网关，跨组件耦合故障才会瞬间暴露。当推理请求带上四千以上目标思考步长进入调度器时，若配额限流器未拦下超限租户请求，后端批处理器被迫吞入几十个八路分支搜索作业；假如此刻预算分配器没扣除最小回答长度造成思考期越界，过程奖励束剪枝又放行了低分滞后分叉，写时复制块池更因为重复释放校验缺失导致活跃物理页引用账目紊乱。四个微小的实现缺陷相互叠加，几秒钟内就能把整台多卡节点显存推向崩溃边缘。',
      'Individual unit tests often pass quietly until peak reasoning traffic hits the live gateway and exposes cross-module failure cascades. When burst requests demand thousands of internal thinking steps, missing tenant admission caps flood execution queues with parallel multi-beam expansions. If budget allocators omit minimum answer headroom, PRM beam pruners retain stalling trajectories past floor cutoffs, and copy-on-write KV trees fail to reclaim exclusive suffixes idempotently on prune, four mild module bugs multiply into immediate cluster HBM exhaustion and runaway tail latencies.',
    ],
    [
      '本次五文件全栈毕业排查将核心推理栈拆成四份清晰职责的可编辑模块加一个只读压测驱动入口。预算模块只专注在上下文上限与服务时限中间切分严格非负的思考空间；树块模块管理各分支物理页表映射，必须在重复释放剪枝调用面前保持幂等无误并按计数归零释放；束剪枝模块依照最低质量阈值及束宽挑选领跑者并返回待回收分叉；配额守卫负责守门拦截并发或词元超标租户而绝不篡改原始状态账本。最后只读驱动模块串起四份模块模拟一次十路爆发高压冲击，验证端到端无泄漏零报错过关。',
      'This five-file capstone separates the serving path into four editable Python modules and one read-only chaos driver. First, budget_ctrl calculates bounded non-negative think budgets respecting both context headroom and latency SLAs. Second, kv_tree maintains copy-on-write branch tables with idempotent prune and zero-refcount reclamation. Third, prm_pruner filters branches below quality floors and slices surviving beams deterministically up to beam_width. Fourth, quota_guard verifies concurrent request and branch budgets before admitting work without mutating caller state. The read-only driver wires all four modules together across a burst stress trace to verify zero-leak stability.',
    ],
    [
      '推敲联调里最典型的交互链条：假设某个租户并发数二、剩余词元四千，接入一条估算耗费三千两百词元、四分支展开的请求后配额模块放行并将余量扣至八百。进入推理层后上下文八千一百九十二扣除两千零四十八提示及五百一十二最小回答余五千六百三十二，预算控制器再按两千零四十八 SLA 上限批准思维步。树search 期间十六条候选路径共享两千零四十八个系统前言块，比起独立拷贝足足省掉九分之一以上还是十六倍（九条共前缀省八份，此处十七条省十六份等）大量冗余；设九条分支共用一个四千零九十六词元系统前景、单词元一百二十八千字节，只算共用即免去八乘四千零九十六乘一百二十八千字节等于四吉字节重复显存。最后剪枝筛选出两名高分幸存者、精准把落选六条分叉交由块树清退释放独享后缀。',
      'Trace one complete end-to-end surge step quantitatively: suppose a tenant starts with zero active slots and 4096 remaining tokens; quota_guard admits one 2048-token, 4-branch request cleanly on a non-mutated ledger copy. Next, budget_ctrl deducts 2048 prompt tokens and 512 reserved answer tokens from 8192 context capacity before clamping against an SLA cap of 2048 tokens. Across 9 active branches sharing a 4096-token prefix at 128 KiB per token, copy-on-write shares 1 copy instead of 9, avoiding 8 * 4096 * 128 KiB = 4 GiB of redundant KV allocation. After prm_pruner enforces score floors and caps width, kv_tree deterministically pops pruned branch IDs and frees strictly zero-refcount blocks.',
    ],
    [
      '排查动手前，先计算九条推理分支共享四千零九十六词元公共前缀、每词元占一百二十八千字节时相比独立存放一共省下多少显存字节，体会共享块树的体积杠杆。随后阅读故障告警单与四条模块合约，确认每个微步骤在单独测试和压测驱动下必须同时遵守的参数顺序、字典不改原件原则以及剪枝列表顺序约束。',
      'First compute exact KV bytes saved when 9 branches share a 4096-token prompt prefix at 128 KiB per token instead of duplicating 9 independent copies. Next inspect the incident telemetry and module contracts carefully so each function behaves identically both during standalone unit verification and inside the full-stack stress driver.',
    ],
    [
      '推理栈各层策略通过严密契约咬合，租户准入配额与上下文预算界定边界，而树剪枝与块引用计数闭环决定显存回收速度。',
      'Coordinated quotas, context budgets, beam pruning, and CoW refcount reclamation lock latency and memory bounds across test-time compute paths.',
    ],
    [
      '用只读压测驱动把四个独立子系统按请求实际流向连成端到端验证链，能精准捕获跨模块状态不自洽隐患。',
      'Driving all four modules sequentially inside one end-to-end stress harness catches state mismatches missed by isolated function checks.',
    ],
  ],
  terms: [
    [
      'fullstack-slos-coupling',
      ['全链路服务目标耦合', 'Full-stack SLO coupling'],
      [
        '多阶段流水线中前一组件放过的突发超额会在后级显存与延迟维度产生成倍叠加放大。',
        'Cross-layer dependency where slack enforcement in admission, caching, or pruning amplifies downstream latency and HBM pressure.',
      ],
      [
        '水电站上游进水闸混入泥沙若未及时拦清，下游溢洪阀与发电机调速器就会连锁出现水压剧烈震荡。',
        'Silt slipping past upstream hydro intake gates forces downstream spillway valves and turbine governors into coupled pressure oscillation.',
      ],
    ],
    [
      'cascade-oom-amplification',
      ['级联显存溢出放大', 'Cascade OOM amplification'],
      [
        '预算估算偏松与块池回收不幂等同时发生导致物理显存随请求波动持续泄露并最终崩盘的现象。',
        'Compound device exhaustion caused when unclipped allocation budgets meet non-idempotent block reclamation leaks.',
      ],
      [
        '冷库一条化霜排水管堵塞后积水蔓延到相邻压缩机线路板，最终引发整座冷库片区连环跳闸停机。',
        'A single clogged cold-storage defrost drain flooding adjoining aisles until neighboring compressor circuits trip in sequence.',
      ],
    ],
  ],
  activity: {
    title: ['计算 9 分支共享 KV 树节省的冗余显存总量', 'Calculate CoW KV bytes saved across 9 shared branches'],
    prompt: [
      '9 条并发推理分支共享长度 4096 的公共前缀，每词元 KV 占 128 KiB。使用写时复制树只存 1 份前缀而非 9 份独立拷贝，一共省下了多少字节显存？',
      'Nine concurrent branches share a 4096-token prompt prefix at 128 KiB KV per token. Storing one shared copy via CoW instead of 9 duplicates saves how many bytes?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 4294967296,
      canonicalDisplay: '4 GiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['节省了 9 - 1 = 8 份重复的公共前缀。', 'Sharing 1 copy instead of 9 eliminates 8 duplicate copies of the prefix.'],
      ['每份前缀占 4096 × 128 KiB = 524,288 KiB = 512 MiB。', 'One prefix occupies 4096 * 128 KiB = 524,288 KiB = 512 MiB.'],
      ['8 份 × 512 MiB = 4096 MiB = 4 GiB。', '8 duplicates * 512 MiB equals 4096 MiB = 4 GiB.'],
      ['总节省字节为 4 × 1024 × 1024 × 1024 = 4,294,967,296 字节。', 'Exact saved bytes equal 4 GiB (4,294,967,296 bytes).'],
    ],
  },
  code: {
    key: 'af01-reasoning-stack-v1',
    dataSource: 'simulated',
    title: ['排查五文件推理链服务栈全链路排障工程', 'Repair 5-file reasoning serving stack capstone project'],
    prompt: [
      '分别修复四个可编辑模块（预算分配、CoW 块树回收、PRM 束剪枝、租户配额守卫）并配合只读压测驱动通过全链路排障验收。',
      'Fix all four editable serving stack modules (budget_ctrl, kv_tree, prm_pruner, quota_guard) and pass the full-stack driver drill.',
    ],
    hints: [
      [
        '在 budget_ctrl 中先把上下文减去提示与最小回答长度后和 SLA 取 min 且对零钳位；kv_tree 须先核对分支是否在活跃表里防重复剪枝。',
        'Clamp context headroom minus prompt and answer reserve against sla_tokens in budget_ctrl; validate membership before decrementing in kv_tree.',
      ],
      [
        '在 prm_pruner 中先过滤分数小于 min_prm 的候选，再以 (-score, id) 排序截断保留前 beam_width 个；同步列出被剪分支。',
        'In prm_pruner drop scores < min_prm, sort by (-score, id), slice beam_width winners, and report pruned IDs cleanly.',
      ],
      [
        '在 quota_guard 中拷贝各租户配额元组而不篡改原状态；分别检核最大并发、剩余词元与剩余分支数，全部通过再扣减更新副本返回。',
        'Clone tenant_caps before checking max_conc, rem_tokens, and rem_branches in quota_guard; mutate caller input zero times.',
      ],
      [
        `# 剪枝后汇总保留与淘汰分支编号并驱逐块引用
kept = [b for b, s in sorted(cands, key=lambda x: (-x[1], x[0])) if s >= min_prm][:beam_width]
kept_set = set(kept)
pruned = [b for b, _ in cands if b not in kept_set]`,
        `# Rank eligible beams deterministically and gather pruned branch IDs
kept = [b for b, s in sorted(cands, key=lambda x: (-x[1], x[0])) if s >= min_prm][:beam_width]
kept_set = set(kept)
pruned = [b for b, _ in cands if b not in kept_set]`,
      ],
    ],
    steps: [
      {
        signature: 'allocate_stage_budget(prompt_len, max_ctx, min_answer, sla_tokens)',
        input: [
          '四个整数参数：prompt_len, max_ctx, min_answer, sla_tokens。',
          'Four integers: prompt_len, max_ctx, min_answer, and sla_tokens.',
        ],
        edge: [
          '剩余净空间与 SLA 任一项不足 1 时直接返回 0，不能输出负数；仅返回授予思考词元数。',
          'Return non-negative integer 0 whenever remaining context or sla_tokens is non-positive.',
        ],
        guide: [
          '修复 budget_ctrl.py：计算 max(0, min(sla_tokens, max_ctx - prompt_len - min_answer))。',
          'Fix budget_ctrl.py: return max(0, min(int(sla_tokens), int(max_ctx) - int(prompt_len) - int(min_answer))).',
        ],
        implementation: `space = int(max_ctx) - int(prompt_len) - int(min_answer)
return max(0, min(int(sla_tokens), space))`,
      },
      {
        signature: 'reclaim_cow_branches(refcounts, branches, drop_ids)',
        input: [
          'refcounts 为物理块引用计数字典，branches 为分支名到块名列表的映射，drop_ids 为待剪分支列表。',
          'refcounts dict mapping block->count, branches dict mapping bid->blocks, and list drop_ids.',
        ],
        edge: [
          '不修改传入参数；过滤重复及不存在的 drop_ids；对真实删除分支所持唯一块的引用计数减 1，返回 [new_rc, new_branches, sorted_freed]。',
          'Copy input mappings cleanly; skip duplicate/unknown drop_ids; return [new_rc, new_branches, sorted_freed].',
        ],
        guide: [
          '修复 kv_tree.py：按唯一块列表扣减活跃分支引用并释放归零块。',
          'Fix kv_tree.py: pop active drop_ids once and delete zero-count blocks.',
        ],
        implementation: `rc = dict(refcounts)
br = {k: list(v) for k, v in branches.items()}
freed = set()
for bid in drop_ids:
    if bid not in br:
        continue
    for blk in set(br.pop(bid)):
        if blk in rc:
            rc[blk] -= 1
            if rc[blk] <= 0:
                del rc[blk]
                freed.add(blk)
return [rc, br, sorted(freed)]`,
      },
      {
        signature: 'filter_top_prm_beams(scored_beams, beam_width, min_prm)',
        input: [
          'scored_beams 为 [branch_id, score] 列表，beam_width 为整数束宽，min_prm 为过程奖励门槛。',
          'scored_beams of [branch_id, score], integer beam_width, and float min_prm threshold.',
        ],
        edge: [
          '先把分数 < min_prm 过滤掉，再按 (-score, branch_id) 升序留前 beam_width 个；其余归入 pruned 且按输入序输出。',
          'Drop scores < min_prm first, rank by (-score, branch_id), keep up to beam_width, and list pruned IDs in input order.',
        ],
        guide: [
          '修复 prm_pruner.py：返回 [kept_ids, pruned_ids]。',
          'Fix prm_pruner.py: return [kept_ids, pruned_ids].',
        ],
        implementation: `eligible = [(bid, float(sc)) for bid, sc in scored_beams if float(sc) >= float(min_prm)]
eligible.sort(key=lambda item: (-item[1], item[0]))
kept = [bid for bid, _ in eligible[: max(0, int(beam_width))]]
kept_set = set(kept)
pruned = [bid for bid, _ in scored_beams if bid not in kept_set]
return [kept, pruned]`,
      },
      {
        signature: 'admit_tenant_request(tenant_caps, tenant_id, req_tokens, req_branches, max_conc)',
        input: [
          'tenant_caps 映射 tenant_id -> [active, rem_tokens, rem_branches]；请求消耗 req_tokens 与 req_branches；max_conc 为并发上限。',
          'tenant_caps maps id -> [active, rem_tok, rem_br]; request demands req_tokens and req_branches under max_conc.',
        ],
        edge: [
          '不修改原字典；先查并发 active+1 > max_conc -> "conc_limit"，再查 req_tokens > rem_tok -> "token_limit"，最后查 req_branches > rem_br -> "branch_limit"；全过扣减副本并返回 [True, "ok", copied_caps]。',
          'Clone tenant_caps before checking limits in order (conc_limit -> token_limit -> branch_limit) without mutating inputs.',
        ],
        guide: [
          '修复 quota_guard.py 并联合前三个模块通过 capstone_driver.py 全链路压测。',
          'Fix quota_guard.py and pass end-to-end capstone_driver.py stress validation across all four modules.',
        ],
        implementation: `caps = {k: list(v) for k, v in tenant_caps.items()}
cur = caps.get(tenant_id, [0, 0, 0])
active, rem_tok, rem_br = int(cur[0]), int(cur[1]), int(cur[2])
if active + 1 > int(max_conc):
    return [False, "conc_limit", caps]
if int(req_tokens) > rem_tok:
    return [False, "token_limit", caps]
if int(req_branches) > rem_br:
    return [False, "branch_limit", caps]
caps[tenant_id] = [active + 1, rem_tok - int(req_tokens), rem_br - int(req_branches)]
return [True, "ok", caps]`,
      },
    ],
  },
  project: {
    modules: [
      { name: 'budget_ctrl.py' },
      { name: 'kv_tree.py' },
      { name: 'prm_pruner.py' },
      { name: 'quota_guard.py' },
    ],
    driver: {
      name: 'capstone_driver.py',
      source: `from budget_ctrl import allocate_stage_budget
from kv_tree import reclaim_cow_branches
from prm_pruner import filter_top_prm_beams
from quota_guard import admit_tenant_request


def run_reasoning_stack_probe(spec):
    ok, reason, next_caps = admit_tenant_request(
        spec["tenant_caps"], spec["tenant_id"], spec["req_tokens"], spec["req_branches"], spec["max_conc"]
    )
    if not ok:
        return {"admitted": False, "reason": reason, "caps": next_caps}
    bud = allocate_stage_budget(spec["prompt_len"], spec["max_ctx"], spec["min_answer"], spec["sla_tokens"])
    kept, pruned = filter_top_prm_beams(spec["scored_beams"], spec["beam_width"], spec["min_prm"])
    rc, active_br, freed = reclaim_cow_branches(spec["refcounts"], spec["branches"], pruned)
    return {
        "admitted": True,
        "reason": reason,
        "caps": next_caps,
        "think_budget": bud,
        "kept": kept,
        "pruned": pruned,
        "refcounts": rc,
        "freed": freed,
        "surviving_branches": sorted(active_br.keys()),
    }
`,
    },
    incident: {
      severity: 'P0',
      symptoms: {
        zh: '多租户并发树搜索高峰期出现 KV 物理页池净泄漏、超长思维链侵占回答区与低质量分叉滞留拖垮 P99 延迟。',
        en: 'KV physical block pool leaks during multi-tenant CoT surges while runaway thinking tails starve answer space and spike P99 latency.',
      },
      telemetry: [
        { label: { zh: '未归还 KV 块增长', en: 'Orphan KV blocks' }, value: '+148 blocks/min', bad: true },
        { label: { zh: '回答截断异常率', en: 'Empty answer truncations' }, value: '18.4%', bad: true },
        { label: { zh: 'P99 首字输出延迟', en: 'P99 TTFT spike' }, value: '1840 ms', bad: true },
        { label: { zh: 'GPU 空闲安全水位', en: 'HBM safety headroom' }, value: '1.2%', bad: true },
      ],
      rootCauseQuiz: {
        correctOptionId: 'chain',
        options: [
          {
            id: 'chain',
            label: {
              zh: '预算未扣回答保留、剪枝列表未去重回收块计数以及租户准入配额放任超额分支进入搜索循环',
              en: 'Unreserved answer headroom, non-idempotent CoW prune refcounts, weak PRM cutoff, and porous quota caps cascaded together',
            },
          },
          {
            id: 'nic',
            label: {
              zh: '千兆网卡固件自动将所有 JSON 数据包切片并重传导致树分叉数翻倍',
              en: 'NIC driver firmware split JSON requests and doubled concurrent beam counts automatically',
            },
          },
          {
            id: 'clock',
            label: {
              zh: '机房 NTP 时钟校准偏移 2 毫秒令所有静态 KV 页表被强制清零',
              en: 'A 2 ms NTP skew invalidated every prefix hash across the CoW table',
            },
          },
        ],
      },
    },
  },
})

export const af02 = defineUnit({
  id: 'AF02',
  prerequisites: ['AB02', 'AB03', 'AB04', 'AD02'],
  title: ['分布式 RLVR 训练集群全链路排障', 'Distributed RLVR cluster full-stack troubleshooting'],
  objective: [
    '在四进程 Gloo 拓扑下联调权重分桶同步、长尾抢占、陈旧度重要性加权与断点最小游标恢复四个核心模块。',
    'Repair FSDP refit sync, tail rollout preemption, clipped staleness weighting, and min-cursor Gloo resume across 4 processes.',
  ],
  summary: [
    '异步 RLVR 集群把模型权重分发、滚出生成切分、策略偏移校准与弹性断点采样紧紧缠绕在一起。任何一次旧版本覆写或者重启采样偏移漂移，都会悄悄把整轮群体优化送进崩溃区。',
    'Distributed RLVR pipelines interlock distributed weight refit, partial tail preemption, clipped staleness correction, and synchronized resume. Stale policy overwrites or cursor drift destabilize training across ranks.',
  ],
  diagram: `\`\`\`text
[4 Gloo ranks] refit_sync(all_gather) --> policy_ver
                                            |
[partial_rollout] -> [staleness_is] <-------+
                                            |
[ckpt_resume(all_reduce MIN)] -> unified rl_cluster_driver drill
\`\`\``,
  paragraphs: [
    [
      '规模化可验证奖励强化学习集群把高吞吐自回归生成跟全分片策略梯度反传捆在同一套闭环调度架构里。故障往往不在算子报错退出，而是四台计算卡在默默算着彼此略微错拍的数据和参数：一边同步重装进程因为欠缺版本号单调拦截把过期参数重新盖进推理显存，另一边长尾生成被截断进续跑队列时不小心篡改了原先的出生版本号，随后重要性加权把已超陈旧极限的脏轨迹错误喂进优化器，再加上弹性重启未对齐最小已完成步数而漏掉一批关键样本。',
      'Large-scale RLVR clusters tie high-throughput inference tightly to distributed FSDP gradient optimization in one continuous feedback loop. Subtle production outages rarely trigger hard exceptions; instead, workers diverge silently across versions and samples. Stale policy retries overwrite newer rollout weights, boundary preemption stamps fresh version IDs onto half-generated prefixes, unbounded importance ratios pass stale off-policy updates into Actor steps, and unsynchronized preemption recovery drops pending training prompts across GPUs.',
    ],
    [
      '本套五文件排障任务要求你在四进程真实 Gloo 通信沙盒中逐一修复分布式 RL 训练闭环的四大模块。权重同步模块 refit_sync 使用 dist.all_gather_into_tensor 跨四进程重装新桶，同时严厉挡下非严格递增的过时版本；部分采样模块 partial_rollout 切分未完成长尾且冻结原先 birth_version 不动；重要性加权模块 staleness_is 淘汰超窗旧样本并用截断比值稳住优势梯度；恢复模块 ckpt_resume 靠 dist.all_reduce MIN 将四卡推进至公共安全界。最终由只读驱动 rl_cluster_driver 在四卡同步现场串行验证四模块全部协力过关。',
      'This five-file distributed troubleshooting exercise places all four modules and the read-only cluster driver inside a live 4-rank Gloo execution harness. Module 1 (refit_sync) gathers FSDP shards via dist.all_gather_into_tensor only on strictly increasing versions. Module 2 (partial_rollout) suspends tails beyond wave caps without altering birth_version. Module 3 (staleness_is) drops trajectories outside max_lag and multiplies normalized rewards by clipped importance weights. Module 4 (ckpt_resume) synchronizes restart offsets across all four ranks via ReduceOp.MIN. Finally, rl_cluster_driver executes all four stages cohesively across the live 4-rank process group.',
    ],
    [
      '具体追踪一次故障回滚复现流程：集群原本处于策略第 3 版，首先迎来第 5 版的权重重装各卡收集十六元扁平参数；紧接着收到一条重放第 5 版的冗余同步指令，refit_sync 必须果断保留旧桶并回报未更新；此时在途池中有三条请求，其中未完长尾出生在第 2 版、推进到已做四百剩两百词元后依然紧抱第 2 版标签；当陈旧度容忍窗口设为三时，当前第 5 版恰能保留第 2 版与第 4 版产出的样本却会清除诞生在第 1 版的老废样本；最终模拟抢占掉电，四张卡提交步骤分别为 [3, 5, 4, 3]，经由最小全归约精准将重启全局偏移定格于第十二条数据位。',
      'Follow one complete trace through the driver across 4 ranks: policy updates from version 3 to 5 via dist.all_gather_into_tensor across 4-element local shards, then cleanly declines a stale replay claiming version 4. Next, preempting an in-flight batch at wave step_cap 400 preserves birth_version 2 on delayed trajectories. Under active version 5 and max_lag 3, trajectories aged 2 or 3 survive into standardized clipped-IS advantages while age-4 samples drop. Finally, spot preemption restarts ranks showing local progress [3, 5, 4, 3]; Gloo ReduceOp.MIN locks global resume offset cleanly to 3 * 4 = 12 so remaining dataset shards cover the epoch cleanly.',
    ],
    [
      '修改四进程分布式模块前务必铭记两条原则：第一，只有版本号严格递增时四卡才一起调用 dist.all_gather_into_tensor，确保四进程步调完全一致，不会因为部分卡进集合通信而另一卡提前返回引起二十五秒通信超时；第二，所有重要性采样组标准化遇到奖励相同标准差趋零时应安全输出零优势列表。',
      'Observe two strict distributed safeguards before editing: first, every collective rank evaluates identical version guards in lockstep so all 4 processes either call dist.all_gather_into_tensor together or bypass together without stranding a collective; second, guard zero standard deviation in reward normalization cleanly so identical GRPO scores emit 0.0 advantages without division errors.',
    ],
    [
      '同步参数更新、采样续跑标签、陈旧重要度裁剪与游标回滚四者构成跨进程策略一致性的完整闭环。',
      'Synchronized refits, immutable birth versions, clipped importance filtering, and MIN-cursor restarts maintain cross-rank policy integrity.',
    ],
    [
      '通过四进程实测驱动校验权重更新、样本老化筛滤与断点精确对接，能杜绝沉默分布式发散。',
      'Verifying refit, preemption, weighting, and checkpoint recovery together inside 4-rank Gloo eliminates silent distributed divergence.',
    ],
  ],
  terms: [
    [
      'cross-plane-weight-ckpt',
      ['策略重装与断点联动', 'Cross-plane refit-checkpoint lockstep'],
      [
        '分布式 RL 中确保参数版本与断点数据游标同步推进避免旧权重配合超前样本更新的系统协调规则。',
        'Lockstep coordination ensuring policy refit versions and deterministic dataset resume cursors advance without cross-version skew.',
      ],
      [
        '铁路调度中心把机车信号版次牌与油罐车补给单绑入同一联锁闭塞箱，绝不让老式司机拿着旧调度令拉走新货列。',
        'Interlocking rail signal-book serials with fueling waybills inside one dispatch box so crews never pull new rolling stock under retired orders.',
      ],
    ],
    [
      'end-to-end-goodput-audit',
      ['端到端有效产出审计', 'End-to-end RL goodput audit'],
      [
        '剔除因陈旧被丢弃轨迹与因版本不一致重算的浪费算力后，真实推进收敛的有效样本产出吞吐评估指标。',
        'Measuring genuine convergence throughput after subtracting discarded stale rollouts and duplicated checkpoint work.',
      ],
      [
        '螺栓加工厂只统计通过终检尺寸卡尺打包入箱的合格品净产量，而不拿车床空转总转数充当班组业绩。',
        'Auditing workshop productivity by finished gage-verified bolts crated per shift rather than counting raw spindle revolutions.',
      ],
    ],
  ],
  activity: {
    title: ['确认 RLVR 分布式闭环中的版本滞后破坏路径', 'Diagnose stale policy corruption across RLVR subsystems'],
    prompt: [
      '假设在四卡 RLVR 集群中部分样本因抢占延后了两轮才送达，但代码误把其 birth_version 改成了当前最新版同时又接收了一笔延迟的旧版权重重装包，系统会发生什么隐性异常？',
      'If preempted rollout trajectories mistakenly overwrite birth_version with the active version while stale weight refits overwrite rollout shards, what silent failure occurs?',
    ],
    quiz: {
      correctOptionId: 'silent_skew',
      options: [
        {
          id: 'silent_skew',
          label: {
            zh: '超窗旧轨迹骗过陈旧过滤并以错误策略分布计算重要性比值，同时集群节点参数停留在过期旧版引发梯度崩塌',
            en: 'Stale trajectories bypass filtering with corrupted likelihood ratios while stale refits silently split worker policy weights',
          },
        },
        {
          id: 'auto_heal',
          label: {
            zh: 'GRPO 组标准化会自动将策略分布差完全抵消从而提升收敛速度',
            en: 'GRPO group normalization automatically cancels arbitrary distribution shifts and accelerates convergence',
          },
        },
        {
          id: 'disk_only',
          label: {
            zh: '该失误只影响磁盘校验和，四进程集合通信结果不会有任何数值差异',
            en: 'Only storage checksum metadata changes while collective training dynamics stay unaffected',
          },
        },
      ],
    },
    hints: [
      ['拆开来看两个错误各破坏了哪道保护：birth_version 被改写 -> 陈旧度过滤失明。', 'Trace each failure separately: overwriting birth_version blinds the staleness window filter.'],
      ['旧版权重重装未拦截 -> 推理群退回老版本策略产样，节点之间版本裂痕出现。', 'Unchecked stale weight refit reverts rollout ranks back onto outdated weights.'],
      ['双错叠加既制造严重离策略分布漂移又骗过了重要度修正防线。', 'Together they create unmitigated off-policy divergence behind broken IS guards.'],
      ['选出明确指出陈旧样本漏过过滤并合并节点参数分裂诱发训练坍塌的选项。', 'Choose the option describing stale-sample leakage paired with split policy weights across nodes.'],
    ],
  },
  code: {
    key: 'af02-rl-cluster-v1',
    dataSource: 'simulated',
    profile: 'distributed-gloo',
    title: ['修复四进程分布式 RLVR 全栈四模块工程', 'Repair 4-rank Gloo RLVR cluster stack project'],
    prompt: [
      '分别补全权重全汇集版本同步、长尾抢占冻结版本、陈旧重要度裁剪及四卡 Gloo 最小游标恢复，并通过全链路集群演练驱动。',
      'Fix refit_sync, partial_rollout, staleness_is, and ckpt_resume modules cleanly under 4-rank Gloo verification.',
    ],
    hints: [
      [
        '在 refit_sync.py 内先对比 incoming_ver <= active_ver，真高于现行版才用 dist.all_gather_into_tensor 收齐全部 4 卡分片并升版。',
        'Guard strict incoming_ver > active_ver before calling dist.all_gather_into_tensor across 4 ranks in refit_sync.py.',
      ],
      [
        '在 partial_rollout.py 对未完请求推进 step_cap 但原封保留 birth_ver；在 staleness_is.py 仅留 0 <= current_ver - sample_ver <= max_lag 并算总体标准差和 clipped IS 乘积。',
        'Advance done by step_cap without altering birth_ver in partial_rollout; gate 0 <= lag <= max_lag and compute clipped IS advantages in staleness_is.',
      ],
      [
        '在 ckpt_resume.py 把 local_step 放入 torch.long 张量经 dist.all_reduce(..., op=dist.ReduceOp.MIN) 对齐步数并切出剩余序列。',
        'All-reduce torch.long step tensor via ReduceOp.MIN in ckpt_resume.py to obtain aligned global_offset and rank tail slice.',
      ],
      [
        `# 校验四进程权重版本号并发起全汇集同步
if int(incoming_ver) <= int(active_ver):
    return [current_bucket.detach().tolist(), int(active_ver), False]
out = torch.empty(local_shard.numel() * dist.get_world_size(), dtype=local_shard.dtype)
dist.all_gather_into_tensor(out, local_shard.contiguous())
return [out.detach().tolist(), int(incoming_ver), True]`,
        `# Synchronize bucketed policy refit strictly on increasing policy versions
if int(incoming_ver) <= int(active_ver):
    return [current_bucket.detach().tolist(), int(active_ver), False]
out = torch.empty(local_shard.numel() * dist.get_world_size(), dtype=local_shard.dtype)
dist.all_gather_into_tensor(out, local_shard.contiguous())
return [out.detach().tolist(), int(incoming_ver), True]`,
      ],
    ],
    steps: [
      {
        signature: 'gather_policy_bucket(local_shard, incoming_ver, active_ver, current_bucket)',
        input: [
          'local_shard 与 current_bucket 为一维 float32 张量；两版本号为整型。',
          'local_shard and current_bucket are 1D float32 tensors; versions are ints.',
        ],
        edge: [
          'incoming_ver <= active_ver 时保留原桶和旧版号返回 [bucket.tolist(), active_ver, False]；有效升级时跨 4 进程调用 all_gather_into_tensor。',
          'Reject non-increasing versions cleanly without overwriting current_bucket; run all_gather_into_tensor otherwise.',
        ],
        guide: [
          '修复 refit_sync.py 实现单调版本拦截与 4 进程全汇集重装。',
          'Fix refit_sync.py for monotonic version guard and 4-rank all_gather_into_tensor sync.',
        ],
        implementation: `if int(incoming_ver) <= int(active_ver):
    return [current_bucket.detach().tolist(), int(active_ver), False]
out = torch.empty(local_shard.numel() * dist.get_world_size(), dtype=local_shard.dtype)
dist.all_gather_into_tensor(out, local_shard.contiguous())
return [out.detach().tolist(), int(incoming_ver), True]`,
      },
      {
        signature: 'split_preempted_waves(inflight, step_cap)',
        input: [
          'inflight 为 [req_id, done_tokens, rem_tokens, birth_ver] 列表，step_cap 为单轮生成配额整数。',
          'inflight holds [req_id, done, remaining, birth_ver]; step_cap is positive integer cap.',
        ],
        edge: [
          'rem <= step_cap 进入完成列表 [req_id, done + rem, birth_ver]；未完成抢占保留 [req_id, done + step_cap, rem - step_cap, birth_ver]，出生版本绝不改变。',
          'Partition completed trajectories vs preempted tails while leaving birth_ver completely unchanged.',
        ],
        guide: [
          '修复 partial_rollout.py 返回 [completed, resumable]。',
          'Fix partial_rollout.py returning [completed, resumable].',
        ],
        implementation: `done_list = []
resumable = []
cap = max(0, int(step_cap))
for rid, done, rem, birth in inflight:
    if rem <= cap:
        done_list.append([rid, done + rem, birth])
    else:
        resumable.append([rid, done + cap, rem - cap, birth])
return [done_list, resumable]`,
      },
      {
        signature: 'weight_stale_advantages(trajectories, current_ver, max_lag, clip_high)',
        input: [
          'trajectories 为 [traj_id, sample_ver, reward, logp_old, logp_new] 列表；后三项为当前版、最大滞后与 IS 截断上界。',
          'trajectories of [traj_id, sample_ver, reward, logp_old, logp_new], plus current_ver, max_lag, clip_high.',
        ],
        edge: [
          '保留 0 <= current_ver - sample_ver <= max_lag 轨迹并列出丢弃 ID；在留存组上做总体标准差归一化（方差为零全输出 0.0）并乘以 min(exp(logp_new - logp_old), clip_high)。',
          'Filter to 0 <= current_ver - sample_ver <= max_lag, compute zero-safe group std advantages weighted by clipped IS ratios.',
        ],
        guide: [
          '修复 staleness_is.py 返回 [kept_ids, dropped_ids, eff_advantages]。',
          'Fix staleness_is.py returning [kept_ids, dropped_ids, eff_advantages].',
        ],
        implementation: `kept = []
dropped = []
win = max(0, int(max_lag))
for item in trajectories:
    lag = int(current_ver) - int(item[1])
    if 0 <= lag <= win:
        kept.append(item)
    else:
        dropped.append(item[0])
if not kept:
    return [[], dropped, []]
rewards = [float(x[2]) for x in kept]
mu = sum(rewards) / len(rewards)
std = math.sqrt(sum((r - mu) ** 2 for r in rewards) / len(rewards))
advs = [0.0] * len(kept) if std < 1e-8 else [(r - mu) / std for r in rewards]
eff = []
for row, adv in zip(kept, advs):
    rho = min(math.exp(float(row[4]) - float(row[3])), float(clip_high))
    eff.append(round(rho * adv, 6))
return [[x[0] for x in kept], dropped, eff]`,
      },
      {
        signature: 'align_cluster_resume(shuffled_ids, local_step)',
        input: [
          'shuffled_ids 为全局确定性索引流，local_step 为该卡崩溃前已落盘步数整数。',
          'shuffled_ids is global epoch order; local_step is this rank local committed step count.',
        ],
        edge: [
          '经 4 进程 Gloo dist.all_reduce(..., op=dist.ReduceOp.MIN) 取最小完成步数，算出 global_offset = min_step * world 并按 [global_offset + rank :: world] 返回余下切片。',
          'Reduce local_step with ReduceOp.MIN across 4 Gloo ranks, compute global_offset = min_step * world, and return strided tail.',
        ],
        guide: [
          '修复 ckpt_resume.py 并通过 rl_cluster_driver.py 4 进程全栈演练校验。',
          'Fix ckpt_resume.py and pass the synchronized 4-rank rl_cluster_driver.py capstone drill.',
        ],
        implementation: `cur = torch.tensor([int(local_step)], dtype=torch.long)
dist.all_reduce(cur, op=dist.ReduceOp.MIN)
world = dist.get_world_size()
rank = dist.get_rank()
offset = int(cur.item()) * world
return [offset, list(shuffled_ids[offset + rank :: world])]`,
      },
    ],
  },
  project: {
    modules: [
      { name: 'refit_sync.py', imports: 'import torch\nimport torch.distributed as dist' },
      { name: 'partial_rollout.py' },
      { name: 'staleness_is.py', imports: 'import math' },
      { name: 'ckpt_resume.py', imports: 'import torch\nimport torch.distributed as dist' },
    ],
    driver: {
      name: 'rl_cluster_driver.py',
      source: `from ckpt_resume import align_cluster_resume
from partial_rollout import split_preempted_waves
from refit_sync import gather_policy_bucket
from staleness_is import weight_stale_advantages


def run_rl_cluster_drill(
    local_shard,
    active_bucket,
    incoming_ver,
    active_ver,
    inflight,
    step_cap,
    trajectories,
    max_lag,
    clip_high,
    shuffled_ids,
    local_step,
):
    res_refit = gather_policy_bucket(local_shard, incoming_ver, active_ver, active_bucket)
    res_waves = split_preempted_waves(inflight, step_cap)
    if res_refit is None or res_waves is None:
        return None
    bucket, new_ver, updated = res_refit
    done_waves, resumable = res_waves
    res_stale = weight_stale_advantages(trajectories, new_ver, max_lag, clip_high)
    res_resume = align_cluster_resume(shuffled_ids, local_step)
    if res_stale is None or res_resume is None:
        return None
    kept_ids, dropped_ids, eff_advs = res_stale
    offset, tail_ids = res_resume
    return {
        "bucket": bucket,
        "version": new_ver,
        "updated": updated,
        "completed_waves": done_waves,
        "resumable_waves": resumable,
        "kept_ids": kept_ids,
        "dropped_ids": dropped_ids,
        "eff_advs": eff_advs,
        "resume_offset": offset,
        "tail_ids": tail_ids,
    }
`,
    },
    incident: {
      severity: 'P0',
      symptoms: {
        zh: '4 卡异步 RLVR 作业策略奖励停滞崩溃：部分节点回退跑旧版权重，且抢占恢复后整轮数据集漏采 4% 样本。',
        en: '4-rank RLVR reward stagnates: stale weight retries split worker policy versions and preemption recovery silently drops 4% of epoch prompts.',
      },
      telemetry: [
        { label: { zh: '跨卡参数版本偏差', en: 'Rank policy skew' }, value: 'v3 vs v5 mismatch', bad: true },
        { label: { zh: '续训样本覆辙缺口', en: 'Epoch resume coverage' }, value: '96.0% (-4% gaps)', bad: true },
        { label: { zh: '陈旧梯度极值比', en: 'Unclipped IS spike' }, value: '14.2x ratio', bad: true },
        { label: { zh: '长尾气泡空等比', en: 'Wave tail idle ratio' }, value: '48.0%', bad: true },
      ],
      rootCauseQuiz: {
        correctOptionId: 'rl_cascade',
        options: [
          {
            id: 'rl_cascade',
            label: {
              zh: '非单调覆写分桶权重、抢占改写出生版本、无上限 IS 权重加上未按最小游标对齐续训四重缺陷导致集群分化',
              en: 'Non-monotonic weight overwrites, mutated birth versions, unclipped IS spikes, and unsynchronized resume cursors stacked up',
            },
          },
          {
            id: 'tokenizer',
            label: {
              zh: '英文标点空格被分词器多拆了一个字节造成 FSDP 分片维度无法整除',
              en: 'Tokenizer punctuation padding changed scalar tensor lengths at runtime',
            },
          },
          {
            id: 'pcie_gen',
            label: {
              zh: 'PCIe 链路降速为 x8 所以数据集置换打乱后产生了样本漏算',
              en: 'PCIe lane downgrade from x16 to x8 corrupted SHA-256 dataset indices',
            },
          },
        ],
      },
    },
  },
})

export const af03 = defineUnit({
  id: 'AF03',
  prerequisites: ['AC01', 'AC03', 'AC04', 'AD01'],
  widget: 'fullstack-capstone',
  title: ['分布式长视频 DiT 与分片数据湖全链路排障', 'Distributed video DiT and sharded data lake stack repair'],
  objective: [
    '联调多线程分片数据读合并、3D Patchify/CFG 显存规划、TeaCache 条件跳步调度与 3D VAE 重叠羽化解码四个模块。',
    'Repair shard range coalescing, 3D patchify CFG memory planning, TeaCache skip scheduling, and 3D VAE feathering across 5 project files.',
  ],
  summary: [
    '长视频合成管线串联高并发分片数据装载、视频潜特征三维切块与 CFG 规划、步间缓存跳步和末段重叠羽化拼接。只有同步打通磁盘读效率与显存/保真边界，百帧超长片才能准点安全出炉。',
    'Long-clip video pipelines connect sharded IO ingestion, 3D patchify CFG memory budgets, TeaCache skipping, and overlap-add VAE decoding. Aligned IO, HBM headroom, and boundary blending keep synthesis stable.',
  ],
  diagram: `\`\`\`text
[shard_loader] --> [patch_cfg budget] --> [teacache_ctrl steps] --> [vae_tiler feathering]
                                                                            |
                        video_lake_driver runs full-pipeline video synthesis verification
\`\`\``,
  paragraphs: [
    [
      '把百万级短视频片段送入三维时空扩散模型并解码交付，每跑通一轮都必须穿越从存储湖到显存计算再到分块输出的全程险滩。首先数据加载端若对同一 Tar 分片里紧密相邻的视频切片各自狂发小范围读取，对象存储网关立刻限流；进入 DiT 前若算错三维切块词元数和双分支无分类器引导激活峰值，高分辨视频会直接撞破加速卡内存上限；去噪中间若放任 TeaCache 漂移累加不清零会造成结尾画面局部模糊；到了最后一个像素上采样阶段，3D VAE 若缺少互补对称线性羽化权重，相邻解码切片拼起来的成片便会出现明显条纹闪跳。',
      'End-to-end long video synthesis crosses three hazardous boundaries: storage IO, transformer activations, and VAE upsampling. Sending fragmented byte-range GETs per clip floods sharded storage queues; undercounting 3D latent patches or batched CFG buffers triggers HBM OOM before block zero; failing to reset TeaCache drift on refreshes blurs trailing video motion; and hard seams in tiled 3D VAE upsampling paint harsh stripe boundaries across frame transitions.',
    ],
    [
      '在本全栈排障题中，四份各自独立却又逐级咬合的 Python 模块与一份压测驱动脚本协同构成完整合成管线。分片装载模块借助多线程预处理跨度并在间隙门槛以内合并顺序读取范围；潜空间预算模块向上取整切块计算序列长，并按可用容量在合批或顺序 CFG 间自适应择优；TeaCache 控制模块判定锚点步必重算与非锚点条件跳步决策；3D VAE 拼接模块则在切分边界用对称斜坡权重融合输出帧消除明暗断层。右方工作区配套提供整合全链路参数的互动模拟器协助直观比对多因子对端到端 SLA 的牵引作用。',
      'Four focused modules drive this five-file video pipeline project alongside the read-only verification harness. First, shard_loader validates spans concurrently across workers and coalesces nearby same-shard ranges to cut request counts. Second, patch_cfg computes ceiling 3D patch sequences and chooses batched or sequential CFG execution within mem_cap_mb. Third, teacache_ctrl produces per-step compute or skip schedules while pinning anchor steps and clearing error accumulators upon refresh. Fourth, vae_tiler blends overlapping decoded clips with symmetric ramps so flat and ramp test volumes reconstruct cleanly.',
    ],
    [
      '跟着只读压测驱动追踪一百二十八帧合成路径：多线程并发整理出零号和一号分片区间后，将间隙不超过六十四字节的临近片段顺滑合二为一；十六乘六十四乘六十四经（2,4,4）切块产生两千零四十八个时空词元，假设单步双分支激活膨胀系数达到上限，预算模块自动把合并态切换成省半内存的顺序模式；随后五十步级特征序列经 TeaCache 剔除约四成重复计算步数；末段将三张交叉两格的灰度瓦片送入重叠羽化拼合成十二帧顺滑连续视频向量，交界中心恰呈精密渐变且平直段毫厘不差。',
      'Walk through the end-to-end driver trace cleanly: concurrent shard_loader scans coalesce same-shard reads separated by up to 64 bytes into fewer wide spans. Next, latent volume (16, 64, 64) under (2, 4, 4) patches forms 2048 tokens; when batched CFG activation exceeds mem_cap_mb, patch_cfg backs off to sequential execution cleanly. Afterward, teacache_ctrl marks anchor indices compute-mandatory and skips low-drift interior steps. Finally, vae_tiler blends overlapping frame buffers with symmetric 0.25/0.75 boundary ramps so flat sequences reconstruct to floating-point exactness.',
    ],
    [
      '进入代码诊断前，请先操作右侧端到端协同调优模拟器体验多组件关联变化：分别记录未协同基线与全栈协同优化配对，特别留意并发提升后端到端产出率及活跃 HBM 占比曲线走势。之后仔细检视每份模块的契约详情，确认多线程分片合读、向上取整切块、漂移重置以及左右邻接羽化逻辑一气呵成。',
      'Start by toggling uncoordinated vs full-stack tuned settings in the interactive explorer to watch multi-layer parameters move P99 latency, active HBM share, and SLA goodput together. Before fixing modules, review edge rules per step: concurrent shard validation order, ceiling patch rounding, strict < threshold skipping, and asymmetric left/right border ramp detection.',
    ],
    [
      '数据合读降请求、CFG 动态降级防 OOM、TeaCache 跳步降算力、VAE 羽化保接缝共同支撑长视频高产出流水线。',
      'Coalesced IO, HBM-bounded CFG fallback, TeaCache reuse, and overlap-add VAE blending stabilize long video synthesis end-to-end.',
    ],
    [
      '用并发压测驱动串行透传每个模块输出并联合验证字节读放大与画面重建误差，可将跨组件脱节消灭在上线前。',
      'Verifying coalesced ranges, memory modes, step schedules, and frame reconstruction inside one driver catches pipeline breakage early.',
    ],
  ],
  terms: [
    [
      'multimodal-io-to-vae-chain',
      ['存储至 VAE 全链流水', 'Storage-to-VAE pipeline chain'],
      [
        '从对象分片范围合读到时空切块注意力和末段 3D VAE 羽化输出贯穿始终的低阻高吞吐合成链路。',
        'Coordinated video generation path linking coalesced shard IO, HBM-bounded transformer passes, and tiled VAE reconstruction.',
      ],
      [
        '高速自动化饮料装瓶线由Bulk储罐进料、定量灌装嘴到末端热缩封膜连成一体，前后段速率精确匹配免除堵瓶或断供。',
        'A coordinated bottling line matching bulk tanker unloading, precision fill valves, and shrink-wrap sealing without starving or jamming downstream belts.',
      ],
    ],
    [
      'spatiotemporal-seam-fidelity',
      ['时空瓦片接缝保真度', 'Spatiotemporal tile seam fidelity'],
      [
        '分块视频解码后邻接块在空间像素边沿和时间过渡帧处保持亮度、纹理连贯无可见条纹的重建质量准则。',
        'Reconstruction smoothness across overlapping 3D tile boundaries ensuring clips stitch with zero brightness steps or flicker lines.',
      ],
      [
        '航拍测绘无人机将连片相邻航带的照片在重迭边缘逐格匹配曝光并斜坡融合，使百里荒漠拼接成品浑然一体。',
        'Matching exposure and tapered overlap across adjacent drone survey strips so broad desert terrain stitches evenly from edge to edge.',
      ],
    ],
  ],
  activity: {
    title: ['探索端到端全栈参数对视频与推理 SLA 的耦合影响', 'Explore cross-layer parameter coupling on end-to-end SLA goodput'],
    prompt: [
      '在右侧模拟器保持 64 并发、50% 共享复用与默认步幅不变，对比“未协同默认堆叠”与“全栈协同防线优化”，验证 P99 延迟大幅下降且端到端 SLA 产出率明显跃升。',
      'Compare Naive uncoordinated stack against Full-stack coordinated tuning at matched concurrency in the explorer to verify joint TTFT drops and SLA gains.',
    ],
    simulator: {
      widget: 'fullstack-capstone',
      goalDescription: {
        zh: '在相同负载参数下采样一组对比数据，确认全栈协同调优兼得更低 P99 TTFT 与更高 SLA 产出率。',
        en: 'Record a paired baseline vs tuned observation verifying lower P99 TTFT and higher end-to-end SLA goodput.',
      },
    },
    hints: [
      ['先保留默认配置下观测一组“未协同默认堆叠”读数（P99 约 504 ms）。', 'Log the uncoordinated baseline first (P99 ~504 ms, SLA ~62%).'],
      ['随后切换到“全栈协同调优”观察同负载指标跃升（P99 降到 110 ms 以内，SLA 越过 92%）。', 'Switch to fullstack_tuned to verify P99 drops below 115 ms while SLA exceeds 92%.'],
      ['留意曲线随并发规模增至 128 后，未协同方案产出率跌破五成而协同方案依然守住八成以上。', 'Notice how uncoordinated goodput sinks below 50% at 128 tenants while coordinated mode holds steady.'],
      ['试试把 CoW 前缀复用率从 0.25 拨至 0.75，看活跃 HBM 占水率和复合吞吐变化。', 'Toggle CoW prefix reuse rate between 0.25 and 0.75 to watch active HBM share respond directly.'],
    ],
  },
  code: {
    key: 'af03-video-lake-stack-v1',
    dataSource: 'cpu_measured',
    profile: 'multicore-cpu',
    title: ['修复五文件长视频 DiT 与存储全栈排障工程', 'Repair 5-file video DiT & data lake stack capstone'],
    prompt: [
      '逐一补全分片区间合并装载、CFG 显存规划、TeaCache 步表制定及 3D VAE 羽化拼帧模块并协同压测驱动验收。',
      'Fix shard_loader, patch_cfg, teacache_ctrl, and vae_tiler and verify end-to-end synthesis inside video_lake_driver.py.',
    ],
    hints: [
      [
        '在 shard_loader.py 用线程池并行清洗转整并排序，再对同 shard 且间距不超过 max_gap 的区间做合并计算，同时输出读放大比。',
        'Normalize spans via ThreadPoolExecutor in shard_loader.py, sort by (shard, offset), coalesce <= max_gap, and compute read amp.',
      ],
      [
        '在 patch_cfg.py 先按 ((dim + patch - 1) // patch) 算出 S，算得单分支与合批 MiB，按 mem_cap_mb 选 "batched" 或退回 "sequential"。',
        'Compute ceiling patch tokens S and single/batched MiB in patch_cfg.py; select "batched" or fall back to "sequential".',
      ],
      [
        '在 teacache_ctrl.py 对索引 0 及 anchor 强算清零，仅当 accum + delta < threshold 跳过；在 vae_tiler.py 对首尾相邻交叠区使用 (k + 0.5)/overlap 线性斜坡归一还原。',
        'Pin step 0 and anchors in teacache_ctrl.py; feather adjacent boundaries in vae_tiler.py using complementary (k + 0.5)/overlap ramps.',
      ],
      [
        `# 合并邻近视频分片字节范围并算读放大
acc = []
for sh, off, ln in sorted(normed, key=lambda s: (s[0], s[1])):
    if acc and acc[-1][0] == sh and off <= acc[-1][2] + max_gap:
        acc[-1][2] = max(acc[-1][2], off + ln)
    else:
        acc.append([sh, off, off + ln])`,
        `# Merge nearby same-shard video spans and record combined end offsets
acc = []
for sh, off, ln in sorted(normed, key=lambda s: (s[0], s[1])):
    if acc and acc[-1][0] == sh and off <= acc[-1][2] + max_gap:
        acc[-1][2] = max(acc[-1][2], off + ln)
    else:
        acc.append([sh, off, off + ln])`,
      ],
    ],
    steps: [
      {
        signature: 'coalesce_video_shards(ranges, max_gap, workers)',
        input: [
          'ranges 为 [shard_id, offset, length] 列表，max_gap 为间隙门槛字节，workers 为线程数。',
          'ranges holds [shard_id, offset, length]; max_gap is max bridgeable bytes; workers is ThreadPoolExecutor count.',
        ],
        edge: [
          '空列表返回 [[], 1.0]；用线程池整理规整区间后按 (shard, offset) 排序并跨 <= max_gap 合并；返回 [merged, round(amp, 6)]。',
          'Return [[], 1.0] when empty; map ranges in ThreadPoolExecutor, coalesce gaps <= max_gap, and compute read amp.',
        ],
        guide: [
          '修复 shard_loader.py：返回 [merged_spans, amp_ratio]。',
          'Fix shard_loader.py returning [merged_spans, round(amp, 6)].',
        ],
        implementation: `if not ranges:
    return [[], 1.0]
def _norm(item):
    return [int(item[0]), int(item[1]), int(item[2])]
with ThreadPoolExecutor(max_workers=max(1, int(workers))) as pool:
    items = list(pool.map(_norm, ranges))
useful = sum(x[2] for x in items)
items.sort(key=lambda x: (x[0], x[1], x[2]))
merged_ends = []
gap = max(0, int(max_gap))
for sh, off, ln in items:
    end = off + ln
    if merged_ends and merged_ends[-1][0] == sh and off <= merged_ends[-1][2] + gap:
        if end > merged_ends[-1][2]:
            merged_ends[-1][2] = end
    else:
        merged_ends.append([sh, off, end])
merged = [[sh, st, en - st] for sh, st, en in merged_ends]
fetched = sum(x[2] for x in merged)
amp = float(fetched) / float(useful) if useful > 0 else 1.0
return [merged, round(amp, 6)]`,
      },
      {
        signature: 'compute_video_token_budget(latent_shape, patch_shape, hidden_dim, elem_bytes, mem_cap_mb)',
        input: [
          '三维潜形状 [T, H, W]、三维切块 [pt, ph, pw]、隐藏宽 hidden_dim、单元素字节及显存上限(MiB)。',
          'latent_shape [T,H,W], patch_shape [pt,ph,pw], hidden_dim, elem_bytes, and memory ceiling mem_cap_mb.',
        ],
        edge: [
          '切块向上取整算 S；单分支 MiB = S * hidden_dim * elem_bytes / 1048576；若双分支 batched (2 * seq_mb) <= mem_cap_mb 选 "batched"，否则选 "sequential"，返回 [seq_len, mode, round(used_mb, 2), used_mb <= mem_cap_mb]。',
          'Ceiling-compute token length S; prefer "batched" (2 * single_mb) if <= mem_cap_mb else fall back to "sequential".',
        ],
        guide: [
          '修复 patch_cfg.py：返回 [seq_len, cfg_mode, used_mb, fits_bool]。',
          'Fix patch_cfg.py returning [seq_len, cfg_mode, round(used_mb, 2), fits].',
        ],
        implementation: `t, h, w = [int(v) for v in latent_shape]
pt, ph, pw = [int(v) for v in patch_shape]
if min(t, h, w, pt, ph, pw) <= 0:
    return [0, "sequential", 0.0, True]
seq_len = ((t + pt - 1) // pt) * ((h + ph - 1) // ph) * ((w + pw - 1) // pw)
single_mb = float(seq_len * int(hidden_dim) * int(elem_bytes)) / (1024.0 * 1024.0)
batched_mb = 2.0 * single_mb
if batched_mb <= float(mem_cap_mb):
    return [seq_len, "batched", round(batched_mb, 2), True]
return [seq_len, "sequential", round(single_mb, 2), single_mb <= float(mem_cap_mb)]`,
      },
      {
        signature: 'select_teacache_compute_steps(deltas, threshold, anchors)',
        input: [
          '相邻步漂移浮点列表 deltas、跳步阈值 threshold 以及必须重算的步号列表 anchors。',
          'Float drift deltas per step, cache threshold, and forced anchor indices list.',
        ],
        edge: [
          '空列表返回 [[], 0]；第 0 步及 anchor 强制为 "compute" 且漂移累积清零；否则仅当 accum + delta < threshold 记 "skip" 并累加。',
          'Return [[], 0] on empty; force "compute" + accum=0 at idx 0 and anchors; skip strictly when accum + delta < threshold.',
        ],
        guide: [
          '修复 teacache_ctrl.py 返回 [decisions_list, compute_count]。',
          'Fix teacache_ctrl.py returning [decisions_list, compute_count].',
        ],
        implementation: `if not deltas:
    return [[], 0]
pin = set(anchors)
accum = 0.0
out = []
for idx, d in enumerate(deltas):
    cand = accum + float(d)
    if idx == 0 or idx in pin or cand >= float(threshold):
        out.append("compute")
        accum = 0.0
    else:
        out.append("skip")
        accum = cand
return [out, out.count("compute")]`,
      },
      {
        signature: 'feather_decoded_frames(tiles, starts, overlap, total_frames)',
        input: [
          '解码片段列表 tiles、起始帧下标列表 starts、交叠宽 overlap 与总输出帧数 total_frames。',
          'Decoded tile float lists, tile start indices, overlap border width, and target total_frames length.',
        ],
        edge: [
          '在左邻（idx > 0）与右邻（idx < len(tiles) - 1）重叠区采用 (k + 0.5) / overlap 与反相斜坡，最后每帧除以累加权重和。',
          'Feather adjacent tile overlaps symmetrically via (k + 0.5) / overlap ramps and divide each frame by total weight sum.',
        ],
        guide: [
          '修复 vae_tiler.py 并联合前三个模块通过 video_lake_driver.py 全链路视频合成压测。',
          'Fix vae_tiler.py and pass the combined video_lake_driver.py full-stack integration verification.',
        ],
        implementation: `if total_frames <= 0:
    return []
acc = [0.0] * int(total_frames)
wsum = [0.0] * int(total_frames)
ov = max(0, int(overlap))
n = len(tiles)
for idx, (tile, st) in enumerate(zip(tiles, starts)):
    tlen = len(tile)
    l_ov = min(ov, tlen) if idx > 0 else 0
    r_ov = min(ov, tlen) if idx < n - 1 else 0
    for k, val in enumerate(tile):
        g = int(st) + k
        if g < 0 or g >= int(total_frames):
            continue
        w = 1.0
        if l_ov > 0 and k < l_ov:
            w = min(w, (k + 0.5) / float(l_ov))
        if r_ov > 0 and k >= tlen - r_ov:
            rk = tlen - 1 - k
            w = min(w, (rk + 0.5) / float(r_ov))
        acc[g] += float(val) * w
        wsum[g] += w
return [acc[i] / wsum[i] if wsum[i] > 0.0 else 0.0 for i in range(int(total_frames))]`,
      },
    ],
  },
  project: {
    modules: [
      { name: 'shard_loader.py', imports: 'from concurrent.futures import ThreadPoolExecutor' },
      { name: 'patch_cfg.py' },
      { name: 'teacache_ctrl.py' },
      { name: 'vae_tiler.py' },
    ],
    driver: {
      name: 'video_lake_driver.py',
      source: `from patch_cfg import compute_video_token_budget
from shard_loader import coalesce_video_shards
from teacache_ctrl import select_teacache_compute_steps
from vae_tiler import feather_decoded_frames


def run_video_lake_stress(spec):
    merged_ranges, amp = coalesce_video_shards(spec["ranges"], spec["max_gap"], spec["workers"])
    seq_len, cfg_mode, cfg_mb, fits = compute_video_token_budget(
        spec["latent_shape"], spec["patch_shape"], spec["hidden_dim"], spec["elem_bytes"], spec["mem_cap_mb"]
    )
    decisions, computes = select_teacache_compute_steps(spec["deltas"], spec["threshold"], spec["anchors"])
    frames = feather_decoded_frames(spec["tiles"], spec["starts"], spec["overlap"], spec["total_frames"])
    return {
        "merged_ranges": merged_ranges,
        "read_amp": amp,
        "seq_len": seq_len,
        "cfg_mode": cfg_mode,
        "cfg_mb": cfg_mb,
        "fits": fits,
        "decisions": decisions,
        "compute_steps": computes,
        "frames": frames,
    }
`,
    },
    incident: {
      severity: 'P1',
      symptoms: {
        zh: '128 帧长视频训练及验证流水出现对象网关 IOPS 限流、CFG 峰值溢出及解码成片拼接可见亮暗竖条纹。',
        en: '128-frame video synthesis pipeline hits object storage throttling, batched CFG HBM OOM, and visible stripe seams across decoded tiles.',
      },
      telemetry: [
        { label: { zh: '分片小包 Range IOPS', en: 'Object Range QPS' }, value: '4.8x threshold', bad: true },
        { label: { zh: 'CFG 步骤显存占水', en: 'CFG step memory' }, value: '104% OOM', bad: true },
        { label: { zh: 'TeaCache 跳过率', en: 'TeaCache skip ratio' }, value: '0% (disabled)', bad: true },
        { label: { zh: '瓦片交界亮度跳变', en: 'Tile border discontinuity' }, value: '+0.42 L1 step', bad: true },
      ],
      rootCauseQuiz: {
        correctOptionId: 'video_chain',
        options: [
          {
            id: 'video_chain',
            label: {
              zh: 'Range 请求未按间隔合读、CFG 未在超限时降级顺序算，且 3D VAE 接缝未用线性渐变羽化抹平权重',
              en: 'Uncoalesced byte ranges, missing CFG sequential backoff, and hard non-feathered tile stitches overlapped',
            },
          },
          {
            id: 'fps_bug',
            label: {
              zh: '视频播放器不支持 24 帧每秒的编码封装所以报出显存 OOM',
              en: 'Browser video container rejected 24 fps timing metadata and caused GPU OOM',
            },
          },
          {
            id: 'utf8',
            label: {
              zh: '模型权重文件名为中文导致 Object Store 返回全零张量',
              en: 'Object store returned zeroed tensors due to UTF-8 header keys',
            },
          },
        ],
      },
    },
  },
})

export const af04 = defineUnit({
  id: 'AF04',
  prerequisites: ['AD03', 'AE01', 'AE02', 'AE03'],
  title: ['多租户安全合规与异步容错 Pod 全链路排障', 'Trusted multi-tenant serving & async checkpoint pod repair'],
  objective: [
    '在单个全栈 Pod 栈内联调 FSM 约束采样、租户 HMAC 前缀盐化、滑窗零漏安全护栏与异步检查点背压监控。',
    'Coordinate FSM logit masking, tenant HMAC key derivation, zero-leak streaming moderation, and async checkpoint backpressure inside one pod.',
  ],
  summary: [
    '生产级多租户模型服务容器同时要兑现语法正确率、跨租户零隐私泄露、违规内容零外泄以及后台检查点零拖死前向计算四重指标。任一环节漏防都会让合规与可用性同时亮起红灯。',
    'Trusted serving pods simultaneously enforce schema correctness, cross-tenant KV isolation, zero-leak content moderation, and bounded checkpoint backpressure. A crack in any layer breaches compliance or availability SLA.',
  ],
  diagram: `\`\`\`text
[prefix_vault HMAC] -> [fsm_decoder -inf] -> [stream_shield holdback]
                                                     |
                  [ckpt_drain backpressure] <--------+--> trusted_pod_driver stress check
\`\`\``,
  paragraphs: [
    [
      '在金融、医疗或高合规政企推理平台上运行的多租户推理 Pod，平时承压的不仅仅是算力吞吐本身，更严苛的是四项互不相让的红线 SLA：接口格式必须百分百符合工具函数文法契约；不同机构的绝密提示前缀即使字符一模一样也绝不允许复用同一把密钥句柄而泄露毫秒级缓存时延差异；流式输出文本必须赶在任何禁用词语半截漏到客户端套接字之前就被截停销毁；后台周期性状态快照落盘更不能堵满主机锁页缓冲区进而拖死在线用户对话响应。',
      'Enterprise multi-tenant serving pods live behind four non-negotiable guardrails: tool outputs must match JSON syntax identically, identical prompt strings across rival organizations must isolate completely behind salted keys, unsafe outputs must abort with zero leaked tokens onto sockets, and periodic state snapshots must backpressure cleanly before starving host memory or live decode loops.',
    ],
    [
      '本次终极全栈演练由四个各自专攻一道高敏防线的可编辑模块加一份整合压测驱动脚本组成。约束采样器 fsm_decoder 把非法词元原始分值置换为负无穷后挑出严格允许的最高分序号；密钥仓库模块 prefix_vault 使用标准 HMAC-SHA256 绑紧租户编号、服务私盐与提示词元生成隔离开锁密钥；护栏网关 stream_shield 维护恒定留白前瞻窗口、扫见风险立刻阻断销毁残余；存储监视器 ckpt_drain 实时退场到时槽位并在主机锁页池逼近天花板时计算精准等待停顿。最后经只读演练驱动一站打通验证四大防线同时达标。',
      'Four defense modules combine with a read-only pod drill script in this capstone unit. Module 1 (fsm_decoder) wipes disallowed logits to -inf and returns the highest-scoring eligible token cleanly (returning None when no token fits). Module 2 (prefix_vault) generates collision-free 24-hex HMAC-SHA256 cache keys scoped by tenant salt so duplicate text across callers stays isolated. Module 3 (stream_shield) buffers lookahead tokens cleanly to preserve streaming fluidity while purging held suffixes upon banned hits. Module 4 (ckpt_drain) evicts retired async drains and determines exact backpressure pauses when host pinned RAM saturates.',
    ],
    [
      '动手演算主存容量布局后就能摸清 Pod 稳定边界：设主机端共驻留两百五十六家激活企业的保密加盐系统提示池，每租户锁页占用六十四兆字节，合计消耗两百五十六乘六十四兆等于十六吉字节；旁路再加上一份正在后台准备写本地固态盘的三十二吉字节异步全量权重缓冲区，主机侧最低刚性锁定四十八吉字节物理页框（51,539,607,552 字节）。压测驱动模拟恶意混合样本时，当非法逗号得分九点九而合法左括号仅一点二，fsm_decoder 必须牢牢锁定左括号；租户 A 与租户 B 携同串词元进来时密钥十六进制前缀绝不相同；隐藏于末尾两个分片拼出的禁用短语被及时拦截在缓冲区外。',
      'Compute the pod host-memory allocation baseline: 256 active enterprise tenants pinning 64 MiB salted prefixes each consume 16 GiB of host memory, and adding one active 32 GiB asynchronous checkpoint buffer brings combined host pinned lockup to 48 GiB (51,539,607,552 bytes). Tracing the driver stress drill verifies every boundary simultaneously: fsm_decoder bypasses an invalid token scored at 9.9 to choose a valid token scored at 1.2; prefix_vault yields distinct 24-hex HMAC keys across Tenants A and B over identical tokens; stream_shield halts multi-piece forbidden strings inside the holdback window; and ckpt_drain exposes exact wait penalties when active buffers exceed cap.',
    ],
    [
      '展开模块排障前，先独立算一遍上述两百五十六家租户六十四兆前缀加三十二吉字节异步检查点总占多少字节主机锁页空间，明确为什么后台落盘背压界线与租户上限必须统一规划。接着梳理四个模块对空输入、全零掩码、HMAC UTF-8 编码与时间线退休排序的处理细则，做到单模块自检及全 Pod 压测零失误。',
      'First compute exact combined host bytes across 256 isolated 64 MiB tenant caches plus one 32 GiB async checkpoint staging slab. Next inspect input guards across all four modules: empty logits or all-zero masks in fsm_decoder, strict UTF-8 HMAC encoding in prefix_vault, holdback EOF flushing in stream_shield, and ascending release-slot retirement in ckpt_drain.',
    ],
    [
      '高敏推理 Pod 需要将文法掩码、盐化缓存键、前瞻流护栏与后台落盘背压看作一个共享资源与安全预算的整体。',
      'High-assurance serving pods couple logit masks, salted cache keys, streaming holdbacks, and checkpoint backpressure within unified host budgets.',
    ],
    [
      '以全链路演练同时压测语法、隐私、安全出流及主存背压，是守住 5.0 生产级 SLA 发布门槛的最终保证。',
      'Validating grammar, privacy isolation, zero-leak streaming, and pinned RAM backpressure under one stress harness secures production SLA.',
    ],
  ],
  terms: [
    [
      'zero-trust-serving-pod',
      ['零信任多租户安全推理舱', 'Zero-trust serving pod'],
      [
        '在单一服务进程单元内部同时落地语法强制约束、租户密码学隔离与前瞻零泄露流审核的纵深防护架构。',
        'A defense-in-depth serving architecture enforcing schema masks, salted cache namespaces, and buffered moderation inside one pod.',
      ],
      [
        '远洋潜艇内部将每个耐压舱段安装独立水密舱门、专属空气滤毒塔和毒气报警阀，互不干涉隔离风险。',
        'Outfitting submarine compartments with independent watertight bulkheads, dedicated air scrubbers, and localized pressure alarms.',
      ],
    ],
    [
      'pod-backpressure-isolation',
      ['容器级存储与安全背压隔离', 'Pod backpressure isolation'],
      [
        '限制异步检查点占用宿主固定内存配额与流式前瞻缓冲上限，防阻滞波动把旁路多租户对话链路一道拽垮。',
        'Bounding async checkpoint pinned pools and moderation buffers so IO surges cannot starve concurrent serving streams.',
      ],
      [
        '大楼供水总管给各户加装黄铜独立溢流立管，避免某层浮球阀卡死时倒吸抽空整栋楼其他楼层水压。',
        'Installing independent brass overflow standpipes on boiler headers so one stuck valve cannot starve pressure across neighboring floors.',
      ],
    ],
  ],
  activity: {
    title: ['估算安全推理 Pod 的总主机锁页内存基线', 'Estimate total pinned host RAM for a trusted serving pod'],
    prompt: [
      '一台安全多租户推理 Pod 为 256 家企业租户各自钉驻 64 MiB 加盐前缀池，并旁路保留 1 份 32 GiB 的三级异步检查点锁页暂存区。两者合计占用多少字节主机内存？',
      'A trusted serving pod pins 64 MiB salted KV prefixes for 256 tenants plus one 32 GiB async checkpoint staging slab. How many bytes of host RAM does that require?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 51539607552,
      canonicalDisplay: '48 GiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先算 256 家租户共占的前缀内存：256 × 64 MiB。', 'Compute aggregate tenant prefix cache first: 256 * 64 MiB.'],
      ['256 × 64 MiB = 16,384 MiB = 16 GiB。', '256 * 64 MiB simplifies cleanly to 16 GiB.'],
      ['加上 32 GiB 检查点暂存缓冲区：16 + 32 = 48 GiB。', 'Add the 32 GiB async checkpoint staging slab: 16 + 32 = 48 GiB.'],
      ['换算为精确字节：48 × 1024^3 = 51,539,607,552 字节。', 'Total exact bytes equal 48 GiB (51,539,607,552 bytes).'],
    ],
  },
  code: {
    key: 'af04-trusted-pod-v1',
    dataSource: 'simulated',
    title: ['修复五文件安全合规与容错 Pod 全栈排障工程', 'Repair 5-file trusted serving & async checkpoint pod capstone'],
    prompt: [
      '补全 FSM 掩码挑选、租户加盐缓存键、流式滑窗防漏出以及检查点锁页背压核算四个模块，并通过全 Pod 演练验收。',
      'Fix fsm_decoder, prefix_vault, stream_shield, and ckpt_drain modules cleanly and pass the trusted_pod_driver stress check.',
    ],
    hints: [
      [
        '在 fsm_decoder.py 中只保留 allowed_mask == 1 的词元分值（其余改 -math.inf）；全零掩码或空列表返回 None，并列取较小 tid。',
        'Set disallowed logits to -math.inf in fsm_decoder.py and return best allowed index (None if zero mask or empty).',
      ],
      [
        '在 prefix_vault.py 用 hmac.new(salt_bytes, f"{tenant_id}:{joined_toks}".encode(), hashlib.sha256).hexdigest()[:24]；stream_shield.py 按 W-1 保留待审后缀。',
        'Derive 24-hex HMAC keys in prefix_vault.py and hold W-1 lookahead tokens in stream_shield.py before emitting verified prefixes.',
      ],
      [
        '在 ckpt_drain.py 先清除 release_time <= now_ts 的旧槽位；只要总占用 + new_size_gb > cap_gb 就按释放时间从早到晚退场累加等待，直到容下新快照。',
        'Retire slots <= now_ts in ckpt_drain.py, evicting earliest slots until new_size_gb fits cap_gb and tracking exact wait_sec.',
      ],
      [
        `# 按 -inf 掩码筛选最高合法词元编号
best_id, best_score = None, -math.inf
for tid, (score, ok) in enumerate(zip(logits, allowed_mask)):
    val = float(score) if ok == 1 else -math.inf
    if val > best_score:
        best_id, best_score = tid, val
return None if best_score == -math.inf else best_id`,
        `# Apply -inf logit mask and select argmax eligible token ID
best_id, best_score = None, -math.inf
for tid, (score, ok) in enumerate(zip(logits, allowed_mask)):
    val = float(score) if ok == 1 else -math.inf
    if val > best_score:
        best_id, best_score = tid, val
return None if best_score == -math.inf else best_id`,
      ],
    ],
    steps: [
      {
        signature: 'mask_and_pick_token(logits, allowed_mask)',
        input: [
          'logits 为浮点分值列表，allowed_mask 为等长 0/1 整数列表。',
          'logits is a float score vector; allowed_mask is matching 0/1 eligibility mask.',
        ],
        edge: [
          '当空输入或所有掩码均非 1 时安全返回 None；分数相等取靠前最小下标。',
          'Return None when empty or all mask entries are zero; break exact score ties by smallest index.',
        ],
        guide: [
          '修复 fsm_decoder.py：把禁位抹作 -math.inf 并择最高有效 ID。',
          'Fix fsm_decoder.py applying -math.inf masking before argmax.',
        ],
        implementation: `if not logits or not allowed_mask:
    return None
best_id = None
best_val = -math.inf
for tid, (score, flag) in enumerate(zip(logits, allowed_mask)):
    val = float(score) if int(flag) == 1 else -math.inf
    if val > best_val:
        best_val = val
        best_id = tid
return None if best_val == -math.inf else best_id`,
      },
      {
        signature: 'derive_tenant_cache_key(tenant_id, tenant_salt, tokens)',
        input: [
          'tenant_id 与 tenant_salt 为字符串，tokens 为整数词元列表。',
          'tenant_id and tenant_salt strings plus integer token sequence tokens.',
        ],
        edge: [
          '使用 UTF-8 编码 hmac-sha256 取前 24 个十六进制字符；保证相同 tokens 在不同租户盐下产出完全不重键。',
          'Compute UTF-8 HMAC-SHA256 truncated to 24 hex characters isolating identical tokens per tenant.',
        ],
        guide: [
          '修复 prefix_vault.py 返回格式固定 24 位 hex 隔离键串。',
          'Fix prefix_vault.py returning 24-char HMAC digest string.',
        ],
        implementation: `payload = f"{tenant_id}:{','.join(str(t) for t in tokens)}".encode("utf-8")
key = str(tenant_salt).encode("utf-8")
return hmac.new(key, payload, hashlib.sha256).hexdigest()[:24]`,
      },
      {
        signature: 'filter_streaming_chunks(tokens, banned, window_size)',
        input: [
          'tokens 为字符串片段列表，banned 为禁词列表，window_size 为前瞻窗口正整数。',
          'tokens list of chunk strings, banned phrase list, and positive integer window_size.',
        ],
        edge: [
          '空流返回 [[], False]；仅安全通过滞后 window_size - 1 审查的头部片段才能输出；一旦命中禁词即丢弃待发缓冲并返回 [emitted, True]。',
          'Hold window_size - 1 suffix tokens until safe; immediately drop held buffer and return [emitted, True] on hit.',
        ],
        guide: [
          '修复 stream_shield.py：拦截跨词片拼接违规短语并返回 [emitted_chunks, blocked_bool]。',
          'Fix stream_shield.py blocking multi-chunk banned phrases and returning [emitted_chunks, blocked].',
        ],
        implementation: `if not tokens:
    return [[], False]
hold = max(0, int(window_size) - 1)
pending = []
emitted = []
for tok in tokens:
    pending.append(str(tok))
    joined = "".join(pending)
    if any(b and b in joined for b in banned):
        return [emitted, True]
    while len(pending) > hold:
        emitted.append(pending.pop(0))
emitted.extend(pending)
return [emitted, False]`,
      },
      {
        signature: 'check_ckpt_backpressure(active_slots, new_size_gb, cap_gb, now_ts, d2h_sec, nvme_sec)',
        input: [
          'active_slots 为 [release_ts, size_gb] 列表，余下依次为新体积、主存上限、到达时刻及 D2H/NVMe 耗时长。',
          'active_slots of [release_ts, size_gb], new_size_gb, cap_gb, now_ts, d2h_sec, and nvme_sec.',
        ],
        edge: [
          '不直接修改入参列表；先清掉 release_ts <= now_ts 的已完成槽，再按最早释放时刻逐个等待并累加 wait_sec 直至可容纳（单份 > cap_gb 置 wait 等于清场耗时且仅记新槽为空后同步）；返回 [round(total_gpu_stall, 4), next_slots]。',
          'Clone active_slots cleanly, retire slots <= now_ts, wait on earliest releases until new_size_gb fits cap_gb, and return [total_gpu_stall, next_slots].',
        ],
        guide: [
          '修复 ckpt_drain.py 并通过 trusted_pod_driver.py 验证高并发 Pod 全部四项防线达标。',
          'Fix ckpt_drain.py and verify all four pod defenses together inside trusted_pod_driver.py.',
        ],
        implementation: `slots = [[float(s[0]), float(s[1])] for s in active_slots if float(s[0]) > float(now_ts)]
now = float(now_ts)
wait = 0.0
sz = float(new_size_gb)
cap = float(cap_gb)
d2h = float(d2h_sec)
nvme = float(nvme_sec)
if sz > cap:
    if slots:
        last_rel = max(s[0] for s in slots)
        if last_rel > now:
            wait += last_rel - now
        slots = []
    return [round(wait + d2h + nvme, 4), []]
while slots and sum(s[1] for s in slots) + sz > cap:
    slots.sort(key=lambda s: s[0])
    rel, _ = slots.pop(0)
    if rel > now:
        wait += rel - now
        now = rel
slots.append([round(now + d2h + nvme, 4), sz])
return [round(wait + d2h, 4), slots]`,
      },
    ],
  },
  project: {
    modules: [
      { name: 'fsm_decoder.py', imports: 'import math' },
      { name: 'prefix_vault.py', imports: 'import hashlib\nimport hmac' },
      { name: 'stream_shield.py' },
      { name: 'ckpt_drain.py' },
    ],
    driver: {
      name: 'trusted_pod_driver.py',
      source: `from ckpt_drain import check_ckpt_backpressure
from fsm_decoder import mask_and_pick_token
from prefix_vault import derive_tenant_cache_key
from stream_shield import filter_streaming_chunks


def run_trusted_pod_drill(spec):
    tok_id = mask_and_pick_token(spec["logits"], spec["allowed_mask"])
    key_a = derive_tenant_cache_key(spec["tenant_a"], spec["salt_a"], spec["tokens"])
    key_b = derive_tenant_cache_key(spec["tenant_b"], spec["salt_b"], spec["tokens"])
    emitted, blocked = filter_streaming_chunks(spec["stream"], spec["banned"], spec["window_size"])
    stall_sec, next_slots = check_ckpt_backpressure(
        spec["active_slots"], spec["new_size_gb"], spec["cap_gb"], spec["now_ts"], spec["d2h_sec"], spec["nvme_sec"]
    )
    return {
        "picked_token": tok_id,
        "key_a": key_a,
        "key_b": key_b,
        "isolated": key_a != key_b,
        "emitted": emitted,
        "blocked": blocked,
        "ckpt_stall_sec": stall_sec,
        "next_slots": next_slots,
    }
`,
    },
    incident: {
      severity: 'P0',
      symptoms: {
        zh: '多租户合规推理节点同时触发 JSON 语法错误告警、租户前缀命中侧信道探测、局部敏感片断泄漏与检查点主存打满卡死。',
        en: 'Trusted multi-tenant pod suffers malformed tool JSON, cross-tenant KV probing, partial banned token leaks, and pinned-RAM stalls.',
      },
      telemetry: [
        { label: { zh: '工具语法解析失败率', en: 'Malformed JSON rate' }, value: '7.8%', bad: true },
        { label: { zh: '跨租户碰撞指纹计数', en: 'Keyspace aliasing alerts' }, value: '124 hits', bad: true },
        { label: { zh: '拦截前敏感片断外漏', en: 'Pre-abort leaked tokens' }, value: '3 tokens/event', bad: true },
        { label: { zh: '主存锁页缓冲池占比', en: 'Host pinned pool saturation' }, value: '100% stall', bad: true },
      ],
      rootCauseQuiz: {
        correctOptionId: 'pod_quad',
        options: [
          {
            id: 'pod_quad',
            label: {
              zh: '语法掩码失效、缓存索引未绑定租户秘盐、前瞻窗口过小外漏兼主存缓冲退场未计入背压联动故障',
              en: 'Missing -inf mask, unsalted cache keys, zero holdback moderation, and unbounded checkpoint queuing breached SLA together',
            },
          },
          {
            id: 'fan_speed',
            label: {
              zh: '机柜散热风扇转速过低引发 HMAC 算法自动跳过盐值运算',
              en: 'Rack fan cooling jitter forced HMAC engines to skip tenant salting',
            },
          },
          {
            id: 'nvme_uid',
            label: {
              zh: '固态硬盘序列号未写进每个 JSON 输出开头造成了主存背压',
              en: 'Missing NVMe serial numbers inside JSON tool calls blocked pinned RAM eviction',
            },
          },
        ],
      },
    },
  },
})

export const lessonsAF = [af01, af02, af03, af04]
