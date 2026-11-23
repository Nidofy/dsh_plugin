export interface DiffLine {kind:'same'|'add'|'remove';text:string; before?:number; after?:number}
export function lineDiff(before:string,after:string) {
  const lines=(s:string)=>s.length?s.replace(/\r\n?/g,'\n').split('\n'):[]
  const a=lines(before),b=lines(after), rows:DiffLine[]=[]
  let i=0,j=0,ae=a.length,be=b.length
  const same=()=>{rows.push({kind:'same',before:i+1,after:j+1,text:a[i]!});i++;j++}
  const remove=()=>rows.push({kind:'remove',before:i+1,text:a[i++]!})
  const add=()=>rows.push({kind:'add',after:j+1,text:b[j++]!})
  while(i<ae&&j<be&&a[i]===b[j])same()
  while(ae>i&&be>j&&a[ae-1]===b[be-1]){ae--;be--}
  const start=i,base=j, n=ae-i,m=be-j
  const coarse=n>1600||m>1600||n*m>600000
  if(!coarse){
    const width=m+1, matrix=new Uint16Array((n+1)*width)
    for(let x=n-1;x>=0;x--)for(let y=m-1;y>=0;y--){
      const offset=x*width+y
      matrix[offset]=a[start+x]===b[base+y]?1+matrix[offset+width+1]!:Math.max(matrix[offset+width]!,matrix[offset+1]!)
    }
    while(i<ae&&j<be){
      const offset=(i-start)*width+j-base
      if(a[i]===b[j])same()
      else if(matrix[offset+width]!>=matrix[offset+1]!)remove()
      else add()
    }
  }
  while(i<ae)remove()
  while(j<be)add()
  while(i<a.length)same()
  return {rows,coarse}
}
export function diffFiles(before:string,after:string,project=false){
  const decode=(raw:string):Record<string,string>=>{
    if(project)try{const obj=JSON.parse(raw)
      if(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.entries(obj).every(([k,v])=>/^[a-z][a-z0-9_]{0,28}\.py$/.test(k)&&typeof v==='string'))return obj
    }catch{/* A legacy single-file snapshot is still displayable. */}
    return {'submission.py':raw}
  }
  const left=decode(before),right=decode(after)
  return [...new Set([...Object.keys(left),...Object.keys(right)])].sort().map(name=>({name,...lineDiff(left[name]??'',right[name]??'')}))
}
