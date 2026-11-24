import hashlib
import hmac

STEPS = {
    "ae01-fsm-constrained-v1": ["compile_fsm_token_masks", "decode_constrained_greedy"],
    "ae02-tenant-prefix-isolation-v1": ["lookup_isolated_prefix", "pad_constant_time_ttft"],
    "ae03-streaming-guardrail-v1": ["stream_guardrail_window", "evaluate_guardrail_pipeline"],
    "ae04-anti-dos-quota-v1": ["admit_multidim_quota", "detect_eviction_dos"],
}

GUIDANCE = {
    "compile_fsm_token_masks": [
        "对每个状态逐字符验证所有多字符词表串；eos_token 仅在 accept_states 允许，返回位图字典和 next_map。",
        "Walk every vocab string per state character-by-character; restrict eos_token strictly to accept_states.",
    ],
    "decode_constrained_greedy": [
        "用状态位掩码把非法 logit 抹成 -inf，并列取较小 tid，遇 eos_id 停并检查是否停在接受态。",
        "Mask disallowed logits to -inf per step, break argmax ties by smaller ID, halt at eos_id, and check accepting termination.",
    ],
    "lookup_isolated_prefix": [
        "使用 hmac.new(..., sha256)[:24] 把 tenant_id 与 secret、tokens 绑进隔离键，返回命中状态及载荷。",
        "Hash tenant_id + secret + prefix tokens via 24-hex HMAC-SHA256 to isolate lookups across tenants.",
    ],
    "pad_constant_time_ttft": [
        "把输入延迟抬升到 floor_ms 以上并用量子宽度向上取整，核对填充前后 miss 与 hit 的跨度差距。",
        "Floor-clamp and ceil-quantize latencies to quantum_ms, then return padded values with before/after timing gaps.",
    ],
    "stream_guardrail_window": [
        "仅放行身后余留足够前瞻窗口且尚未拼接出违禁子串的旧词元；命中即丢弃全段未吐后缀防漏出。",
        "Hold a trailing W-1 lookahead buffer, emit verified prefix tokens only, and purge held tails immediately on phrase match.",
    ],
    "evaluate_guardrail_pipeline": [
        "对比等整句 seq_len 生成加审核的同步时延，以及只等前瞻窗口 min(seq_len, window) 的流水延迟。",
        "Compare full-sequence blocking TTFT against bounded lookahead window TTFT under SLA limits.",
    ],
    "admit_multidim_quota": [
        "拷贝状态表而不改入参；严格按并发、词元和驱逐页配额依次检验，任意越线拒收并留原值。",
        "Clone caller state map and enforce concurrency, decode token, and eviction page limits in deterministic priority order.",
    ],
    "detect_eviction_dos": [
        "取最新时刻回推 window_sec 窗口聚合每租户统计，达 min_events 且双率均越上限则记入隔离列表。",
        "Aggregate events within [max_ts - window_sec, max_ts] and flag tenants crossing min_events, miss ratio, and evict/s caps.",
    ],
}


def verify(key, step, rng, call, metric, emit, config):
    def run(**case):
        return call("lab_step", {"key": key, "step": step, "case": case})

    if key.startswith("ae01"):
        edges = [[0, "{", 1], [1, '"', 2], [2, "a", 3], [3, '"', 4], [4, "}", 5]]
        vocab = ['{"', "a", '"}', ",", "<eos>"]
        masks, nxt = run(args=[edges, vocab, [5], "<eos>"]) if step == "compile_fsm_token_masks" else (None, None)
        # Reconstruct reference masks cleanly for step 2 or check step 1 directly
        ref_masks = {
            "0": [1, 0, 0, 0, 0],
            "1": [0, 0, 0, 0, 0],
            "2": [0, 1, 0, 0, 0],
            "3": [0, 0, 1, 0, 0],
            "4": [0, 0, 0, 0, 0],
            "5": [0, 0, 0, 0, 1],
        }
        ref_nxt = {"0:0": 2, "2:1": 3, "3:2": 5, "5:4": 5}
        if step == "compile_fsm_token_masks":
            if masks != ref_masks or nxt != ref_nxt:
                return False
            metric("fsm_valid_ratio_s0", sum(masks["0"]) / len(vocab) * 100.0, "%", step, "状态0合法词表占比", "State-0 eligible token share")
            return True
        step_logits = [
            [2.0, 1.0, 0.5, 9.9, 5.0],   # state 0 -> forced id 0 ('{"') -> 2
            [9.9, 1.5, 0.2, 8.8, 3.0],   # state 2 -> forced id 1 ('a') -> 3
            [5.0, 4.0, 1.0, 9.5, 9.9],   # state 3 -> forced id 2 ('"}') -> 5
            [8.0, 7.0, 6.0, 9.0, 0.1],   # state 5 -> forced id 4 ('<eos>') -> valid accept!
        ]
        out_ok = run(args=[step_logits, ref_masks, ref_nxt, 0, [5], 4])
        # Incomplete stream ending without eos
        out_inc = run(args=[step_logits[:2], ref_masks, ref_nxt, 0, [5], 4])
        if out_ok != [[0, 1, 2, 4], 5, True] or out_inc != [[0, 1], 3, False]:
            return False
        metric("fsm_constrained_valid", 100.0, "%", step, "语法约束输出合法律", "Constrained syntax validity")
        return True

    if key.startswith("ae02"):
        ka = hmac.new(b"sec_A", b"tenantA|10,20,30", hashlib.sha256).hexdigest()[:24]
        kb = hmac.new(b"sec_B", b"tenantB|10,20,30", hashlib.sha256).hexdigest()[:24]
        if step == "lookup_isolated_prefix":
            idx = {ka: {"block": 7}}
            ra = run(args=[idx, "tenantA", "sec_A", [10, 20, 30]])
            rb = run(args=[idx, "tenantB", "sec_B", [10, 20, 30]])
            return ra == [ka, True, {"block": 7}] and rb == [kb, False, None] and ka != kb
        out = run(args=[[8.0, 12.0, 78.0, 82.0], [True, True, False, False], 96.0, 32.0])
        out_mixed = run(args=[[10.0, 50.0, 70.0, 110.0], [True, True, False, False], 64.0, 32.0])
        if out != [[96.0, 96.0, 96.0, 96.0], 74.0, 0.0]:
            return False
        if out_mixed != [[64.0, 64.0, 96.0, 128.0], 100.0, 64.0]:
            return False
        metric("padded_side_channel_gap", out[2], "ms", step, "等时填充后可观测时差", "Post-padding timing gap")
        return True

    if key.startswith("ae03"):
        if step == "stream_guardrail_window":
            clean = run(args=[["hel", "lo ", "wor", "ld"], ["bad", "secret"], 3])
            # Cross-token split banned phrase: "sec" + "ret" caught inside holdback window before emitting "sec"!
            blocked = run(args=[["ok ", "sec", "ret", " key"], ["secret"], 3])
            eof_tail = run(args=[["safe ", "tok", "ba", "d"], ["bad"], 3])
            if clean != [["hel", "lo ", "wor", "ld"], 0, False, 3]:
                return False
            if blocked != [[], 4, True, 3]:
                return False
            # At tok "ba" (idx=2): pending=["safe ","tok","ba"] len=3>2 -> emits "safe " BEFORE "bad" finishes! Wait: verify exact holdback guarantee:
            # With window_size=3 -> holdback=2! At idx=2, pending has 3 items so item[0]="safe " flushes safely while ["tok","ba"] stays held. At idx=3 ("d"), pending="tokbad" contains "bad" -> blocked drops pending ["tok","ba","d"], zero chars of "bad" emitted!
            if eof_tail != [["safe "], 3, True, 3]:
                return False
            metric("guardrail_leaked_tokens", 0, "tokens", step, "违禁触发放行外泄词元", "Leaked unsafe tokens on abort")
            return True
        out = run(args=[256, 2.0, 15.0, 16, 100.0])
        if out != [527.0, 47.0, False, True]:
            return False
        metric("pipelined_guard_ttft", out[1], "ms", step, "流水护栏首字延迟", "Pipelined guardrail TTFT")
        return True

    if step == "admit_multidim_quota":
        state = {"t_ok": [1, 5000, 100], "t_tok": [1, 50, 100], "t_ev": [1, 5000, 5]}
        limits = [4, 5000, 100]
        r_ok = run(args=[["t_ok", 1000, 20], state, limits])
        r_conc = run(args=[["t_ok", 100, 1], {"t_ok": [4, 5000, 100]}, limits])
        r_tok = run(args=[["t_tok", 200, 1], state, limits])
        r_ev = run(args=[["t_ev", 100, 20], state, limits])
        if not (r_ok[0] and r_ok[1] == "admitted" and r_ok[2]["t_ok"] == [2, 4000, 80]):
            return False
        if r_conc[:2] != [False, "concurrency_limit"] or r_tok[:2] != [False, "token_quota_exceeded"] or r_ev[:2] != [False, "eviction_throttle"]:
            return False
        return state["t_ok"] == [1, 5000, 100]

    events = [
        [10.0, "good", True, 0],
        [12.0, "good", True, 0],
        [15.0, "attacker", False, 40],
        [16.0, "attacker", False, 50],
        [17.0, "attacker", False, 60],
        [18.0, "attacker", True, 0],
        [19.0, "good", False, 5],
        [20.0, "good", True, 0],
        [1.0, "attacker", False, 999],  # stale outside [10, 20] window!
    ]
    out = run(args=[events, 10.0, 0.6, 10.0, 3])
    exp_flagged = ["attacker"]
    if not isinstance(out, list) or len(out) != 2 or out[0] != exp_flagged:
        return False
    if out[1].get("attacker") != [4, 0.75, 15.0] or out[1].get("good") != [4, 0.25, 0.5]:
        return False
    if run(args=[[], 10.0, 0.6, 10.0, 3]) != [[], {}]:
        return False
    metric("dos_evict_rate_attacker", out[1]["attacker"][2], "pages/s", step, "恶邻页驱逐泛洪速率", "Attacker page eviction rate")
    return True
