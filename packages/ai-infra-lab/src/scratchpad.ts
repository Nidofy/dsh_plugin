import type {Locale} from './types.ts'

/** SI base dimensions in the order bytes, operations, seconds, tokens. */
type Dimensions = readonly number[]
interface Quantity { value:number; dim:Dimensions }
const scalar=[0,0,0,0] as const
const units:Record<string,Quantity>=Object.create(null)
function register(names:string[],scale:number,dim:Dimensions){
  for(const name of names) units[name]={value:scale,dim}
}
for(const [prefix,scale] of Object.entries({'':1,k:1e3,K:1e3,M:1e6,G:1e9,T:1e12,P:1e15,Ki:1024,Mi:1024**2,Gi:1024**3,Ti:1024**4})){
  register([prefix+'B'],scale,[1,0,0,0]);register([prefix+'B/s'],scale,[1,0,-1,0])
  if(!prefix.includes('i')){
    register([prefix+'FLOP',prefix+'FLOPs'],scale,[0,1,0,0])
    register([prefix+'FLOP/s',prefix+'FLOPs/s'],scale,[0,1,-1,0])
  }
}
register(['s'],1,[0,0,1,0]);register(['ms'],.001,[0,0,1,0]);register(['us','µs'],1e-6,[0,0,1,0])
register(['tok','tokens'],1,[0,0,0,1]);register(['tok/s','tokens/s'],1,[0,0,-1,1])
const message=(zh:string,en:string)=>Object.assign(Error(zh+' / '+en),{localized:{zh,en}})
const same=(a:Dimensions,b:Dimensions)=>a.every((v,i)=>v===b[i])
const unitNames=Object.keys(units).sort((a,b)=>b.length-a.length)
export function calculateFormula(source:string) {
  if(typeof source!=='string'||source.length>512) throw message('算式上限为 512 个字符','Expressions can contain up to 512 characters')
  const input=source.trim(), tokens:string[]=[]
  for(let i=0;i<input.length;){
    if(/\s/u.test(input[i]!)){i++;continue}
    const tail=input.slice(i)
    const lex=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(tail)?.[0] ??
      unitNames.find(n=>tail.startsWith(n)&&!/[A-Za-z]/.test(tail[n.length]??'')) ??
      (/^in\b/.test(tail)?'in':'+-*/^()'.includes(input[i]!)?input[i]:undefined)
    if(!lex)throw message('无法识别位置 '+(i+1)+' 的符号','Unknown symbol at position '+(i+1))
    tokens.push(lex);i+=lex.length
  }
  let i=0
  const take=(s:string)=>tokens[i]===s?(i++,true):false
  function atom():Quantity {
    if(take('(')){const v=sum();if(!take(')'))throw message('缺少右括号','Missing closing parenthesis');return v}
    const tok=tokens[i++];if(tok&&units[tok])return units[tok]!
    if(!tok||!/^\d|^\./.test(tok))throw message('此处需要数值或单位','Expected a number or unit')
    const unit=units[tokens[i]??'']
    if(unit)i++
    return {value:Number(tok)*(unit?.value??1),dim:unit?.dim??scalar}
  }
  function power():Quantity {
    const v=atom()
    if(!take('^'))return v
    const exp=unary()
    if(!same(exp.dim,scalar)||!Number.isInteger(exp.value)||Math.abs(exp.value)>32)throw message('指数须为绝对值不超过 32 的无量纲整数','Use an integer exponent between −32 and 32')
    return {value:v.value**exp.value,dim:v.dim.map(n=>n*exp.value)}
  }
  function unary():Quantity {
    if(take('+'))return unary()
    if(take('-')){const v=unary();return {...v,value:-v.value}}
    return power()
  }
  function product():Quantity {
    let a=unary()
    while(tokens[i]==='*'||tokens[i]==='/'){
      const divide=tokens[i++]==='/', b=unary()
      if(divide&&b.value===0)throw message('除数为零','Cannot divide by zero')
      a={value:divide?a.value/b.value:a.value*b.value,dim:a.dim.map((v,j)=>v+(divide?-1:1)*b.dim[j]!)}
    }
    return a
  }
  function sum():Quantity {
    let a=product()
    while(tokens[i]==='+'||tokens[i]==='-'){
      const subtract=tokens[i++]==='-',b=product()
      if(!same(a.dim,b.dim))throw message('只有量纲相同才能加减','Addition and subtraction require matching dimensions')
      a={value:a.value+(subtract?-1:1)*b.value,dim:a.dim}
    }
    return a
  }
  const result=sum()
  let output=['B','FLOPs','s','tok','B/s','FLOP/s','tok/s'].find(n=>same(units[n]!.dim,result.dim))
  if(take('in')){
    const wanted=tokens[i++]
    if(!wanted||!units[wanted]||!same(units[wanted]!.dim,result.dim))throw message('换算单位与结果量纲不符','The requested output unit has a different dimension')
    output=wanted
  }
  if(i!==tokens.length||!Number.isFinite(result.value))throw message('算式不完整或结果超出数值范围','Incomplete expression or nonfinite result')
  const unit=output??result.dim.map((n,j)=>n===0?'':['B','FLOP','s','tok'][j]+(n===1?'':'^'+n)).filter(Boolean).join('·')
  const value=result.value/(output?units[output]!.value:1)
  return {value,unit,base:result.value,dim:result.dim,text:[Number(value.toPrecision(12)).toString(),unit].filter(Boolean).join(' ')}
}
export function formulaPreview(expression:string,locale:Locale){
  if(!expression.trim())return {text:''}
  try{return calculateFormula(expression)}catch(error){
    const issue=error as Error & {localized?:Record<Locale,string>}
    return {text:'',error:issue.localized?.[locale]??issue.message}
  }
}
