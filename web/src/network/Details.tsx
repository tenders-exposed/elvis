import type {ReactNode} from 'react'
import {ArrowLeft,ExternalLink,X} from 'lucide-react'
import {money} from '../network'
import type {Award,GraphEdge,GraphNode} from '../types'

export type Target={kind:'actor',id:string}|{kind:'edge',id:string}
type Props={target?:Target,contract?:string,awards:Award[],nodes:Map<string,GraphNode>,edges:Map<string,GraphEdge>,
 names:Map<string,string>,openContract:(id:string)=>void,back:()=>void,close:()=>void}

export const opentender=(a:Award)=>`https://opentender.eu/${a.country.toLowerCase()}/tender/${encodeURIComponent(a.tenderId)}`

/** Detail panel beside the sidebar: an actor, a connection, or one contract (old details/show and details/contract). */
export default function Details({target,contract,awards,nodes,edges,names,openContract,back,close}:Props){
 const award=contract?awards.find(a=>a.id===contract):undefined
 let head:ReactNode,body:ReactNode
 if(contract){
  head=<><small className="kicker">Contract</small><h2>{award?.title??'Contract unavailable'}</h2></>
  body=award?<Contract a={award}/>:<p className="hint">This contract is not part of the network.</p>
 }else if(target?.kind==='actor'){
  const n=nodes.get(target.id)
  const members=new Set(n?.members??[target.id])
  const own=awards.filter(a=>members.has(a.buyer.id)||members.has(a.supplier.id))
  const years=own.map(a=>a.year)
  const counterparts=new Set(own.map(a=>members.has(a.buyer.id)?a.supplier.id:a.buyer.id))
  head=<><small className={'kicker '+(n?.type??'')}>{n?(n.type==='buyer'?'Government':'Company')+(n.members?` · group of ${n.members.length}`:''):'Entity'}</small><h2>{n?.name??names.get(target.id)??'Entity unavailable'}</h2></>
  body=!n?<p className="hint">This entity is not part of the network. It may have been merged into a group.</p>:<>
   <dl className="detail-stats">
    <div><dt>Displaying period</dt><dd>{Math.min(...years)}{Math.max(...years)!==Math.min(...years)&&'–'+Math.max(...years)}</dd></div>
    <div><dt>{n.type==='buyer'?'Bids awarded':'Bids won'}</dt><dd>{own.length}</dd></div>
    <div><dt>Total amount</dt><dd>{money(own.reduce((s,a)=>s+a.value,0),true)}</dd></div>
    <div><dt>{n.type==='buyer'?'Companies':'Governments'}</dt><dd>{counterparts.size}</dd></div>
   </dl>
   {n.members&&<p className="members">{n.members.map(id=>names.get(id)??id).join(' · ')}</p>}
   <Contracts list={own} open={openContract} other={a=>members.has(a.buyer.id)?a.supplier.name:a.buyer.name}/></>
 }else if(target?.kind==='edge'){
  const e=edges.get(target.id)
  const ids=new Set(e?.tenders??[])
  const own=awards.filter(a=>ids.has(a.id))
  head=<><small className="kicker">Connection</small><h2>{e?<>{nodes.get(e.source)?.name} <span className="arrow">→</span> {nodes.get(e.target)?.name}</>:'Connection unavailable'}</h2></>
  body=!e?<p className="hint">This connection is not part of the network.</p>:<>
   <dl className="detail-stats"><div><dt>Contracts</dt><dd>{e.count}</dd></div><div><dt>Total amount</dt><dd>{money(e.value,true)}</dd></div></dl>
   <Contracts list={own} open={openContract} other={a=>a.date}/></>
 }
 return <aside className="net-details" aria-label="Details">
  <div className="panel-head">
   <button className="icon" aria-label="Back" onClick={back}><ArrowLeft size={20}/></button>
   <div className="min-w-0 flex-1">{head}</div>
   <button className="icon" aria-label="Close details" onClick={close}><X size={20}/></button>
  </div>
  <div className="panel-body">{body}</div>
 </aside>
}

function Contracts({list,open,other}:{list:Award[],open:(id:string)=>void,other:(a:Award)=>string}){
 const rows=[...list].sort((a,b)=>b.value-a.value)
 return <section><h3 className="panel-h3">Contracts</h3>
  <ul className="contract-list">{rows.map(a=><li key={a.id}><button onClick={()=>open(a.id)}>
   <span className="t">{a.title}</span><small>{a.year} · {other(a)}</small><b>{money(a.value,true)}</b></button></li>)}</ul></section>
}

function Contract({a}:{a:Award}){
 const rows:[string,ReactNode][]=[
  ['Buyer',<><span className="dot buyer"/>{a.buyer.name}</>],['Supplier',<><span className="dot supplier"/>{a.supplier.name}</>],
  ['Amount',money(a.value)],['Award date',a.date],['Country',a.countryName],['CPV',`${a.cpv} · ${a.cpvName}`],
  ...(a.procedureType?[['Procedure type',a.procedureType.replaceAll('_',' ').toLowerCase()] as [string,ReactNode]]:[]),
  ...(a.bidsCount!=null?[['Number of bids',a.bidsCount] as [string,ReactNode]]:[]),
  ['Tender ID',a.tenderId]]
 return <div className="stack">
  {a.synthetic&&<p className="badge sample">Sample data · fictional</p>}
  {a.description&&<p className="description">{a.description}</p>}
  <dl className="detail">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  {!a.synthetic&&<a className="btn-small" href={opentender(a)} target="_blank" rel="noreferrer"><ExternalLink size={14}/>View on opentender.eu</a>}
  <p className="hint">An award records a winning bid. It does not prove payment. Verify findings with the original notice.</p>
 </div>
}
