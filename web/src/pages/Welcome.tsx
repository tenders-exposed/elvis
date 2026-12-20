import {Link} from 'react-router-dom'
import {ArrowRight,Github,Heart,Mail,Smile} from 'lucide-react'
import {useSession} from '../api'
import Footer from '../Footer'
import './pages.css'

const THESIS='http://v3.sk/~naberacka/social_network_analysis_public_procurement_data_journalism.pdf'

/** Landing page, copy ported from the Elvis 1 welcome.hbs. */
export default function Welcome(){
 const user=useSession().data?.user
 return <div className="page-flow">
  <section className="hero">
   <div className="hero-inner">
    <h1>Visualisation tool for public spending data has arrived</h1>
    <p className="flow-text">Raw and dirty public spending data visualised into a sexy, tidy, filterable node network. That’s Elvis. We are still in beta, so feedback is welcome!</p>
    <div className="hero-actions">
     <Link className="btn-large" to="/network/new">Create a network</Link>
     {!user&&<Link className="btn-large" to="/account/new">Create an account</Link>}
    </div>
    <div className="node-types">
     <div><span className="figure buyer"/><h4>Governments</h4><p>Examine preferences of government institutions such as municipalities, ministries and others</p></div>
     <div><span className="figure bidder"/><h4>Companies</h4><p>Discover which companies sell their goods and services to the governments</p></div>
     <div><span className="figure relationship"><i/><i/></span><h4>Contracts</h4><p>Dig into public contract details and money flows</p></div>
    </div>
   </div>
  </section>
  <section className="section-about">
   <div className="container">
    <h1 className="big-title">A tool for revealing corruption</h1>
    <p className="flow-text big-content">'Tendering' is a process where governments hire private companies that provide services for our tax money. Dive with us into 7 million public tenders in Europe.</p>
    <p>Elvis helps you create public spending network in specific EU country, time and sector. Explore relationships between government and companies. You can ask questions like "Who is dominatig IT market in Netherlands?" or "Which companies earn most money from public spending in Slovakia?"</p>
    <div className="about-grid">
     <div><h3>Under development</h3><p>Feedback = <Heart size={15} className="inline"/> Have an opinion? Everybody does. If you'd like to share yours, you can reach us on the links below.</p>
      <p className="links"><a href="https://talk.tenders.exposed"><Smile size={16}/>Join the Elvis community</a><a href="mailto:tech@tenders.exposed"><Mail size={16}/>Contact us</a></p></div>
     <div><h3>Free and Open-source</h3><p>We are open source! Would you like to help us with development or even make your own Elvis? Our Elvis is yor Elvis</p>
      <p className="links"><a href="https://github.com/tenders-exposed"><Github size={16}/>Elvis on GitHub</a></p></div>
     <div><h3>Data source</h3><p>We are using local and EU tender data from the <a href="https://digiwhist.eu">Digiwhist project</a>. Maps, graphs, dashboards, data download and more tender fun is available on <a href="https://opentender.eu">opentender.eu</a></p></div>
     <div><h3>Based on research</h3><p>It's no mumbo-jumbo. There is an interesting research behind this idea. Learn about Red Flags and how we evaluate the data.</p>
      <p className="links"><a href={THESIS}><ArrowRight size={16}/>Read the thesis</a></p></div>
    </div>
   </div>
  </section>
  <Footer/>
 </div>
}
