import type {ProjectFile} from './types.ts'
/** Discover local Python imports without importing or running a module. */
export function projectGraph(files:readonly Pick<ProjectFile,'name'|'editable'|'starter'>[],edits:Record<string,string>={}){
  const names=new Set(files.map(f=>f.name)),edges:{from:string;to:string}[]=[]
  for(const file of files){
    const source=file.editable?edits[file.name]??file.starter:file.starter
    const clean=source.replace(/("""|''')[\s\S]*?\1|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[^\n]*/g,s=>s.replace(/[^\n]/g,' '))
    const imports=new Set<string>()
    for(const statement of clean.replace(/\\\r?\n/g,' ').split(/[;\n]/)){
      const from=/^\s*from\s+\.?([a-z]\w*)\s+import\b/.exec(statement)
      if(from)imports.add(from[1]!+'.py')
      else if(/^\s*import\s/.test(statement))for(const spec of statement.trim().slice(7).split(',')){
        const name=/^\s*([a-z]\w*)/.exec(spec)?.[1]
        if(name)imports.add(name+'.py')
      }
    }
    for(const to of imports)if(to!==file.name&&names.has(to))edges.push({from:file.name,to})
  }
  return edges
}
