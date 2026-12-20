import {flagNames} from './flags'
import type {Award,GraphNode,GraphEdge,Group} from './types'

export function project(awards:Award[],groups:Group[]){
 const nodes=new Map<string,GraphNode>(),edges=new Map<string,GraphEdge>()
 const membership=new Map(groups.flatMap(g=>g.members.map(id=>[id,g] as const)))
 for(const award of awards){
   const [source,target]=(['buyer','supplier'] as const).map(type=>{
    const actor=award[type], entity=membership.get(actor.id)??actor
    const node:Tally<GraphNode>=nodes.get(entity.id) as Tally<GraphNode>??{...entity,type,value:0,count:0,unknown:0,flags:[]}
    tally(node,award)
    nodes.set(node.id,node)
    return node.id
   })
   const id=JSON.stringify([source,target])
   const edge:Tally<GraphEdge>=edges.get(id) as Tally<GraphEdge>??{id,source,target,count:0,value:0,unknown:0,flags:[],tenders:[] as string[]}
   tally(edge,award);edge.tenders.push(award.id);edges.set(id,edge)
 }
 return {nodes:[...nodes.values()],edges:[...edges.values()]}
}
type Tally<T>=T&{unknown:number,flags:string[]}
function tally(item:Tally<{value:number,count:number}>,award:Award){
 item.count++
 if(award.value==null)item.unknown++;else item.value+=award.value
 for(const flag of award.flags??[])if(!item.flags.includes(flag))item.flags.push(flag)
}
/** Hides actors under a minimum (contracts, or money when dots are sized by money), their
 *  connections, and actors that are left without any. `hidden` counts the actors hidden. */
export function threshold(network:ReturnType<typeof project>,min:number,measure:'count'|'value'){
 if(!(min>0))return {...network,hidden:0}
 const big=new Set(network.nodes.filter(n=>(measure==='count'?n.count:n.value)>=min).map(n=>n.id))
 const edges=network.edges.filter(e=>big.has(e.source)&&big.has(e.target))
 const linked=new Set(edges.flatMap(e=>[e.source,e.target]))
 const nodes=network.nodes.filter(n=>linked.has(n.id))
 return {...network,nodes,edges,hidden:network.nodes.length-nodes.length}
}

export function csv(rows:Award[]){
 const quote=(v:unknown)=>'"'+String(v??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"'
 return [['Award ID','Tender ID','Title','Date','Country','CPV','Category','Buyer','Supplier','EUR','Red flags','Synthetic'],...rows.map(r=>[r.id,r.tenderId,r.title,r.date,r.country,r.cpv,r.cpvName,r.buyer.name,r.supplier.name,r.value,flagNames([r]).join('; '),r.synthetic])].map(r=>r.map(quote).join(',')).join('\r\n')
}
export const money=(value:number,compact=false)=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',notation:compact?'compact':'standard',maximumFractionDigits:compact?1:2,minimumFractionDigits:0}).format(value)
export function download(rows:Award[]){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\ufeff'+csv(rows)],{type:'text/csv;charset=utf-8'}))
 link.download='elvis-awards.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
