import type {Award,GraphNode,GraphEdge,Group} from './types'

export function project(awards:Award[],groups:Group[]){
 const nodes=new Map<string,GraphNode>(),edges=new Map<string,GraphEdge>()
 const membership=new Map(groups.flatMap(g=>g.members.map(id=>[id,g] as const)))
 for(const award of awards){
   const [source,target]=(['buyer','supplier'] as const).map(type=>{
    const actor=award[type], entity=membership.get(actor.id)??actor
    const node=nodes.get(entity.id)??{...entity,type,value:0,count:0}
    node.value+=award.value;node.count++
    nodes.set(node.id,node)
    return node.id
   })
   const id=JSON.stringify([source,target])
   const edge=edges.get(id)??{id,source,target,count:0,value:0,tenders:[] as string[]}
   edge.count++;edge.value+=award.value;edge.tenders.push(award.id);edges.set(id,edge)
 }
 return {nodes:[...nodes.values()],edges:[...edges.values()]}
}
export function csv(rows:Award[]){
 const quote=(v:unknown)=>'"'+String(v??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"'
 return [['Award ID','Tender ID','Title','Date','Country','CPV','Category','Buyer','Supplier','EUR','Synthetic'],...rows.map(r=>[r.id,r.tenderId,r.title,r.date,r.country,r.cpv,r.cpvName,r.buyer.name,r.supplier.name,r.value,r.synthetic])].map(r=>r.map(quote).join(',')).join('\r\n')
}
export const money=(value:number,compact=false)=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',notation:compact?'compact':'standard',maximumFractionDigits:compact?1:2,minimumFractionDigits:0}).format(value)
export function download(rows:Award[]){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\ufeff'+csv(rows)],{type:'text/csv;charset=utf-8'}))
 link.download='elvis-awards.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
