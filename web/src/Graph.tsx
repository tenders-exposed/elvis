import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { DataSet, Network, type IdType } from 'vis-network/standalone'
import type { GraphNode, GraphEdge, Settings } from './types'
import { defaultSettings } from './draft'
import { BACKGROUND, visEdges, visNodes, visOptions } from './visGraph'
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
type Info = { ms:number, iterations:number, nodes:number, edges:number }

/** The network, drawn by vis.js with Elvis 1's options (app/controllers/network/show.js). */
export default function Graph({nodes,edges,selected,edge,onSelect,onEdge,settings=defaultSettings,ref}: Props) {
  const box=useRef<HTMLDivElement>(null)
  const vis=useRef<Network|null>(null)
  const theme=useTheme(s=>s.theme)
  const [progress,setProgress]=useState(0)
  const [info,setInfo]=useState<Info|null>(null)
  const moving=useRef(true)
  const count=useRef(0)
  const handlers=useRef({onSelect,onEdge})
  handlers.current={onSelect,onEdge}

  useEffect(()=>{
    const network=new Network(box.current!,{nodes:new DataSet<object>([]),edges:new DataSet<object>([])},visOptions(useTheme.getState().theme))
    let started=0,total=0
    network.on('startStabilizing',()=>{ started=performance.now() })
    network.on('stabilizationProgress',({iterations,total:of}:{iterations:number,total:number})=>{
      total=of
      setProgress(Math.round(iterations/of*100))
    })
    network.on('stabilizationIterationsDone',()=>{
      setProgress(100)
      setInfo({ms:Math.ceil(performance.now()-started),iterations:total,
        nodes:Object.keys(network.getPositions()).length,edges:count.current})
    })
    network.on('click',({nodes,edges,event}:{nodes:IdType[],edges:IdType[],event:{srcEvent:MouseEvent}})=>{
      const e=event.srcEvent, multi=!!(e?.shiftKey||e?.metaKey||e?.ctrlKey)
      if(nodes.length) handlers.current.onSelect(String(nodes[0]),multi)
      else if(edges.length) handlers.current.onEdge(String(edges[0]))
      else handlers.current.onSelect(null,false)
    })
    vis.current=network
    return ()=>{ network.destroy(); vis.current=null }
  },[])

  // New data restarts the stabilization, with its loading bar, as a new Elvis 1 network did.
  useEffect(()=>{
    const network=vis.current!
    count.current=edges.length
    setProgress(0)
    setInfo(null)
    moving.current=true
    network.setOptions({physics:{enabled:true}})
    network.setData({nodes:new DataSet<object>(visNodes(nodes,settings)),edges:new DataSet<object>(visEdges(edges,settings))})
  },[nodes,edges,settings])

  useEffect(()=>{
    const {nodes,edges}=visOptions(theme)
    vis.current?.setOptions({nodes:{font:nodes.font},edges:{color:edges.color,font:edges.font}})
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
    else network.fit({nodes:ids,animation})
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
      edges:new DataSet<object>(visEdges(edges,settings)),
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
    fit:()=>vis.current?.fit({animation:true}),
    zoom:(factor:number)=>{
      const network=vis.current
      if(network) network.moveTo({scale:network.getScale()*factor,animation:{duration:250,easingFunction:'easeInOutQuad'}})
    },
    physics:()=>{
      moving.current=!moving.current
      vis.current?.setOptions({physics:{enabled:moving.current}})
      return moving.current
    },
  }))

  return <div className="elvis-graph">
    <div ref={box} className="vis-holder" role="application" aria-label="Procurement network" />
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
