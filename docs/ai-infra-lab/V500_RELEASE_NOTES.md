# `dsh-plugin-ai-infra-lab` `v5.0.0` Release Notes

**Baseline commit**: `c80ac1f` (`v4.0.0`)
**Release package**: `dsh-plugin-ai-infra-lab@5.0.0`
**Branch**: `codex/ai-infra-lab-v0.1`
**Tarball**: `dsh-plugin-ai-infra-lab-5.0.0.tgz` (`1033219` bytes)
**Tarball SHA-256**: `cca0ff5c38aac9b9777afa6add244f6cabfd9682003aa7fa7118dc17b964e3d1`
**Authority spec**: [`V410_TO_V500_MASTER_PLAN.md`](./V410_TO_V500_MASTER_PLAN.md)

---

## 1. Verified `v5.0.0` Scale & Structural Invariants

- **Bilingual Curriculum Units**: `130` (`A–Z` excluding standalone missing letter with `X01` in `E`, plus double-letter Stages `AA`, `AB`, `AC`, `AD`, `AE`, `AF`; parsed safely across the app via shared `stageOf(id)` in `src/stage-id.ts`)
- **Total Exercises**: `261` (`126` Docker-graded Python `code` exercises; `118` non-Stage-A labs totaling `250` microstep signatures)
- **Distributed Real 4-Rank Gloo Labs**: `20` (`fourRankLabs` extended with `AB02-code`, `AC02-code`, `AD02-code`, `AF02-code`, alongside adaptive 2/4-rank `D02`, `D04`, `D05`)
- **Multi-File Engineering Capstones**: `20` (`H/M/S`: `12 × 3` files; `Z`: `4 × 4` files; `AF`: `4 × 5` files with 4 editable modules × 1 microstep + 1 read-only chaos/stress driver)
- **Interactive Physics Simulators**: `33` (including 6 new explorers: `ReasoningTreeExplorer`, `RlRolloutExplorer`, `DiffusionPipelineExplorer`, `StoragePipelineExplorer`, `GuardrailServingExplorer`, `FullStackCapstoneExplorer`)
- **Bilingual Glossary Terms**: `250` unique terms with non-colliding `analogy.zh` and `analogy.en`
- **Capability Diagnostics**: `27` domains grouped under `8` engineering pillars, `24`-question placement (backward-compatible with saved `8 / 12 / 16 / 20`-question profiles)
- **Learning Tracks**: `12` structured tracks (`13` filter options including `'all'`; `incident` expanded to `22` units; added `'reasoning-rl'` and `'media-storage-sec'`)
- **SQLite Upgrade Continuity**: `17`-generation chain (`0.1.0` → … → `4.0.0` [`c80ac1f`] → `5.0.0`) preserving learner rows across bidirectional `0.1.0` edits and `17 × 2` idempotent archive restores

---

## 2. Stages Added (`v4.1.0` → `v5.0.0`)

1. **Stage `AA` (`v4.1.0`) — Test-Time Compute & Tree Search Serving**:
   - `AA01`: Variable-length CoT & Think-Budget cutoff control (`allocate_think_budget`, `enforce_think_stop`)
   - `AA02`: Copy-on-Write KV Block Tree refcounting (`fork_kv_branch`, `prune_kv_branches`)
   - `AA03`: Asynchronous PRM EMA scoring & early-stop beam pruning (`update_prm_scores`, `prune_beam_step`, parameter sweep `beam_width: [2, 4, 8, 16]`) + `ReasoningTreeExplorer` (`reasoning-tree`)
   - `AA04`: Adaptive difficulty & SLA router (`route_compute_tier`, `schedule_ttc_batch`, `multicore-cpu`)
2. **Stage `AB` (`v4.2.0`) — Large-Scale RLVR / GRPO Distributed Training**:
   - `AB01`: Colocated Actor/Rollout tidal Sleep/Wake memory planning & reconciliation (`plan_tidal_transition`, `reconcile_sleep_wake_cycle`)
   - `AB02`: Bucketed FSDP weight refit synchronization across **4 Gloo ranks** (`pack_weight_buckets`, `sync_fsdp_weight_bucket` using `dist.all_gather_into_tensor` with strict monotonic version guard)
   - `AB03`: Long-tail Rollout boundary preemption & resume-first microbatch backfill (`preempt_tail_rollouts`, `backfill_rollout_microbatch`) + `RlRolloutExplorer` (`rl-rollout`)
   - `AB04`: Asynchronous staleness admission window & clipped importance sampling advantages (`filter_staleness_window`, `compute_clipped_is_advantages`)
3. **Stage `AC` (`v4.3.0`) — Diffusion & Video Generation Infrastructure**:
   - `AC01`: 3D spatiotemporal Patchify sequence sizing & HBM-capped batched/sequential CFG budgeter (`compute_spatiotemporal_seq`, `budget_cfg_memory`)
   - `AC02`: DeepSpeed Ulysses sequence parallelism across **4 Gloo ranks** (`compute_bidirectional_attention`, `ulysses_sequence_attention` via symmetric `dist.all_to_all` with Gloo P2P fallback shim in `runtime/infra_sim/dist_harness.py`)
   - `AC03`: TeaCache inter-step residual reuse (`plan_teacache_steps`, `reconstruct_teacache_trace`, parameter sweep `cache_threshold: [0.02, 0.05, 0.1, 0.2]`) + `DiffusionPipelineExplorer` (`diffusion-pipeline`)
   - `AC04`: 3D VAE sliding window tiling & overlap-add linear feathering (`plan_3d_vae_tiles`, `blend_overlapping_tiles_1d`)
4. **Stage `AD` (`v4.4.0`) — High-Performance Training Storage, 3-Tier Checkpointing & Data Lakes**:
   - `AD01`: Shard-indexed Tar/MDS `bisect` lookup & bounded-gap byte-range coalescing (`lookup_shard_offsets`, `coalesce_range_reads`)
   - `AD02`: Cross-rank deterministic resume sampler across **4 Gloo ranks** (`slice_deterministic_epoch` via SHA-256 permutation, `sync_resume_epoch_stream` via `ReduceOp.MIN`)
   - `AD03`: Three-tier async checkpointing (HBM → Pinned RAM → NVMe → Object) & pinned buffer backpressure queue (`plan_async_ckpt_pipeline`, `simulate_ckpt_triggers`) + `StoragePipelineExplorer` (`storage-pipeline`)
   - `AD04`: Tiered KV cache offload with concurrent chained hashing, frequency/bandwidth gating & IO-bounded eviction (`admit_tiered_kv_blocks`, `evict_bounded_kv_tier`, `multicore-cpu`)
5. **Stage `AE` (`v4.5.0`) — Serving Security Isolation, Constrained Decoding & Multi-Tenant SLA Protection**:
   - `AE01`: Multi-char FSM bitmask offline compilation & `-inf` constrained greedy decoding (`compile_fsm_token_masks`, `decode_constrained_greedy`)
   - `AE02`: Salted tenant prefix KV namespace isolation via HMAC-SHA256 & constant-time quantized TTFT padding (`lookup_isolated_prefix`, `pad_constant_time_ttft`)
   - `AE03`: Pipelined sliding-window zero-leak streaming moderation (`stream_guardrail_window`, `evaluate_guardrail_pipeline`) + `GuardrailServingExplorer` (`guardrail-serving`)
   - `AE04`: Multi-dimensional anti-DoS tenant quota gate & sliding-window eviction-flood detector (`admit_multidim_quota`, `detect_eviction_dos`)
6. **Stage `AF` (`v5.0.0`) — Five-File Full-Stack Capstone Incidents**:
   - `AF01`: Reasoning chain serving stack (`budget_ctrl.py`, `kv_tree.py`, `prm_pruner.py`, `quota_guard.py`, read-only `capstone_driver.py`)
   - `AF02`: Distributed RLVR cluster stack across **4 Gloo ranks** (`refit_sync.py`, `partial_rollout.py`, `staleness_is.py`, `ckpt_resume.py`, read-only `rl_cluster_driver.py`)
   - `AF03`: Distributed video DiT & sharded data lake stack (`shard_loader.py`, `patch_cfg.py`, `teacache_ctrl.py`, `vae_tiler.py`, read-only `video_lake_driver.py`, `multicore-cpu`) + `FullStackCapstoneExplorer` (`fullstack-capstone`)
   - `AF04`: Zero-trust multi-tenant pod & checkpoint backpressure stack (`fsm_decoder.py`, `prefix_vault.py`, `stream_shield.py`, `ckpt_drain.py`, read-only `trusted_pod_driver.py`)

---

## 3. Workbench 5.0 Capabilities

- **Weekly Study Sprint & Track Readiness** (`src/study-plan.ts`, `RecordsView.tsx`): Persistent `studyPlan` (`hoursPerWeek`, optimistic CAS `revision`, `updatedAt`) stored in SQLite `kv` and version-gated in `archive.ts`/`store.ts`; computes prioritized 5-task weekly queues (due reviews → weakest pillars → prerequisite-ready track units), readiness percentage, and remaining weeks estimate.
- **8-Pillar Radar & 27-Domain Mastery Matrix** (`src/diagnostics.ts`, `MasteryRadar.tsx`): Replaced 22-domain radar axes with an 8-pillar SVG polygon (`pillarMastery`), interactive pillar filter buttons, domain completion `<progress>` meters, `nextLessonId` deep links, and full 24-question placement assessment preserving `8/12/16/20` backward compatibility.
- **Next-Gen Architecture Calculator** (`src/blueprint.ts`, `BlueprintCalculator.tsx`): Added `fp4` weight precision, Context Parallelism (`cp`), Expert Parallelism (`ep`), PD prefill share (`pdPrefillShare`), `powerWPerGpu`, and `usdPerGpuHour` with backward-compatible validation for legacy 19-field configs and `clusterPowerKw` / `costPerMTokens` A/B comparisons.
- **Per-Module Status Badges in Multi-File Projects** (`MultiFileEditor.tsx`, `ActivityView.tsx`): Added `moduleStatuses()` computing `passed/total` per editable module tab (`.ail-mod-dot.is-passed` / `is-failed` / `is-pending`) plus `.ail-mod-alert` one-click jump to the first failing module.
- **Hardware-Adaptive Grading Concurrency** (`src/grading-batches.ts`): Added `parallelGradeLimit(cpus = availableParallelism())` (`min(4, max(2, floor(cpus / 2)))`), defaulting `gradeBatches` to `4` on 16-thread hosts while keeping `multicore-cpu` and `distributed-gloo` containers strictly mutually exclusive.
- **24-Question Learning Report** (`src/report.ts`, `engine.ts`): Includes 8-pillar mastery summary and deterministic weekly study sprint plan alongside existing SHA-256 verification cards.

---

## 4. Observed 10-Gate Acceptance Summary (`node scripts/check.mjs --full`)

Run recorded in `.build/gate-v5.0.0.json` (`2026-11-24T15:52:48.751Z` → `2026-11-24T16:17:07.176Z`, `status: "passed"`, `remainingContainers: 0`):

| Gate | Description | Result | Elapsed (ms) |
| --- | --- | --- | ---: |
| G1 | Strict build (`tsc`, `lib/index.js`, `lib/client.js`) + 49 unit/behavior tests | PASSED | 8,242 |
| G2 | Curriculum quality (`130` units, `250` unique analogies, `261` hints, `250` microsteps, `20` projects) | PASSED | 262 |
| G3 | Candidate npm tarball + 78-file `pack-audit.mjs` (`1,033,219` B) | PASSED | 3,014 |
| G4 | Dual-baseline (`0.2.1-rc.2` + `0.2.2-rc.5`) empty-cache offline installation | PASSED | 2,658 |
| G5 | Real Docker CPU runs (`126` reference=passed, starter=failed; `8` 4-rank Gloo checks; adversarial) | PASSED | 535,156 |
| G6 | Distributed cgroup `pids.max=256`, missing-rank 25s diagnosis, byte caps & Cordis hot-unload | PASSED | 92,200 |
| G7 | 17-generation SQLite upgrade chain (`0.1.0` → `5.0.0`), `0.1.0` roundtrip & `17×2` archive replays | PASSED | 12,008 |
| G8 | Real Chromium/Edge browser check across `8` configs (`33 × 8 = 264` simulator runs, `24/24` placement, `27` domains) | PASSED | 100,219 |
| G9 | Seven-package coexistence on official `0.2.2-rc.5` Host & web client | PASSED | 27,715 |
| G10 | Official Desktop `0.2.2-rc.5` offline install, `130` lessons opened & `126` Docker refs graded via RPC | PASSED | 676,808 |
