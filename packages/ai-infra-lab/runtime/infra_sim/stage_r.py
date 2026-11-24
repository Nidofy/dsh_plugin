import hashlib
import json
import tempfile
import threading
from pathlib import Path
import numpy as np


def checkpoint(module,step,args):
    state={k:np.asarray(v,dtype='<f4') for k,v in args[0].items()}
    frozen=module.stage_immutable_cpu_snapshot(state)
    if not isinstance(frozen,dict):
        return None
    thread=threading.Thread(target=lambda:[v.fill(999.) for v in state.values()])
    thread.start()
    thread.join()
    if step=='stage_immutable_cpu_snapshot':
        return {k:[bytes(raw).hex(),digest] for k,(raw,digest) in frozen.items()}
    with tempfile.TemporaryDirectory() as folder:
        root=Path(folder)
        module.atomic_commit_checkpoint_dir(folder,7,frozen)
        manifest=root/'manifest.json'
        if not manifest.is_file():
            return None
        original=manifest.read_bytes()
        contents=json.loads(original)
        checked={}
        for k,(name,count,digest) in contents['shards'].items():
            data=(root/name).read_bytes()
            checked[k]=[data.hex(),count,digest]
        bad={k:(raw+b'x',digest) for k,(raw,digest) in frozen.items()}
        try:
            module.atomic_commit_checkpoint_dir(folder,8,bad)
        except ValueError:
            pass
        return [contents['step'],checked,manifest.read_bytes()==original]


def observe(module,step,c):
    fn,args=getattr(module,step),c['args']
    if step.startswith('abft_'):
        arrays=list(map(np.asarray,args[:2] if step=='abft_encode_checksums' else args[:5]))
        if step=='abft_encode_checksums':return fn(*arrays)
        pos=fn(*arrays,args[5])
        return [pos,arrays[0]]
    if step in ('stage_immutable_cpu_snapshot','atomic_commit_checkpoint_dir'):
        return checkpoint(module,step,args)
    if step=='fixed_leaf_pairwise_logsumexp':
        out=fn(np.asarray(args[0],dtype=np.float32),args[1])
        return None if out is None else np.asarray(out,dtype=np.float32).view(np.uint32)
    return fn(*args)


def rank_step(module,step,c,rank,tensor):
    import time
    import torch
    import torch.distributed as dist
    def exchange(peer):
        if sorted((rank,peer))==c['link']:
            time.sleep(.045)
        buf=torch.tensor([rank])
        incoming=torch.empty_like(buf)
        recv=dist.irecv(incoming,src=peer)
        send=dist.isend(buf,dst=peer)
        recv.wait()
        send.wait()
        if incoming.item()!=peer:
            raise RuntimeError('进程标号不符 / Peer payload mismatch')
    return module.probe_and_locate_slow_pair(rank,4,exchange)
