import '@fontsource/playfair-display/400.css'
import '@fontsource/playfair-display/400-italic.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/roboto-condensed/400.css'
import '@fontsource/roboto-condensed/700.css'
import './styles.css'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,NavLink,Route,Routes,useNavigate,useLocation} from 'react-router-dom'
import {QueryClient,QueryClientProvider,useQueryClient,useQuery} from '@tanstack/react-query'
import {Moon,Sun,Network,FolderClosed,CircleHelp,LogOut,UserRound,ArrowUpRight,Trash2,Pencil,Globe2,ChevronRight} from 'lucide-react'
import {useState} from 'react'
import Account from './Account'
import {api,useSession} from './api'
import {useTheme} from './theme'
import {Explorer} from './Explorer'
import type {Project} from './types'
import {Button,Modal,Notice} from './ui'

const client=new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false}}})
function Nav(){
 const {data,error}=useSession(),user=data?.user
 const navigate=useNavigate(),cache=useQueryClient(),{pathname}=useLocation()
 const {theme,toggle}=useTheme(),light=theme==='light'
 const [help,setHelp]=useState(false),[failure,setFailure]=useState('')
 async function logout(){
 try{await api('/account/logout','POST');cache.clear();navigate('/')}catch{setFailure('Sign out failed. Please retry.')}
 }
 return <><header>
 <Link to="/" className="brand"><img src="/elvis-logo-white.png" alt="Elvis" height="42" style={{height:42,width:"auto"}}/><em>map me tender</em></Link>
 <nav><NavLink to="/" className={pathname==='/'||pathname.startsWith('/network/')&&pathname!='/network/list'||pathname.startsWith('/shared/')?'active':''}><Network/>Explorer</NavLink><NavLink to="/network/list"><FolderClosed/>Projects</NavLink></nav>
 <div className="row ml-auto gap-3">
 <button className="icon" title={light?'Switch to dark mode':'Switch to light mode'} aria-label={light?'Switch to dark mode':'Switch to light mode'} onClick={toggle}>{light?<Moon size={20}/>:<Sun size={20}/>}</button>
 <button className="icon" title="Explorer guide" aria-label="Explorer guide" onClick={()=>setHelp(true)}><CircleHelp size={20}/></button><span className="divider"/>
 {error?<span role="alert">API offline</span>:user?<><Link className="row user" to="/account"><UserRound/>{user.name}</Link><button className="icon" title="Sign out" aria-label="Sign out" onClick={logout}><LogOut/></button></>:<><Link className="login" to="/account/login">Sign in</Link><Link className="signup" to="/account/new">Create account</Link></>}
 </div></header>
 {failure&&<Notice error={failure}/>}
 {help&&<Modal title="Explore public spending" close={()=>setHelp(false)}>
 <div className="prose"><p>Elvis connects contracting authorities to the suppliers that won their business. The sample dataset is fictional. Switch to imported data to inspect your own awards.</p>
 <h3>Follow the money</h3><p>Choose countries, years or categories. Larger circles represent more business. Thicker connections show larger totals. Select a circle or line to see the awards behind it.</p>
 <h3>Compare and group</h3><p>Shift-click two buyers or two suppliers to combine them. Select a group to split it again. Scroll to zoom, drag a circle to move it, or drag empty space to pan.</p>
 <h3>Keep your findings</h3><p>Save your criteria and groups to a project. Sharing creates a read-only link you can revoke. Export the graph as PNG or download the awards as CSV.</p>
 <Link to="/about" onClick={()=>setHelp(false)}>About Elvis <ArrowUpRight/></Link></div></Modal>}</>
}
function Projects(){
 const session=useSession(),cache=useQueryClient()
 const {data,error}=useQuery({queryKey:['projects',session.data?.user?.id],queryFn:()=>api<Project[]>('/networks'),enabled:!!session.data?.user})
 const [action,setAction]=useState<{project:Project,remove:boolean}>(),[failure,setFailure]=useState('')
 if(session.isPending)return <p className="center">Loading…</p>
 if(session.error||error)return <Notice error={session.error||error}/>
 return <section className="page"><div className="row justify-between"><h1>My projects</h1><Link to="/network/new" className="signup">New network</Link></div>
 {!session.data?.user?<p>Sign in to save investigations and return to them later. <Link to="/account/login">Sign in</Link></p>:!data?<p>Loading projects…</p>:!data.length?<p>No saved projects yet. <Link to="/">Explore the network</Link> and save your first investigation.</p>:
 data.map(project=><article key={project.id} className="project row">
 <Link to={'/network/'+project.id} className="flex-1"><h3>{project.name}</h3><small>{project.ids.length} awards · {project.filters.demo?'Sample':'Imported'} · {new Date(project.updated).toLocaleDateString()} {project.share?'· Shared':''}</small></Link>
 <button className="icon" aria-label="Rename project" onClick={()=>{setAction({project,remove:false});setFailure('')}}><Pencil/></button><button className="icon" aria-label="Delete project" onClick={()=>{setAction({project,remove:true});setFailure('')}}><Trash2/></button></article>)}
 {action&&<Modal title={action.remove?'Delete project?':'Rename project'} close={()=>setAction(undefined)}><form onSubmit={async e=>{e.preventDefault();const p=action.project;try{await api('/networks/'+p.id,action.remove?'DELETE':'PATCH',action.remove?undefined:{revision:p.revision,name:new FormData(e.currentTarget).get('name')});cache.invalidateQueries({queryKey:['projects']});cache.removeQueries({queryKey:['/networks/'+p.id]});setAction(undefined)}catch(e){setFailure(String(e))}}}>
 {action.remove?<p>This removes {action.project.name} and revokes any shared link.</p>:<input name="name" aria-label="Name" defaultValue={action.project.name} required maxLength={120}/>}
 {failure&&<Notice error={failure}/>}<Button className="mt-4" variant={action.remove?'danger':'default'}>{action.remove?'Delete':'Rename'}</Button></form></Modal>}
 </section>
}
function About(){
 return <section className="page prose"><Globe2/><h1>About Elvis</h1><p>Elvis is the Tenders Exposed network explorer for investigating public procurement. It brings contracting authorities, suppliers and award records into one searchable visualisation.</p><h3>Reading the data</h3><p>Each connection represents winning bids. Amounts are net values in euros. For joint bids the network shows the lead parties. An award does not establish that a payment took place. Verify findings with the original notices.</p><h3>Using and sharing data</h3><p>Sample records are illustrative. Imported records are accessible to anyone with access to this instance. Projects are private until you create a share link. Only share information that you have permission to publish.</p><p><a href="mailto:tech@tenders.exposed">Contact Tenders Exposed</a></p><Link to="/">Open the explorer <ChevronRight/></Link></section>
}
function App(){
 const {pathname}=useLocation()
 return <><Nav/><Routes>
 {['/','/network/new','/network/:id','/shared/:token'].map(path=><Route key={path} path={path} element={<Explorer key={pathname}/>}/>)}
 <Route path="/network/list" element={<Projects/>}/><Route path="/account/*" element={<Account/>}/>
 {['about','features','examples','gallery','contact','terms-conditions'].map(path=><Route key={path} path={'/'+path} element={<About/>}/>)}
 <Route path="*" element={<p className="center">Page not found. <Link to="/">Return to explorer</Link></p>}/></Routes></>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>)
