import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {Flag} from 'lucide-react'
import {flagName,fruit} from '../flags'

/** Click to open, as Elvis 1's tooltip-on-element: closes on a click elsewhere or Escape. */
function Popover({label,trigger,className,children}:{label:string,trigger:ReactNode,className?:string,children:ReactNode}){
 const [open,setOpen]=useState(false),root=useRef<HTMLSpanElement>(null),panel=useRef<HTMLSpanElement>(null)
 const [at,setAt]=useState<CSSProperties>({})
 // In the page body, fixed to the window: neither a scrolling table nor a blurred panel can clip or shift it.
 function toggle(){
  const r=root.current?.getBoundingClientRect()
  if(r){
   const left=Math.min(Math.max(8,r.left+r.width/2-130),innerWidth-268)
   setAt(r.top>160?{left,bottom:innerHeight-r.top+8}:{left,top:r.bottom+8})
  }
  setOpen(!open)
 }
 useEffect(()=>{
  if(!open)return
  const close=()=>setOpen(false)
  const scrolled=(e:Event)=>{if(!panel.current?.contains(e.target as Node))close()}
  addEventListener('scroll',scrolled,true);addEventListener('resize',close)
  const away=(e:Event)=>{const t=e.target as Node;if(!root.current?.contains(t)&&!panel.current?.contains(t))setOpen(false)}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)}
  document.addEventListener('pointerdown',away);document.addEventListener('keydown',key)
  return ()=>{document.removeEventListener('pointerdown',away);document.removeEventListener('keydown',key);removeEventListener('scroll',scrolled,true);removeEventListener('resize',close)}
 },[open])
 return <span ref={root} className={'popover-anchor '+(className??'')}>
  <button type="button" className="popover-trigger" aria-label={label} aria-expanded={open} onClick={toggle}>{trigger}</button>
  {open&&createPortal(<span ref={panel} className="popover" role="tooltip" style={at}>{children}</span>,document.body)}
 </span>
}

const ReadMore=()=><Link to="/about" target="_blank">Read more</Link>

/** An amount the source did not disclose: a fruit, as Elvis 1 printed it. */
export function Unknown({seed,euro=true}:{seed:string,euro?:boolean}){
 return <Popover className="unknown-value" label="Amount not disclosed" trigger={<>{fruit(seed)}{euro&&' €'}</>}>
  Amount not disclosed in the source data.<br/><ReadMore/>
 </Popover>
}

/** "⚑ x N" in contract tables, listing the flags on click. */
export function FlagCount({types}:{types?:string[]}){
 if(!types?.length)return null
 return <span className="flags"><Flag className="flags-icon" size={14} aria-hidden/> x <Popover className="flags-count" label={`${types.length} red flag${types.length>1?'s':''}`} trigger={types.length}>
  <span className="flags-tooltip"><b>Red flags</b>
   <ul>{types.map(t=><li key={t}><Flag size={12} aria-hidden/> {flagName(t)}</li>)}</ul>
   <ReadMore/></span>
 </Popover></span>
}

/** Red tags under a name in the detail view. */
export function FlagTags({types}:{types?:string[]}){
 return <>{(types??[]).map(t=><span key={t} className="tag redflag"><Flag size={12} aria-hidden/> {flagName(t)}</span>)}</>
}

/** Flag lines in the selection box. */
export function FlagLines({types}:{types?:string[]}){
 if(!types?.length)return null
 return <div className="flags">{types.map(t=><div key={t} className="flag"><Flag size={12} aria-hidden/> {flagName(t)}</div>)}</div>
}
