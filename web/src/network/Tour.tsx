import {useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight} from 'lucide-react'
import {Button,Modal} from '../ui'

const SLIDES=[
 ['1company.jpg','Companies are cyan circles. The bigger the circle, the more it won.'],
 ['2govermnt.jpg','Government institutions are magenta circles.'],
 ['3relationship.jpg','A line connects a government and a company that won its tenders.'],
 ['4merging.jpg','Merge circles that belong together, for example branches of one company.'],
 ['5tenders.jpg','Open a circle or a line to see the contracts behind it.'],
]
export const TOUR_KEY='elvis-tour-seen'

/** Opens once per browser on its own, and again from the Tour control. */
export function useTour(){
 const [open,setOpen]=useState(false)
 useEffect(()=>{try{if(!localStorage.getItem(TOUR_KEY))setOpen(true)}catch{/* storage blocked: skip the tour */}},[])
 function close(){setOpen(false);try{localStorage.setItem(TOUR_KEY,'1')}catch{/* ignore */}}
 return {open,show:()=>setOpen(true),close}
}

export default function Tour({close}:{close:()=>void}){
 const [i,setI]=useState(0)
 const [src,alt]=SLIDES[i]
 return <Modal title="How to read the network" close={close}>
  <figure className="tour">
   <img src={'/images/carousel/'+src} alt={alt} width={1000} height={560}/>
   <figcaption className="sr-only">{alt}</figcaption>
  </figure>
  <div className="row justify-between items-center mt-3">
   <Button variant="ghost" disabled={i===0} onClick={()=>setI(i-1)}><ArrowLeft size={16}/>Previous</Button>
   <span className="hint" aria-live="polite">{i+1} / {SLIDES.length}</span>
   {i<SLIDES.length-1?<Button variant="ghost" onClick={()=>setI(i+1)}>Next<ArrowRight size={16}/></Button>:<Button onClick={close}>Close</Button>}
  </div>
 </Modal>
}
