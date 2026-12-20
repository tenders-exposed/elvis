import {useMemo,useState} from 'react'
import {ChevronRight,Search} from 'lucide-react'
import {checkState,filterTree,toggle,toggleAll,type CpvNode} from './cpvTree'

/** Tri-state "select all" checkbox, styled like the tree's own. */
export function AllBox({label,state,onClick}:{label:string,state:'all'|'some'|'none',onClick:()=>void}){
 return <button type="button" role="checkbox" aria-checked={state==='all'?true:state==='some'?'mixed':false} className={'cpv-check toggle-all '+state} onClick={onClick}>
  <span className="box" aria-hidden/><span className="cpv-name">{label}</span>
 </button>
}

/** Searchable market tree with tri-state checkboxes, after the Elvis 1 jstree selector. */
export default function CpvPicker({tree,selected,onChange}:{tree:CpvNode[],selected:Set<string>,onChange:(s:Set<string>)=>void}){
 const [term,setTerm]=useState('')
 const [open,setOpen]=useState<Set<string>>(new Set())
 const shown=useMemo(()=>filterTree(tree,term),[tree,term])
 const searching=term.trim().length>0
 function row(n:CpvNode,depth:number){
  const state=checkState(n,selected)
  const expanded=searching||open.has(n.code)
  return <li key={n.code}>
   <div className="cpv-row" style={{paddingLeft:depth*18}}>
    {n.children.length?<button type="button" className="cpv-twist" aria-label={(expanded?'Collapse ':'Expand ')+n.name} aria-expanded={expanded}
      onClick={()=>{const next=new Set(open);if(next.has(n.code))next.delete(n.code);else next.add(n.code);setOpen(next)}}>
      <ChevronRight size={15} style={{transform:expanded?'rotate(90deg)':undefined}}/></button>:<span className="cpv-twist"/>}
    <button type="button" role="checkbox" aria-checked={state==='all'?true:state==='some'?'mixed':false} className={'cpv-check '+state}
     onClick={()=>onChange(toggle(n,selected))}>
     <span className="box" aria-hidden/><span className="cpv-name">{n.name}</span>{n.name!==n.code&&<span className="cpv-code">{n.code}</span>}<span className="cpv-count">{n.count}</span>
    </button>
   </div>
   {expanded&&n.children.length>0&&<ul>{n.children.map(c=>row(c,depth+1))}</ul>}
  </li>
 }
 return <div className="cpv-tree">
  <label className="cpv-search"><Search size={16}/><input type="search" placeholder="search for keyword of CPV code.." value={term} onChange={e=>setTerm(e.target.value)} aria-label="Search markets"/></label>
  {shown.length>0&&<AllBox label={searching?'All matching markets':'All markets'} state={checkState({code:'',name:'',count:0,own:0,children:shown},selected)}
   onClick={()=>onChange(toggleAll(shown,selected))}/>}
  {shown.length?<ul className="cpv-list">{shown.map(n=>row(n,0))}</ul>:<p className="hint">No markets match “{term}”.</p>}
 </div>
}
