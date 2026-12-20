import {useEffect,useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {Briefcase,X} from 'lucide-react'
import {findActors} from './api'
import type {ActorHit} from './types'

/** Server-side actor search: buyers and suppliers whose name contains the typed text. */
export default function ActorPicker({demo,value,onChange}:{demo:boolean,value:ActorHit[],onChange:(v:ActorHit[])=>void}){
 const [text,setText]=useState(''),[term,setTerm]=useState('')
 useEffect(()=>{const t=setTimeout(()=>setTerm(text.trim()),250);return ()=>clearTimeout(t)},[text])
 const {data,isFetching,error}=useQuery({queryKey:['actors',demo,term],queryFn:()=>findActors(term,demo),enabled:term.length>=2,staleTime:60000})
 const chosen=new Set(value.map(a=>a.id))
 const hits=(data??[]).filter(a=>!chosen.has(a.id))
 return <div className="picker">
  <label className="field-label" htmlFor="actor-search">Select actors</label>
  <div className="input-prefix"><Briefcase size={16}/><input id="actor-search" type="search" autoComplete="off" placeholder="Type at least 2 letters of a name…" value={text} onChange={e=>setText(e.target.value)}/></div>
  {term.length>=2&&<ul className="picker-results" role="listbox" aria-label="Matching actors">
   {error?<li className="hint">Search failed. Please retry.</li>:isFetching&&!data?<li className="hint">Searching…</li>:!hits.length?<li className="hint">No actors match “{term}”.</li>:
    hits.map(a=><li key={a.type+a.id}><button type="button" role="option" aria-selected={false} onClick={()=>{onChange([...value,a]);setText('');setTerm('')}}>
     <span className={'dot '+a.type}/>{a.name}<small>{a.type==='buyer'?'government':'company'} · {a.count}</small></button></li>)}
  </ul>}
  {value.length>0&&<div className="chips">{value.map(a=><button type="button" key={a.id} className="chip" aria-label={'Remove '+a.name} onClick={()=>onChange(value.filter(x=>x.id!==a.id))}><span className={'dot '+a.type}/>{a.name}<X size={12}/></button>)}</div>}
 </div>
}
