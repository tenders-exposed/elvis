import {useState} from 'react'
import {Search} from 'lucide-react'
import {money} from '../network'
import type {GraphNode,Group} from '../types'
import {Button,Modal} from '../ui'
import {useWorkspace} from './workspace'

/** Old clustering modal: pick two or more companies or governments, name the group, merge. */
export default function MergeModal({nodes,initial,close}:{nodes:GraphNode[],initial:GraphNode[],close:()=>void}){
 const {groups,setGroups}=useWorkspace()
 const start=initial.length&&new Set(initial.map(n=>n.type)).size===1?initial[0].type:'supplier'
 const [type,setType]=useState<'buyer'|'supplier'>(start)
 const [chosen,setChosen]=useState<Set<string>>(new Set(initial.filter(n=>n.type===start).map(n=>n.id)))
 const [term,setTerm]=useState(''),[name,setName]=useState('')
 const list=nodes.filter(n=>n.type===type).sort((a,b)=>b.value-a.value)
 const shown=list.filter(n=>n.name.toLowerCase().includes(term.trim().toLowerCase()))
 const picked=list.filter(n=>chosen.has(n.id))
 function toggle(id:string){const next=new Set(chosen);if(next.has(id))next.delete(id);else next.add(id);setChosen(next)}
 function merge(){
  const members=[...new Set(picked.flatMap(n=>n.members??[n.id]))]
  const label=name.trim()||picked.map(n=>n.name).join(' + ').slice(0,120)
  const next:Group[]=[...groups.filter(g=>!chosen.has(g.id)),{id:'group-'+crypto.randomUUID(),name:label,members}]
  setGroups(next);close()
 }
 return <Modal title="Merge nodes" close={close}>
  <div className="stack merge">
   <div className="segmented" role="group" aria-label="Node type">
    <button type="button" aria-pressed={type==='supplier'} onClick={()=>{setType('supplier');setChosen(new Set())}}>Companies</button>
    <button type="button" aria-pressed={type==='buyer'} onClick={()=>{setType('buyer');setChosen(new Set())}}>Government</button>
   </div>
   <label className="input-prefix"><Search size={16}/><input type="search" placeholder="Search by name" aria-label="Search nodes" value={term} onChange={e=>setTerm(e.target.value)}/></label>
   <ul className="checklist" aria-label={type==='buyer'?'Governments':'Companies'}>
    {shown.map(n=><li key={n.id}><label className="radio"><input type="checkbox" checked={chosen.has(n.id)} onChange={()=>toggle(n.id)}/>
     <span className="flex-1">{n.name}{n.members&&<small> · group of {n.members.length}</small>}</span><small>{money(n.value,true)}</small></label></li>)}
    {!shown.length&&<li className="hint">Nothing matches “{term}”.</li>}
   </ul>
   <label>Group name<input value={name} maxLength={120} placeholder={picked.length>1?picked.map(n=>n.name).join(' + ').slice(0,120):'Name of the group'} onChange={e=>setName(e.target.value)}/></label>
   <Button disabled={picked.length<2} onClick={merge}>{picked.length<2?'Select at least two':`Merge ${picked.length}`}</Button>
  </div>
 </Modal>
}
