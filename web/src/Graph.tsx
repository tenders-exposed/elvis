import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { DataSet, Network, type IdType } from 'vis-network/standalone'
import type { GraphNode, GraphEdge, Settings } from './types'
import { defaultSettings } from './draft'
import { BACKGROUND, FLAGGED, dense, fitView, visEdges, visNodes, visOptions, type Range } from './visGraph'
import type { LayoutMessage } from './layout'
import { useTheme } from './theme'
import './Graph.css'

type Props = {
  nodes:GraphNode[]
  edges:GraphEdge[]
  selected:string[]
  /** A selected connection (a tender row): selected in the network, as Elvis 1's selectEdges. */
  edge?:string|null
  onSelect:(id:string|null,multi:boolean)=>void
  onEdge:(id:string)=>void
  settings?:Settings
  /** Width in px of the panels covering the canvas on its left: fits keep the network beside them. */
  inset?:()=>number
  ref?:Ref<GraphHandle>
}
export type GraphHandle = {
  /** Draws the whole network, fitted, into a width × height PNG and downloads it. */
  exportPng:(width:number,height:number)=>void
  fit:()=>void
  zoom:(factor:number)=>void
  /** Elvis 1's sidebar zoom-to: one node is focused at scale 1, several are fitted, animated.
   *  `inset` is the width of left-hand panels covering the canvas. */
  focus:(ids:string[],inset?:number)=>void
  /** Elvis 1's "Stop movement": turns physics off or back on; returns whether it is now on. */
  physics:()=>boolean
  size:()=>{width:number,height:number}
}
/** Above this many connections, edges stop carrying their own physics bodies (smooth: continuous)
 *  and vis's physics runs in a worker (physics.ts, step for step the same) instead of on the page. */
const LARGE=1500
/** How long a network may keep moving after its stabilization before it is frozen, as if "Stop
 *  movement" had been pressed: a network that never comes to rest would otherwise run vis's
 *  physics on the page for ever. The worker keeps the same limit (layout.ts). */
const SETTLE_MS=30000
type Body = { body:{ nodes:Record<string,{x:number,y:number}|undefined> } }
type Info = { ms:number, iterations:number, nodes:number, edges:number }

/** The network, drawn by vis.js with Elvis 1's options (app/controllers/network/show.js). */
export default function Graph({nodes,edges,selected,edge,onSelect,onEdge,settings=defaultSettings,inset,ref}: Props) {
  const box=useRef<HTMLDivElement>(null)
  const vis=useRef<Network|null>(null)
  const theme=useTheme(s=>s.theme)
  const [progress,setProgress]=useState(0)
  const [info,setInfo]=useState<Info|null>(null)
  const moving=useRef(true)
  const count=useRef(0)
  // The worker laying out a large network: 'stabilizing' behind the loading bar, then 'live'.
  const worker=useRef<{worker:Worker,phase:'stabilizing'|'live'}|null>(null)
  const stopWorker=()=>{ worker.current?.worker.terminate(); worker.current=null }
  /** Hands the network back to vis, whose physics then runs as in Elvis 1. */
  // A network vis lays out itself (not large) is frozen if it has not come to rest in time.
  const settle=useRef(0)
  const freeze=()=>{
    clearTimeout(settle.current)
    moving.current=false
    vis.current?.setOptions({physics:{enabled:false}})
  }
  const release=()=>{
    stopWorker()
    if(moving.current) vis.current?.setOptions({physics:{enabled:true}})
  }
  const handlers=useRef({onSelect,onEdge,inset})
  handlers.current={onSelect,onEdge,inset}
  const edgeSet=useRef<DataSet<object>|null>(null)
  /** vis's fit, into the canvas the panels leave visible: all nodes, or these. */
  function fitVisible(ids?:string[],animation=false) {
    const network=vis.current
    if(!network) return
    const range:Range={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity}
    for(const id of ids??Object.keys(network.getPositions())) {
      const box=network.getBoundingBox(id)
      if(!box) continue
      range.minX=Math.min(range.minX,box.left); range.maxX=Math.max(range.maxX,box.right)
      range.minY=Math.min(range.minY,box.top); range.maxY=Math.max(range.maxY,box.bottom)
    }
    if(!Number.isFinite(range.minX)) return
    const {width,height}=size()
    const panels=Math.min(handlers.current.inset?.()??0,width*.7)
    network.moveTo({...fitView(range,width,height,panels),animation})
  }

  useEffect(()=>{
    const network=new Network(box.current!,{nodes:new DataSet<object>([]),edges:new DataSet<object>([])},visOptions(useTheme.getState().theme))
    let started=0,total=0
    // vis starts simulating: after loading, a drag, or "Stop movement" pressed again
    network.on('startStabilizing',()=>{
      started=performance.now()
      clearTimeout(settle.current)
      settle.current=window.setTimeout(freeze,SETTLE_MS)
    })
    network.on('stabilizationProgress',({iterations,total:of}:{iterations:number,total:number})=>{
      total=of
      setProgress(Math.round(iterations/of*100))
    })
    network.on('stabilizationIterationsDone',()=>{
      clearTimeout(settle.current)
      settle.current=window.setTimeout(freeze,SETTLE_MS)
      setProgress(100)
      fitVisible()
      setInfo({ms:Math.ceil(performance.now()-started),iterations:total,
        nodes:Object.keys(network.getPositions()).length,edges:count.current})
    })
    network.on('stabilized',()=>clearTimeout(settle.current))
    network.on('click',({nodes,edges,event}:{nodes:IdType[],edges:IdType[],event:{srcEvent:MouseEvent}})=>{
      const e=event.srcEvent, multi=!!(e?.shiftKey||e?.metaKey||e?.ctrlKey)
      if(nodes.length) handlers.current.onSelect(String(nodes[0]),multi)
      else if(edges.length) handlers.current.onEdge(String(edges[0]))
      else handlers.current.onSelect(null,false)
    })
    // Grabbing a node while the worker settles the network hands it back to vis at once.
    network.on('dragStart',({nodes}:{nodes:IdType[]})=>{ if(nodes.length&&worker.current?.phase==='live') release() })
    vis.current=network
    if(import.meta.env.DEV) Object.assign(window,{__vis:network})
    return ()=>{ clearTimeout(settle.current); stopWorker(); network.destroy(); vis.current=null }
  },[])

  // New data restarts the stabilization, with its loading bar, as a new Elvis 1 network did.
  useEffect(()=>{
    const network=vis.current!
    const started=performance.now()
    stopWorker()
    clearTimeout(settle.current)
    count.current=edges.length
    setProgress(0)
    setInfo(null)
    moving.current=true
    const large=edges.length>LARGE
    const options=visOptions(theme,large,dense(nodes.length,edges.length))
    network.setOptions({physics:{enabled:!large,barnesHut:options.physics.barnesHut},edges:{smooth:options.edges.smooth}})
    edgeSet.current=new DataSet<object>(visEdges(edges,settings,useTheme.getState().theme))
    network.setData({nodes:new DataSet<object>(visNodes(nodes,settings)),edges:edgeSet.current})
    if(!large) return
    // vis has placed the nodes; its stabilization continues from there in the worker, in vis's node
    // and edge order, so that the result is the one vis would reach.
    const ids=nodes.map(n=>n.id),index=new Map(ids.map((id,i)=>[id,i]))
    const start=network.getPositions(ids)
    const x=Float64Array.from(ids,id=>start[id].x),y=Float64Array.from(ids,id=>start[id].y)
    const links:number[]=[]
    for(const e of edges) {
      const a=index.get(e.source),b=index.get(e.target)
      if(a!==undefined&&b!==undefined&&a!==b) links.push(a,b)
    }
    const bodies=(network as unknown as Body).body.nodes
    const apply=(px:Float64Array,py:Float64Array)=>{
      ids.forEach((id,i)=>{ const n=bodies[id]; if(n){ n.x=px[i]; n.y=py[i] } })
      network.redraw()
    }
    // Frames arrive faster than a big network can be drawn: draw only the latest, once per frame.
    let pending:[Float64Array,Float64Array]|null=null,raf=0
    const later=(px:Float64Array,py:Float64Array)=>{
      pending=[px,py]
      raf||=requestAnimationFrame(()=>{ raf=0; if(pending&&worker.current===job) apply(...pending); pending=null })
    }
    const job={worker:new Worker(new URL('./layout.worker.ts',import.meta.url),{type:'module'}),phase:'stabilizing' as 'stabilizing'|'live'}
    worker.current=job
    job.worker.onmessage=({data:m}:MessageEvent<LayoutMessage>)=>{
      if(worker.current!==job) return
      if(m.kind==='progress') setProgress(Math.min(99,Math.round(m.done/m.total*100)))
      else if(m.kind==='stabilized') {
        apply(m.x,m.y)
        fitVisible()
        setProgress(100)
        setInfo({ms:Math.ceil(performance.now()-started),iterations:m.iterations,nodes:ids.length,edges:edges.length})
        job.phase='live'
        if(!moving.current) stopWorker()
      }
      else if(m.kind==='frame') later(m.x,m.y)
      else {
        cancelAnimationFrame(raf)
        apply(m.x,m.y)
        // At rest: vis takes over, as in Elvis 1. Out of time: frozen, until "Stop movement" is pressed again.
        if(m.stable) release()
        else { stopWorker(); moving.current=false }
      }
    }
    job.worker.postMessage({x,y,links:Uint32Array.from(links),iterations:1000,options:{damping:options.physics.barnesHut.damping},maxMs:SETTLE_MS},[x.buffer,y.buffer])
    return ()=>{ cancelAnimationFrame(raf); stopWorker() }
  },[nodes,edges,settings]) // eslint-disable-line react-hooks/exhaustive-deps

  // Only on a theme switch: the network was created with the theme's colours, and re-applying
  // them walks every edge, which on a big network costs a visible fraction of a second.
  const painted=useRef(useTheme.getState().theme)
  useEffect(()=>{
    if(painted.current===theme) return
    painted.current=theme
    const {nodes,edges}=visOptions(theme)
    vis.current?.setOptions({nodes:{font:nodes.font},edges:{color:edges.color,font:edges.font}})
    edgeSet.current?.update(edgeSet.current.get({filter:e=>'color' in e&&!!(e as {color?:object}).color}).map(e=>({...e,color:{...FLAGGED[theme]}})))
  },[theme])

  useEffect(()=>{
    const known=new Set(nodes.map(n=>n.id)), links=new Set(edges.map(e=>e.id))
    vis.current?.setSelection({nodes:selected.filter(id=>known.has(id)),edges:edge&&links.has(edge)?[edge]:[]},{unselectAll:true,highlightEdges:true})
  },[selected,edge,nodes,edges])

  useEffect(()=>{
    if(!info) return
    const timer=setTimeout(()=>setInfo(null),6000)
    return ()=>clearTimeout(timer)
  },[info])

  function size() {
    return {width:box.current?.clientWidth??0,height:box.current?.clientHeight??0}
  }
  function focus(ids:string[],inset=0) {
    const network=vis.current
    if(!network||!ids.length) return
    const animation=!matchMedia('(prefers-reduced-motion: reduce)').matches
    if(ids.length===1) network.focus(ids[0],{scale:1,offset:{x:Math.min(inset,size().width*.7)/2,y:0},animation})
    else fitVisible(ids,animation)
  }
  function exportPng(width:number,height:number) {
    const network=vis.current
    if(!network) return
    // A second, still network of the requested size, laid out where this one is now.
    const holder=document.createElement('div')
    Object.assign(holder.style,{position:'fixed',left:'-100000px',top:'0',width:width+'px',height:height+'px'})
    document.body.appendChild(holder)
    const positions=network.getPositions()
    const options=visOptions(theme)
    const copy=new Network(holder,{
      nodes:new DataSet<object>(visNodes(nodes,settings).map(n=>({...n,...positions[n.id]}))),
      edges:new DataSet<object>(visEdges(edges,settings,theme)),
    },{...options,physics:{enabled:false},interaction:{...options.interaction,hover:false}})
    copy.once('afterDrawing',()=>{
      const source=holder.querySelector('canvas')!
      const image=document.createElement('canvas')
      image.width=width
      image.height=height
      const ctx=image.getContext('2d')!
      ctx.fillStyle=BACKGROUND[theme]
      ctx.fillRect(0,0,width,height)
      ctx.drawImage(source,0,0,width,height)
      copy.destroy()
      holder.remove()
      image.toBlob(blob=>{
        if(!blob) return
        const link=document.createElement('a')
        link.download='elvis-network.png'
        link.href=URL.createObjectURL(blob)
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      })
    })
    copy.fit()
    copy.redraw()
  }
  useImperativeHandle(ref,()=>({
    exportPng,
    focus,
    size,
    fit:()=>fitVisible(undefined,!matchMedia('(prefers-reduced-motion: reduce)').matches),
    zoom:(factor:number)=>{
      const network=vis.current
      if(network) network.moveTo({scale:network.getScale()*factor,animation:{duration:250,easingFunction:'easeInOutQuad'}})
    },
    physics:()=>{
      moving.current=!moving.current
      if(worker.current) {
        // still laid out by the worker: stopping ends its live phase (the stabilization finishes first)
        if(!moving.current&&worker.current.phase==='live') stopWorker()
      } else vis.current?.setOptions({physics:{enabled:moving.current}})
      return moving.current
    },
  }))

  return <div className="elvis-graph">
    {/* hidden until laid out, as vis itself blocks drawing while it stabilizes */}
    <div ref={box} className={'vis-holder'+(progress<100&&nodes.length>0?' laying-out':'')} role="application" aria-label="Procurement network" />
    {progress<100&&nodes.length>0&&<div className="graph-loading" role="status">
      <p>Please wait, the network is being loaded...</p>
      <div className="graph-progress"><span style={{width:progress+'%'}}/></div>
      <small>{progress}%</small>
    </div>}
    {info&&<div className="graph-info" role="status">
      <p>Network info</p>
      <dl>
        <dt>Stabilization</dt><dd>{info.ms} ms</dd>
        <dt>Iterations</dt><dd>{info.iterations}</dd>
        <dt>Nodes</dt><dd>{info.nodes}</dd>
        <dt>Edges</dt><dd>{info.edges}</dd>
      </dl>
    </div>}
  </div>
}
