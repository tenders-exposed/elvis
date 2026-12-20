import {useEffect,useMemo,useState} from 'react'
import {useNavigate,useSearchParams} from 'react-router-dom'
import {useQuery} from '@tanstack/react-query'
import {Globe2,TriangleAlert,X} from 'lucide-react'
import ActorPicker from '../ActorPicker'
import CpvPicker,{AllBox} from '../CpvPicker'
import RangeSlider from '../RangeSlider'
import {api,stepFacets} from '../api'
import {buildCpvTree,leaves} from '../cpvTree'
import {decodeDraft,defaultSettings,encodeDraft,type Draft} from '../draft'
import type {ActorHit,Award,Filters,Measure,Project,Settings} from '../types'
import {Notice} from '../ui'
import {selectionWarning} from './selectionWarning'
import './pages.css'
import './builder.css'


/** Where the builder starts: an encoded draft, a saved project, or a fresh query. */
function useStart(){
 const [params]=useSearchParams()
 const from=params.get('from'),projectId=params.get('project')
 const project=useQuery({queryKey:['/networks/'+projectId],queryFn:()=>api<Project>('/networks/'+projectId),enabled:!!projectId,retry:false})
 const imported=useQuery({queryKey:['step-facets',{demo:false}],queryFn:()=>stepFacets({demo:false}),enabled:!from&&!projectId})
 if(from)return {draft:decodeDraft(from),projectId:null}
 if(projectId){
  if(project.data)return {draft:{filters:project.data.filters,settings:project.data.settings,name:project.data.name},projectId}
  return project.error?{error:project.error}:null
 }
 if(imported.data||imported.error)return {draft:{filters:{demo:!imported.data?.countries.length},settings:defaultSettings,name:''} as Draft,projectId:null}
 return null
}

export default function QueryBuilder(){
 const start=useStart()
 if(!start)return <p className="center" role="status">Loading…</p>
 if('error' in start)return <section className="static"><h1>Project unavailable</h1><Notice error={start.error}/></section>
 return <Wizard initial={start.draft} projectId={start.projectId}/>
}

function Wizard({initial,projectId}:{initial:Draft,projectId:string|null}){
 const navigate=useNavigate()
 const f=initial.filters
 const [demo,setDemo]=useState(f.demo)
 const [countries,setCountries]=useState<string[]>(f.countries??[])
 const [actors,setActors]=useState<ActorHit[]>([])
 const [range,setRange]=useState<[number,number]|null>(f.years?.length?[Math.min(...f.years),Math.max(...f.years)]:null)
 const [cpvs,setCpvs]=useState<Set<string>>(new Set(f.cpvs??[]))
 const [settings,setSettings]=useState<Settings>(initial.settings)
 const [name,setName]=useState(initial.name)

 // Prefilled actors arrive as ids; name them from their awards.
 const prefill=useQuery({queryKey:['actor-names',f.demo,f.actors],enabled:!!f.actors?.length,
  queryFn:()=>api<Award[]>('/search','POST',{demo:f.demo,actors:f.actors})})
 useEffect(()=>{
  if(!f.actors?.length)return
  const known=new Map<string,ActorHit>()
  for(const a of prefill.data??[])for(const type of ['buyer','supplier'] as const)
   if(f.actors.includes(a[type].id))known.set(a[type].id,{id:a[type].id,name:a[type].name,type,count:0})
  if(prefill.data||prefill.error)setActors(f.actors.map(id=>known.get(id)??{id,name:id,type:id.startsWith('buyer')?'buyer':'supplier',count:0}))
 },[prefill.data,prefill.error]) // eslint-disable-line react-hooks/exhaustive-deps

 const actorIds=actors.map(a=>a.id)
 const step1=countries.length>0||actorIds.length>0
 const base={demo,countries,actors:actorIds}
 const yearsBody=step1?{...base}:{demo}
 const reach=useQuery({queryKey:['step-facets',yearsBody],queryFn:()=>stepFacets(yearsBody),placeholderData:p=>p})
 const allYears=(reach.data?.years??[]).map(y=>y.year)
 const lo=allYears[0],hi=allYears[allYears.length-1]
 const chosen:[number,number]|null=range&&lo!==undefined?[Math.max(lo,range[0]),Math.min(hi,range[1])]:null
 const years=chosen&&(chosen[0]>lo||chosen[1]<hi)?allYears.filter(y=>y>=chosen[0]&&y<=chosen[1]):[]
 const body={...base,years,cpvs:[...cpvs]}
 const counts=useQuery({queryKey:['step-facets',body],queryFn:()=>stepFacets(body),enabled:step1,placeholderData:p=>p})
 const tree=useMemo(()=>counts.data?buildCpvTree(counts.data.cpvs,counts.data.cpvNames):[],[counts.data])

 // Drop selected markets that no longer exist for the current countries, actors and years.
 useEffect(()=>{
  if(!counts.data)return
  const present=new Set(tree.flatMap(leaves))
  const kept=[...cpvs].filter(c=>present.has(c))
  if(kept.length!==cpvs.size)setCpvs(new Set(kept))
 },[tree]) // eslint-disable-line react-hooks/exhaustive-deps

 const matches=step1?counts.data?.matches:undefined
 const selectedBids=cpvs.size?counts.data?.cpvs.filter(c=>cpvs.has(c.code)).reduce((s,c)=>s+c.count,0)??0:matches??0
 const ready=step1&&matches!==undefined&&matches>=1&&!counts.isFetching
 const status=(done:boolean,active:boolean)=>done?'done':active?'active':'pending'

 function visualise(){
  const filters:Filters={...f,demo,countries:countries.length?countries:undefined,actors:actorIds.length?actorIds:undefined,
   years:years.length?years:undefined,cpvs:cpvs.size?[...cpvs]:undefined}
  const draft=encodeDraft({filters,settings,name})
  navigate(projectId?`/network/${projectId}?edit=${encodeURIComponent(draft)}`:'/network/view?'+draft)
 }
 function switchData(next:boolean){setDemo(next);setCountries([]);setActors([]);setRange(null);setCpvs(new Set())}

 return <div className="wizard-page">
  <div className="wizard-head">
   <h1>{projectId?'Edit Visualisation':'Launch New Visualisation'}</h1>
   <p>Select criteria you would like to visualise from the <a href="https://opentender.eu">OpenTender data</a>.<br/>Bare in mind that wider criteria will result in too much data to visualise which will make the visualisation run slow.</p>
   <div className="segmented" role="group" aria-label="Dataset">
    <button type="button" aria-pressed={!demo} onClick={()=>switchData(false)}>Imported data</button>
    <button type="button" aria-pressed={demo} onClick={()=>switchData(true)}>Sample data</button>
   </div>
   {demo&&<p className="hint">Sample awards are generated for demonstration and describe no real contracts.</p>}
  </div>

  <ol className="wizard">
   <li className={'wizard-step '+status(step1,true)}>
    <div className="step-text"><h3>Select a country and/or actors*</h3>
     <p>Only procurement from these countries and/or actors* will be visualised. * actors are <span className="dot supplier"/> companies or <span className="dot buyer"/> government institutions</p></div>
    <div className="step-body two">
     <CountryPicker options={reach.data?.countries??[]} value={countries} onChange={setCountries} loading={reach.isPending}/>
     <ActorPicker demo={demo} value={actors} onChange={setActors}/>
    </div>
   </li>

   <li className={'wizard-step '+status(step1&&allYears.length>0,step1)}>
    <div className="step-text"><h3>Year range</h3><p>Only procurement in this year range will be visualised</p></div>
    <div className="step-body">
     {!step1?<p className="hint">Choose countries or actors first.</p>:reach.isFetching&&!reach.data?<p className="hint">Loading...</p>
      :!allYears.length?<p className="hint">No years range is available for your selection.</p>
      :<RangeSlider label="Award years" min={lo} max={hi} value={chosen??[lo,hi]} onChange={setRange}/>}
    </div>
   </li>

   <li className={'wizard-step '+status(step1&&cpvs.size>0,step1&&allYears.length>0)}>
    <div className="step-text"><h3>Markets / Fields</h3><p>Only selected procurement markets will be visualised. Leave empty for all markets.</p>
     <p><a href="https://simap.ted.europa.eu/cpv" target="_blank" rel="noreferrer">→ Read more about CPV codes</a></p>
     <p className="selected-count"><b>{selectedBids}</b> <small>winning bids selected</small></p>
     {selectionWarning(cpvs.size,'markets')&&<p className="hint selection-warning" role="status"><TriangleAlert size={13}/> {selectionWarning(cpvs.size,'markets')}</p>}</div>
    <div className="step-body">
     {!step1?<p className="hint">Available CPV codes will be shown here after completing steps 1 and 2.</p>
      :counts.error?<Notice error={counts.error}/>
      :!counts.data?<p className="hint">Loading...</p>
      :!tree.length?<p className="hint">No CPV codes are available for your selection.</p>
      :<CpvPicker tree={tree} selected={cpvs} onChange={setCpvs}/>}
    </div>
   </li>

   <li className={'wizard-step '+status(step1,step1)}>
    <div className="step-text"><h3>Rendering options</h3><p>Select what type of data do network entities represent.</p></div>
    <div className="step-body">
     <Choice title="Dot size" value={settings.nodeSize} onChange={nodeSize=>setSettings({...settings,nodeSize})}
      options={[['count','Number of contracts','/images/wizard4/nodecontracts.png'],['value','Money sum of all contracts','/images/wizard4/nodemoney.png']]}/>
     <Choice title="Connecting line" value={settings.edgeSize} onChange={edgeSize=>setSettings({...settings,edgeSize})}
      options={[['count','Number of contracts','/images/wizard4/edges2.png'],['value','Money flow between entities','/images/wizard4/edges.png']]}/>
    </div>
   </li>

   <li className={'wizard-step '+status(!!name.trim(),step1)}>
    <div className="step-text"><h3>Network name (optional)</h3><p>Name this network</p></div>
    <div className="step-body"><input aria-label="Network name" placeholder="Name of the network" maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></div>
   </li>
  </ol>

  <div className="wizard-finish">
   <p className="hint" aria-live="polite">{!step1?'Select at least one country or actor.':matches===undefined?'Counting awards…':matches===0?'No awards match this selection.'
    :`${matches} awards will be visualised.`}</p>
   <button type="button" className="btn-large" disabled={!ready} onClick={visualise}>Visualise!</button>
  </div>
 </div>
}

function Choice({title,value,options,onChange}:{title:string,value:Measure,options:[Measure,string,string][],onChange:(m:Measure)=>void}){
 const image=options.find(o=>o[0]===value)?.[2]
 return <fieldset className="choice"><legend><b>{title}</b> <span>represents</span></legend>
  <div className="choice-row"><div className="choice-options">{options.map(([v,label])=><label key={v} className="radio"><input type="radio" name={title} checked={value===v} onChange={()=>onChange(v)}/>{label}</label>)}</div>
   {image&&<img src={image} alt="" width={240} height={130}/>}</div>
 </fieldset>
}

function CountryPicker({options,value,onChange,loading}:{options:{code:string,name:string,count:number}[],value:string[],onChange:(v:string[])=>void,loading:boolean}){
 const [text,setText]=useState(''),[open,setOpen]=useState(false)
 const name=(code:string)=>options.find(o=>o.code===code)?.name??code
 const hits=options.filter(o=>!value.includes(o.code)&&(o.name+' '+o.code).toLowerCase().includes(text.trim().toLowerCase()))
 return <div className="picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <label className="field-label" htmlFor="country-search">Select countries</label>
  <div className="input-prefix"><Globe2 size={16}/><input id="country-search" type="search" autoComplete="off" placeholder={loading?'Loading…':options.length?'Click to select...':'No countries available'}
   value={text} onFocus={()=>setOpen(true)} onChange={e=>{setText(e.target.value);setOpen(true)}} disabled={!options.length}/></div>
  {open&&hits.length>0&&<ul className="picker-results" role="listbox" aria-label="Countries">{hits.map(o=><li key={o.code}>
   <button type="button" role="option" aria-selected={false} onClick={()=>{onChange([...value,o.code]);setText('')}}>{o.name}<small>{o.code} · {o.count}</small></button></li>)}</ul>}
  {options.length>1&&<AllBox label="All countries" state={options.every(o=>value.includes(o.code))?'all':value.length?'some':'none'}
   onClick={()=>onChange(options.every(o=>value.includes(o.code))?[]:options.map(o=>o.code))}/>}
  {value.length>0&&<div className="chips">{value.map(c=><button type="button" key={c} className="chip" aria-label={'Remove '+name(c)} onClick={()=>onChange(value.filter(x=>x!==c))}>{name(c)}<X size={12}/></button>)}</div>}
 </div>
}
