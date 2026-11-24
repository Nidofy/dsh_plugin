import { defineUnit } from './authoring.ts'

export const aa01 = defineUnit({
  id: 'AA01',
  prerequisites: ['E01', 'E02'],
  title: ['变长思维链与 Think-Budget 截断控制', 'Variable-length reasoning chains and Think-Budget control'],
  objective: [
    '根据上下文上限、最小回答预留与服务时限分配思维链预算，并在耗尽时注入强制收尾标记。',
    'Allocate thinking token budgets from context limits, minimum answer reserves, and latency bounds, injecting forced stop markers on exhaustion.',
  ],
  summary: [
    '思维链让推理输出比传统问答膨胀十倍以上。若不先扣减提示与回答保底长度并设置强制收尾开关，长思考会把尾延迟与显存同时拖垮。',
    'Reasoning chains expand decode lengths tenfold over standard chat. Without reserving prompt and minimum-answer headroom and forcing transition markers, long thoughts break both latency and KV bounds.',
  ],
  diagram: `\`\`\`text
[prompt_len] + [think_budget] + [min_answer] <= max_context
                    |
                    +--> budget hit without </think>
                         inject stop_token_id -> answer phase
\`\`\``,
  paragraphs: [
    [
      '推理模型在输出最终答案前会先生成一段长度高度波动的内部思考序列，同一批请求中简单算数可能只需四十个词元，而复杂代码排错则会拉长到四千个以上。如果不对思考阶段设置显式预算，连续批处理中的单个超长推理请求会长期霸占解码槽位和显存页，把同批其他用户的尾延迟拉高数倍。更隐蔽的故障是思考段直接吃光整段最大上下文窗口，导致模型在进入正式作答前就因长度越界被强制截断，最终返回给用户的响应完全空白。',
      'Reasoning models emit variable-length internal thought sequences before producing a user-facing answer. Inside the same continuous batch, an easy lookup may finish in forty tokens while a multi-step proof runs past four thousand tokens. Without an explicit thinking budget, one runaway thought occupies decode slots and KV blocks for seconds, inflating tail latency across neighboring requests. Worse, if internal reasoning exhausts the full context window, the request hits the hard sequence limit before entering the answer phase and returns an empty response to the caller.',
    ],
    [
      '控制思维链预算需要同时卡住两道物理边界：空间上的上下文总长上限，以及时间上的单请求延迟配额。调度器在接纳请求时，必须先从最大上下文长度中扣除已占用的提示词长度和强制预留的最小回答区长度，剩下的余量再与延迟换算出的可用步数取较小值，得到本请求实际允许消耗的思考上限。只要实际生成达到这个上限仍未输出自然结束标记，运行时就必须在当前步末尾主动注入收尾标记，让注意力窗口立刻切入可交付的回答段。',
      'Think-budget control enforces two separate boundaries at admission: spatial context window capacity and temporal latency SLA. Before starting decode, the scheduler subtracts both the prompt length and a guaranteed minimum answer reserve from the maximum context window, then takes the minimum against the SLA token allowance. During generation, if the stream consumes this budget without naturally emitting the thinking-end token, the serving loop appends the stop token immediately so the model transitions to its reserved answer span.',
    ],
    [
      '设最大上下文长度为八千一百九十二，提示词占两千零四十八，最少必须保留五百一十二个回答词元。此时上下文剩余空间为五千六百三十二。若服务时限换算只允许两千零四十四个思考步，那么最终预算就取两千零四十四个，而不是五千六百三十二。当模型在思考区连续生成两千零四十四个普通词元且仍未出现收尾标记九十九时，截断控制器必须保留这两千零四十四个词元，在末尾补上九十九，把强制标记设为真，并保持完整回答配额不受侵占。',
      'Suppose maximum context is 8192 tokens, prompt length is 2048, and at least 512 tokens must remain for the final answer. Context headroom is 5632 tokens. If the latency SLA allows at most 4096 thinking tokens, the budget becomes 4096 rather than 5632. At 256 KiB of KV cache per token, holding 4096 thinking tokens consumes 1073741824 bytes, or 1 GiB of device memory. If the stream reaches step 4096 without emitting stop token 99, the controller keeps the 4096 tokens, appends 99, sets forced stop true, and preserves the reserved answer budget.',
    ],
    [
      '先手动推演提示长度为两千零四十八、四千零九十六个思考词元、每个词元需要二百五十六千字节（KiB）KV 状态时的总字节数，注意区分二进制千字节与十进制千字节。然后思考两种极端边界：当服务配额大于剩余上下文时预算由谁决定，以及当思考预算为零时强制截断输出里是否仍应包含收尾标记以保障后续回答段正常触发。',
      'First compute the exact KV footprint when 4096 thinking tokens each occupy 256 KiB of cache, paying close attention to binary KiB/GiB units. Next predict two edge cases before running the code: what bounds the budget when the SLA allowance exceeds remaining context, and whether a zero thinking budget must still emit the transition marker so the answer phase opens cleanly.',
    ],
    [
      '思维链配额必须在提示词之后、回答预留之前同时受限于上下文容量与 SLA 步数上限。',
      'Thinking budget is bounded simultaneously by remaining context capacity after reserving answer headroom and by the SLA step cap.',
    ],
    [
      '耗尽思考预算时主动补入收尾标记比直接终止生成更能保证可交付的完整答案。',
      'Injecting a transition stop token upon budget exhaustion preserves a usable answer phase instead of returning truncated thoughts.',
    ],
  ],
  terms: [
    [
      'think-budget-cap',
      ['思考令牌预算上限', 'Think-budget token cap'],
      [
        '扣除提示和回答保底长度后，单个请求允许在内部推理阶段生成的最大词元数。',
        'Maximum tokens a request may generate during internal reasoning after subtracting prompt length and answer reserve.',
      ],
      [
        '考场上先留出填涂答题卡和书写终稿的时间与格数，余下的草稿纸页数才是演算上限。',
        'Reserving lines for the final answer sheet first leaves the remaining scratch-paper margin as the reasoning limit.',
      ],
    ],
    [
      'forced-thinking-stop',
      ['强制思考收尾标记', 'Forced thinking stop tag'],
      [
        '思考步数触及预算上限时由调度器强制注入的阶段切换词元，驱动模型进入回答生成。',
        'A delimiter token injected by the runtime at budget exhaustion to force transition from reasoning to final response.',
      ],
      [
        '计时铃响后监考员要求立刻合上草稿本并在答卷区落笔写出结论，避免交白卷。',
        'A bell signaling examinees to close their scratch pads immediately and transcribe a complete conclusion onto the answer sheet.',
      ],
    ],
  ],
  activity: {
    title: ['估算长思维链 KV 驻留峰值', 'Estimate KV cache footprint for long reasoning'],
    prompt: [
      '一条请求进入思考阶段，共生成 4096 个思考词元，每个词元的分层键值缓存占 256 KiB。这段思考序列独自占用多少 KV 显存？',
      'A reasoning request generates 4096 thinking tokens, each requiring 256 KiB of layered KV cache. How much KV memory does this thinking segment occupy?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 1073741824,
      canonicalDisplay: '1 GiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先把 4096 乘以 256，得到总 KiB 数值。', 'Multiply 4096 tokens by 256 KiB per token first.'],
      ['每 1024 KiB 等于 1 MiB，每 1024 MiB 等于 1 GiB。', 'Remember that 1024 KiB equals 1 MiB and 1024 MiB equals 1 GiB.'],
      ['4096 × 256 KiB = 1048576 KiB = 1024 MiB。', 'Compute 4096 times 256 KiB, which simplifies cleanly in powers of two.'],
      ['将总 KiB 连续除以 1024 两次即可换算成 GiB。', 'Divide total KiB by 1024 twice to convert binary kibibytes into GiB.'],
    ],
  },
  code: {
    key: 'aa01-think-budget-v1',
    dataSource: 'simulated',
    title: ['实现思考预算分配与强制收尾', 'Implement think-budget allocation and forced stop'],
    prompt: [
      '补全两个函数：计算同时受限于上下文和 SLA 的思考预算，并在预算用尽或出现停止标记时返回规范截断序列。',
      'Complete both functions to compute remaining think budgets under context and SLA bounds and enforce stop-token injection at exhaustion.',
    ],
    hints: [
      [
        '预算不能为负；若连最小回答长度都放不下，思考预算必须归零。',
        'Budgets cannot go negative; if context cannot even hold the answer reserve, thinking gets zero.',
      ],
      [
        '扫描思考序列前先按预算截取最大检查窗口，避免遍历超出上限的尾部长序列。',
        'Slice the candidate sequence to the budget window before checking for the stop token.',
      ],
      [
        '若窗口内已存在停止标记，只保留到该标记首次出现的位置为止且强制标志为假。',
        'If the delimiter appears within budget, return up through its first occurrence with forced set false.',
      ],
      [
        `# 截断并注入收尾标记
window = tokens[:budget]
if stop_id in window:
    idx = window.index(stop_id)
    return window[:idx + 1], False, answer_budget
return window + [stop_id], True, answer_budget`,
        `# Truncate and inject transition stop tag
window = tokens[:budget]
if stop_id in window:
    idx = window.index(stop_id)
    return window[:idx + 1], False, answer_budget
return window + [stop_id], True, answer_budget`,
      ],
    ],
    steps: [
      {
        signature: 'allocate_think_budget(prompt_len, max_context, sla_tokens, min_answer_tokens)',
        input: [
          '四个整数分别为提示长度、最大上下文、SLA 思考上限与回答保底长度。',
          'Four integers: prompt length, maximum context, SLA thinking cap, and minimum answer reserve.',
        ],
        edge: [
          '当剩余空间不足以容纳回答保底长度或 SLA 为非正数时返回 0。',
          'Return 0 when remaining context cannot fit min_answer_tokens or when sla_tokens <= 0.',
        ],
        guide: [
          '取最大上下文减去提示和回答保底后的空间，再与 SLA 上限取较小值并下界钳零。',
          'Take min(sla_tokens, max_context - prompt_len - min_answer_tokens) clamped at zero.',
        ],
        implementation: `space = max_context - prompt_len - min_answer_tokens
return max(0, min(sla_tokens, space))`,
      },
      {
        signature: 'enforce_think_stop(tokens, think_budget, stop_token_id, answer_budget)',
        input: [
          'tokens 为候选思考词元列表，think_budget、stop_token_id 和 answer_budget 为整数。',
          'tokens is a candidate integer list; think_budget, stop_token_id, and answer_budget are integers.',
        ],
        edge: [
          'think_budget 为 0 且未自然停止时应返回仅含 [stop_token_id] 的序列与 True。',
          'When think_budget is 0 without an early natural stop, return ([stop_token_id], True, max(0, answer_budget)).',
        ],
        guide: [
          '在预算切片内查找 stop_token_id，找到则按首次下标截断，否则末尾追加该标记。',
          'Search stop_token_id in tokens[:max(0, think_budget)]; slice on hit, or append it and flag forced.',
        ],
        implementation: `cap = max(0, think_budget)
ans = max(0, answer_budget)
window = list(tokens[:cap])
if stop_token_id in window:
    idx = window.index(stop_token_id)
    return [window[: idx + 1], False, ans]
return [window + [stop_token_id], True, ans]`,
      },
    ],
  },
})

export const aa02 = defineUnit({
  id: 'AA02',
  prerequisites: ['AA01', 'E02'],
  title: ['Best-of-N 与束搜索写时复制 KV 块树', 'Best-of-N and beam search copy-on-write KV block trees'],
  objective: [
    '维护树搜索各推理分支共享 KV 物理块的引用计数，在分叉时共享前缀并在剪枝时零泄漏回收独享块。',
    'Maintain reference counts for shared KV physical blocks across reasoning branches, sharing prefixes on fork and reclaiming exclusive blocks without leaks on prune.',
  ],
  summary: [
    'Best-of-N 与束搜索让多条推理路径共享相同的问题提示和前段思考块。通过写时复制与引用计数，只有被全部活跃分支抛弃的物理页才会回到空闲池。',
    'Best-of-N and beam search share prompts and early reasoning across parallel paths. With copy-on-write and refcounting, physical pages return to the pool only when every active consumer drops them.',
  ],
  diagram: `\`\`\`text
prefix [b0(rc=3), b1(rc=3)]
   |-- branch A -> [b2(rc=1)]   (pruned -> b2 freed; b0,b1 -> rc=2)
   |-- branch B -> [b3(rc=1)]
   +-- branch C -> [b4(rc=1)]
\`\`\``,
  paragraphs: [
    [
      '在测试时通过 Best-of-N 采样或束搜索同时展开十六条推理分支时，如果每条分支都把长度两千的提示和公共推理前缀完整复制一份放入 KV 缓存，十六条路径就会白白消耗十六份显存。实际上，只要历史块内容完全只读，所有子分支在分叉之前生成的前缀键值完全相同。写时复制（Copy-on-Write）块树把每条分支表达为指向物理页表的指针序列，只为分支分叉之后各自新生成的后缀词元分配独立物理页，从根源上把共享显存压缩为单份。',
      'Expanding sixteen reasoning paths in Best-of-N or beam search wastes fifteen copies of KV memory if each trajectory duplicates a two-thousand-token prompt and shared reasoning prefix. Because completed prefix blocks are read-only, sibling trajectories share identical keys and values up to their branch point. A copy-on-write KV block tree represents each trajectory as a list of physical block references, allocating new physical pages only for tokens appended after the split.',
    ],
    [
      '共享带来最容易出错的生命周期问题：剪枝或终止其中一条分支时，哪些物理页能安全归还空闲池，哪些必须留在显存中？答案完全取决于每个物理块上的活跃引用计数。分叉生成一条新分支时，它继承父分支的物理块列表，同时使每个共享块的引用计数加一；当搜索剪掉一条低分分支时，只遍历该分支持有的块列表并将对应引用计数减一，仅当某个块的引用计数严格归零时才真正将其释放并允许后续新请求覆写。',
      'Sharing introduces a critical lifetime hazard: when a branch is pruned or finishes early, which physical blocks may return safely to the free pool and which must stay resident? Reference counts on each physical block decide this cleanly. Forking a child branch increments the refcount on every inherited block without copying KV tensors. Pruning a branch decrements refcounts across its blocks and releases a block only when its count drops strictly to zero.',
    ],
    [
      '以四分支共前缀场景为例：公共前缀块零与块一最初被分支甲与分支乙共享，引用计数均为二；块二由分支甲独占，引用计数为一；块三由分支乙独占，引用计数为一。现在分支甲再分叉出分支丙，丙继承零、一、二三块，于是这三个块的引用计数都增加一，分别变成三、三、二。随后过程评分裁定淘汰分支甲，释放器从分支表移除甲并对其持有的零、一、二逐一减一，使计数降为二、二、一，无任何块被错误释放；直到分支丙也被淘汰，块二的计数才降为零并进入释放清单。',
      'Consider a prefix of blocks p0 and p1 shared by branches A and B with refcounts of 2, while A owns private block p2 (refcount 1) and B owns p3 (refcount 1). Forking child C from A increments refcounts on p0, p1, and p2 to 3, 3, and 2. If pruning immediately drops A, its blocks decrement to 2, 2, and 1, so zero blocks are freed because B and C still read them. Only after pruning C as well does p2 drop to zero and join the freed list, while p0 and p1 remain pinned at 1 by surviving branch B.',
    ],
    [
      '动手前先思考两个高频错误场景：第一，同一条已被淘汰的分支号如果再次出现在剪枝清单中（重复释放在线分支），不做幂等检查会导致仍在存活的兄弟分支所读共享块被二次扣减并提前释放；第二，分叉返回的新字典若直接浅拷贝父级列表而非创建新副本，后续分支向块表追加后缀时就会意外污染兄弟路径的块序列。',
      'Before coding, think through two common bugs: first, if an already-pruned branch ID appears twice in a prune list without membership checks, a double decrement corrupts refcounts on blocks still used by surviving siblings; second, mutating the caller refcounts dictionary or sharing mutable block lists across forks corrupts sibling state when new blocks append.',
    ],
    [
      '写时复制通过逻辑指针表复用只读前缀页，分叉零张量拷贝但必须同步递增引用计数。',
      'Copy-on-write shares read-only prefix blocks with zero tensor copies while incrementing block reference counts on fork.',
    ],
    [
      '释放物理块的唯一依据是引用计数归零，且剪枝操作必须具备幂等防重入校验。',
      'Physical block reclamation depends strictly on refcount reaching zero and requires idempotent branch removal against double-free.',
    ],
  ],
  terms: [
    [
      'cow-kv-block-tree',
      ['写时复制键值块树', 'Copy-on-write KV block tree'],
      [
        '将多条推理分支的逻辑 KV 历史组织为树状块指针，分叉共享祖先页，仅对分化后缀新开物理页。',
        'A tree mapping logical KV histories across reasoning paths onto shared ancestor physical pages and private divergent suffixes.',
      ],
      [
        '同班几位同学合用同一套印好的例题册读前两章，只在各自往后演算时贴上自己的便签纸。',
        'Classmates read the same printed textbook chapters together and attach separate sticky notes only where their solutions diverge.',
      ],
    ],
    [
      'branch-refcount-reclaim',
      ['分支引用计数回收', 'Branch reference-count reclaim'],
      [
        '为每个物理 KV 块记录活跃引用路径数，剪枝时递减计数并在计数归零时安全归还空闲页池。',
        'Tracking active path references per KV block so pruning decrements counts and frees a page only when its count hits zero.',
      ],
      [
        '多组共用投影仪的会议室里，必须等到最后一个讨论组离开才关掉设备电源。',
        'A shared projector stays powered until the final breakout team leaves the conference room.',
      ],
    ],
  ],
  activity: {
    title: ['判断共享前缀 KV 页的释放时机', 'Determine when shared prefix KV pages can be freed'],
    prompt: [
      '推理路径 A、B、C 共享前缀物理块 P0（当前引用计数为 3），其中路径 A 与 C 被评分剪枝器同时淘汰，路径 B 继续生成。块 P0 此刻应如何处置？',
      'Reasoning branches A, B, and C share prefix block P0 (refcount = 3). Branches A and C are pruned while B continues decoding. What happens to block P0?',
    ],
    quiz: {
      correctOptionId: 'dec',
      options: [
        {
          id: 'free',
          label: {
            zh: '立即清空并归还空闲页表，因为大多数分支已淘汰',
            en: 'Free P0 to the pool immediately because most branches were pruned',
          },
        },
        {
          id: 'dec',
          label: {
            zh: '引用计数减二至一，保持只读驻留直到路径 B 也结束',
            en: 'Decrement refcount by two to 1 and keep P0 resident until branch B finishes',
          },
        },
        {
          id: 'dup',
          label: {
            zh: '释放 P0 并在新地址重新拷贝一份给路径 B',
            en: 'Free P0 and copy its contents to a fresh block for branch B',
          },
        },
      ],
    },
    hints: [
      ['先数一数剪枝完成之后，场上还剩下几条活跃分支需要读取块 P0。', 'Count how many active branches remain reading block P0 after pruning finishes.'],
      ['引用计数机制的核心约定是“计数只要大于零就不能覆盖”。', 'Refcounting guarantees a block remains live whenever its count exceeds zero.'],
      ['三条分支走了两条，因此 P0 的计数从 3 减掉 2 后依然等于 1。', 'Two of three references leave, reducing P0 from 3 down to 1.'],
      ['仅当一条共享块最后剩下的分支 B 也释放它时，引用计数才会降为 0。', 'Only when the final surviving consumer B also exits does P0 reach refcount zero.'],
    ],
  },
  code: {
    key: 'aa02-kv-block-tree-v1',
    dataSource: 'simulated',
    title: ['实现 KV 块树分叉与剪枝引用回收', 'Implement KV block tree fork and refcount pruning'],
    prompt: [
      '完成分叉引用递增与剪枝防重入回收函数，确保共享块不被提前释放且无独占块泄漏。',
      'Implement reference-count increments on branch fork and leak-free, double-free-safe reclamation on branch pruning.',
    ],
    hints: [
      [
        '不要在原字典上原地修改；先拷贝字典，并注意单条分支内同一块名不重复计数。',
        'Work on a copy of the refcounts dictionary and deduplicate block IDs within one forked branch.',
      ],
      [
        '剪枝列表可能包含重复或不存在的分支编号，必须用当前活跃分支表校验身份。',
        'Prune IDs may repeat or name missing branches; verify branch presence in the active table before decrementing.',
      ],
      [
        '只有当某个块在 refcounts 中的计数值降到 0 或以下时，才从字典删除并记录到释放列表。',
        'Delete a block from refcounts and append to the freed list only when its updated count reaches 0.',
      ],
      [
        `# 防重入剪枝释放
for bid in prune_ids:
    for blk in set(branches.pop(bid, ())):
        refcounts[blk] = refcounts.get(blk, 0) - 1
        if refcounts[blk] <= 0:
            refcounts.pop(blk, None); freed.append(blk)`,
        `# Idempotent branch prune and reclaim
for bid in prune_ids:
    for blk in set(branches.pop(bid, ())):
        refcounts[blk] = refcounts.get(blk, 0) - 1
        if refcounts[blk] <= 0:
            refcounts.pop(blk, None); freed.append(blk)`,
      ],
    ],
    steps: [
      {
        signature: 'fork_kv_branch(refcounts, branch_blocks)',
        input: [
          'refcounts 为物理块名到整数计数的字典，branch_blocks 为子分支继承的物理块列表。',
          'refcounts maps block IDs to integer counts; branch_blocks is the list of prefix blocks inherited by the forked branch.',
        ],
        edge: [
          '返回新字典且不修改输入；若 branch_blocks 中存在重复块名只加一次。',
          'Return a fresh dictionary without mutating inputs; count duplicate block IDs in branch_blocks only once.',
        ],
        guide: [
          '浅拷贝 refcounts 后遍历 set(branch_blocks)，将每个块的计数加一。',
          'Copy refcounts, iterate over set(branch_blocks), and increment each block count by 1.',
        ],
        implementation: `next_rc = dict(refcounts)
for blk in set(branch_blocks):
    next_rc[blk] = next_rc.get(blk, 0) + 1
return next_rc`,
      },
      {
        signature: 'prune_kv_branches(refcounts, branch_table, prune_ids)',
        input: [
          'refcounts 为引用计数表，branch_table 为分支名到块列表的映射，prune_ids 为待剪枝分支名列表。',
          'refcounts maps blocks to counts, branch_table maps active branches to block lists, and prune_ids lists branches to drop.',
        ],
        edge: [
          '重复或无效分支名必须忽略；返回 [新引用计数表, 新分支表, 升序释放块列表]。',
          'Ignore missing or repeated branch IDs; return [next_refcounts, next_branch_table, sorted_freed].',
        ],
        guide: [
          '从复制的分支表弹出待删分支，对其去重块列表逐个减一并收集计数归零的块。',
          'Pop each target from a copied branch table, decrement unique blocks, and collect zero-count blocks.',
        ],
        implementation: `next_rc = dict(refcounts)
next_branches = {k: list(v) for k, v in branch_table.items()}
freed = []
for bid in prune_ids:
    blocks = next_branches.pop(bid, None)
    if blocks is None:
        continue
    for blk in set(blocks):
        val = next_rc.get(blk, 0) - 1
        if val <= 0:
            next_rc.pop(blk, None)
            freed.append(blk)
        else:
            next_rc[blk] = val
return [next_rc, next_branches, sorted(freed)]`,
      },
    ],
  },
})

export const aa03 = defineUnit({
  id: 'AA03',
  prerequisites: ['AA02', 'F01'],
  widget: 'reasoning-tree',
  title: ['PRM 过程奖励异步打分与分支早停剪枝', 'Asynchronous PRM scoring and early-stop beam pruning'],
  objective: [
    '用步级过程奖励平滑更新多分支置信度，并在低于阈值或超出束宽时按分值决定性剪枝。',
    'Update branch confidence smoothly with step-level process rewards and prune deterministically by score threshold and beam width.',
  ],
  summary: [
    '只看最终答案打分会让错误的推理路径白跑几千个词元。过程奖励模型在每个推理小步结束时给出步级反馈，配合束宽上限及时砍掉低分分支。',
    'Outcome-only scoring wastes thousands of tokens on doomed paths. Process reward models evaluate each intermediate step so beam pruning can halt weak trajectories early.',
  ],
  diagram: `\`\`\`text
branch 0..N-1 --[step k]--> PRM score = (1-a)*prev + a*r_k
                               |
          +--------------------+--------------------+
          v                                         v
   score < min_score                      top beam_width by (-score, id)
    (early stop)                             (advance to step k+1)
\`\`\``,
  paragraphs: [
    [
      '传统强化学习和采样只等整段回答全部生成完毕后才由结果校验器打出零或一的终局分。对于长度动辄数千词元的思维链，前五十步一旦在符号替换或边界假设上走偏，后续两千多步全部是在错误的前提下自圆其说，白白耗尽计算单元与 KV 页。过程奖励模型（PRM）把评估粒度从整题推进到每个推理小步：每当分支输出一个阶段分隔符，异步打分队列就对该步给出介于零与一之间的局部可靠度，主解码引擎据此决定哪些分支值得继续分配显存。',
      'Outcome-only reward scoring waits until an entire sequence finishes before assigning zero or one. On long reasoning traces, an early algebraic mistake at step fifty turns the next two thousand tokens into wasted compute and KV occupancy. Process reward models evaluate intermediate steps asynchronously whenever a branch emits a step delimiter, returning a step reward in [0, 1] that lets the serving scheduler halt failing branches before they drain the batch budget.',
    ],
    [
      '单步过程分往往带有短期噪声，因此工程上用指数移动平均将历史置信度与最新步级奖励融合：新分数等于旧分数乘以一减平滑系数再加上平滑系数乘以步奖励。随后束搜索剪枝分两道关卡过滤：先剔除任何低于早停安全阈值的分支，防止即使未满束宽也把明显荒谬的序列留到下一轮；再对通过阈值的分支按分数从高到低排序，分数相同时按分支编号升序打破平局，仅保留前束宽个优胜分支继续展开。',
      'Because single-step PRM signals carry noise, systems blend historical branch confidence with the incoming step reward via an exponential moving average: new_score = (1 - alpha) * prev + alpha * step_reward. Beam pruning then applies two deterministic gates: first drop any branch below min_score so clearly broken chains halt even if the beam is under-filled; next rank survivors by (-score, branch_id) and keep at most beam_width trajectories for the next step.',
    ],
    [
      '设四条分支历史分均为零点六，当前步奖励分别为零点八、零点二、零点七、零点九，平滑系数取零点五。更新后四条分支新分分别为零点七、零点四、零点七五、零点七五。若早停阈值为零点五且束宽为二，第一步先淘汰仅得零点四的二号分支；接着比较剩下的零点七、零点七五与零点七五，按分值降序加编号升序保留二号位之前的三号与四号，最终幸存分支为二和三（零基下标）或对应编号，其余分叉立刻送入引用计数释放。',
      'Suppose four branches hold previous scores of 0.6 and receive step rewards [0.8, 0.2, 0.7, 0.9] with alpha = 0.5. Updated scores become [0.70, 0.40, 0.65, 0.75]. With min_score = 0.50 and beam_width = 2, branch 1 (score 0.40) is pruned immediately by the quality threshold. Remaining branches rank as branch 3 (0.75), branch 0 (0.70), and branch 2 (0.65). Keeping the top two retains [3, 0] while pruning [1, 2], immediately releasing their unshared KV tree blocks.',
    ],
    [
      '运行下方交互模拟器和参数扫描前，先观察束宽从二扩大到十六对系统吞吐和 KV 显存的影响。束宽加倍并不会让最终正确分支按同样比例线性翻倍，反而会成倍抬高被淘汰前短暂驻留的中间树枝体积。注意测试束宽参数扫描时，只有同时满足阈值过滤和束宽截断，返回的存活与剪枝列表才能随扫描轴准确变化。',
      'Before opening the simulator and parameter sweep, examine how widening beam_width from 2 to 16 trades KV residency against survival breadth. Doubling beam width raises peak block tree allocation linearly while offering diminishing accuracy gains when PRM scores diverge early. Verify that your pruning routine enforces both the minimum score floor and the beam width ceiling so the sweep axis produces distinct surviving beam counts.',
    ],
    [
      '平滑更新把单步噪声与长期路径质量结合，防止一次局部抖动误杀正确思路。',
      'Smoothed EMA score updates combine long-horizon confidence with step rewards so momentary score dips do not prematurely kill sound paths.',
    ],
    [
      '阈值早停与束宽上限协同工作，先砍劣质分支再控并发上限以确保显存安全。',
      'Combining a minimum score floor with a hard beam-width ceiling removes hopeless paths first and bounds peak branch concurrency.',
    ],
  ],
  terms: [
    [
      'process-reward-model',
      ['过程奖励打分模型', 'Process reward model (PRM)'],
      [
        '对推理链中每个中间推理步骤而非仅对最终结果输出局部正确度评估的评分模型。',
        'A verifier model that evaluates each intermediate reasoning step rather than waiting for the final answer.',
      ],
      [
        '数学老师在学生写完每一步变形后就批注对错，不用等到最后算出错误得数才翻回来找茬。',
        'A math coach checks each intermediate equation line right away instead of grading only the final boxed number.',
      ],
    ],
    [
      'prm-beam-pruning',
      ['过程奖惩早停剪枝', 'PRM early-stop beam pruning'],
      [
        '根据累积过程分剔除低于阈值的路径并按束宽上限截断幸存推理分支的调度策略。',
        'Halting paths below a PRM confidence threshold and capping survivors at beam_width to reclaim KV memory early.',
      ],
      [
        '登山领队在二号营地就劝退偏离路标且体力不足的小组，集中补给保障顶峰冲刺队。',
        'A mountaineering guide turns back off-route rope teams at camp two so supplies concentrate on the lead ascent group.',
      ],
    ],
  ],
  activity: {
    title: ['对照写时复制树与早停剪枝收益', 'Compare CoW tree and PRM pruning savings'],
    prompt: [
      '固定并发分支数、前缀占比、PRM 阈值与思考预算，切换独立分支缓存与写时复制树早停模式，核对 KV 显存降幅。',
      'Hold branch count, prefix ratio, PRM threshold, and think budget fixed while comparing independent caches against CoW tree with PRM pruning.',
    ],
    simulator: {
      widget: 'reasoning-tree',
      goalDescription: {
        zh: '在相同分支与预算下对比独立缓存和 CoW 树早停，验证后者显存显著降低。',
        en: 'Compare independent caches against CoW tree + PRM under identical settings and verify lower KV memory.',
      },
    },
    hints: [
      ['先不要改动分支数和思考预算，只切换上方的策略开关。', 'Keep branch count and think budget unchanged while flipping the policy toggle.'],
      ['观察共享前缀只存一份和 PRM 早停共同对总物理块数量产生的压缩效果。', 'Observe how single-copy prefixes and PRM early stops combine to shrink total KV blocks.'],
      ['点击预设“写时复制树早停”即可保留其余参数并生成一对合法对照。', 'Selecting the CoW tree + PRM preset keeps every non-policy parameter aligned.'],
      ['分别提交“独立分支基线”与“写时复制树早停”两组观察记录完成验证。', 'Record both the independent baseline and CoW tree + PRM presets before submitting observations.'],
    ],
  },
  code: {
    key: 'aa03-prm-beam-prune-v1',
    dataSource: 'simulated',
    title: ['实现 PRM 置信度更新与束搜索早停', 'Implement PRM score updates and beam pruning'],
    prompt: [
      '完成步级 EMA 评分更新与按阈值及束宽的剪枝函数；运行参数扫描观察束宽为 2、4、8、16 时的幸存数量。',
      'Complete step-level EMA score updates and beam pruning by threshold and width; sweep beam_width across 2, 4, 8, and 16.',
    ],
    hints: [
      [
        'EMA 更新严格按 (1 - alpha) * prev + alpha * reward 计算，输出保留浮点数列表。',
        'Compute EMA updates strictly as (1 - alpha) * prev + alpha * reward and return floats.',
      ],
      [
        '先筛掉分数严格小于 min_score 的候选，再对剩余分支排序截断至 beam_width。',
        'Filter out scores strictly below min_score before sorting and slicing survivors to beam_width.',
      ],
      [
        '排序键值用 (-score, branch_id) 确保高分优先且同分按编号稳定排序。',
        'Sort surviving candidates by (-score, branch_id) for deterministic tie-breaking.',
      ],
      [
        `# 阈值过滤并按束宽截断
alive = [(b, s) for b, s in candidates if s >= min_score]
alive.sort(key=lambda item: (-item[1], item[0]))
kept = [b for b, _ in alive[:max(0, beam_width)]]
kept_set = set(kept)
dropped = [b for b, _ in candidates if b not in kept_set]`,
        `# Threshold filter and beam-width cap
alive = [(b, s) for b, s in candidates if s >= min_score]
alive.sort(key=lambda item: (-item[1], item[0]))
kept = [b for b, _ in alive[:max(0, beam_width)]]
kept_set = set(kept)
dropped = [b for b, _ in candidates if b not in kept_set]`,
      ],
    ],
    steps: [
      {
        signature: 'update_prm_scores(prev_scores, step_rewards, alpha)',
        input: [
          '等长列表 prev_scores 与 step_rewards，以及平滑权重 alpha（0 到 1 之间）。',
          'Equal-length float lists prev_scores and step_rewards, plus smoothing factor alpha in [0, 1].',
        ],
        edge: [
          '空列表返回空列表；对每个元素精确计算 (1 - alpha) * p + alpha * r。',
          'Return [] on empty inputs; compute float((1.0 - alpha) * p + alpha * r) per element.',
        ],
        guide: [
          '逐对组合历史分和当前步奖励并按平滑系数加权求新分。',
          'Zip previous scores and step rewards and apply the EMA weighted sum.',
        ],
        implementation: `return [float((1.0 - alpha) * p + alpha * r) for p, r in zip(prev_scores, step_rewards)]`,
      },
      {
        signature: 'prune_beam_step(candidates, beam_width, min_score)',
        input: [
          'candidates 为 [branch_id, score] 列表，beam_width 为整数，min_score 为浮点阈值。',
          'candidates is a list of [branch_id, score], beam_width is an int, and min_score is a float threshold.',
        ],
        edge: [
          'beam_width <= 0 时幸存列表为空，全部候选进入剪枝列表；返回 [幸存 ID, 被剪 ID]。',
          'When beam_width <= 0, no branch survives; return [surviving_ids, pruned_ids].',
        ],
        guide: [
          '先保留 score >= min_score 项，按 (-score, branch_id) 截前 beam_width 个，其余入 pruned。',
          'Keep score >= min_score, sort by (-score, branch_id), take top beam_width, and collect the rest.',
        ],
        implementation: `width = max(0, int(beam_width))
eligible = [(b, s) for b, s in candidates if s >= min_score]
eligible.sort(key=lambda item: (-item[1], item[0]))
surviving = [b for b, _ in eligible[:width]]
surviving_set = set(surviving)
pruned = [b for b, _ in candidates if b not in surviving_set]
return [surviving, pruned]`,
      },
    ],
  },
})

export const aa04 = defineUnit({
  id: 'AA04',
  prerequisites: ['AA01', 'AA03'],
  title: ['测试时算力自适应难度路由器', 'Adaptive difficulty router for test-time compute'],
  objective: [
    '根据问题不确定度与剩余 SLA 预算动态分配搜索分支与思考步数，并在多核回放中遵守批量算力池上限。',
    'Route search branches and thinking steps by problem entropy and remaining SLA, while enforcing batch compute-budget caps.',
  ],
  summary: [
    '把十六路树搜索一视同仁地用到所有简单问候或事实问答上，会让单位查询成本暴增十倍。难度路由器依据熵值与延迟预算只在真正棘手的样本上投入深搜。',
    'Running 16-branch search on every simple lookup inflates cost tenfold. Adaptive routers allocate heavy test-time compute only when uncertainty warrants it and SLA allows.',
  ],
  diagram: `\`\`\`text
query entropy + sla_ms
   |
   +--> entropy <= t_fast  --> fast tier   (1 branch,  256 steps)
   +--> entropy <= t_med   --> medium tier (4 branches, 1024 steps)
   +--> high entropy & SLA --> deep tier   (16 branches, 2048 steps)
\`\`\``,
  paragraphs: [
    [
      '线上流量从来不是均匀难度：大约百分之七十的用户请求只是常识查询、格式改写或单跳代码补全，单条路径几百毫秒就能得出正确结果；只有剩下百分之三十的多步数学证明、系统排障或约束规划才真正受益于多分支树搜索。如果推理网关对所有流量统一开启八路甚至十六路思考，绝大多数请求不仅浪费了海量算力，还因为无谓的排队把整池硬件的并发度压垮。因此测试时算力系统需要把有限预算优先向高熵难题倾斜。',
      'Production traffic is sharply skewed in difficulty: roughly 70 percent of queries are straightforward lookups or rewrites solved accurately in one pass, while only the remaining 30 percent—multi-step proofs, fault root-causing, or planning—need deep search. Running uniform 8- or 16-branch search on every request burns cluster GPUs on easy queries and saturates queue latency. Adaptive test-time compute routes cheap queries to fast paths and invests branches selectively where uncertainty is high.',
    ],
    [
      '难度路由器以两个输入为依据做即时档位决策：代表不确定度或难度预估的熵值（entropy），以及请求到达时剩余的服务时限预算（sla_ms）。每个候选档位定义最大适用熵值、并发分支数、最大思考步数与预计耗时。选档时先过滤掉预计耗时超出当前 SLA 的过重档位；在可按时完成的可行档位中，挑选刚好能覆盖该查询熵值的最轻档位（最小适用熵不小于查询熵），防止简单题升级过头；若高熵难题因 SLA 太紧而无可行高档，则降级到可达的最深档位或最快兜底档。',
      'An adaptive router weighs two signals per request: predicted uncertainty (entropy) and remaining latency budget (sla_ms). Each tier specifies [name, max_entropy, branches, max_steps, est_ms]. Selection filters out tiers exceeding sla_ms; among feasible tiers, it picks the lightest tier whose max_entropy covers the request entropy, avoiding waste on easy prompts. If tight SLA rules out every covering tier, the router gracefully downgrades to the deepest feasible tier or the fastest fallback tier when none meets sla_ms.',
    ],
    [
      '设三档配置为：快档适用熵零点三、一分支、两百五十六步、耗时二十毫秒；中档适用熵零点七、四分支、五百一十二步、耗时六十毫秒；深档适用熵一点零、十六分支、两千零四十八步、耗时一百八十毫秒。若一个批次共十条请求，七条熵低于零点三走一分支，三条熵零点九且 SLA 充足走十六分支，则平均每题分支数为（七乘一加三乘十六）除以十等于五点五，对比全员十六分支节省了百分之六十五点六的分支算力。若其中一条高熵请求 SLA 只有八十毫秒，深档的一百八十毫秒被排除，只能降级分配中档四分支。',
      'Suppose tiers are fast (max_entropy 0.3, 1 branch, 256 steps, 20 ms), medium (0.7, 4 branches, 512 steps, 60 ms), and deep (1.0, 16 branches, 2048 steps, 180 ms). Across 10 queries with 7 easy (1 branch) and 3 hard (16 branches), mean branches drop from 16 to 5.5, saving 65.625% compute. If a hard query arrives with only 80 ms SLA remaining, the 180 ms deep tier is infeasible and the router degrades to the 4-branch medium tier. Under a global batch branch cap, remaining requests degrade to 1 branch once budget runs out.',
    ],
    [
      '进入计算题与代码实现前，先心算一下这组十请求混合队列相对统一十六分支方案究竟节省了多少比例的思考分支算力，再思考当整批请求总分支预算吃紧时，如果前面几个高熵请求把预算用光，后续到来的请求应怎样平稳降级而不是直接报错拒绝。',
      'Before estimating and coding, calculate the exact branch-compute saving percentage of a 70% single-branch plus 30% 16-branch mix against uniform 16-branch execution. Also consider how a batch scheduler should downgrade remaining requests to minimal 1-branch allocations once a shared branch cap is exhausted instead of dropping them.',
    ],
    [
      '难度路由优先过滤超时档位再按熵值匹配，实现难度与 SLA 的双约束解耦。',
      'Filtering infeasible latency tiers before matching entropy decouples quality allocation from tail-latency compliance.',
    ],
    [
      '批量调度器必须维护全局分支预算配额，在超载时把后继请求平滑降至最小档。',
      'Batch routing tracks cumulative branch spend and degrades trailing items smoothly to minimal tiers when approaching the cap.',
    ],
  ],
  terms: [
    [
      'test-time-compute-routing',
      ['测试时算力难度路由', 'Test-time compute difficulty routing'],
      [
        '依据查询不确定度或预期收益在推理阶段动态选择分支数和最大思考深度的机制。',
        'Dynamically selecting search width and reasoning depth per query based on uncertainty estimates and latency headroom.',
      ],
      [
        '急救中心分诊台根据伤情轻重分配人力：轻度扭伤由单名护士快速包扎，复合重伤才调集多学科手术团队。',
        'A triage nurse sends one medic for a minor sprain while dispatching a full multi-specialist team for severe trauma.',
      ],
    ],
    [
      'sla-branch-budgeting',
      ['服务时限分支预算', 'SLA-bounded branch budgeting'],
      [
        '在全局并发算力上限和单请求截止时刻的双重约束下对并发搜索分支进行准入与降级。',
        'Admitting or downgrading search branches under joint per-request latency deadlines and batch compute-budget ceilings.',
      ],
      [
        '晚高峰餐厅后厨在备餐台快满时暂时停接复杂多道硬菜，改推可快出的简餐套餐保住上菜时效。',
        'A restaurant kitchen pauses slow multi-course specials during rush hour and routes orders to fast combos to meet dining wait limits.',
      ],
    ],
  ],
  activity: {
    title: ['计算混合难度队列的平均算力节省', 'Estimate compute savings on a mixed-difficulty queue'],
    prompt: [
      '固定使用 16 分支时 10 条请求共需 160 路分支算力；改用自适应路由后，7 条简单题分配 1 分支，3 条难题分配 16 分支。总分支算力节省了多少百分比？',
      'Uniform 16-branch search spends 160 branches across 10 queries. Adaptive routing assigns 1 branch to 7 easy queries and 16 branches to 3 hard queries. What percentage of branches is saved?',
    ],
    estimate: {
      dimension: 'scalar',
      expectedBase: 0.65625,
      canonicalDisplay: '65.625%',
      relativeTolerance: 0.02,
    },
    hints: [
      ['先分别求出自适应总分支数和固定 16 分支总分支数。', 'Compute total adaptive branches versus total uniform 16-branch usage.'],
      ['自适应总分支为 7 × 1 + 3 × 16 = 55。', 'Adaptive total equals 7 * 1 + 3 * 16 = 55 branches.'],
      ['节省比例等于 (160 - 55) / 160 = 105 / 160。', 'Savings equal (160 - 55) / 160 = 105 / 160.'],
      ['把 105 除以 160 换算成百分比数值。', 'Convert 105 / 160 into a percentage value.'],
    ],
  },
  code: {
    key: 'aa04-adaptive-ttc-router-v1',
    dataSource: 'cpu_measured',
    profile: 'multicore-cpu',
    imports: 'from concurrent.futures import ThreadPoolExecutor',
    title: ['实现难度路由器与批量配额调度', 'Implement difficulty routing and batch budget scheduling'],
    prompt: [
      '补全单题档位选择与受全局分支预算约束的多线程批量调度函数，确保高难题准确率与 SLA 双达标。',
      'Complete per-query tier routing and bounded concurrent batch scheduling under a shared branch budget cap.',
    ],
    hints: [
      [
        '筛选出所有 est_ms <= sla_ms 的档位；若无可行档位，选 est_ms 最小者。',
        'Filter tiers with est_ms <= sla_ms; if none fits, choose the tier with minimum est_ms.',
      ],
      [
        '在可行档位中找 max_entropy >= entropy 且 max_entropy 最小者；若仍为空，选可行档位中分支最多者。',
        'Among feasible tiers, choose the smallest max_entropy >= entropy, or the deepest feasible tier if none covers entropy.',
      ],
      [
        '批量调度先并行路由请求，再按输入顺序累加分支数，超出 budget_cap 时退回最轻档位。',
        'Route requests concurrently across workers, then enforce budget_cap in arrival order by downgrading overflow requests.',
      ],
      [
        `# 依次扣除预算并降级
for req_id, tier_name, branches, steps in routed:
    if used + branches <= budget_cap:
        used += branches
        out.append([req_id, tier_name, branches, steps])
    else:
        out.append([req_id, min_tier[0], min_tier[2], min_tier[3]])`,
        `# Enforce batch cap in order with downgrade
for req_id, tier_name, branches, steps in routed:
    if used + branches <= budget_cap:
        used += branches
        out.append([req_id, tier_name, branches, steps])
    else:
        out.append([req_id, min_tier[0], min_tier[2], min_tier[3]])`,
      ],
    ],
    steps: [
      {
        signature: 'route_compute_tier(entropy, sla_ms, tiers)',
        input: [
          'entropy 为浮点熵值，sla_ms 为可用毫秒数，tiers 为 [name, max_entropy, branches, max_steps, est_ms] 列表。',
          'entropy is float, sla_ms is float/int deadline, and tiers is a list of [name, max_entropy, branches, max_steps, est_ms].',
        ],
        edge: [
          '返回 [name, branches, max_steps]；SLA 极紧时退回到耗时最短档位。',
          'Return [name, branches, max_steps]; pick the lowest est_ms tier when none meets sla_ms.',
        ],
        guide: [
          '先按 SLA 过滤可行档位，优先满足熵覆盖且最轻的档位，其次选可行最深档。',
          'Filter by sla_ms first, prefer the lightest feasible tier covering entropy, else deepest feasible.',
        ],
        implementation: `feasible = [t for t in tiers if t[4] <= sla_ms]
if not feasible:
    chosen = min(tiers, key=lambda t: (t[4], t[2], t[0]))
    return [chosen[0], chosen[2], chosen[3]]
covering = [t for t in feasible if t[1] >= entropy]
if covering:
    chosen = min(covering, key=lambda t: (t[1], t[2], t[4], t[0]))
else:
    chosen = max(feasible, key=lambda t: (t[2], t[1], -t[4]))
return [chosen[0], chosen[2], chosen[3]]`,
      },
      {
        signature: 'schedule_ttc_batch(requests, tiers, workers, budget_cap)',
        input: [
          'requests 为 [req_id, entropy, sla_ms] 列表，tiers 为档位列表，workers 为线程数，budget_cap 为分支总上限。',
          'requests is a list of [req_id, entropy, sla_ms]; tiers, worker count, and total branch budget_cap.',
        ],
        edge: [
          '即使超预算也保留请求顺序，超预算项降为最小分支档（如果仍超 cap 则按最小档输出且不提前中止）。',
          'Preserve input request order; downgrade requests exceeding budget_cap to the smallest-branch tier.',
        ],
        guide: [
          '用线程池并行计算每条请求的初步路由，再顺序扣除预算并降级超额项。',
          'Use ThreadPoolExecutor across workers to route queries, then sequentially enforce budget_cap.',
        ],
        implementation: `fallback = min(tiers, key=lambda t: (t[2], t[4], t[0]))
def _route(req):
    rid, ent, sla = req
    name, branches, steps = route_compute_tier(ent, sla, tiers)
    return [rid, name, branches, steps]
with ThreadPoolExecutor(max_workers=max(1, int(workers))) as pool:
    routed = list(pool.map(_route, requests))
used = 0
out = []
for rid, name, branches, steps in routed:
    if used + branches <= budget_cap:
        used += branches
        out.append([rid, name, branches, steps])
    else:
        used += fallback[2]
        out.append([rid, fallback[0], fallback[2], fallback[3]])
return out`,
      },
    ],
  },
})

export const lessonsAA = [aa01, aa02, aa03, aa04]
