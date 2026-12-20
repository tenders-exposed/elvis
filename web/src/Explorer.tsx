import {useEffect,useMemo,useState,type FormEvent,type ReactNode} from 'react'
import {Link,useLocation,useNavigate,useParams} from 'react-router-dom'
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query'
import {create} from 'zustand'
import {Combine,Copy,FileDown,Filter,Link2,Network,Save,Share2,Split,Table2,X} from 'lucide-react'
import Graph from './Graph'
import {api,status,useSession} from './api'
import {download,money,project as aggregate} from './network'
import type {Award,Facets,Filters,GraphNode,Group,Project} from './types'
import {Button,Modal,Notice} from './ui'

/* Workspace selections live in Zustand. Explorer is keyed by route, so each page starts clean. */
type Workspace={
 selected:string[];edge:string|null;groups:Group[]
 select:(id:string|null,multi:boolean)=>void
 pickEdge:(id:string|null)=>void
 setGroups:(groups:Group[])=>void
}
const useWorkspace=create<Workspace>(set=>({
 selected:[],edge:null,groups:[],
 select:(id,multi)=>set(s=>({edge:null,selected:id===null?[]:multi?(s.selected.includes(id)?s.selected.filter(x=>x!==id):[...s.selected,id]):(s.selected.length===1&&s.selected[0]===id?[]:[id])})),
 pickEdge:id=>set({edge:id,selected:[]}),
 setGroups:groups=>set({groups,selected:[],edge:null}),
}))

const clean=(f:Filters):Filters=>({demo:f.demo,
 ...(f.countries?.length?{countries:f.countries}:{}),...(f.years?.length?{years:f.years}:{}),
 ...(f.cpvs?.length?{cpvs:f.cpvs}:{}),...(f.actors?.length?{actors:f.actors}:{}),
 ...(f.query?.trim()?{query:f.query.trim()}:{}),
 ...(f.minValue!=null&&Number.isFinite(f.minValue)?{minValue:f.minValue}:{}),
 ...(f.maxValue!=null&&Number.isFinite(f.maxValue)?{maxValue:f.maxValue}:{})})
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

/** Drop members that left the results; the API rejects groups over absent actors. */
function prune(groups:Group[],awards:Award[]){
 const present=new Set(awards.flatMap(a=>[a.buyer.id,a.supplier.id]))
 return groups.map(g=>({...g,members:g.members.filter(m=>present.has(m))})).filter(g=>g.members.length>1)
}

function explain(error:unknown,what='awards'){
 switch(status(error)){
  case 0:case 502:case 503:return 'The data service is unavailable. Check that the API and OrientDB are running, then retry.'
  case 401:return 'Sign in to open this project.'
  case 404:return 'This project or link is unavailable. It may have been deleted or its sharing revoked.'
  case 409:return 'This project changed in another tab. Reload it before saving.'
  case 422:return (error as Error).message
  default:return `Could not load ${what}. ${(error as Error)?.message??''}`
 }
}

type Mode={kind:'explore'}|{kind:'project',id:string}|{kind:'shared',token:string}

export function Explorer(){
 const {id,token}=useParams(),{pathname}=useLocation()
 const mode:Mode=token?{kind:'shared',token}:id&&pathname!=='/network/new'?{kind:'project',id}:{kind:'explore'}
 const session=useSession(),user=session.data?.user
 const cache=useQueryClient(),navigate=useNavigate()
 const {selected,edge,groups,select,pickEdge,setGroups}=useWorkspace()

 const saved=useQuery({
  queryKey:mode.kind==='project'?['/networks/'+mode.id]:['/shared/'+(mode.kind==='shared'?mode.token:'')],
  queryFn:()=>api<Project>(mode.kind==='project'?'/networks/'+mode.id:'/shared/'+(mode.kind==='shared'?mode.token:'')),
  enabled:mode.kind!=='explore'&&(mode.kind!=='project'||!!user),retry:false,
 })
 const imported=useQuery({queryKey:['facets',false],queryFn:()=>api<Facets>('/facets?demo=false'),enabled:mode.kind==='explore'})

 // Applied criteria drive the results; the draft is what the filter form is editing.
 const [applied,setApplied]=useState<Filters|null>(null)
 const [draft,setDraft]=useState<Filters|null>(null)
 const [live,setLive]=useState(mode.kind==='explore')
 useEffect(()=>setGroups([]),[]) // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(applied) return
  let start:Filters|undefined
  if(mode.kind==='explore'&&imported.data) start={demo:!imported.data.years.length}
  else if(mode.kind==='explore'&&imported.error) start={demo:true}
  else if(saved.data) {start=clean(saved.data.filters);setGroups(saved.data.groups)}
  if(start){setApplied(start);setDraft(start)}
 },[imported.data,imported.error,saved.data]) // eslint-disable-line react-hooks/exhaustive-deps

 const facets=useQuery({queryKey:['facets',applied?.demo],queryFn:()=>api<Facets>('/facets?demo='+applied!.demo),enabled:!!applied})
 const pinned=mode.kind==='project'?`/networks/${mode.id}/awards`:mode.kind==='shared'?`/shared/${mode.token}/awards`:''
 const results=useQuery({
  queryKey:live?['search',applied]:[pinned],
  queryFn:()=>live?api<Award[]>('/search','POST',applied):api<Award[]>(pinned),
  enabled:!!applied&&(live||!!saved.data),placeholderData:previous=>previous,
 })
 const awards=useMemo(()=>results.data??[],[results.data])
 const network=useMemo(()=>aggregate(awards,groups),[awards,groups])
 const nodes=useMemo(()=>new Map(network.nodes.map(n=>[n.id,n])),[network])
 const link=edge?network.edges.find(e=>e.id===edge):undefined
 const picked=selected.map(id=>nodes.get(id)).filter((n):n is GraphNode=>!!n)

 const [view,setView]=useState<'graph'|'table'>('graph')
 const [panel,setPanel]=useState(false)
 const [award,setAward]=useState<Award>()
 const [dialog,setDialog]=useState<'save'|'share'|'combine'|null>(null)
 const [failure,setFailure]=useState<unknown>(null)

 const readOnly=mode.kind==='shared'
 const dirty=mode.kind==='project'&&!!saved.data&&!!applied&&!same({f:clean(saved.data.filters),g:saved.data.groups},{f:applied,g:groups})

 function apply(next:Filters){
  const f=clean(next)
  setDraft(f);setApplied(f);setLive(true);pickEdge(null);setPanel(false)
 }

 const persist=useMutation({
  mutationFn:(body:{name?:string,public?:boolean,draft?:boolean})=>{
   const payload={name:body.name??saved.data?.name??'Untitled investigation',filters:applied!,groups:prune(groups,awards)}
   if(mode.kind!=='project') return api<Project>('/networks','POST',payload)
   return api<Project>('/networks/'+mode.id,'PATCH',{revision:saved.data!.revision,
    ...(body.name&&!body.draft?{name:body.name}:{}),...(body.public!==undefined?{public:body.public}:{}),...(body.draft?{draft:payload}:{})})
  },
  onSuccess:p=>{
   setFailure(null)
   cache.setQueryData(['/networks/'+p.id],p)
   cache.invalidateQueries({queryKey:['projects']})
   if(mode.kind!=='project'){setDialog(null);navigate('/network/'+p.id)}
   else setGroups(p.groups)
  },
  onError:setFailure,
 })

 function combine(name:string){
  const members=[...new Set(picked.flatMap(n=>n.members??[n.id]))]
  setGroups([...groups.filter(g=>!selected.includes(g.id)),{id:'group-'+crypto.randomUUID(),name,members}])
  setDialog(null)
 }
 const combinable=picked.length>1&&new Set(picked.map(n=>n.type)).size===1
 const splittable=picked.length===1&&!!picked[0].members

 // Awards behind the current focus: a connection, the selected circles, or everything.
 const focus=useMemo(()=>{
  if(link){const ids=new Set(link.tenders);return awards.filter(a=>ids.has(a.id))}
  if(!picked.length) return awards
  const ids=new Set(picked.flatMap(n=>n.members??[n.id]))
  return awards.filter(a=>ids.has(a.buyer.id)||ids.has(a.supplier.id))
 },[awards,link,picked])

 if(mode.kind==='project'&&!session.isPending&&!user) return <Blocked title="Sign in to open this project"><p>Projects are private to their owner. <Link to="/account/login">Sign in</Link> to continue.</p></Blocked>
 if(saved.error) return <Blocked title="Project unavailable"><Notice error={explain(saved.error,'the project')}/><Link to="/">Open the explorer</Link></Blocked>
 if(imported.isPending&&mode.kind==='explore'||!applied||!draft) return <p className="center" role="status">Loading explorer…</p>

 const total=awards.reduce((s,a)=>s+a.value,0)
 const emptyDataset=facets.data&&!facets.data.years.length
 return <div className="workspace">
  <aside className={'filters'+(panel?' open':'')} aria-label="Search criteria">
   <div className="row justify-between filters-head"><h2>Criteria</h2><button className="icon mobile-only" aria-label="Close criteria" onClick={()=>setPanel(false)}><X/></button></div>
   <FilterForm draft={draft} facets={facets.data} disabled={readOnly} onDraft={setDraft} onApply={apply}/>
  </aside>
  <main className="stage">
   <div className="toolbar">
    <button className="icon mobile-only" aria-label="Show criteria" onClick={()=>setPanel(true)}><Filter/></button>
    <div className="title">
     <h1>{saved.data?.name??'Explore public spending'}</h1>
     <small><span className={'badge '+(applied.demo?'sample':'real')}>{applied.demo?'Sample data · fictional':'Imported data'}</span>
      {results.isFetching?' Updating…':` ${awards.length} awards · ${money(total,true)}`}
      {readOnly&&' · Read-only shared view'}{dirty&&' · Unsaved changes'}</small>
    </div>
    <div className="row gap-2 ml-auto actions">
     <div className="segmented" role="group" aria-label="View">
      <button aria-pressed={view==='graph'} onClick={()=>setView('graph')}><Network size={15}/>Graph</button>
      <button aria-pressed={view==='table'} onClick={()=>setView('table')}><Table2 size={15}/>Table</button>
     </div>
     {combinable&&<Button variant="outline" onClick={()=>setDialog('combine')}><Combine size={15}/>Combine {picked.length}</Button>}
     {splittable&&<Button variant="outline" onClick={()=>setGroups(groups.filter(g=>g.id!==picked[0].id))}><Split size={15}/>Split</Button>}
     <Button variant="outline" disabled={!awards.length} onClick={()=>download(focus)} title="Download the awards in focus as CSV"><FileDown size={15}/>CSV</Button>
     {!readOnly&&mode.kind==='project'&&<Button variant="outline" onClick={()=>{setFailure(null);setDialog('share')}}><Share2 size={15}/>{saved.data?.share?'Shared':'Share'}</Button>}
     {!readOnly&&<Button disabled={persist.isPending||mode.kind==='project'&&!dirty} onClick={()=>{setFailure(null);mode.kind==='project'?persist.mutate({draft:true}):setDialog('save')}}><Save size={15}/>{mode.kind==='project'?(dirty?'Save':'Saved'):'Save'}</Button>}
    </div>
   </div>
   {failure!=null&&dialog===null&&<Problem error={failure} reload={()=>{cache.invalidateQueries({queryKey:['/networks/'+(mode.kind==='project'?mode.id:'')]});setApplied(null);setFailure(null)}}/>}
   <div className="canvas">
    {results.error?<div className="empty"><Notice error={explain(results.error)}/><Button variant="outline" onClick={()=>results.refetch()}>Retry</Button></div>
    :results.isPending?<p className="empty" role="status">Loading awards…</p>
    :!awards.length?<div className="empty"><h2>No awards match</h2>
      {emptyDataset&&!applied.demo?<p>No procurement data has been imported yet. Run the importer with Digiwhist files, or <button className="link" onClick={()=>apply({demo:true})}>switch to the sample data</button>.</p>
      :<p>Try removing some criteria.</p>}</div>
    :view==='graph'?<Graph nodes={network.nodes} edges={network.edges} selected={link?[link.source,link.target]:selected} onSelect={select} onEdge={pickEdge}/>
    :<AwardTable awards={focus} open={setAward}/>}
   </div>
  </main>
  <aside className="inspector" aria-label="Details">
   <Inspector awards={focus} link={link} picked={picked} nodes={nodes} open={setAward} clear={()=>select(null,false)}/>
  </aside>

  {award&&<Modal title={award.title} close={()=>setAward(undefined)}><AwardDetail award={award}/></Modal>}
  {dialog==='combine'&&<Modal title={`Combine ${picked.length} ${picked[0].type==='buyer'?'buyers':'suppliers'}`} close={()=>setDialog(null)}>
   <form className="stack" onSubmit={e=>{e.preventDefault();combine(String(new FormData(e.currentTarget).get('name')).trim())}}>
    <p>The group keeps every award and its totals. Select it later and choose Split to undo.</p>
    <label>Group name<input name="name" required maxLength={120} defaultValue={picked.map(n=>n.name).join(' + ').slice(0,120)}/></label>
    <Button>Combine</Button></form></Modal>}
  {dialog==='save'&&<Modal title="Save project" close={()=>setDialog(null)}>
   {!user?<p>Projects belong to an account. <Link to="/account/login">Sign in</Link> or <Link to="/account/new">create an account</Link>, then save again. Your criteria are not kept across sign-in.</p>
   :<form className="stack" onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();persist.mutate({name:String(new FormData(e.currentTarget).get('name')).trim()})}}>
    <p>Saves these criteria, your groups and the {awards.length} matching awards. The project stays private until you share it.</p>
    <label>Name<input name="name" required maxLength={120} autoFocus placeholder="e.g. Road works in Cluj, 2024"/></label>
    {failure!=null&&<Notice error={explain(failure,'the project')}/>}
    <Button disabled={persist.isPending}>{persist.isPending?'Saving…':'Save project'}</Button></form>}
  </Modal>}
  {dialog==='share'&&saved.data&&<Modal title="Share project" close={()=>setDialog(null)}>
   <div className="stack">
    {saved.data.share?<>
     <p>Anyone with this link can view the project read-only. Revoking it disables the link permanently.</p>
     <div className="row gap-2"><input readOnly aria-label="Share link" value={location.origin+'/shared/'+saved.data.share} onFocus={e=>e.currentTarget.select()}/>
      <Button variant="outline" onClick={()=>navigator.clipboard?.writeText(location.origin+'/shared/'+saved.data!.share)}><Copy size={15}/>Copy</Button></div>
     <Button variant="danger" disabled={persist.isPending} onClick={()=>persist.mutate({public:false})}>Revoke link</Button></>
    :<><p>Create a read-only link to this project. You can revoke it at any time.</p>
     {dirty&&<p className="hint">Save your changes first: the link shows the saved version.</p>}
     <Button disabled={persist.isPending} onClick={()=>persist.mutate({public:true})}><Link2 size={15}/>Create link</Button></>}
    {failure!=null&&<Notice error={explain(failure,'the project')}/>}
   </div></Modal>}
 </div>
}

function Blocked({title,children}:{title:string,children:ReactNode}){
 return <section className="page prose"><h1>{title}</h1>{children}</section>
}
function Problem({error,reload}:{error:unknown,reload:()=>void}){
 return <div className="problem"><Notice error={explain(error,'the project')}/>{status(error)===409&&<Button variant="outline" onClick={reload}>Reload project</Button>}</div>
}

function FilterForm({draft,facets,disabled,onDraft,onApply}:{draft:Filters,facets?:Facets,disabled:boolean,onDraft:(f:Filters)=>void,onApply:(f:Filters)=>void}){
 const set=(patch:Partial<Filters>)=>onDraft({...draft,...patch})
 const number=(v:string)=>v===''?undefined:Math.max(0,Number(v))
 return <form onSubmit={e=>{e.preventDefault();onApply(draft)}}><fieldset disabled={disabled} className="stack">
  <div className="segmented wide" role="group" aria-label="Dataset">
   <button type="button" aria-pressed={!draft.demo} onClick={()=>onApply({demo:false})}>Imported</button>
   <button type="button" aria-pressed={draft.demo} onClick={()=>onApply({demo:true})}>Sample</button>
  </div>
  {draft.demo&&<p className="hint">Sample awards are generated for demonstration and describe no real contracts.</p>}
  <label>Keywords<input type="search" value={draft.query??''} maxLength={300} placeholder="Title, buyer, supplier, CPV…" onChange={e=>set({query:e.target.value})}/></label>
  <Picker label="Countries" values={draft.countries??[]} options={facets?.countries.map(c=>({value:c.code,label:c.name}))} onChange={countries=>set({countries})}/>
  <Picker label="Categories (CPV)" values={draft.cpvs??[]} options={facets?.cpvs.map(c=>({value:c.code,label:`${c.code} ${c.name}`}))} onChange={cpvs=>set({cpvs})}/>
  <Picker label="Buyers or suppliers" values={draft.actors??[]} options={facets?.actors.map(a=>({value:a.id,label:`${a.name} (${a.type})`}))} onChange={actors=>set({actors})}/>
  <div><span className="label">Award years</span><div className="chips">
   {facets?.years.map(y=><button type="button" key={y} aria-pressed={!!draft.years?.includes(y)} onClick={()=>set({years:draft.years?.includes(y)?draft.years.filter(x=>x!==y):[...(draft.years??[]),y]})}>{y}</button>)}
   {facets&&!facets.years.length&&<small className="hint">No years available.</small>}
  </div></div>
  <div className="row gap-2">
   <label>Min EUR<input type="number" min={0} step="any" inputMode="decimal" value={draft.minValue??''} onChange={e=>set({minValue:number(e.target.value)})}/></label>
   <label>Max EUR<input type="number" min={0} step="any" inputMode="decimal" value={draft.maxValue??''} onChange={e=>set({maxValue:number(e.target.value)})}/></label>
  </div>
  {draft.minValue!=null&&draft.maxValue!=null&&draft.minValue>draft.maxValue&&<p className="notice" role="alert">Minimum value exceeds maximum.</p>}
  <div className="row gap-2"><Button className="flex-1">Show results</Button><Button type="button" variant="ghost" onClick={()=>onApply({demo:draft.demo})}>Reset</Button></div>
 </fieldset></form>
}

function Picker({label,values,options=[],onChange}:{label:string,values:string[],options?:{value:string,label:string}[],onChange:(v:string[])=>void}){
 const [text,setText]=useState('')
 const name=(v:string)=>options.find(o=>o.value===v)?.label??v
 const id='pick-'+label.replace(/\W/g,'')
 function add(raw:string){
  const hit=options.find(o=>o.label===raw||o.value===raw)
  if(hit&&!values.includes(hit.value)){onChange([...values,hit.value]);setText('')}
  else setText(raw)
 }
 return <div><label htmlFor={id} className="label">{label}</label>
  <input id={id} list={id+'-list'} value={text} placeholder={options.length?`Type to add (${options.length})`:'None available'} disabled={!options.length&&!values.length} onChange={e=>add(e.target.value)}/>
  <datalist id={id+'-list'}>{options.filter(o=>!values.includes(o.value)).map(o=><option key={o.value} value={o.label}/>)}</datalist>
  {!!values.length&&<div className="chips">{values.map(v=><button type="button" key={v} className="chip" aria-label={'Remove '+name(v)} onClick={()=>onChange(values.filter(x=>x!==v))}>{name(v)}<X size={12}/></button>)}</div>}
 </div>
}

function Inspector({awards,link,picked,nodes,open,clear}:{awards:Award[],link?:{source:string,target:string,value:number,count:number},picked:GraphNode[],nodes:Map<string,GraphNode>,open:(a:Award)=>void,clear:()=>void}){
 const names=new Map(awards.flatMap(a=>[[a.buyer.id,a.buyer.name],[a.supplier.id,a.supplier.name]]))
 const total=awards.reduce((s,a)=>s+a.value,0)
 const top=(role:'buyer'|'supplier')=>[...nodes.values()].filter(n=>n.type===role).sort((a,b)=>b.value-a.value).slice(0,5)
 let heading:ReactNode
 if(link) heading=<><small className="kicker">Connection</small><h2>{nodes.get(link.source)?.name} → {nodes.get(link.target)?.name}</h2></>
 else if(picked.length===1) heading=<><small className={'kicker '+picked[0].type}>{picked[0].members?`Group of ${picked[0].members.length} ${picked[0].type}s`:picked[0].type}</small><h2>{picked[0].name}</h2></>
 else if(picked.length) heading=<><small className="kicker">{picked.length} selected</small><h2>{picked.map(n=>n.name).join(', ')}</h2></>
 else heading=<><small className="kicker">Overview</small><h2>All results</h2></>
 return <div className="stack">
  <div className="row justify-between items-start"><div>{heading}</div>{(link||picked.length>0)&&<button className="icon" aria-label="Clear selection" onClick={clear}><X/></button>}</div>
  <dl className="stats"><div><dt>Awards</dt><dd>{awards.length}</dd></div><div><dt>Total</dt><dd>{money(total,true)}</dd></div></dl>
  {picked.length===1&&picked[0].members&&<p className="hint">Members: {picked[0].members.map(id=>names.get(id)??id).join(', ')}</p>}
  {!link&&!picked.length&&nodes.size>0&&<>
   {(['supplier','buyer'] as const).map(role=><section key={role}><h3>Largest {role}s</h3><ol className="ranking">{top(role).map(n=><li key={n.id}><span className={'dot '+role}/>{n.name}<b>{money(n.value,true)}</b></li>)}</ol></section>)}
   <p className="hint">Select a circle or connection for its awards. Shift-click two of the same kind to combine them.</p></>}
  {(link||picked.length>0)&&<section><h3>Awards</h3><ul className="awards">{awards.slice(0,100).map(a=><li key={a.id}><button onClick={()=>open(a)}><span>{a.title}</span><small>{a.date} · {a.buyer.name} → {a.supplier.name}</small><b>{money(a.value)}</b></button></li>)}</ul>
   {awards.length>100&&<p className="hint">Showing 100 of {awards.length}. Use the table view or CSV export for all.</p>}</section>}
 </div>
}

function AwardTable({awards,open}:{awards:Award[],open:(a:Award)=>void}){
 const [sort,setSort]=useState<'date'|'value'>('value')
 const [limit,setLimit]=useState(200)
 const rows=useMemo(()=>[...awards].sort((a,b)=>sort==='value'?b.value-a.value:b.date.localeCompare(a.date)),[awards,sort])
 return <div className="table-wrap"><table>
  <caption className="sr-only">Awards in focus</caption>
  <thead><tr><th aria-sort={sort==='date'?'descending':'none'}><button onClick={()=>setSort('date')}>Date</button></th><th>Title</th><th>Buyer</th><th>Supplier</th><th className="num" aria-sort={sort==='value'?'descending':'none'}><button onClick={()=>setSort('value')}>EUR</button></th></tr></thead>
  <tbody>{rows.slice(0,limit).map(a=><tr key={a.id}><td>{a.date}</td><td><button className="link" onClick={()=>open(a)}>{a.title}</button></td><td>{a.buyer.name}</td><td>{a.supplier.name}</td><td className="num">{money(a.value)}</td></tr>)}</tbody>
 </table>{rows.length>limit&&<Button variant="ghost" onClick={()=>setLimit(limit+200)}>Show more ({rows.length-limit} remaining)</Button>}</div>
}

function AwardDetail({award:a}:{award:Award}){
 const rows:[string,ReactNode][]=[['Amount',money(a.value)],['Award date',a.date],['Buyer',a.buyer.name],['Supplier',a.supplier.name],['Country',a.countryName],['Category',`${a.cpv} · ${a.cpvName}`],['Tender ID',a.tenderId]]
 return <div className="stack">
  {a.synthetic&&<p className="badge sample">Sample data · fictional</p>}
  {a.description&&<p>{a.description}</p>}
  <dl className="detail">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  <p className="hint">An award records a winning bid. It does not prove payment. Verify findings with the original notice.</p>
 </div>
}
