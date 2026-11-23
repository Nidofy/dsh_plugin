const keywords='and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield abs enumerate len list max min print range sorted sum zip'.split(' ')
const members:Record<string,string>={
  np:'abs arange argmax argsort array asarray concatenate einsum exp float16 float32 memmap packbits unpackbits bitwise_and bitwise_or left_shift right_shift searchsorted cumsum clip expm1 rint load matmul max mean ones reshape sqrt stack sum where zeros',
  torch:'arange allclose bfloat16 cat empty empty_like exp float16 float32 float8_e4m3fn float8_e5m2 masked_fill clamp multinomial logsumexp bucketize isfinite matmul maximum no_grad ones randn softmax split stack tensor where zeros zeros_like',
  'torch.nn.functional':'gelu linear normalize relu scaled_dot_product_attention silu softmax',
  'torch.fx':'Graph GraphModule Node Proxy symbolic_trace',
  'torch.distributed':'all_gather all_reduce all_to_all_single barrier broadcast get_rank new_group get_process_group_ranks get_world_size init_process_group irecv isend reduce_scatter_tensor',
}
const aliases:Record<string,string>={numpy:'np',F:'torch.nn.functional',fx:'torch.fx',dist:'torch.distributed'}
export function completePython(source:string,caret:number,project:readonly string[]=[],manual=false){
  const line=source.slice(source.lastIndexOf('\n',Math.max(0,caret-1))+1,caret)
  // Scan a single line so a hash inside a closed string remains ordinary text.
  let quote='',escaped=false
  for(const c of line){if(escaped){escaped=false;continue}if(quote){if(c==='\\')escaped=true;else if(c===quote)quote=''}else if(c==='#')return;else if(c==='"'||c==="'")quote=c}
  if(quote)return
  const prefix=/[A-Za-z_][\w.]*$/.exec(line)?.[0]??''
  if(!manual&&prefix.length<2)return
  const dot=prefix.lastIndexOf('.'), base=dot<0?'':prefix.slice(0,dot), typed=prefix.slice(dot+1)
  let symbols:string[]
  if(base){
    const scope=aliases[base]??base
    const children=Object.keys(members).filter(k=>k.startsWith(scope+'.')).map(k=>k.slice(scope.length+1).split('.')[0]!)
    symbols=[...(members[scope]?.split(' ')??[]),...children]
  }else{
    const ids=[source,...project].flatMap(s=>s.match(/\b[A-Za-z_]\w*\b/g)??[])
    symbols=[...keywords,'numpy','np','torch','fx','dist','F',...ids]
  }
  const options=[...new Set(symbols)].filter(s=>s!==typed&&s.toLowerCase().startsWith(typed.toLowerCase())).sort().slice(0,14)
  if(!options.length)return
  return {start:caret-typed.length,end:caret+(/^\w+/.exec(source.slice(caret))?.[0].length??0),options}
}
