import {Combine,Split,X} from 'lucide-react'
import type {Award,GraphEdge,GraphNode,Settings} from '../types'
import {amount,medianBids} from './boxFormat'
import {FlagLines} from './Flags'

const kind=(n:GraphNode)=>n.type==='buyer'?'Government':'Company'
const plural=(n:GraphNode)=>n.type==='buyer'?'governments':'companies'

/** The Elvis 1 box-details card: slides down at the top right, beside the network controls. */
export default function InfoBox({picked,link,nodes,names,awards,settings,onClose,onDetails,onMerge,onSplit}:{
 picked:GraphNode[],link?:GraphEdge,nodes:Map<string,GraphNode>,names:Map<string,string>,awards:Award[],settings:Settings,
 onClose:()=>void,onDetails?:()=>void,onMerge:()=>void,onSplit:(n:GraphNode)=>void}){
 const single=!link&&picked.length===1?picked[0]:undefined
 let body
 if(link){
  const a=nodes.get(link.source),b=nodes.get(link.target)
  body=<>
   <h5>Tender</h5>
   <div className="actor"><span className="figure buyer"/>{a?.name}</div>
   <div className="actor"><span className="figure supplier"/>{b?.name}</div>
   <FlagLines types={link.flags}/>
   <hr/>
   <table className="spec"><tbody>
    <tr><td className="value">{settings.edgeSize==='count'?amount(link.count):amount(link.value)}</td><td className="label">{settings.edgeSize==='count'?'Bids won':"Euro's awarded"}</td></tr>
   </tbody></table></>
 }else if(single){
  const n=single,members=new Set(n.members??[n.id])
  const competition=medianBids(awards.filter(a=>members.has(a.buyer.id)||members.has(a.supplier.id)))
  body=<>
   {n.members?<>
    <h5>Cluster of {plural(n)}</h5>
    <div className="actor"><span className={'figure '+n.type}/>{n.name}</div>
    {n.members.map(id=><div key={id} className="actor member"><span className={'figure '+n.type}/>{names.get(id)??id}</div>)}
   </>:<>
    <h5>{kind(n)}</h5>
    <div className="actor"><span className={'figure '+n.type}/>{n.name}</div>
   </>}
   <FlagLines types={n.flags}/>
   <hr/>
   <table className="spec"><tbody>
    <tr><td className="value">{settings.nodeSize==='count'?amount(n.count):amount(n.value)}</td>
     <td className="label">{settings.nodeSize==='count'?(n.type==='buyer'?'Awarded bids':'Bids won'):"Euro's awarded"}</td></tr>
    {competition!=null&&<tr><td className="value">{competition}</td><td className="label">Average competitors in contracts</td></tr>}
   </tbody></table></>
 }else{
  const types=new Set(picked.map(n=>n.type))
  body=<>
   <h5>{picked.length} selected</h5>
   {picked.map(n=><div key={n.id} className="actor"><span className={'figure '+n.type}/>{n.name}</div>)}
   <hr/>
   <p className="hint">{types.size===1?'Merge them into one cluster to add up their contracts.':'Only companies, or only governments, can be merged.'}</p></>
 }
 return <section className="info-box" aria-label="Selection" aria-live="polite">
  <button className="close" aria-label="Clear selection" onClick={onClose}><X size={16}/></button>
  {body}
  <div className="action">
   {onDetails&&(link||single)&&<button className="btn-tiny" onClick={onDetails}>Show details</button>}
   {picked.length>1&&new Set(picked.map(n=>n.type)).size===1&&<button className="btn-tiny" onClick={onMerge}><Combine size={13}/>Merge {picked.length}</button>}
   {single?.members&&<button className="btn-tiny" onClick={()=>onSplit(single)}><Split size={13}/>Split</button>}
  </div>
 </section>
}
