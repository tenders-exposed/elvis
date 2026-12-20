import {useMemo,useState,type ReactNode} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {useQueryClient} from '@tanstack/react-query'
import {ArrowDownWideNarrow,ArrowUpNarrowWide,Check,CircleArrowLeft,Crosshair,FileDown,Link2,Pencil,Search,Settings as Cog,Trash2} from 'lucide-react'
import {api} from '../api'
import {download,money} from '../network'
import type {Award,GraphEdge,GraphNode,Settings} from '../types'
import {Button,Notice} from '../ui'
import {amount} from './boxFormat'
import {explain,type NetworkData} from './useNetworkData'

export type Tab='companies'|'government'|'tenders'
type Row={id:string,kind:'actor'|'edge',label:string,from?:string,to?:string,value:number,members?:number,type?:'buyer'|'supplier'}
type SortKey='label'|'from'|'to'|'value'

/** The Elvis 1 network sidebar (network/show/details.hbs + elvis-data-table). */
export default function Sidebar({head,data,tab,setTab,nodes,edges,settings,focusAwards,active,open,focus,close}:{
 head:ReactNode,data:NetworkData,tab:Tab,setTab:(t:Tab)=>void,nodes:GraphNode[],edges:GraphEdge[],settings:Settings,
 focusAwards:Award[],active?:string,open:(kind:'actor'|'edge',id:string)=>void,focus:(kind:'actor'|'edge',id:string)=>void,close:()=>void}){
 const [editing,setEditing]=useState(false)
 return <aside id="details-sidebar" className={editing?'network-settings-open':''} aria-label="Network sidebar">
  <div className="sidebar-header">
   <h4 className="network-title">
    <span className="title-text">{data.name||'Untitled Network'}</span>
    {data.project&&<button className="network-title-settings-toggle" aria-label="Network settings" title="Network settings" onClick={()=>setEditing(!editing)}><Cog size={17}/></button>}
   </h4>
   {!editing&&head}
  </div>
  {editing&&data.project?<NetworkSettings data={data} done={()=>setEditing(false)}/>:<>
   <div className="tabs__nav" role="tablist" aria-label="Network lists">
    {([['companies','Companies','bidder'],['government','Government','buyer'],['tenders','Tenders','relationship']] as const).map(([t,label,fig])=>
     <button key={t} role="tab" aria-selected={tab===t} className={'tab-button'+(tab===t?' tab-button--active':'')} onClick={()=>setTab(t)}>
      <span className={'tab-icon figure-'+fig}/><span className="tab-label">{label}</span></button>)}
   </div>
   <button className="closeDetails sidebar-toggle" aria-label="Close sidebar" title="Close sidebar" onClick={close}><CircleArrowLeft size={20}/></button>
   <DataTable key={tab} tab={tab} nodes={nodes} edges={edges} settings={settings} active={active} open={open} focus={focus}/>
   <div className="sidebar-foot">
    <button className="btn-tiny" disabled={!focusAwards.length} onClick={()=>download(focusAwards)} title="Download the awards in focus as CSV"><FileDown size={13}/>CSV ({focusAwards.length})</button>
   </div>
  </>}
 </aside>
}

function DataTable({tab,nodes,edges,settings,active,open,focus}:{tab:Tab,nodes:GraphNode[],edges:GraphEdge[],settings:Settings,active?:string,
 open:(kind:'actor'|'edge',id:string)=>void,focus:(kind:'actor'|'edge',id:string)=>void}){
 const byId=useMemo(()=>new Map(nodes.map(n=>[n.id,n])),[nodes])
 const [sort,setSort]=useState<SortKey>('value'),[desc,setDesc]=useState(true),[term,setTerm]=useState('')
 const relationships=tab==='tenders'
 const measure=(relationships?settings.edgeSize:settings.nodeSize)==='count'?'Amount of tenders':'Value of tenders'
 const options:[SortKey,string][]=relationships?[['from','buyer'],['to','bidder'],['value',measure]]:[['label','Name'],['value',measure]]
 const rows=useMemo<Row[]>(()=>{
  const list:Row[]=relationships?edges.map(e=>{const from=byId.get(e.source)?.name??'',to=byId.get(e.target)?.name??''
   return {id:e.id,kind:'edge',label:from+' '+to,from,to,value:settings.edgeSize==='count'?e.count:e.value}})
   :nodes.filter(n=>n.type===(tab==='companies'?'supplier':'buyer')).map(n=>({id:n.id,kind:'actor',label:n.name,type:n.type,
    value:settings.nodeSize==='count'?n.count:n.value,members:n.members?.length}))
  const q=term.trim().toLowerCase()
  const dir=desc?-1:1
  return list.filter(r=>!q||r.label.toLowerCase().includes(q)).sort((a,b)=>sort==='value'?dir*(a.value-b.value):dir*String(a[sort]??'').localeCompare(String(b[sort]??'')))
 },[tab,relationships,nodes,edges,byId,settings,sort,desc,term])
 return <div className={'tab-panel sidebar-'+(relationships?'relationships':tab==='companies'?'bidders':'buyers')} role="tabpanel">
  <div className="data-table-filter">
   <button className="order" aria-label={desc?'Sort ascending':'Sort descending'} title={desc?'Descending':'Ascending'} onClick={()=>setDesc(!desc)}>
    {desc?<ArrowDownWideNarrow size={18}/>:<ArrowUpNarrowWide size={18}/>}</button>
   <select aria-label="Sort by" value={sort} onChange={e=>{const k=e.target.value as SortKey;setSort(k);setDesc(k==='value')}}>
    {options.map(([k,label])=><option key={k} value={k}>{label}</option>)}
   </select>
  </div>
  <div className="data-table-search"><Search size={16}/><input type="search" placeholder="search an actor.." aria-label="Search an actor" value={term} onChange={e=>setTerm(e.target.value)}/></div>
  <div className="data-table">
   {rows.map(r=><div key={r.id} className={'data-row'+(active===r.id?' selected':'')}>
    <div className="item-figure">
     {r.members&&<span className="containedNodes">{r.members}</span>}
     <button className={'item-figure-circle '+(r.kind==='edge'?'relationship':r.type)} aria-label={'Show '+(r.kind==='edge'?r.from+' and '+r.to:r.label)+' on the network'} title={r.value.toLocaleString('en-US')} data-value={r.value} onClick={()=>focus(r.kind,r.id)}>
      <small>{amount(r.value,0)}</small><Crosshair className="item-zoom-to" size={16}/></button>
    </div>
    <button className="item-name" onClick={()=>open(r.kind,r.id)}>
     {r.kind==='edge'?<><small className="item-entity"><span className="figure-buyer small"/>{r.from}</small><small className="item-entity"><span className="figure-bidder small"/>{r.to}</small></>:r.label}
    </button>
   </div>)}
   {!rows.length&&<p className="hint empty-rows">{term?`No actor matches “${term}”.`:'Nothing to list.'}</p>}
  </div>
 </div>
}

function NetworkSettings({data,done}:{data:NetworkData,done:()=>void}){
 const p=data.project!
 const navigate=useNavigate(),cache=useQueryClient()
 const [name,setName]=useState(p.name),[synopsis,setSynopsis]=useState(p.synopsis)
 const [confirm,setConfirm]=useState(false),[failure,setFailure]=useState<unknown>(null)
 const run=(edit:Parameters<NetworkData['update']>[0])=>{setFailure(null);return data.update(edit).catch(e=>{setFailure(e);throw e})}
 function save(){
  const edit:{name?:string,synopsis?:string}={}
  if(name.trim()&&name.trim()!==p.name)edit.name=name.trim()
  if(synopsis.trim()!==p.synopsis)edit.synopsis=synopsis.trim()
  if(!Object.keys(edit).length)return done()
  run(edit).then(done,()=>{})
 }
 const f=p.filters
 const extra:[string,string][]=[]
 if(f.query)extra.push(['Keywords',f.query])
 if(f.minValue!=null)extra.push(['Minimum amount',money(f.minValue)])
 if(f.maxValue!=null)extra.push(['Maximum amount',money(f.maxValue)])
 async function remove(){
  try{await api('/networks/'+p.id,'DELETE');cache.invalidateQueries({queryKey:['projects']});cache.invalidateQueries({queryKey:['gallery']});navigate('/network/list')}
  catch(e){setFailure(e)}
 }
 return <div className="network-settings" role="region" aria-label="Network settings">
  <button className="network-settings-save" aria-label="Save settings" title="Save" disabled={data.saving} onClick={save}><Check size={18}/></button>
  <h4>Network Settings</h4>
  <label className="input-prefix"><Pencil size={15}/><input aria-label="Name" maxLength={120} value={name} placeholder="My Project Name" onChange={e=>setName(e.target.value)}/></label>
  <label className="input-prefix"><Pencil size={15}/><input aria-label="Description" maxLength={500} value={synopsis} placeholder="My Project Description" onChange={e=>setSynopsis(e.target.value)}/></label>
  <section className="stack">
   <h5>Sharing</h5>
   {p.share?<><p className="hint">Anyone with the link can view this network read-only.</p>
    <input readOnly aria-label="Share link" value={location.origin+'/shared/'+p.share} onFocus={e=>e.currentTarget.select()}/>
    <Button variant="danger" className="justify-self-start h-8" disabled={data.saving} onClick={()=>run({public:false}).catch(()=>{})}>Revoke link</Button></>
   :<Button className="justify-self-start h-8" disabled={data.saving} onClick={()=>run({public:true}).catch(()=>{})}><Link2 size={15}/>Create share link</Button>}
   <label className="switch"><input type="checkbox" role="switch" checked={p.gallery} disabled={!p.share||data.saving} onChange={e=>run({gallery:e.target.checked}).catch(()=>{})}/>List in gallery</label>
   {!p.share&&<p className="hint">Create a share link before listing in the gallery.</p>}
  </section>
  {extra.length>0&&<section><h5>Other filters</h5><dl className="detail">{extra.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}
  <div className="row gap-2 wrap">
   <Link className="btn-small" to={'/network/new?project='+p.id}><Pencil size={14}/>Edit query</Link>
   {!confirm?<Button variant="ghost" onClick={()=>setConfirm(true)}><Trash2 size={15}/>Delete network</Button>
    :<Button variant="danger" onClick={remove}><Trash2 size={15}/>Delete “{p.name}” for good</Button>}
  </div>
  {failure!=null&&<Notice error={explain(failure,'the project')}/>}
 </div>
}
