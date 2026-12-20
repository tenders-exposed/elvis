import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react'
import {Link,useLocation,useParams,useSearchParams} from 'react-router-dom'
import {CircleArrowRight,Copy,Link2,Pencil,Save} from 'lucide-react'
import Graph,{type GraphHandle} from '../Graph'
import {decodeDraft,draftSearch,encodeDraft} from '../draft'
import {money,project as aggregate,threshold} from '../network'
import type {GraphNode,Measure} from '../types'
import {Button,Modal,Notice} from '../ui'
import {status} from '../api'
import Controls,{type Control} from './Controls'
import Details,{type Target} from './Details'
import MergeModal from './MergeModal'
import DebugPanel from './DebugPanel'
import Sidebar,{type Tab} from './Sidebar'
import InfoBox from './InfoBox'
import Tour,{useTour} from './Tour'
import {explain,useNetworkData,type Mode} from './useNetworkData'
import {useWorkspace} from './workspace'
import './network.css'

type Dialog='save'|'link'|'merge'|'export'|'threshold'|null

/** Route wrapper: /network/view?<draft>, /network/:id[?edit=<draft>], /shared/:token. */
export default function NetworkPage(){
 const {id,token}=useParams(),{search}=useLocation()
 // Keyed on the draft alone: opening a tab or a detail must not rebuild the network (and reset zoom).
 const draft=draftSearch(search),edit=new URLSearchParams(search).get('edit')
 const mode=useMemo<Mode>(()=>{
  if(token)return {kind:'shared',token}
  if(id&&id!=='view')return {kind:'project',id,edit:edit?decodeDraft(edit):undefined}
  return {kind:'draft',draft:decodeDraft(draft)}
 },[id,token,draft,edit])
 return <Network mode={mode}/>
}

function Network({mode}:{mode:Mode}){
 const data=useNetworkData(mode)
 const {awards,filters,settings,name,readOnly,dirty}=data
 const {selected,edge,groups,select,focus,pickEdge,setGroups}=useWorkspace()
 const graph=useRef<GraphHandle>(null)
 const tour=useTour()
 const [dialog,setDialog]=useState<Dialog>(null)
 const [debug,setDebug]=useState(false)
 const [params,setParams]=useSearchParams()

 const network=useMemo(()=>aggregate(awards,groups),[awards,groups])
 // The threshold (?threshold=) hides small actors from the canvas and the sidebar lists only.
 const minimum=Math.max(0,Number(params.get('threshold'))||0)
 const shown=useMemo(()=>threshold(network,minimum,settings.nodeSize),[network,minimum,settings.nodeSize])
 const nodes=useMemo(()=>new Map(network.nodes.map(n=>[n.id,n])),[network])
 const edges=useMemo(()=>new Map(network.edges.map(e=>[e.id,e])),[network])
 const names=useMemo(()=>new Map(awards.flatMap(a=>[[a.buyer.id,a.buyer.name],[a.supplier.id,a.supplier.name]])),[awards])
 // Which canvas node shows an actor: itself, or the cluster it was merged into.
 const nodeOf=useMemo(()=>{const m=new Map<string,string>();for(const n of network.nodes)for(const id of n.members??[n.id])m.set(id,n.id);return (id:string)=>m.get(id)},[network])
 const link=edge?edges.get(edge):undefined
 const picked=selected.map(id=>nodes.get(id)).filter((n):n is GraphNode=>!!n)
 const total=awards.reduce((s,a)=>s+(a.value??0),0)
 const editQuery=mode.kind==='project'?'/network/new?project='+mode.id
  :filters?'/network/new?from='+encodeURIComponent(encodeDraft({filters,settings,name})):'/network/new'

 // Linkable state: ?sidebar=0&tab=&actor=&edge=&contract= next to the draft's own parameters.
 // As in Elvis 1 the sidebar starts open, except on phones where it would cover the graph.
 const tab=(['companies','government','tenders'].includes(params.get('tab')??'')?params.get('tab'):'companies') as Tab
 const actor=params.get('actor'),edgeParam=params.get('edge'),contract=params.get('contract')
 const target:Target|undefined=actor?{kind:'actor',id:actor}:edgeParam?{kind:'edge',id:edgeParam}:undefined
 const wide=useMemo(()=>typeof matchMedia!=='function'||matchMedia('(min-width: 761px)').matches,[])
 const sidebar=params.has('sidebar')?params.get('sidebar')!=='0':wide
 function setUrl(patch:Record<string,string|null>){
  setParams(prev=>{const next=new URLSearchParams(prev);for(const [k,v] of Object.entries(patch))v===null?next.delete(k):next.set(k,v);return next},{replace:true})
 }
 function openRow(kind:'actor'|'edge',id:string){
  if(kind==='actor'){focus(id);setUrl({actor:id,edge:null,contract:null})}else{pickEdge(id);setUrl({edge:id,actor:null,contract:null})}
 }
 // The crosshair on a sidebar row: select it and bring it into view beside the open panels.
 function zoomTo(kind:'actor'|'edge',id:string){
  const e=edges.get(id),ids=kind==='actor'?[id]:e?[e.source,e.target]:[]
  if(kind==='actor')focus(id);else pickEdge(id)
  graph.current?.focus(ids,panels())
 }
 // A linked actor or connection is selected on the canvas once the network is there.
 const linked=useRef(false)
 useEffect(()=>{
  if(linked.current||!network.nodes.length)return
  linked.current=true
  if(actor&&nodes.has(actor))focus(actor);else if(edgeParam&&edges.has(edgeParam))pickEdge(edgeParam)
 },[network]) // eslint-disable-line react-hooks/exhaustive-deps

 // Awards in focus for CSV: the open detail, else the canvas selection, else all.
 const focusAwards=useMemo(()=>{
  const e=target?.kind==='edge'?edges.get(target.id):link
  if(e){const ids=new Set(e.tenders);return awards.filter(a=>ids.has(a.id))}
  const ids=new Set((target?.kind==='actor'?[nodes.get(target.id)].filter(Boolean) as GraphNode[]:picked).flatMap(n=>n.members??[n.id]))
  return ids.size?awards.filter(a=>ids.has(a.buyer.id)||ids.has(a.supplier.id)):awards
 },[awards,target,link,picked,nodes,edges])

 function act(c:Control){
  if(c==='physics')graph.current?.physics()
  else if(c==='redraw')graph.current?.redraw()
  else if(c==='debug')setDebug(d=>!d)
  else if(c==='fit')graph.current?.fit()
  else if(c==='zoom-in')graph.current?.zoom(1.25)
  else if(c==='zoom-out')graph.current?.zoom(.8)
  else if(c==='tour')tour.show()
  else setDialog(c)
 }

 if(data.status==='error'&&!awards.length)return <section className="static"><h1>{data.signedOut?'Sign in to open this project':'Network unavailable'}</h1>
  <Notice error={data.error}/>
  <p>{data.signedOut?<>Projects are private to their owner. <Link to="/account/login">Sign in</Link> to continue.</>:<Link to="/network/new">Create a network</Link>}</p></section>

 const title=<>
  <h1>{name||(data.status==='loading'?' ':'Untitled network')}</h1>
  {data.status==='loading'||!filters?<small role="status">Loading…</small>
  :<small><span className={'badge '+(filters.demo?'sample':'real')}>{filters.demo?'Sample data · fictional':'Imported data'}</span>
   {data.fetching?' Updating…':` ${awards.length} awards · ${money(total,true)}`}{shown.hidden>0&&` · ${shown.hidden} small actors hidden`}{readOnly&&' · Read-only'}{dirty&&' · Unsaved changes'}</small>}
  {!readOnly&&<div className="row gap-2 mt-2 wrap">
   {mode.kind!=='project'&&<Link className="btn-small" to={editQuery}><Pencil size={14}/>Edit query</Link>}
   {mode.kind==='project'?<Button className="h-8" disabled={!dirty||data.saving} onClick={()=>data.save().catch(()=>{})}><Save size={14}/>{data.saving?'Saving…':dirty?'Save changes':'Saved'}</Button>
    :<Button className="h-8" onClick={()=>{data.resetSaveError();setDialog('save')}}><Save size={14}/>Save project</Button>}
  </div>}
  {data.saveError&&dialog===null&&<div className="row gap-2 mt-2 wrap"><Notice error={explain(data.saveError,'the project')}/>
   {status(data.saveError)===409&&<Button variant="outline" className="h-8" onClick={data.reload}>Reload project</Button>}</div>}
 </>
 const details=!!(target||contract)

 return <div className={'network-page'+(sidebar?' with-sidebar':'')+(details?' with-details':'')}>
  <div className="net-canvas">
   {data.status==='loading'?<p className="empty" role="status">Please wait, the network is being loaded...</p>
   :!awards.length?<div className="empty"><h2>No awards match</h2><p>Try wider criteria.</p>{!readOnly&&<Link className="btn-large" to={editQuery}>Edit query</Link>}</div>
   :<Graph ref={graph} settings={settings} nodes={shown.nodes} edges={shown.edges} inset={panels}
     selected={link?[]:selected} edge={link?.id} onSelect={select} onEdge={pickEdge}/>}
  </div>

  {sidebar?<Sidebar head={<div className="sidebar-title">{title}</div>} data={data} tab={tab} setTab={t=>setUrl({tab:t})}
    nodes={shown.nodes} edges={shown.edges} settings={settings} focusAwards={focusAwards} active={actor??edgeParam??undefined}
    open={openRow} focus={zoomTo} close={()=>setUrl({sidebar:'0',actor:null,edge:null,contract:null})}/>
  :<><div className="net-title">{title}</div>
   {awards.length>0&&<button id="sidebar-toggle" aria-label="Open sidebar" title="Companies, governments and tenders" onClick={()=>setUrl({sidebar:'1'})}><CircleArrowRight size={16}/></button>}</>}

  {details&&<Details target={target} contract={contract??undefined} awards={awards} nodes={nodes} edges={edges} nodeOf={nodeOf}
   openActor={id=>openRow('actor',id)} openContract={id=>setUrl({contract:id})}
   back={()=>contract&&target?setUrl({contract:null}):setUrl({actor:null,edge:null,contract:null})}
   close={()=>setUrl({actor:null,edge:null,contract:null})}/>}

  {awards.length>0&&<Controls onAction={act}/>}
  {debug&&awards.length>0&&<DebugPanel nodes={shown.nodes.length} edges={shown.edges.length} redraw={()=>graph.current?.redraw()} close={()=>setDebug(false)}/>}
  {(link||picked.length>0)&&!details&&<InfoBox picked={picked} link={link} nodes={nodes} names={names} awards={awards} settings={settings}
   onClose={()=>select(null,false)} onMerge={()=>setDialog('merge')} onSplit={n=>setGroups(groups.filter(g=>g.id!==n.id))}
   onDetails={()=>link?setUrl({edge:link.id,actor:null,contract:null}):setUrl({actor:picked[0].id,edge:null,contract:null})}/>}

  {tour.open&&awards.length>0&&<Tour close={tour.close}/>}
  {dialog==='save'&&<SaveDialog data={data} close={()=>setDialog(null)}/>}
  {dialog==='link'&&<LinkDialog data={data} close={()=>setDialog(null)}/>}
  {dialog==='export'&&<ExportDialog graph={graph.current} close={()=>setDialog(null)}/>}
  {dialog==='threshold'&&<ThresholdDialog nodes={network.nodes} edges={network.edges} measure={settings.nodeSize} value={minimum}
   apply={v=>setUrl({threshold:v>0?String(v):null})} close={()=>setDialog(null)}/>}
  {dialog==='merge'&&<MergeModal nodes={network.nodes} initial={picked} close={()=>setDialog(null)}/>}
 </div>
}

/** How far the panels on the left (sidebar, details) reach over the canvas, in px. */
function panels(){
 const canvas=document.querySelector('.net-canvas')?.getBoundingClientRect()
 const right=Math.max(0,...[...document.querySelectorAll('#details-sidebar,#details-info')].map(p=>p.getBoundingClientRect().right))
 return canvas?Math.max(0,right-canvas.left):0
}

type Data=ReturnType<typeof useNetworkData>

/** Hides actors under a minimum number of contracts, or of money when dots are sized by money,
 *  with a live count of what remains. The slider steps through the actors' own values. */
function ThresholdDialog({nodes,edges,measure,value,apply,close}:{nodes:GraphNode[],edges:{source:string,target:string}[],measure:Measure,value:number,apply:(v:number)=>void,close:()=>void}){
 const of=(n:GraphNode)=>measure==='count'?n.count:Math.max(0,n.value)
 const steps=useMemo(()=>[0,...new Set(nodes.map(of).filter(v=>v>0).sort((a,b)=>a-b))],[nodes]) // eslint-disable-line react-hooks/exhaustive-deps
 const [index,setIndex]=useState(()=>Math.max(0,steps.findIndex(s=>s>=value)))
 const min=steps[index]??0
 const left=useMemo(()=>threshold({nodes,edges} as Parameters<typeof threshold>[0],min,measure),[nodes,edges,min,measure])
 const unit=measure==='count'?(min===1?'contract':'contracts'):'in contracts'
 return <Modal title="Threshold" close={close}>
  <form className="stack" onSubmit={e=>{e.preventDefault();apply(min);close()}}>
   <p>Hide companies and governments with {measure==='count'?'fewer':'less'} than a minimum {measure==='count'?'number of contracts':'amount of money'}, and any actor this leaves without connections.</p>
   <label className="threshold-range"><span>Minimum: <b>{measure==='count'?min:money(min,true)}</b> {unit}</span>
    <input type="range" min={0} max={steps.length-1} step={1} value={index} onChange={e=>setIndex(Number(e.target.value))} aria-label="Minimum per actor"/></label>
   <p className="hint" aria-live="polite">Shows {left.nodes.length} of {nodes.length} actors and {left.edges.length} of {edges.length} connections.</p>
   <div className="row gap-2">
    <Button>Apply</Button>
    {value>0&&<Button type="button" variant="outline" onClick={()=>{apply(0);close()}}>Show all</Button>}
   </div>
  </form>
 </Modal>
}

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
