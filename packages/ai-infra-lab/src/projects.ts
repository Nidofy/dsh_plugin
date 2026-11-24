import type { Exercise, ProjectFile } from './types.ts'

const reserved = new Set(['student.py','submission.py','controller.py','lab_checks.py','torch.py','json.py','os.py','sys.py'])
export function validateProject(files:ProjectFile[]) {
  if (!Array.isArray(files)||files.length<2||files.length>12||!files.some(f=>f.editable)||!files.some(f=>!f.editable)||
      files.some(f=>!f||typeof f.name!=='string'||!/^[a-z][a-z0-9_]{0,28}\.py$/.test(f.name)||reserved.has(f.name)||
        typeof f.editable!=='boolean'||(f.readOnly!==undefined && f.readOnly!==!f.editable)||typeof f.starter!=='string'||typeof f.reference!=='string'||
        f.starter.length>50000||f.reference.length>50000||(!f.editable && f.starter!==f.reference))||
      new Set(files.map(f=>f.name)).size!==files.length) throw Error('工程模块不符合目录契约 / Invalid project module contract')
}
export function canonicalProject(ex:Pick<Exercise,'projectFiles'>, raw:string):string {
  if (!ex.projectFiles) return raw
  if(typeof raw!=='string'||raw.length>100000)throw Error('工程过大 / Project exceeds size limit')
  let value:unknown
  try{value=JSON.parse(raw)}catch{throw Error('工程须为文件名到文本的 JSON 映射 / Expected a filename-to-text project')}
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('无效模块集合 / Invalid module set')
  const map=value as Record<string,unknown>, names=ex.projectFiles.filter(f=>f.editable).map(f=>f.name).sort()
  if(Object.keys(map).length!==names.length||names.some(n=>!Object.hasOwn(map,n)||typeof map[n]!=='string'||(map[n] as string).length>50000))
    throw Error('只允许提交指定可编辑模块 / Submit exactly the editable modules')
  return JSON.stringify(Object.fromEntries(names.map(n=>[n,map[n]])))
}
