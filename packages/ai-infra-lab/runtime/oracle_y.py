from itertools import product
import numpy as np
from oracle_g import distributed

STEPS = {
    "y01-dvfs-power-cap-v1":["dvfs_step_time_and_joules","allocate_rack_power_budget"],
    "y02-elastic-reshard-v1":["compute_reshard_slice_plan","elastic_gloo_checkpoint_resume"],
    "y03-token-finops-ledger-v1":["unit_cost_per_million_tokens","break_even_batch_utilization"],
    "y04-geo-federation-router-v1":["eligible_spillover_regions","dispatch_diurnal_federated_traffic"],
}
GUIDANCE = {
    "dvfs_step_time_and_joules":["先比较计算与访存所需秒数，再把瓶颈耗时乘以静态加动态功率。","Compare compute and memory seconds, then multiply the bottleneck time by static plus dynamic power."],
    "allocate_rack_power_budget":["检查所有任务同时运行的总瓦数，在可行频档中缩短最慢任务的完成时间。","Bound simultaneous rack watts and minimize the slowest workload's duration over feasible frequency choices."],
    "compute_reshard_slice_plan":["把新旧分片都画在同一全局半开区间上，只传非空的交集。","Draw old and new shards on the same global half-open axis and move nonempty intersections only."],
    "elastic_gloo_checkpoint_resume":["对权重与两阶矩用同一偏移协议，通信完成后延续原步号做 AdamW。","Move weights and both moments with identical offsets. Continue AdamW at the saved step after transfers finish."],
    "unit_cost_per_million_tokens":["卡时成本计入折旧与 PUE 电费，再按实际吞吐把一小时的支出分到词元。","Include depreciation and PUE-adjusted power in card hours, then distribute the hourly spend over delivered tokens."],
    "break_even_batch_utilization":["售价乘每小时有效产量才是收入，保留大于一的不可达结果。","Revenue is price times delivered tokens per hour. Keep a required utilization above one visibly infeasible."],
    "eligible_spillover_regions":["将数据驻留、往返时延和重试期望一起应用到每个区域。","Apply residency, round-trip time and expected retry delay to each region."],
    "dispatch_diurnal_federated_traffic":["先使用合法的本地预留槽，再按抢占调整后的边际成本选择有余量的区域。","Consume eligible local reserved slots first, then choose available capacity by interruption-adjusted marginal cost."],
}


def verify(key,step,rng,call,metric,emit,config):
    def run(*args):
        reply=call("lab_step",{"key":key,"step":step,"case":{"probes":[list(args)]}})
        return reply[0] if isinstance(reply,list) and len(reply)==1 else None
    if key.startswith("y01"):
        def model(row,f):
            ops,volume,bw,static,dyn=row
            t=max(ops/(f*1e12),volume/(bw*1e9))
            watts=static+dyn*f**3
            return t,t*watts,(1/(t*watts) if t else 0),watts
        jobs=[[8e11,5e8,500,70,30],[4e10,5e11,500,55,35],[3e11,4e8,450,60,40]]
        freq=[.75,1,1.5,2]
        if step=="dvfs_step_time_and_joules":
            for row in jobs+[[0,0,300,40,25]]:
                for f in [.8,1.6]:
                    out=run(row[0],row[1],f,*row[2:])
                    if out is None or not np.allclose(out,model(row,f)[:3]):return False
            return True
        for cap in [190,280,380,900]:
            options=[]
            for assignment in product(freq,repeat=len(jobs)):
                events=[model(j,f) for j,f in zip(jobs,assignment)]
                power=sum(e[3] for e in events)
                if power<=cap:
                    options.append((max(e[0] for e in events),power,assignment))
            expected=list(min(options)[2]) if options else []
            if run(jobs,freq[::-1],cap)!=expected:return False
        return True
    if key.startswith("y02"):
        def bounds(n,w,r):
            return np.array_split(np.arange(n),w)[r]
        def plan(n,old,new,r):
            target=bounds(n,new,r)
            parts=[]
            for src in range(old):
                a=bounds(n,old,src)
                shared=np.intersect1d(a,target)
                if len(shared):parts.append([src,int(shared[0]-a[0]),int(shared[0]-target[0]),len(shared)])
            return parts
        if step.startswith("compute"):
            for n,w,v in [(19,3,4),(3,5,2),(0,4,3),(17,4,2)]:
                for r in range(v):
                    if run(n,w,v,r)!=plan(n,w,v,r):return False
            return True
        n,t,lr=23,6,.025
        w,m,g=[rng.normal(0,.5,n) for _ in range(3)]
        v=rng.uniform(.05,.4,n)
        case=dict(numel=n,state=np.stack([w,m,v]).tolist(),grad=g.tolist(),step=t,lr=lr)
        m=.9*m+.1*g
        v=.999*v+.001*g*g
        w=w*(1-lr*.01)-lr*(m/(1-.9**t))/(np.sqrt(v/(1-.999**t))+1e-8)
        expected=[np.stack([w,m,v])[:,bounds(n,4,r)].ravel() for r in range(4)]
        def ops(counts,r):
            sends=sum(any(src==r for src,_,_,_ in plan(n,3,4,dst)) for dst in range(4) if dst!=r)
            recvs=sum(src!=r for src,_,_,_ in plan(n,3,4,r))
            return counts.get("isend",0)==sends and counts.get("irecv",0)==recvs
        return distributed(step,case,expected,call,emit,ops)
    if key.startswith("y03"):
        if step.startswith("break_even"):
            for hourly,price,tps in [(2,1,1000),(12,.5,2000),(4,3,10000)]:
                out=run(hourly,price,tps)
                if out is None or not np.isclose(out,hourly*1e6/(price*tps*3600)):return False
            return True
        tariff={"capital_usd":24000,"lifetime_hours":24000,"power_kw":.5,"pue":1.4,"electricity_usd_kwh":.2}
        for rate,hourly,hit,util in [(2,2,0.,1.),(tariff,1.14,.8,.5),(3,3,1.,.9)]:
            out=run(rate,4,20000,3000,hit,util)
            spend=hourly*4*1e6/(3600*util)
            miss,decode=spend/20000,spend/3000
            expected=[miss,.1*miss,(1-.9*hit)*miss,decode]
            if out is None or not np.allclose(out,expected):return False
        metric("output_cost_per_million",decode,"USD",step,"百万输出词元成本","Cost per million output tokens")
        return True
    regions=[
        dict(id="east",rtt={"east":0,"west":60},queue=9,service=15,spot=0.,reserved=1,ondemand=1,cost=5.),
        dict(id="west",rtt={"east":60,"west":0},queue=3,service=12,spot=.2,reserved=1,ondemand=3,cost=2.),
        dict(id="north",rtt={"east":18,"west":25},queue=15,service=6,spot=.5,reserved=0,ondemand=2,cost=4.),
        dict(id="offline",rtt={"east":1,"west":1},queue=0,service=1,spot=1.,reserved=0,ondemand=99,cost=.1)]
    requests=[dict(home=h,allowed=allow,limit=budget) for h,allow,budget in [
        ("east",["east","west"],90),("east",["east","west"],90),("east",["east"],24),
        ("east",["east"],24),("west",["east","west"],100),("east",["west","north"],50),("east",[],200)]]
    if step.startswith("eligible"):
        for req,want in zip(requests,[["east","west"],["east","west"],["east"],["east"],["east","west"],["north"],[]]):
            if run(req,regions,req["limit"])!=want:return False
        return True
    out=run(requests,regions)
    expected=[["east","reserved",0],["west","ondemand",2.5],["east","ondemand",5],["","reject",0],
              ["west","reserved",0],["north","ondemand",8],["","reject",0]]
    if out!=expected:return False
    metric("accepted_requests",sum(r[1]!="reject" for r in out),"requests",step,"满足驻留与时限的请求数","Requests meeting residency and deadline")
    return run([],regions)==[]
