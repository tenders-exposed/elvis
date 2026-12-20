import {Link} from 'react-router-dom'
import {useQuery} from '@tanstack/react-query'
import {Linkedin} from 'lucide-react'
import {api} from '../api'
import Footer from '../Footer'
import type {GalleryItem} from '../types'
import {Notice} from '../ui'
import './pages.css'

function Page({children,wide}:{children:React.ReactNode,wide?:boolean}){
 return <div className="page-flow"><article className={'static'+(wide?' wide':'')}>{children}</article><Footer/></div>
}

const TEAM=[
 ['Adriana Homolova','project leader','https://www.linkedin.com/in/ahomolova'],
 ['Victor Nițu','system administrator & frontend developer','https://www.linkedin.com/in/vnitu/'],
 ['Georgiana Bere','backend developer','https://www.linkedin.com/in/georgianabere/'],
 ['Ioana Cristea','frontend developer','https://www.linkedin.com/in/ioanac/'],
 ['Matej Chudada','designer & frontend developer','https://www.linkedin.com/in/matejchudada/'],
]
const PARTNERS=[['https://www.platform-investico.nl/','/images/partners/investico.png','Investico'],['http://digiwhist.eu/','/images/partners/digiwhist.png','Digiwhist']]
const SPONSORS=[
 ['https://stimuleringsfonds.nl/en/','/images/partners/creative2.png','Creative Industries fund'],
 ['https://www.stdem.org/en/','/images/partners/democracy3.png','The Democracy and Media Foundation'],
 ['https://aanbestedingskalender.nl/','/images/partners/aanb4.png','Aanbestendigns Kalender'],
 ['https://digitalnewsinitiative.com/','/images/partners/dni.png','DIGITAL NEWS INITIATIVE'],
]
const logos=(list:string[][])=><div className="logo-cards">{list.map(([href,src,alt])=><a key={href} href={href}><img src={src} alt={alt}/></a>)}</div>

export function About(){
 return <Page wide>
  <h1>El.vis visualizes public spending as interactive network graphs.</h1>
  <p className="flow-text">We are an international multidisciplinary team of young professionals concerned about how public money is being spent by our governments.</p>
  <p>As journalists are the watchdogs of democracy and media are in the center of public discussion, we believe great things can be achieved if journalists have the tools and knowledge to pose questions to data on public spending.</p>
  <p>Our mission is also to raise awareness about problems inherent to public spending and assist journalists in opening up data in their countries.</p>
  <p>Elvis (map me tender) is a tool that offers a visual overview of the biggest public tenders in the EU.</p>
  <h3>Elvis team</h3>
  <div className="team">{TEAM.map(([name,role,href])=><div key={name} className="card"><h4>{name}</h4><h6>{role}</h6><a href={href} aria-label={name+' on LinkedIn'}><Linkedin size={18}/></a></div>)}</div>
  <h3>Partners</h3>{logos(PARTNERS)}
  <h3>Sponsors</h3>{logos(SPONSORS)}
 </Page>
}

export function Contact(){
 return <Page>
  <h1>Contact</h1>
  <h3>General questions</h3><p>Visit the forum and join our team in the discusion about public spending and Elvis.</p><p><a href="https://talk.tenders.exposed">Discourse community</a></p>
  <h3>Bugs and Features</h3><p>Elvis is an open-source tool. You are welcome to view the source code, report bugs and suggest new features on GitHub.</p><p><a href="https://github.com/tenders-exposed">GitHub.com/tenders-exposed</a></p>
  <h3>Direct questions</h3><p>If you have any direct questions, contact us via e-mail.</p><p><a href="mailto:tech@tenders.exposed">tech@tenders.exposed</a></p>
 </Page>
}

export function Terms(){
 return <Page>
  <h1>Terms of Service and Privacy Policy</h1>
  <h3>1. Terms</h3>
  <p>By accessing the website at https://tenders.exposed, you are agreeing to be bound by these terms of service, all applicable laws and regulations, and agree that you are responsible for compliance with any applicable local laws. If you do not agree with any of these terms, you are prohibited from using or accessing this site. The materials contained in this website are protected by applicable copyright and trademark law.</p>
  <h3>2. Use License</h3>
  <p>El.vis is licensed under GNU Affero General Public License v3.0</p>
  <p>Please see the <a href="https://github.com/tenders-exposed/elvis-ember/blob/develop/LICENSE">License</a>&nbsp;for more information</p>
  <h3>3. Disclaimer</h3>
  <ol>
   <li>The materials on El.vis's website are provided on an 'as is' basis. El.vis makes no warranties, expressed or implied, and hereby disclaims and negates all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights.</li>
   <li>Further, El.vis does not warrant or make any representations concerning the accuracy, likely results, or reliability of the use of the materials on its website or otherwise relating to such materials or on any sites linked to this site.</li>
  </ol>
  <h3>4. Limitations</h3>
  <p>In no event shall El.vis or its bidders be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use the materials on El.vis's website, even if El.vis or a El.vis authorized representative has been notified orally or in writing of the possibility of such damage. Because some jurisdictions do not allow limitations on implied warranties, or limitations of liability for consequential or incidental damages, these limitations may not apply to you.</p>
  <h3>5. Accuracy of materials</h3>
  <p>The materials appearing on El.vis's website could include technical, typographical, or photographic errors. Despite of doing our best, El.vis does not warrant that any of the materials on its website are accurate, complete or current. El.vis may make changes to the materials contained on its website at any time without notice. However El.vis does not make any commitment to update the materials.</p>
  <h3>6. Links</h3>
  <p>El.vis has not reviewed all of the sites linked to its website and is not responsible for the contents of any such linked site. The inclusion of any link does not imply endorsement by El.vis of the site. Use of any such linked website is at the user's own risk.</p>
  <h3>7. Modifications</h3>
  <p>El.vis may revise these terms of service for its website at any time without notice. By using this website you are agreeing to be bound by the then current version of these terms of service.</p>
  <h3>8. Governing Law</h3>
  <p>These terms and conditions are governed by and construed in accordance with the laws of Netherlands and you irrevocably submit to the exclusive jurisdiction of the courts in that State or location.</p>
  <h2>Privacy Policy</h2>
  <p>Your privacy is important to us.</p>
  <p>It is El.vis's policy to respect your privacy regarding any information we may collect while operating our website. Accordingly, we have developed this privacy policy in order for you to understand how we collect, use, communicate, disclose and otherwise make use of personal information. We have outlined our privacy policy below.</p>
  <ul>
   <li>We will collect personal information by lawful and fair means and, where appropriate, with the knowledge or consent of the individual concerned. At the moment we only collect personal information essential to your user account: email address tied to your account and the password.</li>
   <li>Before or at the time of collecting personal information, we will identify the purposes for which information is being collected.</li>
   <li>We will collect and use personal information solely for fulfilling those purposes specified by us and for other ancillary purposes, unless we obtain the consent of the individual concerned or as required by law.</li>
   <li>Personal data should be relevant to the purposes for which it is to be used, and, to the extent necessary for those purposes, should be accurate, complete, and up-to-date.</li>
   <li>We will protect personal information by using reasonable security safeguards against loss or theft, as well as unauthorized access, disclosure, copying, use or modification.</li>
   <li>We will make readily available to customers information about our policies and practices relating to the management of personal information.</li>
   <li>We will only retain personal information for as long as necessary for the fulfilment of those purposes.</li>
  </ul>
 </Page>
}

export function Gallery(){
 const {data,error,isPending}=useQuery({queryKey:['gallery'],queryFn:()=>api<GalleryItem[]>('/gallery')})
 return <Page wide>
  <h1>Curated networks</h1>
  <p className="flow-text">Some ready-made interesting networks you can play with.</p>
  {error?<Notice error={error}/>:isPending?<p className="hint" role="status">Loading networks…</p>:!data.length?<p className="hint">No curated networks yet.</p>:
   <div className="project-list">{data.map(p=><Link key={p.share} className="project-item" to={'/shared/'+p.share}>
    <div className="project-name">{p.name}</div>
    {p.synopsis&&<div className="project-description">{p.synopsis}</div>}
    <div className="project-meta"><span>{new Date(p.updated).toLocaleDateString()}</span>{p.stats.countries.length>0&&<span>{p.stats.countries.join(' · ')}</span>}
     {p.stats.nodes!=null&&<span><i className="figure-mini buyer"/><i className="figure-mini bidder"/>{p.stats.nodes} nodes</span>}
     {p.stats.edges!=null&&<span><i className="figure-mini relationship"/>{p.stats.edges} Connections</span>}
     <span>{p.stats.awards} awards</span></div>
   </Link>)}</div>}
 </Page>
}
