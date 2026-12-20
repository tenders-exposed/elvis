import {useState} from 'react'
import {Link} from 'react-router-dom'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {Pencil,Plus,Trash2} from 'lucide-react'
import {api,useSession} from '../api'
import type {Project} from '../types'
import {Button,Modal,Notice} from '../ui'
import './pages.css'

/** My Projects, after the Elvis 1 network/list.hbs. */
export default function Projects(){
 const session=useSession(),cache=useQueryClient()
 const user=session.data?.user
 const {data,error}=useQuery({queryKey:['projects',user?.id],queryFn:()=>api<Project[]>('/networks'),enabled:!!user})
 const [action,setAction]=useState<{project:Project,remove:boolean}>(),[failure,setFailure]=useState('')
 if(session.isPending)return <p className="center" role="status">Loading…</p>
 if(session.error||error)return <section className="static"><Notice error={session.error||error}/></section>
 return <div className="page-flow"><section className="static wide">
  <div className="center-head"><h1>My Projects</h1><Link className="btn-large" to="/network/new"><Plus size={18}/>New Project</Link></div>
  {!user?<p className="hint">Sign in to save networks and return to them later. <Link to="/account/login">Sign in</Link></p>
  :!data?<p className="hint" role="status">Loading projects…</p>
  :!data.length?<p className="hint">No saved projects yet. <Link to="/network/new">Create a network</Link> and save it.</p>
  :<div className="project-list">{data.map(p=>{
   const years=p.filters.years?.length?[Math.min(...p.filters.years),Math.max(...p.filters.years)]:null
   return <article key={p.id} className="project-item project-row">
    <div className="project-body">
     <div className="project-name"><Link to={'/network/'+p.id}>{p.name||<>My Project <small>#{p.id}</small></>}</Link></div>
     {p.synopsis&&<div className="project-description">{p.synopsis}</div>}
     <div className="project-meta">
      <span>{new Date(p.updated).toLocaleDateString()}</span>
      {p.stats.nodes!=null?<><span><i className="figure-mini buyer"/><i className="figure-mini bidder"/>{p.stats.nodes} nodes</span>
       <span><i className="figure-mini relationship"/>{p.stats.edges} Connections</span></>:null}
      <span>{p.stats.awards} awards</span>
      <span className={'badge '+(p.filters.demo?'sample':'real')}>{p.filters.demo?'Sample':'Imported'}</span>
      {p.share&&<span className="badge real">Shared{p.gallery?' · in gallery':''}</span>}
     </div>
    </div>
    <div className="project-specs">
     {(p.filters.countries??p.stats.countries).length>0&&<div className="codes">{(p.filters.countries??p.stats.countries).join(' · ')}</div>}
     {years&&<div>{years[0]}{years[1]!==years[0]&&' - '+years[1]}</div>}
     <div>{p.filters.cpvs?.length?`${p.filters.cpvs.length} CPV markets`:'All markets'}</div>
    </div>
    <div className="project-actions">
     <button className="icon" aria-label={'Rename '+p.name} onClick={()=>{setAction({project:p,remove:false});setFailure('')}}><Pencil size={18}/></button>
     <button className="icon" aria-label={'Delete '+p.name} onClick={()=>{setAction({project:p,remove:true});setFailure('')}}><Trash2 size={18}/></button>
    </div>
   </article>})}</div>}
  {action&&<Modal title={action.remove?'Delete project?':'Rename project'} close={()=>setAction(undefined)}>
   <form className="stack" onSubmit={async e=>{e.preventDefault();const p=action.project
    try{await api('/networks/'+p.id,action.remove?'DELETE':'PATCH',action.remove?undefined:{revision:p.revision,name:String(new FormData(e.currentTarget).get('name')).trim()})
     cache.invalidateQueries({queryKey:['projects']});cache.invalidateQueries({queryKey:['gallery']});cache.removeQueries({queryKey:['/networks/'+p.id]});setAction(undefined)}
    catch(err){setFailure(String((err as Error).message??err))}}}>
    {action.remove?<p>This removes {action.project.name} and revokes any shared link.</p>:<label>Name<input name="name" defaultValue={action.project.name} required maxLength={120}/></label>}
    {failure&&<Notice error={failure}/>}
    <Button variant={action.remove?'danger':'default'}>{action.remove?'Delete':'Rename'}</Button>
   </form></Modal>}
 </section></div>
}
