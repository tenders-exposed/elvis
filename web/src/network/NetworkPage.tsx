import {useMemo,useRef,useState,type FormEvent} from 'react'
import {Link,useLocation,useParams} from 'react-router-dom'
import {Copy,Link2,Pencil,Save} from 'lucide-react'
import Graph,{type GraphHandle} from '../Graph'
import {decodeDraft,encodeDraft} from '../draft'
import {money,project as aggregate} from '../network'
import type {GraphNode} from '../types'
import {Button,Modal,Notice} from '../ui'
import {status} from '../api'
import Controls,{type Control} from './Controls'
import InfoBox from './InfoBox'
import Tour,{useTour} from './Tour'
import {explain,useNetworkData,type Mode} from './useNetworkData'
import {useWorkspace} from './workspace'
import './network.css'

type Dialog='save'|'link'|'merge'|'export'|null

/** Route wrapper: /network/view?<draft>, /network/:id[?edit=<draft>], /shared/:token. */
export default function NetworkPage(){
 const {id,token}=useParams(),{search}=useLocation()
 const mode=useMemo<Mode>(()=>{
  if(token)return {kind:'shared',token}
  if(id&&id!=='view'){const edit=new URLSearchParams(search).get('edit');return {kind:'project',id,edit:edit?decodeDraft(edit):undefined}}
  return {kind:'draft',draft:decodeDraft(search)}
 },[id,token,search])
 return <Network mode={mode}/>
}

function Network({mode}:{mode:Mode}){
 const data=useNetworkData(mode)
 const {awards,filters,settings,name,project,readOnly,dirty}=data
 const {selected,edge,groups,select,pickEdge,setGroups}=useWorkspace()
 const graph=useRef<GraphHandle>(null)
 const tour=useTour()
 const [dialog,setDialog]=useState<Dialog>(null)

 const network=useMemo(()=>aggregate(awards,groups),[awards,groups])
 const nodes=useMemo(()=>new Map(network.nodes.map(n=>[n.id,n])),[network])
 const names=useMemo(()=>new Map(awards.flatMap(a=>[[a.buyer.id,a.buyer.name],[a.supplier.id,a.supplier.name]])),[awards])
 const link=edge?network.edges.find(e=>e.id===edge):undefined
 const picked=selected.map(id=>nodes.get(id)).filter((n):n is GraphNode=>!!n)
 const total=awards.reduce((s,a)=>s+a.value,0)
 const editQuery=mode.kind==='project'?'/network/new?project='+mode.id
  :filters?'/network/new?from='+encodeURIComponent(encodeDraft({filters,settings,name})):'/network/new'

 function act(c:Control){
  if(c==='fit')graph.current?.fit()
  else if(c==='zoom-in')graph.current?.zoom(1.25)
  else if(c==='zoom-out')graph.current?.zoom(.8)
  else if(c==='tour')tour.show()
  else setDialog(c)
 }
 function merge(groupName:string){
  const members=[...new Set(picked.flatMap(n=>n.members??[n.id]))]
  setGroups([...groups.filter(g=>!selected.includes(g.id)),{id:'group-'+crypto.randomUUID(),name:groupName,members}])
  setDialog(null)
 }

 if(data.status==='error'&&!awards.length)return <section className="static"><h1>{data.signedOut?'Sign in to open this project':'Network unavailable'}</h1>
  <Notice error={data.error}/>
  <p>{data.signedOut?<>Projects are private to their owner. <Link to="/account/login">Sign in</Link> to continue.</>:<Link to="/network/new">Create a network</Link>}</p></section>

 return <div className="network-page">
  <div className="net-canvas">
   {data.status==='loading'?<p className="empty" role="status">Please wait, the network is being loaded...</p>
   :!awards.length?<div className="empty"><h2>No awards match</h2><p>Try wider criteria.</p>{!readOnly&&<Link className="btn-large" to={editQuery}>Edit query</Link>}</div>
   :<Graph ref={graph} controls={false} settings={settings} nodes={network.nodes} edges={network.edges}
     selected={link?[link.source,link.target]:selected} onSelect={select} onEdge={pickEdge}/>}
  </div>

  <div className="net-title">
   <h1>{name||(data.status==='loading'?'\u00a0':'Untitled network')}</h1>
   {data.status==='loading'||!filters?<small role="status">Loading…</small>
   :<small><span className={'badge '+(filters.demo?'sample':'real')}>{filters.demo?'Sample data · fictional':'Imported data'}</span>
    {data.fetching?' Updating…':` ${awards.length} awards · ${money(total,true)}`}{readOnly&&' · Read-only'}{dirty&&' · Unsaved changes'}</small>}
   {!readOnly&&<div className="row gap-2 mt-2">
    <Link className="btn-small" to={editQuery}><Pencil size={14}/>Edit query</Link>
    {mode.kind==='project'?<Button className="h-8" disabled={!dirty||data.saving} onClick={()=>data.save().catch(()=>{})}><Save size={14}/>{data.saving?'Saving…':dirty?'Save changes':'Saved'}</Button>
     :<Button className="h-8" onClick={()=>{data.resetSaveError();setDialog('save')}}><Save size={14}/>Save project</Button>}
   </div>}
   {data.saveError&&dialog===null&&<div className="row gap-2 mt-2 wrap"><Notice error={explain(data.saveError,'the project')}/>
    {status(data.saveError)===409&&<Button variant="outline" className="h-8" onClick={data.reload}>Reload project</Button>}</div>}
  </div>

  {awards.length>0&&<Controls onAction={act}/>}
  {(link||picked.length>0)&&<InfoBox picked={picked} link={link} nodes={nodes} names={names} settings={settings}
   onClose={()=>select(null,false)} onMerge={()=>setDialog('merge')} onSplit={n=>setGroups(groups.filter(g=>g.id!==n.id))}/>}

  {tour.open&&awards.length>0&&<Tour close={tour.close}/>}
  {dialog==='save'&&<SaveDialog data={data} close={()=>setDialog(null)}/>}
  {dialog==='link'&&<LinkDialog data={data} close={()=>setDialog(null)}/>}
  {dialog==='export'&&<ExportDialog graph={graph.current} close={()=>setDialog(null)}/>}
  {dialog==='merge'&&<Modal title="Merge nodes" close={()=>setDialog(null)}>
   {picked.length>1&&new Set(picked.map(n=>n.type)).size===1?<form className="stack" onSubmit={e=>{e.preventDefault();merge(String(new FormData(e.currentTarget).get('name')).trim())}}>
    <p>The group keeps every contract and adds up the totals. Select it later and choose Split to undo.</p>
    <label>Group name<input name="name" required maxLength={120} defaultValue={picked.map(n=>n.name).join(' + ').slice(0,120)}/></label>
    <Button>Merge</Button></form>
   :<p>Shift-click two or more companies, or two or more governments, on the network, then merge them here.</p>}
  </Modal>}
 </div>
}

type Data=ReturnType<typeof useNetworkData>

function SaveDialog({data,close}:{data:Data,close:()=>void}){
 return <Modal title="Save project" close={close}>
  {!data.user?<p>Projects belong to an account. <Link to="/account/login">Sign in</Link> or <Link to="/account/new">create an account</Link>, then save again. Your network address keeps the criteria, so you can come back to it.</p>
  :<form className="stack" onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();data.save(String(new FormData(e.currentTarget).get('name')).trim()).then(close,()=>{})}}>
   <p>Saves these criteria, your merged nodes and the {data.awards.length} matching awards. The project stays private until you share it.</p>
   <label>Name<input name="name" required maxLength={120} autoFocus defaultValue={data.name} placeholder="e.g. Road works in Cluj, 2024"/></label>
   {data.saveError&&<Notice error={explain(data.saveError,'the project')}/>}
   <Button disabled={data.saving}>{data.saving?'Saving…':'Save project'}</Button></form>}
 </Modal>
}

function Copyable({value,label}:{value:string,label:string}){
 const [copied,setCopied]=useState(false)
 return <div className="row gap-2"><input readOnly aria-label={label} value={value} onFocus={e=>e.currentTarget.select()}/>
  <Button variant="outline" onClick={()=>navigator.clipboard?.writeText(value).then(()=>setCopied(true),()=>{})}><Copy size={15}/>{copied?'Copied':'Copy'}</Button></div>
}

function LinkDialog({data,close}:{data:Data,close:()=>void}){
 const p=data.project
 if(!p)return <Modal title="Get link" close={close}><div className="stack">
  <p>{data.readOnly?'This read-only link shows the shared network.':'This link opens the network with the same criteria and rendering options. Merged nodes are kept only when you save a project.'}</p>
  <Copyable value={location.href} label="Network link"/></div></Modal>
 const url=location.origin+'/shared/'+p.share
 return <Modal title="Share project" close={close}><div className="stack">
  {p.share?<>
   <p>Anyone with this link can view the project read-only. Revoking it disables the link permanently.</p>
   <Copyable value={url} label="Share link"/>
   <Button variant="danger" disabled={data.saving} onClick={()=>data.update({public:false}).catch(()=>{})}>Revoke link</Button></>
  :<><p>Create a read-only link to this project. You can revoke it at any time.</p>
   {data.dirty&&<p className="hint">Save your changes first: the link shows the saved version.</p>}
   <Button disabled={data.saving} onClick={()=>data.update({public:true}).catch(()=>{})}><Link2 size={15}/>Create link</Button></>}
  {data.saveError&&<Notice error={explain(data.saveError,'the project')}/>}
 </div></Modal>
}

function ExportDialog({graph,close}:{graph:GraphHandle|null,close:()=>void}){
 const size=graph?.size()??{width:1200,height:800}
 const clamp=(v:number)=>Math.min(8000,Math.max(100,Math.round(v)||100))
 return <Modal title="Export image" close={close}>
  <form className="stack" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);graph?.exportPng(clamp(Number(f.get('width'))),clamp(Number(f.get('height'))));close()}}>
   <p>Saves the whole network, fitted to the image, as PNG.</p>
   <div className="row gap-3">
    <label>Width<input name="width" type="number" min={100} max={8000} required defaultValue={clamp(size.width)}/></label>
    <label>Height<input name="height" type="number" min={100} max={8000} required defaultValue={clamp(size.height)}/></label>
   </div>
   <Button disabled={!graph}>Save image</Button>
  </form>
 </Modal>
}
