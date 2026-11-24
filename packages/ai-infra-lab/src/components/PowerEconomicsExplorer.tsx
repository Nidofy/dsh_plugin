import {label} from '../model-explorer.ts'
import {powerAxes,powerDefault,powerEconomics,completedPower,type PowerSettings} from '../sim-stage-y.ts'
import {useObservations,type ExplorerProps} from './ExplorerPanel.tsx'
import {ModelExplorer,Plot} from './ModelExplorer.tsx'
const names={work:label('算子阶段','Operator phase'),frequency:label('请求频率 GHz','Requested GHz'),cap:label('卡功耗上限 W','Card power cap W'),
  utilization:label('有效利用率','Effective utilization'),hit:label('前缀缓存命中率','Prefix hit fraction'),hourly:label('每卡时租 USD','Card rental USD/hour'),
  pue:label('机房 PUE','Facility PUE')}
export function PowerEconomicsExplorer(props:ExplorerProps) {
  const {input,select,observations}=useObservations<PowerSettings>(powerDefault),r=powerEconomics(input),loc=props.locale
  const energy=label('每焦耳词元数','Tokens per joule')
  return <ModelExplorer {...props} axes={powerAxes} names={names} title={label('功耗封顶与词元成本','Power capping and token cost')}
    options={{prefill:label('预填充','Prefill'),decode:label('逐词解码','Decode')}} input={input} select={select} observations={observations}
    complete={completedPower(observations)} presets={[{label:label('解码 450 W','Decode at 450 W'),value:powerDefault},
      {label:label('解码 300 W','Decode at 300 W'),value:{...powerDefault,cap:300}},
      {label:label('预填充 300 W','Prefill at 300 W'),value:{...powerDefault,work:'prefill',cap:300}}]}
    ledger={[[label('实际核心频率','Effective core clock'),r.frequency,'GHz'],[label('卡功耗','Card power'),r.watt,'W'],
      [label('设施侧功耗','Facility power'),r.wallW,'W'],[energy,r.tokensPerJoule,'tok/J'],[label('当前算子吞吐','Operator throughput'),r.tokensPerSecond,'tok/s'],
      [label('含输入处理的百万输出词元成本','Cost per million output tokens including prefill'),r.costPerMillion,'USD']]}>
    <Plot locale={loc} xLabel={names.cap[loc]} yLabel={energy[loc]} series={powerAxes.work.map(work=>({
      name:work==='prefill'?label('预填充','Prefill'):label('解码','Decode'),points:powerAxes.cap.map(cap=>[cap,powerEconomics({...input,cap,work}).tokensPerJoule])
    }))}/>
  </ModelExplorer>
}
