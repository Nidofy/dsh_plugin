import { defineUnit } from './authoring.ts'

export const ae01 = defineUnit({
  id: 'AE01',
  prerequisites: ['F01', 'E01'],
  title: ['FSM 位掩码预编译与 Logit -inf 约束解码', 'FSM bitmask precompilation and -inf logit constrained decoding'],
  objective: [
    '把结构化输出文法离线编译成状态到词表的布尔掩码索引，并在每步解码把非法候选词元的概率对数强制置负无穷。',
    'Offline-compile regex/JSON grammars into per-state token validity bitmasks and enforce -inf logit masking at every decode step.',
  ],
  summary: [
    '让语言模型直接自由采样工具调用 JSON 常出现漏括号或非法字段。在推理前离线预编译确定性有限状态机位掩码并在采样前施加负无穷屏蔽，可在微秒开销下保证结构语法零出错。',
    'Unconstrained sampling breaks structured JSON tool parsers via stray quotes or unclosed braces. Offline FSM bitmask compilation paired with -inf logit masking guarantees syntactically valid outputs at sub-millisecond per-step overhead.',
  ],
  diagram: `\`\`\`text
vocab token "{" --> walk FSM transitions from state q --> next_state valid?
     |-- yes --> mask[q][tok] = 1 (eligible in logits)
     +-- no  --> mask[q][tok] = 0 --> logit = -inf before softmax/argmax
\`\`\``,
  paragraphs: [
    [
      '函数调用与多代理协作管线高度依赖大语言模型吐出严格合乎模式的 JSON 或 SQL 指令，但自然语言模型在最后几个概率接近的词元处只要抖出半个多出来的引号、缺一个右花括号，下游解析器就会立刻抛异常阻断整条业务流程。事后重试生成既吞掉双倍算力，又显著拉高用户感知延迟。因此结构化推理框架选择把语法约束直接前移进词元级自回归采样核内部，让引擎每走一步都只从合法后续词元子集中挑选。',
      'Tool-calling and multi-agent pipelines expect strict JSON or schema-conforming outputs, yet stochastic token sampling easily emits mismatched brackets, stray commas, or malformed numbers when logits sit close together. Post-hoc validation retries double compute cost and spike user latency. Constrained decoding prevents invalid tokens before emission by enforcing grammar state transitions directly inside the autoregressive logit-processing loop.',
    ],
    [
      '如果在每步生成一个词元时临时拿十二万词汇表的全部字符串去运行正则表达式匹配，CPU 字符串扫描耗时很快会反超 GPU 矩阵乘法。核心工程破局在于离线状态机（FSM）位掩码预编译：针对固定 JSON 结构先构造确定性有限状态转移表，随后遍历所有内部子词字符串，试着从某一状态按字符一路行走，只要整串字符不落空就能算出精确终点状态并将对应词汇位标为允许（1），其余全部标为禁止（0）。上线推理时只要从当前状态查出预存好的整型掩码向量，把非法位置全部填成负无穷大（-inf），贪心或采样挑选便必然顺着合法状态轨道推进。',
      'Evaluating regex matchers across a 128k vocabulary at runtime inside every decode step would stall serving on CPU string work. Instead, production engines precompile the deterministic finite-state automaton offline: for each state s and each vocabulary token string, walking character transitions sequentially determines whether that multi-character BPE piece remains valid from state s and computes its deterministic landing state. During generation, runtime masking simply gathers the precomputed boolean mask for the active state and writes -inf into disallowed logit positions prior to softmax or argmax.',
    ],
    [
      '以极简 JSON 数字对象状态机为例：状态 0 期望左花括号，状态 1 期望字符串键引号，状态 2 接受字母，状态 3 接受冒号。词表里有长度为二的多字符词元，例如由左花括号和双引号组成的一整块标记。预编译算法站在状态 0 从左到右推演两步字符转移，先从 0 走到 1 再从 1 走到 2，得出结论：该复合词元在状态 0 属于合法允许项且一步直达状态 2。当生成某一步的原始对数值把一个非法逗号给到了最高分十点零，而合法左括号只有二点零，经过掩码将非法位置改写为负无穷后，选出的最大分值必定稳稳落在唯一允许的左括号上。',
      'Trace a minimal JSON state machine: state 0 awaits opening brace "{", state 1 awaits quote \'"\', and a multi-character BPE token \'{"\' walks both characters in sequence from state 0 through 1 directly to state 2. Therefore bitmask compilation sets mask[0][tok_id] = 1 with landing transition (0, tok_id) -> 2, while tokens starting with comma receive 0. Suppose raw step logits score an invalid comma at 10.0 versus valid \'{"\' at 2.0: writing -inf to every mask-zero position forces greedy argmax cleanly onto \'{"\' and advances state from 0 straight to 2.',
    ],
    [
      '动手之前先确认两个核心正确性约束：第一，不能假设所有词表符号全是一字节单字符，子词步行函数必须能够跨连续多个字符完成状态跳转并处理空串异常；第二，当某个状态下找不到任何合法词元（全部掩码全零）时，解码器不能盲目返回索引零号假冒词元，而必须如实将语法有效标记置为假值并即刻中止。',
      'Before coding, trace two exact invariants: first, because real tokenizers merge characters into multi-byte subwords, bitmask compilation must walk every character of a token string sequentially across the transition table and reject empty tokens; second, if generation reaches a state with no allowed tokens (or ends outside accept_states without EOS), the decoder must flag syntax invalid as false cleanly rather than silently taking index zero.',
    ],
    [
      '离线把状态机与多字符词表交叉预编译为定长位掩码与快速跳转表，把解码约束退化为一次 O(V) 掩码查表。',
      'Precompiling FSM multi-character walks against vocabulary strings reduces runtime grammar checks to O(V) mask indexing.',
    ],
    [
      '在采样挑选前将非法位置概率对数置为 -inf 并同步校验终态接受集，确保零非法 JSON 逸出服务网关。',
      'Masking disallowed logits to -inf before argmax and verifying accepting termination keeps output streams strictly schema-valid.',
    ],
  ],
  terms: [
    [
      'fsm-bitmask-decoding',
      ['有限状态机位掩码解码', 'FSM bitmask constrained decoding'],
      [
        '预先算好各文法状态下全体子词的合法通行布尔位图，将高昂规则解析挪到离线编译期完成。',
        'Precomputing per-state vocabulary allowance bitmasks from an automaton so decode-time syntax filtering avoids string regex matching.',
      ],
      [
        '在立铣床分度盘预先车好固定分孔档位板，操作员下刀时只要插销卡进允许孔位就能在物理上锁死非法角度。',
        'Machining a keyed rotary index plate on a milling turret so mechanical pins physically lock out disallowed bolt-hole angles.',
      ],
    ],
    [
      'logit-neg-inf-masking',
      ['负无穷 Logit 屏蔽门控', 'Logit negative-infinity masking'],
      [
        '按当前状态屏蔽位图把禁止词元的原始对数分值替换为负无穷，令概率归一后其选中几率严格归零。',
        'Setting disallowed token logits to -inf prior to sampling or argmax so invalid grammar tokens carry exact zero probability.',
      ],
      [
        '铁路调度信号台把未获批准进路的道岔电气联锁全部拉闸断电，哪怕列车脉冲给得再强也扳不进封锁支线。',
        'Pulling electrical interlock breakers on unauthorized tracks at a rail switchboard so no strong signal can move a train onto closed sidings.',
      ],
    ],
  ],
  activity: {
    title: ['分析离线位掩码预编译相对线上解析的性能原因', 'Identify why offline FSM bitmasks outperform runtime parsing'],
    prompt: [
      '面对 128k 词表规模的高并发结构化 JSON 推理网关，为什么要先将文法离线编译成 FSM 状态掩码表，而不是在每次采样时在线校验候选词串？',
      'Why do high-throughput constrained servers precompile FSM token masks offline instead of validating candidate token strings at every step?',
    ],
    quiz: {
      correctOptionId: 'lookup',
      options: [
        {
          id: 'lookup',
          label: {
            zh: '每步生成只需按当前状态 O(1) 取出现成掩码将非法 logit 置负无穷，避免在热路径逐词元跑昂贵正则与字符串分配',
            en: 'Generation executes O(1) state-mask lookup plus GPU -inf fill on logits, removing expensive CPU regex parsing across 128k strings per step',
          },
        },
        {
          id: 'retrain',
          label: {
            zh: '位掩码能自动把所有自然语言模型权重微调成仅含 JSON 的小参数量模型',
            en: 'Bitmasks automatically fine-tune foundation weights into smaller JSON-only checkpoints at startup',
          },
        },
        {
          id: 'bypass_softmax',
          label: {
            zh: '掩码执行后模型无需运行前向自注意力层即可仅靠状态转移直接拼接输出字节',
            en: 'Once masks compile, serving skips transformer forward layers and stitches grammar strings directly',
          },
        },
      ],
    },
    hints: [
      ['考虑解码热路径最忌讳发生什么：百万次字符串遍历还是 O(1) 张量索引加负无穷覆盖。', 'Contrast CPU per-token string regex evaluation inside the inner loop against vectorized tensor mask lookups.'],
      ['词汇表大小常超过十万，并发五十路意味着每秒数百万次候选判定。', 'At 128k vocab and high concurrency, runtime string parsing adds milliseconds per decode token.'],
      ['把合法集合压缩为各状态的静态掩码后，执行期变成向量化按位写 -inf。', 'Precomputed state masks turn syntax enforcement into constant-time vectorized -inf fills.'],
      ['选中指出以静态状态查表取代每步线上字符解析的选项。', 'Pick the answer highlighting O(1) mask lookup eliminating per-step regex string parsing.'],
    ],
  },
  code: {
    key: 'ae01-fsm-constrained-v1',
    dataSource: 'simulated',
    imports: 'import math',
    title: ['实现多字符 FSM 位掩码编译与约束贪心解码', 'Implement multi-char FSM bitmask compilation and constrained decoding'],
    prompt: [
      '编写遍历多字符子词的状态机掩码/转移表编译器与执行负无穷掩码的确定性约束解码器。',
      'Complete subword-walking FSM mask compilation and deterministic -inf masked greedy decoding verifying accepting end states.',
    ],
    hints: [
      [
        '对空字符串或 eos_token（如约定空/终止符不在字符路径而在专门转移规则里），若 token_str 非空则逐字符查 transitions 表走状态，全走通才记为允许（mask=1）并记录终点状态。',
        'Walk non-empty token characters step by step through transitions; mark mask 1 and record end_state only when every character succeeds.',
      ],
      [
        '为了支持 EOS 结束控制，规定 vocab_tokens 中与 eos_token 匹配的词元仅在当前状态属于 accept_states 时才允许生成（目标态保持当前接受态）。',
        'Allow eos_token strictly from states in accept_states while blocking it in incomplete non-accepting states.',
      ],
      [
        '解码步骤将掩码为 0 位置改为 float("-inf")；若所有词元均为 -inf 立即返回 [chosen, state, False]；遇到 eos_id 则终止并验证状态是否在 accept_states 内。',
        'Apply -inf where mask == 0; abort invalid if no finite logit survives; emit tokens up to eos_id and verify accept state.',
      ],
      [
        `# 为状态机预编译多字符子词掩码与跳转表
for st in sorted(adj.keys() | set(accept_states)):
    masks[str(st)] = []
    for tid, tok in enumerate(vocab_tokens):
        cur = st
        ok = all((cur := adj.get(cur, {}).get(ch)) is not None for ch in tok)
        masks[str(st)].append(1 if ok else 0)`,
        `# Compile multi-character FSM bitmasks and next-state table
for st in sorted(adj.keys() | set(accept_states)):
    masks[str(st)] = []
    for tid, tok in enumerate(vocab_tokens):
        cur = st
        ok = all((cur := adj.get(cur, {}).get(ch)) is not None for ch in tok)
        masks[str(st)].append(1 if ok else 0)`,
      ],
    ],
    steps: [
      {
        signature: 'compile_fsm_token_masks(transitions, vocab_tokens, accept_states, eos_token)',
        input: [
          'transitions 为 [src_state, single_char, dst_state] 三元组列表；vocab_tokens 为词串列表；accept_states 为接受状态列表；eos_token 为结束标记串。',
          'transitions holds [src_state, char, dst_state] edges; vocab_tokens is token list; accept_states is list; eos_token is terminator string.',
        ],
        edge: [
          '若 tok == eos_token，当且仅当当前处于 accept_states 时允许且终点仍为当前状态；其余非空 tok 须逐字符全程命中转移边；返回 [masks_by_str_state, next_map]。',
          'Allow eos_token strictly when state is in accept_states; other tokens must walk every char in transitions; return [masks, next_map].',
        ],
        guide: [
          '返回 [masks_dict, next_state_map]，其中 masks_dict 键为 str(state) 值为 0/1 列表，next_state_map 键为 "state:token_id"。',
          'Return [masks_dict, next_state_map] keyed by str(state) and "state:token_id".',
        ],
        implementation: `adj = {}
all_states = set(accept_states)
for src, sym, dst in transitions:
    adj.setdefault(src, {})[sym] = dst
    all_states.add(src)
    all_states.add(dst)
accept_set = set(accept_states)
masks = {}
next_map = {}
for st in sorted(all_states):
    row = []
    for tid, tok in enumerate(vocab_tokens):
        if tok == eos_token:
            ok = st in accept_set
            row.append(1 if ok else 0)
            if ok:
                next_map[f"{st}:{tid}"] = st
            continue
        cur = st
        ok = len(tok) > 0
        for ch in tok:
            nxt = adj.get(cur, {}).get(ch)
            if nxt is None:
                ok = False
                break
            cur = nxt
        row.append(1 if ok else 0)
        if ok:
            next_map[f"{st}:{tid}"] = cur
    masks[str(st)] = row
return [masks, next_map]`,
      },
      {
        signature: 'decode_constrained_greedy(step_logits, state_masks, next_map, start_state, accept_states, eos_id)',
        input: [
          'step_logits 为每步原始浮点列表，state_masks 与 next_map 来自编译结果，start_state、accept_states、eos_id 为状态与结束词元编号。',
          'step_logits is per-step float logit rows; state_masks and next_map come from compiler; start_state, accept_states, eos_id finalize decode.',
        ],
        edge: [
          '把掩码为 0 的 logit 置为 -inf，按严格最大值（并列取较小 tid）挑选；遇非法死态返回 [emitted, state, False]；最终须到达接受态且收到 eos_id（或无须强制 eos 时在 accept_states 内）才为合法。',
          'Mask disallowed logits to -inf, pick argmax breaking ties toward lower IDs, halt on eos_id, and require ending in accept_states.',
        ],
        guide: [
          '按步施加负无穷掩码选最大有效词元并推进状态，返回 [chosen_ids, final_state, is_valid]。',
          'Apply -inf masks per step, select best allowed ID, advance state via next_map, and return [chosen_ids, state, is_valid].',
        ],
        implementation: `state = start_state
accept_set = set(accept_states)
chosen = []
saw_eos = False
for logits in step_logits:
    mask = state_masks.get(str(state))
    if not mask:
        return [chosen, state, False]
    masked = [float(v) if m == 1 else -math.inf for v, m in zip(logits, mask)]
    best_id = None
    best_val = -math.inf
    for tid, val in enumerate(masked):
        if val > best_val:
            best_val = val
            best_id = tid
    if best_id is None or best_val == -math.inf:
        return [chosen, state, False]
    chosen.append(best_id)
    if best_id == eos_id:
        saw_eos = True
        break
    nxt = next_map.get(f"{state}:{best_id}")
    if nxt is None:
        return [chosen, state, False]
    state = nxt
return [chosen, state, (state in accept_set) and saw_eos]`,
      },
    ],
  },
})

export const ae02 = defineUnit({
  id: 'AE02',
  prerequisites: ['AE01', 'L02'],
  title: ['多租户前缀缓存安全隔离与侧信道抹平', 'Multi-tenant prefix cache isolation and timing side-channel padding'],
  objective: [
    '用基于租户盐值的 HMAC 链式键严格隔离不同客户机相同文本的 KV 物理块，并通过定长桶化填充抹除缓存命中耗时侧信道。',
    'Isolate cross-tenant shared-text KV entries behind salted HMAC keys and flatten hit/miss TTFT differences via quantized constant-time delay padding.',
  ],
  summary: [
    '把多租户共有基座的前缀 KV Cache 直接用纯文本词元索引哈希，会让竞争对手借助毫秒级首字响应时间差探测别家私密系统提示是否存在。引入租户盐值命名空间并将返回延迟量化抹平，能同时保住复用率与隐私防线。',
    'Keying shared prefix KV caches on raw token hashes lets attackers probe rival tenants’ private prompts through fast cache-hit latency spikes. Salted HMAC namespacing blocks key aliasing while constant-time bucket padding removes timing channels.',
  ],
  diagram: `\`\`\`text
HMAC(tenant_secret, tenant_id + tokens) --> tenant-isolated cache key
TTFT response delay: hit (8 ms) or miss (85 ms)
   |
   +--> pad >= floor_ms & ceil-quantize to quantum_ms --> uniform observable latency
\`\`\``,
  paragraphs: [
    [
      '在公有云大模型推理池中，成百上千家企业客户共用一组昂贵的 GPU 节点以拉高设备利用率并开启 Prefix Cache 节省计算费。但若缓存检索器仅仅拿着前缀词元序列本身做纯哈希索引（即把不同客户送进来的同一句提示词或系统背景映射到同一份物理显存页），就立刻敞开了危险的安全旁路信道。攻击者租户只需要枚举猜测竞争对手公司的保密系统提示开头并不断请求推理，只要监测到首字输出时间（TTFT）陡然从九十毫秒掉到八毫秒，就能准确判明对手此前是否刚刚使用过完全一模一样的保密提示词。',
      'Multi-tenant serving clouds pack hundreds of organizations onto shared GPUs with automatic prefix KV caching to lower compute costs. However, indexing the KV radix tree strictly by raw token sequences creates an immediate cross-tenant timing side channel. An adversarial caller can repeatedly probe suspected confidential system prompts and inspect sub-50ms TTFT jumps: an ultra-fast 8 ms cache hit instead of an 85 ms cold prefill leaks that another tenant recently cached that exact secret prompt prefix.',
    ],
    [
      '消除此类安全漏洞必须双管齐下：先隔离，再脱敏时序。第一步是在构造前向链式前缀密钥时强制融入每个租户专享的服务端高强度盐值密钥（tenant_secret），使用 HMAC-SHA256 把租户编号与词元序列绑定生成独立二十四字符复合哈希键。即便甲乙两家企业发送了完全同字同序的四千字提示词，两家的缓存物理页也处于完全隔离的命名空间里，甲绝对无法凭同一哈希地址捞出或测探乙的热缓存。第二步针对同租户或多层代理暴露出的微秒级耗时差异，由出口门控统一抬升到底限延迟（floor_ms）之上并向上整倍对齐到时间量化桶（quantum_ms），让外部完全分辨不出是命中缓存还是重新预填充。',
      'Plugging both cryptographic aliasing and timing observability requires layered defenses. First, cache addressing computes keyed HMAC-SHA256 digests binding tenant_id and a per-tenant secret salt alongside prefix tokens, guaranteeing that identical token sequences from Tenant A and Tenant B hash into disjoint namespaces with zero memory sharing or hit cross-talk. Second, an egress pacing wrapper clamps observed TTFT values to at least floor_ms and rounds every reply up to the nearest discrete quantum_ms bucket, flattening hit and miss timing gaps down to zero observable leakage.',
    ],
    [
      '考量内存隔离后的实际容纳需求：若系统需要为五百一十二家活跃企业租户长期驻留各自的加密系统提示安全边界，每家租户独享三十二兆字节（32 MiB）的隔离前缀页池，全部并发驻留占用五百一十二乘三十二兆等于十六吉字节（16 GiB）。时序脱敏方面：设一组观察记录里两次命中耗时八与十二毫秒、两次未命中耗时七十八与八十二毫秒，脱敏前组间落差极值达七十四毫秒；应用九十六毫秒最低线与三十二毫秒量化步宽（桶上限均为九十六）后，命中和未命中全数稳落九十六毫秒，观测差瞬间缩为零点零。',
      'Consider the capacity balance and timing metrics quantitatively: keeping isolated 32 MiB salted prompt prefixes warm across 512 enterprise tenants consumes 512 * 32 MiB = 16 GiB of host/device prefix tier budget. On the timing channel side, suppose raw measurements record cache hits at 8 ms and 12 ms alongside cache misses at 78 ms and 82 ms, exposing a 74 ms raw gap between worst-case miss and fastest hit. Setting a latency floor of 96 ms quantized to 32 ms intervals maps every request uniformly to 96 ms, shrinking the observable timing gap to exact 0.0 ms.',
    ],
    [
      '进入实验前先核算一下五百一十二家租户各占三十二兆字节隔离前缀所需的精确字节总数，认识安全隔离换取的空间开销规模。另外编码时注意：计算 HMAC 摘要务必使用 Python 标准库 hmac.new 与 hashlib.sha256 对规范序列化串签名，绝不能用普通拼接 hash()，同时要算准脱敏前后“最大未命中时长减去最小命中时长”的两组对比指标。',
      'First compute the total byte budget required to pin 32 MiB salted KV prefixes across 512 isolated enterprise tenants. Before coding, inspect both correctness rules closely: always compute keyed digests with hmac.new(..., hashlib.sha256) over delimited tenant_id and token sequence rather than raw concatenated hashes, and carefully preserve exact float comparison when reporting timing gap before versus after padding.',
    ],
    [
      '基于租户专属密钥的 HMAC 键值空间严格隔离多租户前缀页，消除跨客户的缓存命中窃听通道。',
      'Keyed HMAC-SHA256 tenant namespacing isolates identical prompt tokens into completely non-overlapping KV regions.',
    ],
    [
      '把返回首字延时统一提升至安全底限并向上归整到定长量化槽，可把命中与未命中的观测时差归零。',
      'Floor-clamping and quantizing response latencies into discrete time buckets collapses cache-hit side-channel observability.',
    ],
  ],
  terms: [
    [
      'salted-tenant-prefix',
      ['加盐租户前缀空间隔离', 'Salted tenant prefix isolation'],
      [
        '使用租户身份与秘钥作为 HMAC 盐值对词元块键签名，禁止跨租户共享或互相探测 KV 缓存页。',
        'Binding KV cache block keys with per-tenant HMAC salts so identical prompts never collide or leak hit state across tenants.',
      ],
      [
        '替不同实验团队定制几何齿槽错开的专享钥匙芯筒，即便两队锁着完全同款的资料圆筒也绝不能互开抽屉。',
        'Punching unique geometric keyway wards into lock cylinders per lab team so identical canister shapes still require distinct keys.',
      ],
    ],
    [
      'constant-time-ttft-padding',
      ['等时量子桶化首字填充', 'Constant-time quantized TTFT padding'],
      [
        '将实际响应时延钳位到统一底限以上并向上取整到时间槽倍数，抹平缓存命中和冷算之间的耗时指纹差异。',
        'Padding and bucket-quantizing response latency above a minimum floor so observers cannot distinguish cache hits from misses.',
      ],
      [
        '外交邮局把所有快信慢件统一装袋等到每整点钟声敲响再同时放行发出，使墙外观察者完全猜不出包裹调档快慢。',
        'Holding outgoing express and archive dispatches until fixed hourly bell dispatches so outside watchers learn zero internal retrieval timing.',
      ],
    ],
  ],
  activity: {
    title: ['估算 512 家安全隔离租户的固定前缀总容量', 'Estimate isolated KV budget across 512 enterprise tenants'],
    prompt: [
      '推理平台为 512 个并发企业租户各自维持一套严格加盐隔离的 32 MiB 系统提示 KV 前缀池。所有租户的隔离前缀块总计占用多少字节？',
      'A multi-tenant cluster stores an isolated, HMAC-salted 32 MiB system-prompt KV prefix per tenant for 512 active tenants. How many bytes is the total prefix footprint?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 17179869184,
      canonicalDisplay: '16 GiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先把租户数量 512 乘以每个租户占用的 32 MiB。', 'Multiply 512 tenants by 32 MiB per isolated tenant cache.'],
      ['512 × 32 MiB = 16384 MiB。', '512 * 32 MiB equals 16384 MiB.'],
      ['按照 1024 MiB = 1 GiB 换算，16384 / 1024 = 16 GiB。', 'Using 1024 MiB per GiB, 16384 MiB reduces cleanly to 16 GiB.'],
      ['精确字节值为 16 × 1024 × 1024 × 1024 = 17,179,869,184 字节。', 'Total equals 16 GiB (17,179,869,184 bytes).'],
    ],
  },
  code: {
    key: 'ae02-tenant-prefix-isolation-v1',
    dataSource: 'simulated',
    imports: 'import hashlib\nimport hmac\nimport math',
    title: ['实现加盐隔离查找与等时量化桶抹平器', 'Implement HMAC prefix lookup and constant-time latency padding'],
    prompt: [
      '完成多租户前缀键 HMAC-SHA256 隔离索引函数与基于量子时间桶的侧信道时延抹平评估器。',
      'Implement HMAC-SHA256 tenant-scoped KV prefix lookup and quantized latency padding measuring side-channel reduction.',
    ],
    hints: [
      [
        '用 hmac.new(str(tenant_secret).encode(), f"{tenant_id}|{",".join(map(str, prefix_tokens))}".encode(), hashlib.sha256).hexdigest()[:24] 生成隔离主键。',
        'Compute 24-hex HMAC-SHA256 digest of "{tenant_id}|{joined_tokens}" keyed with tenant_secret.',
      ],
      [
        '用算出的 scoped_key 去查询 cache_index，返回 [scoped_key, scoped_key in cache_index, cache_index.get(scoped_key)]。',
        'Look up scoped_key inside cache_index and return [scoped_key, hit_bool, entry_or_None].',
      ],
      [
        '桶化计算用 math.ceil(max(floor_ms, lat) / quantum_ms) * quantum_ms；然后分别计算脱敏前、后在 miss 与 hit 间的 max(miss) - min(hit) 跨度（clamp >= 0.0）。',
        'Quantize via math.ceil(max(floor_ms, lat) / quantum_ms) * quantum_ms and compute max(miss) - min(hit) gaps before/after.',
      ],
      [
        `# 计算定长量子桶化填充与前后时延差距
padded = []
for lat in observed_latencies_ms:
    base = max(float(floor_ms), float(lat))
    q = float(quantum_ms)
    padded.append(math.ceil(base / q) * q if q > 0 else base)`,
        `# Floor-clamp and bucket-quantize latencies against timing leakage
padded = []
for lat in observed_latencies_ms:
    base = max(float(floor_ms), float(lat))
    q = float(quantum_ms)
    padded.append(math.ceil(base / q) * q if q > 0 else base)`,
      ],
    ],
    steps: [
      {
        signature: 'lookup_isolated_prefix(cache_index, tenant_id, tenant_secret, prefix_tokens)',
        input: [
          'cache_index 为映射表，tenant_id 与 tenant_secret 为字符串，prefix_tokens 为整数词元列表。',
          'cache_index maps scoped keys to block metadata; tenant_id, tenant_secret are strings; prefix_tokens is token list.',
        ],
        edge: [
          '不同租户即使传入完全相同的 prefix_tokens 也必须得出互不碰撞的 24 位十六进制 HMAC 键并隔离命中判断。',
          'Produce disjoint 24-char HMAC digests across distinct tenants even for identical prefix_tokens.',
        ],
        guide: [
          '生成 24 位 hex 签名并查询字典，返回 [scoped_key, hit_bool, entry_or_None]。',
          'Return [scoped_key, scoped_key in cache_index, cache_index.get(scoped_key)].',
        ],
        implementation: `msg = f"{tenant_id}|{','.join(str(t) for t in prefix_tokens)}".encode("utf-8")
key_bytes = str(tenant_secret).encode("utf-8")
scoped = hmac.new(key_bytes, msg, hashlib.sha256).hexdigest()[:24]
hit = scoped in cache_index
return [scoped, hit, cache_index.get(scoped)]`,
      },
      {
        signature: 'pad_constant_time_ttft(observed_latencies_ms, hit_flags, floor_ms, quantum_ms)',
        input: [
          '实测延迟浮点列表、对应是否命中的布尔列表、底限 floor_ms 及量子槽步长 quantum_ms。',
          'Observed latency list, matching hit booleans, minimum floor_ms, and quantization quantum_ms.',
        ],
        edge: [
          '空列表或缺少命中/未命中之一时，对应差距记为 0.0；量子化向正无穷取整，所有返回值保留四位小数。',
          'Return gap 0.0 if either hit or miss sample list is empty; round latencies upward to quantum_ms multiples.',
        ],
        guide: [
          '先计算 padded_latencies，再统计 raw_gap = max(0, max(raw_miss) - min(raw_hit)) 与 padded_gap = max(0, max(pad_miss) - min(pad_hit)) 返回三元组。',
          'Compute padded latencies plus raw and padded miss-vs-hit gaps, returning [padded, raw_gap, padded_gap].',
        ],
        implementation: `q = float(quantum_ms)
fl = float(floor_ms)
padded = []
for lat in observed_latencies_ms:
    val = max(fl, float(lat))
    if q > 0.0:
        val = math.ceil((val - 1e-9) / q) * q
    padded.append(round(val, 4))
def _gap(vals):
    hits = [v for v, h in zip(vals, hit_flags) if h]
    misses = [v for v, h in zip(vals, hit_flags) if not h]
    if not hits or not misses:
        return 0.0
    return round(max(0.0, max(misses) - min(hits)), 4)
return [padded, _gap([float(v) for v in observed_latencies_ms]), _gap(padded)]`,
      },
    ],
  },
})

export const ae03 = defineUnit({
  id: 'AE03',
  prerequisites: ['AE01'],
  widget: 'guardrail-serving',
  title: ['流式安全护栏（Guardrail）并行滑窗流水线', 'Pipelined sliding-window streaming safety guardrails'],
  objective: [
    '设计带前瞻缓冲区的流式安全护栏：不中断合法长流低延迟吐字，并在触发违禁模式前阻断全部尾缀防止零星违规外泄。',
    'Buffer a bounded streaming lookahead tail before egress so verified tokens stream at low latency while hazardous patterns abort with zero token leakage.',
  ],
  summary: [
    '等完整几百词全部生成完再做同步审查会让首字响应停顿上百毫秒；毫无留白的逐词放行却会在拦截时刻早已把违禁词前半截流进客户端屏幕。基于滑窗留白滞后吐出的流水护栏同时保住流畅度与零外泄。',
    'Running synchronous post-generation checks adds over 100 ms to first-token latency, whereas naive unbuffered streaming leaks partial banned tokens prior to abort. Sliding holdback buffers protect output egress with bounded O(W) lookahead.',
  ],
  diagram: `\`\`\`text
decode stream: [t0, t1, t2, | t3, t4, t5]
               <-- safe --> | <-- W=4 lookahead buffer -->
   |-- safe at index 0..k-W  --> flush verified prefix to client
   +-- banned phrase hits    --> freeze egress, abort remaining tail (0 leaked tokens)
\`\`\``,
  paragraphs: [
    [
      '合规级大模型上线部署必然绕不开内容安全与敏感词护栏（Guardrail）检测。传统粗暴方案把整条响应在服务端全部吐字完成后攒作一大段，送到外部安全分类模型跑完通篇审核再原封不动丢给前端用户；这虽能阻拦不当文本，却直接让流式打字机优势荡然无存，用户要盯住白屏死等几百个字统统算完才跳出首行内容。如果改走另一端极致激进：解码器每产出一个新词元不加思索顺着流套接字发出去、安全模型靠异步追查直到发现不妙再立刻断流，前端页面早就把敏感短语前半部分显示出来，根本无法撤回。',
      'Enterprise LLM services must run content safety guardrails without destroying streaming responsiveness. Post-generation blocking holds the entire reply inside server RAM until completion and external moderation pass, destroying first-token interactivity. Conversely, eager zero-buffer streaming pushes newly sampled subwords onto network sockets before multi-token classifiers inspect upcoming context, leaking partial disallowed strings onto client screens before an abort signal fires.',
    ],
    [
      '并行滑窗流式护栏（Pipelined Lookahead Shield）恰好卡在两极端最佳均衡位置：引擎在服务端出口维持一段固定长度为 W 个词元的短暂前瞻暂存区（Holdback Window）。新生成的词元持续滑入暂存区尾部，同时异步审核器不断清扫整个待发缓冲区。只有最前端那个已经积满后续 W 减一个词元护航、确认从开头到这批前后连拼文本绝对不含任何违禁片段的安全头部才逐个释放进网络通道；一旦违禁触发器告警，整个暂存区连带当场截断废除，既保住零违禁字符漏网，又把额外感知首字时延封锁在区区十来个词元的窗口以内。',
      'Pipelined sliding-window guardrails strike a precise balance between egress latency and zero-leak enforcement. Serving holds a compact W-token lookahead buffer at the outbound boundary while classifiers sweep incoming suffixes asynchronously. Only older prefix tokens cushioned behind at least W - 1 lookahead tokens—whose concatenated text passes every policy rule—release onto the client stream; the instant any forbidden pattern appears anywhere inside the held window, generation terminates and purges unemitted buffers, guaranteeing zero toxic leakage while keeping added TTFT bounded by window_size.',
    ],
    [
      '打开右方交互面板切换“全句后置审查基线”与“流式滑窗并行护栏”对照一下数据即可看清全貌：当并发六十四路、序列长度五百一十二、滑窗十六时，同步后置方案将首字附加等待推高到两百四十毫秒以上，且在动态脚本约束分析阶段拉垮了租户 SLA 达标产出率；改用带预编译约束的流水滑窗模式后，首字阻滞降回三十三毫秒左右、掩码步骤开支缩进半毫秒之内，SLA 达标率飙升到九成以上。代码级别当违禁序列出现在最后收尾那几词内时，流结束刷新环节同样要先执行终审扫描再决定吐词还是阻断抛弃。',
      'Compare Sync post-check against Pipelined shield inside the interactive explorer: at 64 concurrent streams and 512 output tokens, post-check delays exceed 240 ms and erode SLA goodput heavily. Enabling pipelined 16-token lookahead plus precompiled masks lowers guard delay near 33 ms and cuts per-step constraint overhead below half a millisecond, lifting SLA goodput past 90 percent. At the code level, running a final full-buffer safety scan at clean EOF is just as important as mid-stream scanning so unsafe strings split across trailing holdback tokens never escape during flush.',
    ],
    [
      '先在模拟器面板中成对测试同一并发规模下两种安全流转架构，验证流水滑窗如何在低等待的态势下达成 SLA 护航。随后理清词元前瞻缓冲核心逻辑：如果设置窗口长度为四，允许提前释放出的第零号词元至少需等到三号词元（覆盖三个以上前瞻拼接态）顺利入窗且整体未爆红线才能安全放行；若是短流没到窗口长度就早早自然结束，则必须在关流放行前扫清全部暂存字符确认干净无误。',
      'First run a paired baseline versus pipelined-shield experiment inside the explorer to quantify TTFT savings across concurrency scaling. Before writing stream logic, double check holdback indexing: for window W, index i releases cleanly only after trailing lookahead fills up through W - 1 tokens with zero substring violation across pending context, and end-of-stream flush must audit any remaining short tail before final emission.',
    ],
    [
      '有界滑窗滞后放出将流式响应附加延迟约束在固定几个词元的常数范围内，大幅优于整句后置阻塞审查。',
      'Bounded lookahead buffering pins added guardrail latency to constant O(W) window duration instead of full sequence length.',
    ],
    [
      '无论行进中或自然流闭流刷新瞬间，只要缓冲区出现违禁拼接片断立即抛弃整块未放行尾流确保零违规外泄。',
      'Abandoning held suffixes on mid-stream or end-of-stream rule matches guarantees zero leaked unsafe tokens onto egress sockets.',
    ],
  ],
  terms: [
    [
      'sliding-holdback-guardrail',
      ['流式前瞻滞后护栏', 'Sliding lookahead guardrail'],
      [
        '在输出出口保留定长前瞻词元缓释区，确认前后拼接无违规后才放行最老安全头部，兼顾低首字延时与零漏出。',
        'Holding a fixed-width trailing token window at stream egress so only context-verified prefix tokens transmit to clients.',
      ],
      [
        '灌装流水线末端光学相机紧盯后方三只尚未贴封盒的药瓶，待连续检查合格的旧瓶走过剔除闸门才装进发运外箱。',
        'A conveyor optical inspector examining three trailing uncased bottles so verified earlier units drop into shipping cartons only once defect-free.',
      ],
    ],
    [
      'zero-leak-stream-abort',
      ['零外泄截断急停机制', 'Zero-leak stream abort'],
      [
        '在流途中或闭流扫描一经触发安全准则即刻截停推理并原地丢弃未发出缓冲池，绝不流向网络一字节危险内容。',
        'Halting inference immediately upon a policy hit and discarding all held suffixes so zero unsafe subwords reach the client.',
      ],
      [
        '风动邮政传送管道透视窗一旦扫出危险违禁标签立刻砸下快速铡刀风门，把整管夹带物全数堵死在入库分拣仓前。',
        'Tripping a fast pneumatic tube guillotine damper the instant an inspection sight glass flags a hazard tag before parcels exit.',
      ],
    ],
  ],
  activity: {
    title: ['探索流式滑窗护栏与高并发 SLA 产出率权衡', 'Explore pipelined lookahead guardrails vs tenant SLA goodput'],
    prompt: [
      '在右侧交互模拟器中保持 64 并发、512 长度参数不变，记录一对“同步后置”与“滑窗流水护栏”观测，对比首字附加延迟及 SLA 产出率变化。',
      'Compare Sync post-check vs Pipelined shield at 64 streams and 512 tokens inside the explorer to observe TTFT delay drops and SLA goodput gains.',
    ],
    simulator: {
      widget: 'guardrail-serving',
      goalDescription: {
        zh: '保持并发数和序列长度相同记录一组配对对比数据，确认流水滑窗显著降低首字护栏阻塞时延并提高 SLA 产出率。',
        en: 'Capture paired sync vs pipelined shield readings verifying lower TTFT guard delay and higher tenant SLA goodput.',
      },
    },
    hints: [
      ['先在“全句后置审查基线”默认配置下保留基准记录。', 'Keep default settings under sync_post_check first to log the post-check baseline.'],
      ['再点击“流式滑窗并行护栏”预设触发一次配对记录。', 'Next select the pipelined shield preset to log the paired pipelined run.'],
      ['留意首字审核时延如何随 windowTokens 缩放，而不再随 seqTokens 线性暴涨。', 'Observe that guard delay scales with windowTokens instead of full seqTokens under pipelined mode.'],
      ['点开第三个 128 并发预设，对比并发上升后两条曲线 SLA 达标率的分化斜率。', 'Test the 128-stream preset and compare how concurrency affects SLA curves on both lines.'],
    ],
  },
  code: {
    key: 'ae03-streaming-guardrail-v1',
    dataSource: 'simulated',
    title: ['实现滑窗零外泄流式审校器与管道 SLA 评估', 'Implement zero-leak sliding guardrail and pipeline SLA check'],
    prompt: [
      '编写带前瞻缓冲留白的增量词流审核器（确保零违规字符泄出）与基于流水窗口长度的 SLA 达标判断函数。',
      'Implement buffered streaming moderation with zero leaked triggers plus TTFT SLA comparison against synchronous post-checks.',
    ],
    hints: [
      [
        '每收到新词元追加进 pending，并立刻对 pending 拼成的全串检验是否有任意 banned 词子串（大小写敏感匹配）；一旦命中立刻清空丢弃 pending、标志 blocked=True 并中止。',
        'Append each incoming token to pending and test concatenated pending text against banned_phrases; abort immediately discarding pending on hit.',
      ],
      [
        '若未命中且 len(pending) >= window_size（其中 window_size>=1）：从队头放出超出 (window_size - 1) 保留量的最老安全词元进入 emitted。',
        'When pending stays clean and reaches window_size, pop excess oldest tokens beyond window_size - 1 into emitted.',
      ],
      [
        '注意更新待发队列峰高；正常遍历完整个输入流若未触发拦截，说明残余 pending 同样安全，此时将剩余全部并入 emitted 并清零丢弃计数。',
        'Track max held buffer depth; if EOF completes without violation, flush remaining held tokens into emitted cleanly.',
      ],
      [
        `# 滑窗留白滞后吐出与即时违禁阻断
pending, emitted, holdback = [], [], max(0, int(window_size) - 1)
for tok in token_stream:
    pending.append(tok)
    if any(b and b in "".join(pending) for b in banned_phrases):
        return [emitted, len(pending), True]
    while len(pending) > holdback: emitted.append(pending.pop(0))`,
        `# Lookahead holdback release and zero-leak abort on policy match
pending, emitted, holdback = [], [], max(0, int(window_size) - 1)
for tok in token_stream:
    pending.append(tok)
    if any(b and b in "".join(pending) for b in banned_phrases):
        return [emitted, len(pending), True]
    while len(pending) > holdback: emitted.append(pending.pop(0))`,
      ],
    ],
    steps: [
      {
        signature: 'stream_guardrail_window(token_stream, banned_phrases, window_size)',
        input: [
          'token_stream 为字符串词元列表；banned_phrases 为违禁子串列表；window_size 为正整数前瞻窗口长度。',
          'token_stream is ordered token strings; banned_phrases holds forbidden substrings; window_size is positive integer window.',
        ],
        edge: [
          '确保跨多个词元拼出来的违禁串也能在缓冲期内被截住，绝不允许违禁词哪怕前缀进入 emitted；空输入返回 [[], 0, False, 0]。返回 [emitted_tokens, dropped_count, blocked, peak_hold]。',
          'Catch multi-token banned substrings across held buffer with zero emitted leakage; return [emitted, dropped_count, blocked, peak_hold].',
        ],
        guide: [
          '把每一步放进 pending 并检视 "".join(pending)；安全才释放 len(pending) - holdback 头部到 emitted；遇违规立刻置 blocked=True 丢弃全部未发 pending。',
          'Scan "".join(pending) per arrival, flush excess older than holdback when clean, and abort discarding pending on hit.',
        ],
        implementation: `if not token_stream:
    return [[], 0, False, 0]
holdback = max(0, int(window_size) - 1)
pending = []
emitted = []
peak = 0
for idx, tok in enumerate(token_stream):
    pending.append(tok)
    if len(pending) > peak:
        peak = len(pending)
    text = "".join(pending)
    if any(b and b in text for b in banned_phrases):
        dropped = len(pending) + (len(token_stream) - 1 - idx)
        return [emitted, dropped, True, peak]
    while len(pending) > holdback:
        emitted.append(pending.pop(0))
emitted.extend(pending)
return [emitted, 0, False, peak]`,
      },
      {
        signature: 'evaluate_guardrail_pipeline(seq_len, decode_ms_per_tok, guard_scan_ms, window_size, sla_ttft_ms)',
        input: [
          '总序列长、单步解码耗时(ms)、审查调用耗时(ms)、前瞻窗长及租户首字 SLA 时限(ms)。',
          'Total sequence length, per-token decode latency ms, scanner overhead ms, window size, and TTFT SLA ceiling ms.',
        ],
        edge: [
          '同步方案需等完整 seq_len 生成加审查（seq_len * decode + guard_scan）；流水方案首字出窗为 min(seq_len, max(1, window_size)) * decode + guard_scan。均保留四位小数并判定 SLA 达标布尔值。',
          'Sync waits full seq_len * decode + guard_scan; pipelined waits min(seq_len, max(1, window_size)) * decode + guard_scan.',
        ],
        guide: [
          '返回 [sync_ttft_ms, pipe_ttft_ms, sync_ok, pipe_ok]。',
          'Return [round(sync_ms, 4), round(pipe_ms, 4), sync_ms <= sla_ttft_ms, pipe_ms <= sla_ttft_ms].',
        ],
        implementation: `sync_ms = float(seq_len) * float(decode_ms_per_tok) + float(guard_scan_ms)
eff_win = min(int(seq_len), max(1, int(window_size)))
pipe_ms = float(eff_win) * float(decode_ms_per_tok) + float(guard_scan_ms)
return [round(sync_ms, 4), round(pipe_ms, 4), sync_ms <= sla_ttft_ms, pipe_ms <= sla_ttft_ms]`,
      },
    ],
  },
})

export const ae04 = defineUnit({
  id: 'AE04',
  prerequisites: ['AE02', 'AE03'],
  title: ['抗恶意长输出与缓存驱逐攻击的多维配额限流器', 'Multi-dimensional anti-DoS quotas against sponge & eviction floods'],
  objective: [
    '同时卡住并发槽数、解码词元预算与缓存驱逐上限三维闸门，并基于滑动时间窗识别高未命中高驱逐租户实施隔离。',
    'Enforce 3D tenant quotas over concurrency, decode tokens, and KV eviction budgets while flagging eviction-DoS floods in sliding windows.',
  ],
  summary: [
    '推理服务的拒绝服务攻击常表现为少量低 QPS 但强迫满长度自回归输出的“海绵提示”，或是专挑随机噪声前缀冲刷洗空别家热门 KV 页的缓存驱逐洪水。多维配额与异常驱逐率监控能够把恶邻锁死在自己的沙箱预算内。',
    'Inference DoS attacks hide behind low QPS via sponge prompts maximizing decode span or unique random prefixes designed to evict paying neighbors’ hot KV caches. Multi-dimensional admission quotas and miss-eviction detection isolate abusive tenants.',
  ],
  diagram: `\`\`\`text
request [tenant, est_tokens, evict_pages]
   |-- concurrency > max_conc         --> reject "concurrency_limit"
   |-- est_tokens  > rem_tokens       --> reject "token_quota_exceeded"
   |-- evict_pages > rem_evict_pages  --> reject "eviction_throttle"
   +-- all pass                       --> admit & copy-update tenant budget
\`\`\``,
  paragraphs: [
    [
      '传统面向网页网关的限流器只认单一指标“每秒请求数（QPS）”，但把单一 QPS 计数器放到大模型推理网关前面形同虚设。只要发送几条每秒不到十次的恶意“海绵提示”（例如反复诱使模型不停输出数字列表、把禁止停机符推满八千上限），少少几条低频连接就能长时间占用多卡 KV 块池。更狡猾的缓存驱逐洪泛攻击（Cache-Eviction Flood）则故意每次编造一长串完全不可复用的随机数前缀请求，强制分页淘汰器不断将正常企业客户辛苦积攒下的高频前缀 KV 页顶出显存，进而拖垮所有好租户的响应性能。',
      'Classic API rate limiters count only requests per second, leaving LLM serving clusters wide open to asymmetric resource amplification. A tiny stream of sponge prompts that refuse early termination occupies full decode slots and tens of gigabytes of KV cache indefinitely at minimal QPS. Even subtler cache-eviction floods bombard prefix allocators with randomized single-use prompt hashes, forcing shared LRU pools to evict legitimate tenants’ warm system-prompt caches and causing global throughput collapse.',
    ],
    [
      '因此抗 DoS 推理护卫层采用三维联防配额加异常行为哨兵。准入阶段面对每条到达请求同时核对三把尺子：第一查当前并发在途数是否顶到单租户连接墙；第二查本周期剩余生成词元额度是否能覆盖该请求的预估/申报长度；第三查本次接入允许挤占或新驱逐的公共 KV 页配额是否依然有余量。只有三项同时开绿灯才拷贝更新账本放行请求。旁路统计进程同时盯着滚动时间窗内各租户缓存未命中率以及由其触发的页淘汰总量，一旦双项双超警戒红线立即列入隔离黑名单。',
      'Resilient serving gateways therefore combine 3D admission quotas with sliding-window anomaly detectors. On arrival, each request must clear three sequential gates against a non-mutated snapshot of its tenant ledger: active concurrency ceiling, remaining decode token allowance, and remaining public-cache eviction page allowance. In parallel, telemetry scanners monitor trailing time windows per tenant; whenever call volume meets minimum sample threshold and both miss ratio and pages evicted per second breach abuse cutoffs, the tenant enters an isolation throttle tier.',
    ],
    [
      '核算一下无防线下的破坏威力：假如某个攻击账号一口气投送两百五十六条毫不能共享的随机长四千零九十六词元请求，按每个词元分层键值占用一百二十八千字节计算，两百五十六乘四千零九十六等于一百零四万八千五百七十六个恶意词元，再乘上每词元一百二十八千字节，足足冲刷掠夺一百二十八吉字节（128 GiB）显存页池——远远超出整张八十吉字节 H100 物理容量，转瞬之间会把同机全部其他付费客户的缓存在内存中清空殆尽。',
      'Quantify the blast radius of an unprotected cache flood: injecting just 256 non-sharing prompts of 4096 random tokens allocates 1,048,576 disposable tokens. At 128 KiB of layered KV state per token, that single micro-burst forces 131,072 MiB—exact 128 GiB—of fresh cache churn through memory, blowing straight past an entire 80 GiB GPU pool and scrubbing warm resident prefixes belonging to every co-scheduled customer on the box.',
    ],
    [
      '进入代码编写步骤前，先手动推算两百五十六条、每条四千零九十六词元、单词元一百二十八千字节在缺乏驱逐配额约束时一共搅动了多少字节显存缓存。接着梳理三维配额拒绝优先级顺序：按照“并发超限优先 -> 词元配额其次 -> 驱逐节流在后”依次判定，且任何一条被拒绝或放行都绝不直接在原字典内就地修改调用方传来的状态快照，避免回滚失败污染数据。',
      'First compute the exact KV churn bytes driven by 256 non-sharing 4096-token requests at 128 KiB per token. Before implementing quota checks, verify two constraints cleanly: test concurrency before token budget and token budget before eviction pages so rejection codes stay deterministic, and always clone the caller’s tenant_state mapping before deducting counters so rejected evaluations leave prior ledgers completely intact.',
    ],
    [
      '将并发槽、词元消耗和驱逐页数纳入同一套三维准入配额，从入口扼住低频海绵请求与空间冲刷攻击。',
      'Bundling concurrency, token spend, and page churn into 3D admission limits stops asymmetric low-QPS amplification at the gateway.',
    ],
    [
      '借由时间窗口内高未命中率与高单位驱逐率双指标联合判定，可准确揪出恶邻并保护公共热缓存命中稳定。',
      'Pairing miss-rate spikes with sustained page-eviction rates across sliding windows accurately isolates cache-thrashing tenants.',
    ],
  ],
  terms: [
    [
      'multidim-dos-quota',
      ['多维抗拒绝服务配额', 'Multi-dimensional anti-DoS quota'],
      [
        '同步检查在途并发数、解码词元余量与缓存页驱逐额度三重约束，堵死低 QPS 高能耗攻击旁路。',
        'Simultaneously enforcing concurrent streams, token allowance, and cache eviction caps against asymmetric resource attacks.',
      ],
      [
        '航站安检入口把随身包件数、电子秤总重与长宽高限制框框全部摆在一起同步卡关，堵死只带一件却塞满实心铅块的投机客。',
        'Airport luggage checks enforcing bag count, weight scale, and sizing frame simultaneously so heavy scrap iron cannot bypass simple piece counts.',
      ],
    ],
    [
      'cache-eviction-flood',
      ['缓存驱逐洪泛攻击', 'Cache-eviction flood attack'],
      [
        '攻击者高频构造互不命中前缀的随机长请求强迫共享 LRU 缓存反复淘汰其他良性租户热前缀页池。',
        'Flooding unique unshareable prefixes at shared prefix caches to force-evict legitimate tenants’ hot KV blocks.',
      ],
      [
        '一批自动脚本往商场共享寄存柜密集塞入只需暂存五分钟的一次性广告传单信封，把付费长期租户的冷链生鲜箱全挤出主机柜。',
        'Automated bots stuffing one-time junk envelopes into shared locker banks specifically to force-eject long-term cold-storage crates.',
      ],
    ],
  ],
  activity: {
    title: ['计算随机无共享洪泛请求搅动的 KV 页总量', 'Estimate KV cache churn bytes caused by an eviction flood'],
    prompt: [
      '恶意账号发来 256 条互不共享前缀的 4096 词元长请求，每词元分配 128 KiB 分层 KV 空间。这批冲击共搅动了多少字节 KV 缓存页？',
      'An adversarial flood sends 256 unique 4096-token unshared requests consuming 128 KiB of KV state per token. How many KV bytes are churned?',
    ],
    estimate: {
      dimension: 'bytes',
      expectedBase: 137438953472,
      canonicalDisplay: '128 GiB',
      relativeTolerance: 0.05,
    },
    hints: [
      ['先计算总词元数量：256 × 4096。', 'First compute total tokens generated: 256 * 4096.'],
      ['再将 1,048,576 个词元乘以每个词元占用的 128 KiB。', 'Multiply those 1,048,576 tokens by 128 KiB per token.'],
      ['1024 KiB = 1 MiB，1024 MiB = 1 GiB，得 131072 MiB = 128 GiB。', 'Convert total KiB across two factors of 1024 to obtain 128 GiB.'],
      ['精确字节数等于 128 × 1024 × 1024 × 1024 = 137,438,953,472。', 'Exact total bytes equal 137,438,953,472 (128 GiB).'],
    ],
  },
  code: {
    key: 'ae04-anti-dos-quota-v1',
    dataSource: 'simulated',
    title: ['实现三维配额门控与滑动窗驱逐洪泛检测', 'Implement 3D tenant quota guard and eviction-flood detection'],
    prompt: [
      '编写无副作用的租户三维配额准入检查器及滑动窗口内的高未命中与驱逐风暴识别器。',
      'Complete immutable 3D tenant admission gating and sliding-window eviction-DoS detector classifying abusive tenants.',
    ],
    hints: [
      [
        '拷贝原字典（每项转新列表）；若 req 的租户尚不在表内则默认初始化为 [0, max_tokens_cap, max_evict_cap]。',
        'Deep-copy state entries per tenant; initialize absent tenants at [0, max_tokens_cap, max_evict_cap].',
      ],
      [
        '按顺序检查 active + 1 > max_conc -> "concurrency_limit"，est_tok > rem_tok -> "token_quota_exceeded"，evict > rem_evict -> "eviction_throttle"。',
        'Check gates in order: concurrency_limit -> token_quota_exceeded -> eviction_throttle; leave copied state unchanged on rejection.',
      ],
      [
        '异常检测先定 window_start = max(ts) - window_sec，过滤保留 ts >= window_start 的事件按租户聚合，达 min_events 且双率越红线列入排序名单。',
        'Filter events with ts >= max_ts - window_sec, aggregate count/misses/evictions per tenant, and flag sorted tenants crossing thresholds.',
      ],
      [
        `# 聚合时间窗口内的租户未命中与驱逐速率
win_start, stats = max_ts - float(window_sec), {}
for ts, tid, hit, ev in events:
    if float(ts) >= win_start:
        cnt, misses, ev_sum = stats.get(tid, [0, 0, 0])
        stats[tid] = [cnt + 1, misses + (0 if hit else 1), ev_sum + int(ev)]`,
        `# Aggregate per-tenant misses and evictions in trailing window
win_start, stats = max_ts - float(window_sec), {}
for ts, tid, hit, ev in events:
    if float(ts) >= win_start:
        cnt, misses, ev_sum = stats.get(tid, [0, 0, 0])
        stats[tid] = [cnt + 1, misses + (0 if hit else 1), ev_sum + int(ev)]`,
      ],
    ],
    steps: [
      {
        signature: 'admit_multidim_quota(req, tenant_state, limits)',
        input: [
          'req 为 [tenant_id, est_tokens, evict_pages]；tenant_state 映射 tenant_id -> [active_reqs, rem_tokens, rem_evict]；limits 为 [max_conc, max_tokens_cap, max_evict_cap]。',
          'req is [tenant_id, est_tokens, evict_pages]; tenant_state maps id -> [active, rem_tok, rem_evict]; limits is [max_conc, max_tok, max_evict].',
        ],
        edge: [
          '绝不修改入参原字典；遇到拒绝时返回 [False, reason, copied_unchanged_state]；放行时更新副本并返回 [True, "admitted", updated_state]。',
          'Never mutate input tenant_state; return [False, reason, copied_state] on reject or [True, "admitted", updated_state] on allow.',
        ],
        guide: [
          '深拷贝各租户条目（缺省初始化为 [0, max_tok, max_evict]），依次判断三维额度。',
          'Copy state per tenant, enforce concurrency -> token -> eviction caps, and return [ok, reason, next_state].',
        ],
        implementation: `max_conc, max_tok, max_evict = [int(x) for x in limits]
tid, est_tok, req_evict = req
nxt = {k: list(v) for k, v in tenant_state.items()}
cur = nxt.get(tid, [0, max_tok, max_evict])
active, rem_tok, rem_ev = int(cur[0]), int(cur[1]), int(cur[2])
if tid not in nxt:
    nxt[tid] = [active, rem_tok, rem_ev]
if active + 1 > max_conc:
    return [False, "concurrency_limit", nxt]
if int(est_tok) > rem_tok:
    return [False, "token_quota_exceeded", nxt]
if int(req_evict) > rem_ev:
    return [False, "eviction_throttle", nxt]
nxt[tid] = [active + 1, rem_tok - int(est_tok), rem_ev - int(req_evict)]
return [True, "admitted", nxt]`,
      },
      {
        signature: 'detect_eviction_dos(events, window_sec, max_miss_ratio, max_evict_per_sec, min_events)',
        input: [
          'events 为 [ts_sec, tenant_id, cache_hit_bool, evicted_pages] 列表；后四项为滑窗秒数、未命中率上限、每秒驱逐页数上限与最少样本门槛。',
          'events holds [ts_sec, tenant_id, cache_hit_bool, evicted_pages]; thresholds govern sliding window, miss ratio, evict/s, and min count.',
        ],
        edge: [
          '空事件列表返回 [[], {}]；仅统计 ts >= max_ts - window_sec 内事件；同时满足 count >= min_events、miss_ratio > max_miss_ratio 且 evict_rate > max_evict_per_sec 才列入隔离榜单。',
          'Return [[], {}] on empty input; restrict to ts >= max_ts - window_sec and flag sorted tenants crossing all three criteria.',
        ],
        guide: [
          '对窗口内有效事件统计每租户 [count, round(miss_ratio, 4), round(evict_per_sec, 4)]，返回 [sorted_flagged_tenants, stats_dict]。',
          'Compute per-tenant [count, miss_ratio, evict_per_sec] over trailing window and return [sorted_flagged, stats_dict].',
        ],
        implementation: `if not events:
    return [[], {}]
max_ts = max(float(e[0]) for e in events)
win = max(1e-6, float(window_sec))
cutoff = max_ts - float(window_sec)
agg = {}
for ts, tid, hit, ev in events:
    if float(ts) < cutoff:
        continue
    cnt, misses, ev_sum = agg.get(tid, [0, 0, 0])
    agg[tid] = [cnt + 1, misses + (0 if hit else 1), ev_sum + int(ev)]
flagged = []
report = {}
for tid in sorted(agg.keys()):
    cnt, misses, ev_sum = agg[tid]
    miss_ratio = float(misses) / float(cnt)
    ev_rate = float(ev_sum) / win
    report[tid] = [cnt, round(miss_ratio, 4), round(ev_rate, 4)]
    if cnt >= int(min_events) and miss_ratio > float(max_miss_ratio) and ev_rate > float(max_evict_per_sec):
        flagged.append(tid)
return [flagged, report]`,
      },
    ],
  },
})

export const lessonsAE = [ae01, ae02, ae03, ae04]
