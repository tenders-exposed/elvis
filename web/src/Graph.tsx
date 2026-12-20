import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type KeyboardEvent, type Ref } from 'react'
import { Download, Maximize, Minus, Plus, Type } from 'lucide-react'
import type { GraphNode, GraphEdge, Settings } from './types'
import { defaultSettings } from './draft'
import { buildNetwork, easeInOut, fitView, focusView, tweenView, zoomAt, type Vertex, type XY } from './graphLayout'
import { locate, paint, palettes, type Hit } from './graphScene'
import { useTheme } from './theme'
import './Graph.css'

type Props = {
  nodes:GraphNode[]
  edges:GraphEdge[]
  selected:string[]
  /** A selected connection: drawn active, with only its two ends lit. */
  edge?:string|null
  onSelect:(id:string|null,multi:boolean)=>void
  onEdge:(id:string)=>void
  settings?:Settings
  /** false hides the built-in zoom/label/download bar, for pages with their own controls */
  controls?:boolean
  ref?:Ref<GraphHandle>
}
export type GraphHandle = {
  /** Paints the whole network, fitted, into a width × height PNG and downloads it. */
  exportPng:(width:number,height:number)=>void
  fit:()=>void
  zoom:(factor:number)=>void
  /** Move the camera to these nodes, keeping clear of left-hand panels `inset` px wide. */
  focus:(ids:string[],inset?:number)=>void
  size:()=>{width:number,height:number}
}

type Gesture = { start: XY; hit: Hit; dragged: boolean }
function midpoint(a:XY,b:XY) {
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}
}
function distance(a:XY,b:XY) {
  return Math.hypot(a.x-b.x,a.y-b.y)
}

export default function Graph({nodes,edges,selected,edge:picked,onSelect,onEdge,settings=defaultSettings,controls=true,ref}: Props) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const [size,setSize]=useState({width:0,height:0})
  const portrait=size.width<size.height*.95
  const network=useMemo(()=>buildNetwork(nodes,edges,portrait,settings),[nodes,edges,portrait,settings])
  const [view,setView]=useState({x:0,y:0,scale:1})
  const [labels,setLabels]=useState(true)
  const [hover,setHover]=useState<Hit>(null)
  const pointers=useRef(new Map<number,XY>())
  const gesture=useRef<Gesture|null>(null)
  const [dragging,setDragging]=useState(false)
  const palette=palettes[useTheme(s=>s.theme)]
  // An animated camera move in progress (the sidebar's crosshair); any user gesture stops it.
  const flight=useRef<number|null>(null)
  const land=()=>{if(flight.current!=null){cancelAnimationFrame(flight.current);flight.current=null}}
  useEffect(()=>land,[])

  useLayoutEffect(()=>{
    const el=canvas.current!
    const observer=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect
      if(width && height) setSize({width,height})
    })
    observer.observe(el)
    function wheel(event:WheelEvent) {
      event.preventDefault()
      land()
      const unit=event.deltaMode===0?1:16
      const factor=Math.exp(Math.max(-.5,Math.min(.5,-event.deltaY*unit*.002)))
      setView(v=>zoomAt(v,{x:event.offsetX,y:event.offsetY},factor))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>{
      el.removeEventListener('wheel',wheel)
      observer.disconnect()
    }
  },[])
  useLayoutEffect(()=>{
    land()
    setView(fitView(network.points,size.width,size.height))
    setHover(null)
  },[network,size])
  useLayoutEffect(()=>{
    const el=canvas.current!
    const ratio=Math.max(1,window.devicePixelRatio)
    const w=Math.round(size.width*ratio),h=Math.round(size.height*ratio)
    if(el.width!==w||el.height!==h) {
      el.width=w
      el.height=h
    }
    const ctx=el.getContext('2d')
    if(ctx) paint(ctx,network,view,size,selected,hover,labels,ratio,palette,picked)
  },[network,view,size,selected,hover,labels,palette,picked])

  function activate(hit:Hit,multi:boolean) {
    if(hit?.kind==='edge') onEdge(hit.id)
    else onSelect(hit?.id??null,multi)
  }
  function position(e:PointerEvent<HTMLCanvasElement>) {
    const rect=e.currentTarget.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  function down(e:PointerEvent<HTMLCanvasElement>) {
    land()
    if(e.button!==0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const start=position(e)
    pointers.current.set(e.pointerId,start)
    if(pointers.current.size===1) {
      const hit=locate(network,view,start)
      gesture.current={ start,hit,dragged:false }
      setHover(hit)
    } else {
      gesture.current={ start,hit:null,dragged:true }
      setHover(null)
    }
  }
  function move(e:PointerEvent<HTMLCanvasElement>) {
    const pos=position(e)
    const prev=pointers.current.get(e.pointerId)
    const action=gesture.current
    if(!prev || !action) {
      const hit=locate(network,view,pos)
      if(hit?.id!==hover?.id || hit?.kind!==hover?.kind) setHover(hit)
      return
    }
    if(!action.dragged && distance(action.start,pos)<4) return
    action.dragged=true
    setDragging(true)
    pointers.current.set(e.pointerId,pos)
    const other=Array.from(pointers.current.entries()).find(([id])=>id!==e.pointerId)?.[1]
    if(other) {
      const anchor=midpoint(prev,other)
      const factor=distance(pos,other)/Math.max(1,distance(prev,other))
      setView(v=>{
        const next=zoomAt(v,anchor,factor)
        return {...next,x:next.x+(pos.x-prev.x)/2,y:next.y+(pos.y-prev.y)/2}
      })
      return
    }
    const vertex=action.hit?.kind==='vertex' && network.byId.get(action.hit.id)
    if(vertex) {
      vertex.x+=(pos.x-prev.x)/view.scale
      vertex.y+=(pos.y-prev.y)/view.scale
      setView(v=>({...v}))
    } else {
      setView(v=>({...v,x:v.x+pos.x-prev.x,y:v.y+pos.y-prev.y}))
    }
  }
  function up(e:PointerEvent<HTMLCanvasElement>) {
    if(!pointers.current.delete(e.pointerId)||pointers.current.size) return
    const action=gesture.current
    gesture.current=null
    setDragging(false)
    setHover(null)
    if(e.type==='pointerup' && action && !action.dragged)
      activate(action.hit,e.shiftKey||e.metaKey||e.ctrlKey)
  }
  function fit() {
    land()
    setView(fitView(network.points,size.width,size.height))
  }
  function zoom(factor:number) {
    land()
    setView(v=>zoomAt(v,{x:size.width/2,y:size.height/2},factor))
  }
  function keydown(e:KeyboardEvent) {
    const items: Hit[]= [
      ...network.points.map(({id})=>({id,kind:'vertex' as const})),
      ...network.links.map(({id})=>({id,kind:'edge' as const})),
    ]
    if(e.key.startsWith('Arrow') && items.length) {
      const direction=['ArrowRight','ArrowDown'].includes(e.key)?1:-1
      const index=items.findIndex(i=>i?.id===hover?.id && i?.kind===hover?.kind)
      setHover(items[index<0?0:(index+items.length+direction)%items.length])
    } else if(e.key==='Enter'||e.key===' ') activate(hover,e.shiftKey||e.metaKey||e.ctrlKey)
    else if(e.key==='Escape') { setHover(null); onSelect(null,false) }
    else if(e.key==='+'||e.key==='=') zoom(1.25)
    else if(e.key==='-') zoom(.8)
    else if(e.key==='0') fit()
    else return
    e.preventDefault()
  }
  function save(image:HTMLCanvasElement) {
    image.toBlob(blob=>{
      if(!blob) return
      const link=document.createElement('a')
      link.download='elvis-network.png'
      link.href=URL.createObjectURL(blob)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    })
  }
  function download() {
    const image=document.createElement('canvas')
    image.width=size.width*2
    image.height=size.height*2
    paint(image.getContext('2d')!,network,view,size,selected,null,labels,2,palette,picked)
    save(image)
  }
  function exportPng(width:number,height:number) {
    const image=document.createElement('canvas')
    image.width=width
    image.height=height
    paint(image.getContext('2d')!,network,fitView(network.points,width,height),{width,height},selected,null,labels,1,palette,picked)
    save(image)
  }
  function focus(ids:string[],inset=0) {
    const points=ids.map(id=>network.byId.get(id)).filter((p):p is Vertex=>!!p)
    land()
    const from=view,to=focusView(points,from,size.width,size.height,Math.min(inset,size.width*.7))
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return setView(to)
    const start=performance.now(),duration=750
    const step=(now:number)=>{
      const t=Math.min(1,(now-start)/duration)
      setView(tweenView(from,to,easeInOut(t),size.width,size.height))
      flight.current=t<1?requestAnimationFrame(step):null
    }
    flight.current=requestAnimationFrame(step)
  }
  useImperativeHandle(ref,()=>({exportPng,fit,zoom,focus,size:()=>size}))
  const edge=hover?.kind==='edge'?network.links.find(l=>l.id===hover.id):null
  const title=edge?edge.source.name+' → '+edge.target.name:hover?network.byId.get(hover.id)?.name:undefined
  return <div className="elvis-graph">
    <canvas ref={canvas} title={title} tabIndex={0} role="application"
      aria-label="Procurement network. Use arrow keys to browse entities and connections, Enter to select, Shift Enter to add to selection, plus and minus to zoom, and zero to fit."
      style={{cursor:dragging?'grabbing':hover?'pointer':'grab'}}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onLostPointerCapture={up}
      onPointerLeave={()=>{if(!gesture.current) setHover(null)}}
      onKeyDown={keydown} onBlur={()=>setHover(null)} />
    <span className="graph-announcement" aria-live="polite">{title}</span>
    {controls&&<div className="graph-controls" role="group" aria-label="Network controls">
      <button type="button" aria-label="Download network image" title="Download PNG" onClick={download}><Download/></button>
      <button type="button" aria-label="Show labels" title={labels?'Hide labels':'Show labels'} aria-pressed={labels} onClick={()=>setLabels(!labels)}><Type/></button>
      <span/>
      <button type="button" aria-label="Zoom out" title="Zoom out" onClick={()=>zoom(.8)}><Minus/></button>
      <button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>zoom(1.25)}><Plus/></button>
      <button type="button" aria-label="Fit network" title="Fit network" onClick={fit}><Maximize/></button>
    </div>}
  </div>
}
