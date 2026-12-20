import type {ReactNode} from 'react'
import {Bug,CircleHelp,Cog,Combine,ImageDown,Link2,Maximize,Minus,Plus,RotateCcw,SlidersHorizontal} from 'lucide-react'

export type Control='link'|'physics'|'redraw'|'fit'|'threshold'|'merge'|'export'|'debug'|'tour'|'zoom-in'|'zoom-out'
const ITEMS:[Control,string,ReactNode][]=[
 ['link','Get link',<Link2/>],['physics','Stop movement',<Cog/>],['redraw','Redraw',<RotateCcw/>],['fit','Fit network',<Maximize/>],['zoom-in','Zoom in',<Plus/>],['zoom-out','Zoom out',<Minus/>],
 ['threshold','Threshold',<SlidersHorizontal/>],['merge','Merge nodes',<Combine/>],['export','Export image',<ImageDown/>],['debug','Layout debug',<Bug/>],['tour','Tour',<CircleHelp/>],
]

/** Vertical icon stack at the right edge, after the Elvis 1 #network-controls. */
export default function Controls({onAction}:{onAction:(c:Control)=>void}){
 return <div className="net-controls" role="toolbar" aria-orientation="vertical" aria-label="Network controls">
  {ITEMS.map(([id,label,icon])=><button key={id} type="button" aria-label={label} data-tip={label} onClick={()=>onAction(id)}>{icon}</button>)}
 </div>
}
