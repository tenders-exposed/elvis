import {Link} from 'react-router-dom'
import {Github} from 'lucide-react'

const THESIS='http://v3.sk/~naberacka/social_network_analysis_public_procurement_data_journalism.pdf'
export const PARTNERS=[
 ['https://www.platform-investico.nl/','/images/partners/investico.png','Investico'],
 ['https://stimuleringsfonds.nl/en/','/images/partners/creative2.png','Creative Industries fund NL'],
 ['https://www.stdem.org/en/','/images/partners/democracy3.png','The Democracy and Media Foundation'],
 ['https://aanbestedingskalender.nl/','/images/partners/aanb4.png','Aanbestedingskalender'],
 ['https://digitalnewsinitiative.com/','/images/partners/dni.png','Digital News Initiative'],
] as const

/** The Elvis 1 footer: logo and tagline, link columns, GitHub, then the partner strip. */
export default function Footer(){
 return <footer className="site-footer">
  <div className="footer-main">
   <div className="footer-brand"><img src="/elvis-logo-white.png" alt="Elvis" width={120}/><small>public spending as a node graph</small></div>
   <nav className="footer-links" aria-label="Footer">
    <Link to="/about">About</Link><Link to="/terms-conditions">Terms and Conditions</Link>
    <Link to="/gallery">Gallery</Link><a href="https://github.com/tenders-exposed/elvis-ember/blob/develop/LICENSE">Data License</a>
    <a href="https://talk.tenders.exposed">Community</a><Link to="/contact">Contact</Link>
    <a href={THESIS}>Methodology</a>
   </nav>
   <div className="footer-social"><a href="https://github.com/tenders-exposed/elvis-ember"><Github size={18}/>Elvis on GitHub</a></div>
  </div>
  <div className="partner-strip">{PARTNERS.map(([href,src,alt])=><a key={href} href={href}><img src={src} alt={alt}/></a>)}</div>
 </footer>
}
