import {Combine,Split,X} from 'lucide-react'
import {money} from '../network'
import type {GraphEdge,GraphNode,Settings} from '../types'
import {Button} from '../ui'

const kind=(n:GraphNode)=>n.type==='buyer'?'Government':'Company'

/** Floating box for the selected circle(s) or line, after the Elvis 1 box-details. */
export default function InfoBox({picked,link,nodes,names,settings,onClose,onDetails,onMerge,onSplit}:{
 picked:GraphNode[],link?:GraphEdge,nodes:Map<string,GraphNode>,names:Map<string,string>,settings:Settings,
 onClose:()=>void,onDetails?:()=>void,onMerge:()=>void,onSplit:(n:GraphNode)=>void}){
 let body
 if(link){
  const a=nodes.get(link.source),b=nodes.get(link.target)
  body=<>
   <small className="kicker">Connection</small>
   <h3><span className="dot buyer"/>{a?.name} <span className="arrow">→</span> <span className="dot supplier"/>{b?.name}</h3>
   <dl className="info-stats">
    <div><dt>{settings.edgeSize==='count'?'Line: number of contracts':'Line: money flow'}</dt><dd>{settings.edgeSize==='count'?link.count:money(link.value,true)}</dd></div>
    <div><dt>Contracts</dt><dd>{link.count}</dd></div><div><dt>Total</dt><dd>{money(link.value,true)}</dd></div>
   </dl></>
 }else if(picked.length===1){
  const n=picked[0]
  body=<>
   <small className={'kicker '+n.type}>{n.members?`Group of ${n.members.length} · ${kind(n)}`:kind(n)}</small>
   <h3><span className={'dot '+n.type}/>{n.name}</h3>
   <dl className="info-stats">
    <div><dt>{settings.nodeSize==='count'?'Dot: number of contracts':'Dot: money sum'}</dt><dd>{settings.nodeSize==='count'?n.count:money(n.value,true)}</dd></div>
    <div><dt>Contracts</dt><dd>{n.count}</dd></div><div><dt>Total</dt><dd>{money(n.value,true)}</dd></div>
   </dl>
   {n.members&&<p className="members">{n.members.map(id=>names.get(id)??id).join(' · ')}</p>}</>
 }else{
  const types=new Set(picked.map(n=>n.type))
  body=<>
   <small className="kicker">{picked.length} selected</small>
   <h3>{picked.map(n=>n.name).join(', ')}</h3>
   <p className="hint">{types.size===1?'Merge them into one group to add up their contracts.':'Only companies, or only governments, can be merged.'}</p></>
 }
 const single=!link&&picked.length===1?picked[0]:undefined
 return <section className="info-box" aria-label="Selection" aria-live="polite">
  <button className="icon close" aria-label="Clear selection" onClick={onClose}><X size={18}/></button>
  {body}
  <div className="row gap-2 wrap">
   {onDetails&&(link||single)&&<Button onClick={onDetails}>Show details</Button>}
   {picked.length>1&&new Set(picked.map(n=>n.type)).size===1&&<Button onClick={onMerge}><Combine size={15}/>Merge {picked.length}</Button>}
   {single?.members&&<Button variant="outline" onClick={()=>onSplit(single)}><Split size={15}/>Split</Button>}
  </div>
 </section>
}
