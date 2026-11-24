"""The coordinator and its spawn children all run in the controller's unprivileged process group."""
import contextlib
import datetime
import json
import multiprocessing as mp
import os
from multiprocessing.connection import wait
import socket
import sys
import time

OPS = ("spawn", "init", "compute", "send", "irecv", "reduce_scatter_tensor", "all_gather",
       "all_reduce", "barrier", "complete", "broadcast", "reduce_scatter", "all_gather_into_tensor",
       "isend", "new_group", "all_to_all", "all_to_all_single")
DEADLINE = 25


def _worker(rank, size, port, origin, states, hold, pipe, submission, step, case):
    os.dup2(2, 1)  # Native backend and learner stdout both go through the byte-limited stderr pipe.
    sys.stdout = sys.stderr
    import torch
    import torch.distributed as dist
    from student import _load_submission

    try:
        if (os.getuid(), os.getgid()) != (65534, 65534):
            raise RuntimeError("需要非特权进程 / Unprivileged worker required")
        os.environ.update(MASTER_ADDR="127.0.0.1", MASTER_PORT=str(port), GLOO_SOCKET_IFNAME="lo")
        torch.set_num_threads(1)
        states[rank] = OPS.index("init")
        dist.init_process_group("gloo", rank=rank, world_size=size, timeout=datetime.timedelta(seconds=35))
        baseline = None
        tensor = lambda x: torch.tensor(x, dtype=torch.float32)
        if step.startswith("ring_"):
            local = tensor(case["inputs"][rank])
            baseline = local.clone()
            dist.all_reduce(baseline)
        trace, counts = [], {}

        def monitored(name, original):
            def invoke(*args, **kwargs):
                states[rank] = OPS.index(name)
                start = time.monotonic()
                counts[name] = counts.get(name, 0) + 1
                result = original(*args, **kwargs)
                if len(trace) < 24:
                    trace.append(dict(rank=rank, op=name, startMs=(start-origin)*1000,
                                      endMs=(time.monotonic()-origin)*1000))
                return result
            return invoke

        raw_irecv = getattr(dist, "irecv", None)
        raw_isend = getattr(dist, "isend", None)

        def all_to_all_compat(original):
            def invoke(output_tensor_list, input_tensor_list, group=None, async_op=False):
                try:
                    return original(output_tensor_list, input_tensor_list, group=group, async_op=async_op)
                except (NotImplementedError, RuntimeError) as err:
                    msg = str(err).lower()
                    if isinstance(err, RuntimeError) and "support" not in msg and "implement" not in msg:
                        raise
                    pg_rank = dist.get_rank(group)
                    world = dist.get_world_size(group)
                    if len(output_tensor_list) != world or len(input_tensor_list) != world:
                        raise ValueError("all_to_all tensor list count must equal world size")
                    reqs = []
                    for peer in range(world):
                        if peer != pg_rank:
                            reqs.append(raw_irecv(output_tensor_list[peer], src=peer, group=group))
                            reqs.append(raw_isend(input_tensor_list[peer].contiguous(), dst=peer, group=group))
                    output_tensor_list[pg_rank].copy_(input_tensor_list[pg_rank])
                    for req in reqs:
                        req.wait()
                    return None
            return invoke

        with contextlib.ExitStack() as scope:
            for name in OPS[3:]:
                if name == "complete" or not hasattr(dist, name):
                    continue
                original = getattr(dist, name)
                wrapped = all_to_all_compat(original) if name == "all_to_all" else original
                setattr(dist, name, monitored(name, wrapped))
                scope.callback(setattr, dist, name, original)
            states[rank] = OPS.index("compute")
            module = _load_submission(submission)
            fn = getattr(module, step)
            new_stages = {"weighted_token_dp_step":"o", "probe_and_locate_slow_pair":"r", "sync_vlm_gradient":"s",
                          "overlapped_ring_ag_matmul":"v", "zero3_allgather_forward_reducescatter_step":"v",
                          "elastic_gloo_checkpoint_resume":"y", "exchange_rotated_rows":"z",
                          "retain_parameter_view":"z", "mean_gradient_shard":"z",
                          "sync_fsdp_weight_bucket":"ab", "ulysses_sequence_attention":"ac",
                          "sync_resume_epoch_stream":"ad", "gather_policy_bucket":"af",
                          "align_cluster_resume":"af"}
            if step in new_stages:
                from importlib import import_module
                result = import_module("infra_sim.stage_" + new_stages[step]).rank_step(module,step,case,rank,tensor)
            elif step in ("pd_disagg_step","hybrid_tp_dp_mlp_step","mesh_groups","column_input_grad"):
                from importlib import import_module
                stage = {"pd_disagg_step":"j", "hybrid_tp_dp_mlp_step":"k"}.get(step,"m")
                result = import_module("infra_sim.stage_"+stage).rank_step(module,step,case,rank,tensor)
            elif step in ("sync_named_grads", "eval_total"):
                from infra_sim.stage_h import rank_step
                result = rank_step(module,step,case,rank,tensor)
            elif step in ("ep_all_to_all_exchange", "causal_ring_attention"):
                from infra_sim.stage_g import rank_step
                result = rank_step(module,step,case,rank,tensor)
            elif step == "ring_all_gather":
                result = fn(baseline.chunk(size)[rank].clone())
            elif step.startswith("ring_"):
                result = fn(local)
            elif step == "zero_stage1":
                weight = tensor(case["weight"])
                velocity = torch.zeros_like(weight.chunk(size)[rank])
                result = None
                for gradients in case["rounds"]:
                    result = fn(weight, tensor(gradients[rank]), velocity, case["lr"], case["momentum"])
                    if result is None:
                        break
                    weight, velocity = result
                result = None if result is None else [weight.tolist(), velocity.tolist()]
            else:
                w1 = tensor(case["w1"]).chunk(size, dim=1)[rank].contiguous()
                w2 = tensor(case["w2"]).chunk(size, dim=0)[rank].contiguous()
                result = fn(tensor(case["x"]), w1, w2)
            if torch.is_tensor(result):
                result = result.detach().tolist()
            checked = None
            if baseline is not None and result is not None:
                expected = baseline.chunk(size)[rank] if step == "ring_reduce_scatter" else baseline
                checked = torch.equal(tensor(result), expected)
        states[rank] = OPS.index("complete")
        payload = dict(rank=rank, pid=os.getpid(), uid=os.getuid(), value=result, reference=checked,
                       trace=trace, counts=counts)
        pipe.send_bytes(json.dumps(payload, allow_nan=False).encode())
        hold.wait(DEADLINE + 5)
    except Exception as error:
        pipe.send_bytes(json.dumps({"error": str(error)[:350], "rank": rank}).encode())
    finally:
        pipe.close()
        if dist.is_initialized():
            dist.destroy_process_group()


def run(submission, step, case, size=4):
    if size not in (2, 3, 4) or (os.getuid(), os.getgid()) != (65534, 65534):
        raise ValueError("需要 2–4 个降权进程 / Expected 2–4 unprivileged ranks")
    ctx = mp.get_context("spawn")
    states = ctx.Array("i", size, lock=False)
    hold = ctx.Event()
    processes, readers, results = [], [], []
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = time.monotonic()
    try:
        for rank in range(size):
            reader, writer = ctx.Pipe(duplex=False)
            local_case = case
            rank_case_stages = {
                "overlapped_ring_ag_matmul": "v",
                "zero3_allgather_forward_reducescatter_step": "v",
                "elastic_gloo_checkpoint_resume": "y",
                "exchange_rotated_rows": "z",
                "retain_parameter_view": "z",
                "mean_gradient_shard": "z",
                "sync_fsdp_weight_bucket": "ab",
                "ulysses_sequence_attention": "ac",
                "sync_resume_epoch_stream": "ad",
                "gather_policy_bucket": "af",
                "align_cluster_resume": "af",
            }
            if step in rank_case_stages:
                from importlib import import_module
                local_case = import_module("infra_sim.stage_" + rank_case_stages[step]).rank_case(step, case, rank, size)
            worker = ctx.Process(target=_worker, args=(rank,size,port,origin,states,hold,writer,submission,step,local_case))
            worker.start()
            writer.close()
            readers.append(reader)
            processes.append(worker)
        while readers:
            ready = wait(readers, max(0, origin + DEADLINE - time.monotonic()))
            if not ready:
                raise TimeoutError("25 秒通信超时，请核对所有 rank 的调用次序和张量形状 / "
                                   "25 s collective timeout. Check call order and tensor shapes on every rank.")
            for reader in ready:
                packet = json.loads(reader.recv_bytes(32768))
                if "error" in packet:
                    raise RuntimeError(f"rank {packet['rank']}: {packet['error']}")
                results.append(packet)
                readers.remove(reader)
                reader.close()
        return {"ranks": sorted(results,key=lambda r:r["rank"])}
    except Exception as error:
        last = ", ".join(f"rank {r}={OPS[states[r]]}" for r in range(size))
        return {"diagnosis": str(error)[:600] + " · " + last}
    finally:
        hold.set()
        for reader in readers:
            reader.close()
        for worker in processes:
            worker.join(timeout=0.15)
            if worker.is_alive():
                worker.kill()
            worker.join(timeout=1)
