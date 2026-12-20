import {useState,type ReactNode} from 'react'
import {ArrowDown,ArrowUp,CircleArrowLeft,CircleX,ExternalLink,FileText} from 'lucide-react'
import type {Actor,Award,GraphEdge,GraphNode} from '../types'
import {amount,euros,medianBids} from './boxFormat'
import {unknownShare} from '../flags'
import {FlagCount,FlagTags,Unknown} from './Flags'

export type Target={kind:'actor',id:string}|{kind:'edge',id:string}
type Props={target?:Target,contract?:string,awards:Award[],nodes:Map<string,GraphNode>,edges:Map<string,GraphEdge>,
 nodeOf:(actorId:string)=>string|undefined,openActor:(id:string)=>void,openContract:(id:string)=>void,back:()=>void,close:()=>void}

/** Where an award was published: its notice on TED for TED imports, else its opentender.eu tender,
 * whose page is addressed by the record id with the persistent id as `pid`. */
export const source=(a:Award)=>a.source==='ted'
 ?{href:`https://ted.europa.eu/en/notice/-/detail/${encodeURIComponent(a.tenderId)}`,label:'view on TED'}
 :{href:`https://opentender.eu/${a.country.toLowerCase()}/tender/${a.sourceId?`${encodeURIComponent(a.sourceId)}?pid=${encodeURIComponent(a.tenderId)}`:encodeURIComponent(a.tenderId)}`,label:'view on opentender.eu'}
const period=(list:Award[])=>{if(!list.length)return '–';const y=list.map(a=>a.year);return `${Math.min(...y)} - ${Math.max(...y)}`}

/** The Elvis 1 detail view that slides out beside the sidebar: an actor, a relationship, or one tender. */
export default function Details(props:Props){
 const {target,contract,awards}=props
 const award=contract?awards.find(a=>a.id===contract):undefined
 let title:ReactNode,body:ReactNode
 if(contract){
  title=<><FileText size={15}/> Tender Details</>
  body=award?<Contract a={award} {...props}/>:<p className="hint">This contract is not part of the network.</p>
 }else if(target?.kind==='actor'){
  const n=props.nodes.get(target.id)
  title=n?.type==='buyer'?<><span className="figure-buyer small"/> Government Institution details</>:<><span className="figure-bidder small"/> Bidder Company details</>
  body=n?<ActorView n={n} {...props}/>:<p className="hint">This entity is not part of the network. It may have been merged into a cluster.</p>
 }else if(target?.kind==='edge'){
  const e=props.edges.get(target.id)
  title=<><span className="figure-relationship small"/> Relationship</>
  body=e?<RelationshipView e={e} {...props}/>:<p className="hint">This relationship is not part of the network.</p>
 }
 return <aside id="details-info" aria-label="Details">
  <div className={'detailview'+(contract?' contract-info-wrapper':' details-info-wrapper')}>
   <div className="detailview-head">
    {contract&&target&&<button className="back" aria-label="Back" onClick={props.back}><CircleArrowLeft size={22}/></button>}
    <div className="detailview-title">{title}</div>
    <button className="close" aria-label="Close details" onClick={props.close}><CircleX size={22}/></button>
   </div>
   <div className="detailview-body-wrapper"><div className="detailview-body">{body}</div></div>
  </div>
 </aside>
}

const known=(list:Award[])=>list.reduce((s,a)=>s+(a.value??0),0)
/** Summary figures as Elvis 1 printed them: a fruit where nothing is known. */
function totals(list:Award[],seed:string,euro:boolean):[string,ReactNode][]{
 const sum=known(list)
 return [
  ['Bids awarded',list.length?amount(list.length):<Unknown seed={seed+'-bids'} euro={false}/>],
  ['All awarded amounts',sum?amount(sum)+(euro?' €':''):<Unknown seed={seed+'-sum'} euro={false}/>],
  ['Awarded amount unknown in',<>{unknownShare(list).toFixed(1).replace(/\.0$/,'')}% <small>tenders</small></>],
 ]
}

function Summary({items}:{items:[string,ReactNode][]}){
 return <section className="summary-row">{items.map(([k,v])=><div key={k} className="summary"><h5 className="summary-title">{k}</h5><div className="summary-value">{v}</div></div>)}</section>
}

function Party({actor,type,nodeOf,openActor}:{actor:Actor,type:'buyer'|'supplier'}&Pick<Props,'nodeOf'|'openActor'>){
 const id=nodeOf(actor.id)
 return <div className="party"><span className={(type==='buyer'?'figure-buyer':'figure-bidder')+' small'}/>
  {id?<button className="link" onClick={()=>openActor(id)}>{actor.name}</button>:actor.name}</div>
}

function ActorView({n,awards,nodes,nodeOf,openActor,openContract}:{n:GraphNode}&Props){
 const members=new Set(n.members??[n.id])
 const own=awards.filter(a=>members.has(a.buyer.id)||members.has(a.supplier.id))
 const buyer=n.type==='buyer'
 const counterpart=(a:Award)=>buyer?a.supplier:a.buyer
 const others=[...new Map(own.map(a=>{const c=counterpart(a),id=nodeOf(c.id)??c.id;return [id,{id,name:nodes.get(id)?.name??c.name}]})).values()]
  .sort((a,b)=>a.name.localeCompare(b.name))
 const competition=medianBids(own)
 const countries=[...new Set(own.map(a=>a.country))]
 return <>
  <h5 className="detailview-restriction">Displaying Period: <strong>{period(own)}</strong></h5>
  <section>
   <h5>Name</h5>
   <h2>{n.name}</h2>
   <div className="tags">
    {buyer&&countries.map(c=><span key={c} className="tag">{c}</span>)}
    {n.members&&<span className="tag">cluster of {n.members.length}</span>}
    {own.some(a=>a.synthetic)&&<span className="tag sample">Sample data · fictional</span>}
    <FlagTags types={n.flags}/>
   </div>
  </section>
  <Summary items={[...totals(own,n.id,buyer),
   ['AVG. Competition',competition!=null?<>{competition} <small>bids per tender</small></>:<small>value unknown</small>]]}/>
  <section>
   <h5>Contracts</h5>
   <ContractsTable list={own} second={buyer?'Bidder':'Buyer'} cell={a=>{const c=counterpart(a);return <Party actor={c} type={buyer?'supplier':'buyer'} nodeOf={nodeOf} openActor={openActor}/>}} open={openContract}/>
  </section>
  <section>
   <h5>{buyer?'Contracted supplying companies':'Contracting government institutions'}</h5>
   {others.map(o=><div key={o.id} className="party"><span className={(buyer?'figure-bidder':'figure-buyer')+' small'}/>
    {nodes.has(o.id)?<button className="link" onClick={()=>openActor(o.id)}>{o.name}</button>:o.name}</div>)}
  </section>
 </>
}

function RelationshipView({e,awards,nodes,openActor,openContract}:{e:GraphEdge}&Props){
 const ids=new Set(e.tenders)
 const own=awards.filter(a=>ids.has(a.id))
 const from=nodes.get(e.source),to=nodes.get(e.target)
 return <>
  <h5 className="detailview-restriction">Displaying Period: <strong>{period(own)}</strong></h5>
  <section className="actors">
   <h5>Actors</h5>
   <div className="party"><span className="figure-buyer small"/><button className="link" onClick={()=>openActor(e.source)}>{from?.name}</button></div>
   <div className="party"><span className="figure-bidder small"/><button className="link" onClick={()=>openActor(e.target)}>{to?.name}</button></div>
   {!!e.flags?.length&&<div className="tags"><FlagTags types={e.flags}/></div>}
  </section>
  <Summary items={totals(own,e.id,false)}/>
  <section>
   <h5>Contracts</h5>
   <ContractsTable list={own} second="Date" cell={a=>a.date||'-'} open={openContract} amountLabel="Award amount"/>
  </section>
 </>
}

function ContractsTable({list,second,cell,open,amountLabel='Awarded amount'}:{list:Award[],second:string,cell:(a:Award)=>ReactNode,open:(id:string)=>void,amountLabel?:string}){
 const [sort,setSort]=useState<'value'|'bids'>('value'),[desc,setDesc]=useState(true)
 const key=(a:Award)=>sort==='value'?(a.value??-1):(a.bidsCount??-1)
 const rows=[...list].sort((a,b)=>(desc?-1:1)*(key(a)-key(b)))
 const th=(k:'value'|'bids',label:string)=><th className={k} aria-sort={sort===k?(desc?'descending':'ascending'):'none'}>
  <button onClick={()=>{if(sort===k)setDesc(!desc);else{setSort(k);setDesc(true)}}}>{label}{sort===k&&(desc?<ArrowDown size={12}/>:<ArrowUp size={12}/>)}</button></th>
 return <div className="table-scroll"><table className="contracts-table">
  <thead><tr><th className="title">Contract</th><th>{second}</th>{th('bids','Bids')}<th className="flags">Flags</th>{th('value',amountLabel)}</tr></thead>
  <tbody>{rows.map(a=><tr key={a.id}>
   <td className="title"><button className="link" onClick={()=>open(a.id)}><FileText size={14}/> {a.title}{a.lotTitle&&<span className="lot-title"> · {a.lotTitle}</span>}</button></td>
   <td>{cell(a)}</td><td className="bids">{a.bidsCount===1?<span className="red-bids" title="Single bid">1</span>:a.bidsCount??'-'}</td>
   <td className="flags"><FlagCount types={a.flags}/></td>
   <td className="value">{a.value==null?<Unknown seed={a.id}/>:euros(a.value)}</td>
  </tr>)}</tbody>
 </table></div>
}

function Contract({a,nodeOf,openActor}:{a:Award}&Props){
 const buyers=a.buyers?.length?a.buyers:[a.buyer],winners=a.suppliers?.length?a.suppliers:[a.supplier]
 return <>
  {!a.synthetic&&<section className="external-links">
   <a className="btn-small link" href={source(a).href} target="_blank" rel="noreferrer">{source(a).label} <ExternalLink size={13}/></a>
  </section>}
  <section>
   <h5>Title</h5>
   <h2>{a.title}</h2>
   {a.lotTitle&&<p className="lot-title">Lot: {a.lotTitle}</p>}
   <div className="tags">
    <span className="tag">{a.country}</span>
    <span className="tag">{a.cpv} · {a.cpvName}</span>
    {a.synthetic&&<span className="tag sample">Sample data · fictional</span>}
    <FlagTags types={a.flags}/>
   </div>
  </section>
  <Summary items={[['Price of tender',a.value==null?<Unknown seed={a.id}/>:amount(a.value)],['Tender Year',a.year],
   ['Procedure',a.procedureType?a.procedureType.replaceAll('_',' ').toLowerCase():'-'],['Bids',a.bidsCount===1?<span className="red-bids" title="Single bid">1</span>:a.bidsCount??'-']]}/>
  {a.description&&<section><h5>Description</h5><p>{a.description}</p></section>}
  <section className="parties">
   <div><h5>Buyer(s)</h5>{buyers.map(b=><Party key={b.id} actor={b} type="buyer" nodeOf={nodeOf} openActor={openActor}/>)}</div>
   <div><h5>Winner(s)</h5>{winners.map(s=><Party key={s.id} actor={s} type="supplier" nodeOf={nodeOf} openActor={openActor}/>)}</div>
  </section>
  <p className="hint">An award records a winning bid. It does not prove payment. Verify findings with the original notice.</p>
 </>
}
