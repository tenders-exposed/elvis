import {useMemo,useState,type ReactNode} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {useQueryClient} from '@tanstack/react-query'
import {ArrowDown,ArrowUp,FileDown,Link2,Pencil,Settings,Trash2,X} from 'lucide-react'
import {api} from '../api'
import {download,money} from '../network'
import type {Award,GraphEdge,GraphNode} from '../types'
import {Button,Modal,Notice} from '../ui'
import {explain,type NetworkData} from './useNetworkData'

export type Tab='companies'|'government'|'tenders'
type Row={id:string,name:ReactNode,label:string,count:number,value:number,kind:'actor'|'edge'}
type Sort={key:'label'|'count'|'value',desc:boolean}

/** Left panel: title, owner settings, three sortable tabs and the CSV export (old network sidebar). */
export default function Sidebar({title,data,tab,setTab,nodes,edges,focusAwards,active,openRow,close}:{
 title:ReactNode,data:NetworkData,tab:Tab,setTab:(t:Tab)=>void,nodes:GraphNode[],edges:GraphEdge[],
 focusAwards:Award[],active?:string,openRow:(kind:'actor'|'edge',id:string)=>void,close:()=>void}){
 const [sort,setSort]=useState<Sort>({key:'value',desc:true})
 const [settings,setSettings]=useState(false)
 const byId=useMemo(()=>new Map(nodes.map(n=>[n.id,n])),[nodes])
 const rows=useMemo<Row[]>(()=>{
  const list:Row[]=tab==='tenders'?edges.map(e=>{const a=byId.get(e.source)?.name??'',b=byId.get(e.target)?.name??''
   return {id:e.id,kind:'edge',label:a+' → '+b,name:<><span className="dot buyer"/>{a}<span className="arrow"> → </span><span className="dot supplier"/>{b}</>,count:e.count,value:e.value}})
   :nodes.filter(n=>n.type===(tab==='companies'?'supplier':'buyer')).map(n=>({id:n.id,kind:'actor',label:n.name,
    name:<>{n.name}{n.members&&<small className="muted"> · group of {n.members.length}</small>}</>,count:n.count,value:n.value}))
  const dir=sort.desc?-1:1
  return list.sort((x,y)=>sort.key==='label'?dir*x.label.localeCompare(y.label):dir*(x[sort.key]-y[sort.key]))
 },[tab,nodes,edges,byId,sort])
 const head=(key:Sort['key'],label:string,cls='')=><th className={cls} aria-sort={sort.key===key?(sort.desc?'descending':'ascending'):'none'}>
  <button onClick={()=>setSort({key,desc:sort.key===key?!sort.desc:key!=='label'})}>{label}{sort.key===key&&(sort.desc?<ArrowDown size={12}/>:<ArrowUp size={12}/>)}</button></th>
 const counts={companies:nodes.filter(n=>n.type==='supplier').length,government:nodes.filter(n=>n.type==='buyer').length,tenders:edges.length}

 return <aside className="net-sidebar" aria-label="Network sidebar">
  <div className="panel-head">
   <div className="min-w-0 flex-1">{title}</div>
   <div className="row">
    {data.project&&<button className="icon" aria-label="Network settings" title="Network settings" onClick={()=>setSettings(true)}><Settings size={19}/></button>}
    <button className="icon" aria-label="Close sidebar" onClick={close}><X size={20}/></button>
   </div>
  </div>
  <div className="tabs" role="tablist" aria-label="Network lists">
   {(['companies','government','tenders'] as Tab[]).map(t=><button key={t} role="tab" aria-selected={tab===t} onClick={()=>setTab(t)}>
    {t==='companies'?'Companies':t==='government'?'Government':'Tenders'}<small>{counts[t]}</small></button>)}
  </div>
  <div className="panel-body table-body" role="tabpanel">
   <table className="net-table">
    <thead><tr>{head('label',tab==='tenders'?'Government → Company':'Name')}{head('count','Awards','num')}{head('value','Value','num')}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.id} className={active===r.id?'active':''}>
     <td><button className="row-link" onClick={()=>openRow(r.kind,r.id)}>{r.name}</button></td><td className="num">{r.count}</td><td className="num">{money(r.value,true)}</td></tr>)}</tbody>
   </table>
  </div>
  <div className="panel-foot">
   <Button variant="outline" className="h-8" disabled={!focusAwards.length} onClick={()=>download(focusAwards)} title="Download the awards in focus as CSV"><FileDown size={15}/>CSV ({focusAwards.length})</Button>
  </div>
  {settings&&data.project&&<SettingsModal data={data} close={()=>setSettings(false)}/>}
 </aside>
}

function SettingsModal({data,close}:{data:NetworkData,close:()=>void}){
 const p=data.project!
 const navigate=useNavigate(),cache=useQueryClient()
 const [confirm,setConfirm]=useState(false),[failure,setFailure]=useState<unknown>(null)
 const run=(edit:Parameters<NetworkData['update']>[0])=>{setFailure(null);data.update(edit).catch(setFailure)}
 const f=p.filters
 const extra:[string,string][]=[]
 if(f.query)extra.push(['Keywords',f.query])
 if(f.minValue!=null)extra.push(['Minimum amount',money(f.minValue)])
 if(f.maxValue!=null)extra.push(['Maximum amount',money(f.maxValue)])
 async function remove(){
  try{await api('/networks/'+p.id,'DELETE');cache.invalidateQueries({queryKey:['projects']});cache.invalidateQueries({queryKey:['gallery']});navigate('/network/list')}
  catch(e){setFailure(e)}
 }
 return <Modal title="Network settings" close={close}>
  <div className="stack settings">
   <form className="row gap-2 items-end" onSubmit={e=>{e.preventDefault();run({name:String(new FormData(e.currentTarget).get('name')).trim()})}}>
    <label className="flex-1">Name<input name="name" required maxLength={120} defaultValue={p.name}/></label><Button variant="outline" disabled={data.saving}>Rename</Button>
   </form>
   <form className="stack" onSubmit={e=>{e.preventDefault();run({synopsis:String(new FormData(e.currentTarget).get('synopsis')).trim()})}}>
    <label>Description<textarea name="synopsis" rows={3} maxLength={500} defaultValue={p.synopsis} placeholder="What does this network show?"/></label>
    <Button variant="outline" className="justify-self-start" disabled={data.saving}>Save description</Button>
   </form>
   <section className="stack">
    <h3 className="panel-h3">Sharing</h3>
    {p.share?<><p className="hint">Anyone with the link can view this network read-only.</p>
     <input readOnly aria-label="Share link" value={location.origin+'/shared/'+p.share} onFocus={e=>e.currentTarget.select()}/>
     <Button variant="danger" className="justify-self-start" disabled={data.saving} onClick={()=>run({public:false})}>Revoke link</Button></>
    :<Button className="justify-self-start" disabled={data.saving} onClick={()=>run({public:true})}><Link2 size={15}/>Create share link</Button>}
    <label className="switch"><input type="checkbox" role="switch" checked={p.gallery} disabled={!p.share||data.saving} onChange={e=>run({gallery:e.target.checked})}/>List in gallery</label>
    {!p.share&&<p className="hint">Create a share link before listing in the gallery.</p>}
   </section>
   {extra.length>0&&<section><h3 className="panel-h3">Other filters</h3><dl className="detail">{extra.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}
   <div className="row gap-2 wrap">
    <Link className="btn-small" to={'/network/new?project='+p.id}><Pencil size={14}/>Edit query</Link>
    {!confirm?<Button variant="ghost" onClick={()=>setConfirm(true)}><Trash2 size={15}/>Delete network</Button>
     :<Button variant="danger" onClick={remove}><Trash2 size={15}/>Delete “{p.name}” for good</Button>}
   </div>
   {failure!=null&&<Notice error={explain(failure,'the project')}/>}
  </div>
 </Modal>
}
