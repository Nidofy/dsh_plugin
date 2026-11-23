import type {ReactNode} from 'react'
import {Choice,ExplorerPanel,Presets,type ExplorerProps} from './ExplorerPanel.tsx'
import type {Axes,Settings,PlotSeries,Ledger} from '../model-explorer.ts'
import type {BilingualText,Locale} from '../types.ts'
const inks=['var(--ail-accent)','var(--ail-measured-fg)','var(--ail-fg)']
export function Plot({series,locale,xLabel,yLabel,dots=false}:{series:PlotSeries[];locale:Locale;xLabel:string;yLabel:string;dots?:boolean}){
  const points=series.flatMap(s=>s.points)
  const maxX=Math.max(1,...points.map(p=>p[0])), maxY=Math.max(1,...points.map(p=>p[1]))
  const at=([x,y]:[number,number])=>[39+405*x/maxX,135-108*y/maxY] as const
  return <figure className="ail-model-plot"><svg role="img" aria-label={yLabel+' / '+xLabel} viewBox="0 0 470 163">
    <path d="M39 22V135H448" stroke="currentColor" fill="none"/><text x="4" y="21">{maxY.toLocaleString(locale,{maximumSignificantDigits:3})}</text><text x="38" y="153">0</text><text x="443" y="153" textAnchor="end">{maxX.toLocaleString(locale,{maximumSignificantDigits:3})}</text>
    {series.map((s,i)=><g key={s.name.en} fill={inks[i%3]}>{!dots&&<polyline fill="none" stroke={inks[i%3]} strokeWidth="2" strokeDasharray={i===1?'5 3':undefined} points={s.points.map(p=>at(p).join(',')).join(' ')}/>}
      {s.points.map((p,j)=>{const [x,y]=at(p);return <circle key={j} cx={x} cy={y} r={dots?3:2}><title>{`${s.name[locale]} · ${xLabel} ${p[0].toPrecision(3)} · ${yLabel} ${p[1].toPrecision(3)}`}</title></circle>})}</g>)}</svg>
    <figcaption>{xLabel} → · {yLabel} ↑ {series.map((s,i)=><span key={s.name.en} style={{color:inks[i%3]}}> · {s.name[locale]}</span>)}</figcaption></figure>
}
export function ModelExplorer<A extends Axes>({axes,names,options,title,observations,input,select,presets,complete,ledger,children,...props}:ExplorerProps & {
  axes:A;names:Record<keyof A,BilingualText>;options?:Record<string,BilingualText>;title:BilingualText;
  observations:Settings<A>[];input:Settings<A>;select:(v:Settings<A>)=>void;presets:{label:BilingualText;value:Settings<A>}[];
  complete:boolean;ledger:Ledger;children:ReactNode
}){
  const loc=props.locale
  return <ExplorerPanel {...props} title={title} observations={observations} complete={complete}>
    <Presets locale={loc} value={input} onSelect={select} items={presets}/>
    <div className="ail-controls">{Object.entries(axes).map(([k,vs])=><Choice key={k} label={names[k]![loc]} values={vs}
      value={input[k]!} format={v=>options?.[v]?.[loc]??String(v)} onChange={v=>select({...input,[k]:v})}/>)}</div>
    {children}<table className="ail-table"><tbody>{ledger.map(([name,value,unit])=><tr key={name.en}><th scope="row">{name[loc]}</th><td>{value.toLocaleString(loc,{maximumFractionDigits:3})} {unit}</td></tr>)}</tbody></table>
  </ExplorerPanel>
}
