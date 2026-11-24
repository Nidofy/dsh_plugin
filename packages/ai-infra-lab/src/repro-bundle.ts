import {diffFiles} from './diff.ts'
import type {RunRecord} from './types.ts'

function cell(value:unknown) {
  return String(value??'—').replace(/\|/g,'\\|').replace(/[\r\n]/g,' ').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}

function fence(body:string,language:string) {
  let length=3
  for(const match of body.matchAll(/~+/g))length=Math.max(length,match[0].length+1)
  const marker='~'.repeat(length)
  return [marker+language,body,marker].join('\n')
}

export function reproCard(runs:readonly RunRecord[],starter:string,project=false) {
  const blocks=['# 实验复现卡 / Experiment reproduction card']
  for(const [i,run] of runs.entries()){
    const fields=[
      ['运行 / Run',run.id],['课程 / Content',run.contentVersion],['评测 / Grader',run.testVersion],
      ['状态 / Result',run.check_status],['环境 / Environment',run.environment],
      ['镜像 / Image',run.resolvedImageId??run.requestedImage],['种子 / Seed',run.seed],['源码摘要 / Source digest',run.codeHash],
    ]
    blocks.push('## '+String.fromCharCode(65+i)+' · '+cell(run.exerciseId),
      ['| 项目 / Field | 值 / Value |','| --- | --- |',...fields.map(([name,value])=>'| '+name+' | '+cell(value)+' |')].join('\n'),
      '### 参数 / Configuration',fence(JSON.stringify(run.config,null,2),'json'),
      '### 运行源码 / Submitted source',fence(run.code,project?'json':'python'),
      '### 对照起始模板 / Changes from starter')
    for(const file of diffFiles(starter,run.code,project)){
      const diff=file.rows.map(row=>(row.kind==='add'?'+':row.kind==='remove'?'-':' ')+row.text)
      blocks.push('#### '+cell(file.name),fence(diff.join('\n'),'diff'))
    }
    const observations=['| 步骤 / Step | 检查或指标 / Check or metric | 观测值 / Observation |','| --- | --- | --- |']
    for(const event of run.events){
      if(event.type!=='check'&&event.type!=='metric')continue
      const value=event.type==='metric'?[event.value,event.unit].join(' '):event.passed?'通过 / Passed':'失败 / Failed'
      observations.push('| '+cell(event.step)+' | '+cell(event.name)+' | '+cell(value)+' |')
    }
    blocks.push(observations.join('\n'))
  }
  return blocks.join('\n\n')+'\n'
}
