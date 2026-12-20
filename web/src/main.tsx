import '@fontsource/playfair-display/400.css'
import '@fontsource/playfair-display/400-italic.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/roboto-condensed/400.css'
import '@fontsource/roboto-condensed/700.css'
import './styles.css'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,Navigate,NavLink,Route,Routes,useNavigate,useLocation} from 'react-router-dom'
import {QueryClient,QueryClientProvider,useQueryClient} from '@tanstack/react-query'
import {Moon,Sun,Network,FolderClosed,Info,MessagesSquare,LogOut,UserRound} from 'lucide-react'
import {useState} from 'react'
import Account from './Account'
import {api,useSession} from './api'
import {useTheme} from './theme'
import NetworkPage from './network/NetworkPage'
import Welcome from './pages/Welcome'
import Projects from './pages/Projects'
import QueryBuilder from './pages/QueryBuilder'
import {About,Contact,Gallery,Terms} from './pages/Static'
import {Notice} from './ui'

const client=new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false}}})
function Nav(){
 const {data,error}=useSession(),user=data?.user
 const navigate=useNavigate(),cache=useQueryClient(),{pathname}=useLocation()
 const {theme,toggle}=useTheme(),light=theme==='light'
 const [failure,setFailure]=useState('')
 async function logout(){
 try{await api('/account/logout','POST');cache.clear();navigate('/')}catch{setFailure('Sign out failed. Please retry.')}
 }
 const building=pathname.startsWith('/network/')&&pathname!=='/network/list'||pathname.startsWith('/shared/')
 return <><header>
 <Link to="/" className="brand"><img src="/elvis-logo-white.png" alt="Elvis" height="42" style={{height:42,width:"auto"}}/><em>map me tender</em></Link>
 <nav aria-label="Main"><NavLink to="/network/new" className={building?'active':''}><Network/>Create a network</NavLink><NavLink to="/about"><Info/>About</NavLink><a href="https://talk.tenders.exposed"><MessagesSquare/>Community</a>
  {user&&<NavLink to="/network/list"><FolderClosed/>Projects</NavLink>}</nav>
 <div className="row ml-auto gap-3">
 <button className="icon" title={light?'Switch to dark mode':'Switch to light mode'} aria-label={light?'Switch to dark mode':'Switch to light mode'} onClick={toggle}>{light?<Moon size={20}/>:<Sun size={20}/>}</button><span className="divider"/>
 {error?<span role="alert">API offline</span>:user?<><Link className="row user" to="/account"><UserRound/>{user.name}</Link><button className="icon" title="Sign out" aria-label="Sign out" onClick={logout}><LogOut/></button></>:<><Link className="login" to="/account/login">Login</Link><Link className="signup" to="/account/new">Register</Link></>}
 </div></header>
 {failure&&<Notice error={failure}/>}</>
}
function App(){
 const {pathname}=useLocation()
 return <><Nav/><Routes>
 <Route path="/" element={<Welcome/>}/>
 <Route path="/network/new" element={<QueryBuilder key={useLocation().search}/>}/>
 {['/network/view','/network/:id','/shared/:token'].map(path=><Route key={path} path={path} element={<NetworkPage key={pathname}/>}/>)}
 <Route path="/network/list" element={<Projects/>}/><Route path="/account/*" element={<Account/>}/>
 <Route path="/about" element={<About/>}/><Route path="/contact" element={<Contact/>}/><Route path="/terms-conditions" element={<Terms/>}/><Route path="/gallery" element={<Gallery/>}/>
 {['/features','/examples'].map(path=><Route key={path} path={path} element={<Navigate to="/about" replace/>}/>)}
 <Route path="*" element={<p className="center">Page not found. <Link to="/">Return home</Link></p>}/></Routes></>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>)
