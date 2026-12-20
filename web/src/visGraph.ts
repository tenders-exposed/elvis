import type {GraphEdge,GraphNode,Settings} from './types'
import {flagName} from './flags'

/** The network as Elvis 1 drew it with vis.js: the same options, colours and data mapping. */

export type Theme='dark'|'light'

const INK={dark:'rgba(255, 255, 255, .5)',light:'rgba(26, 26, 28, .6)'}
const LINK={dark:{color:'#313939',highlight:'#b1b1b1'},light:{color:'#c9cdcd',highlight:'#4e4e4e'}}
export const COLOURS={supplier:'rgb(36, 243, 255)',buyer:'rgb(246, 49, 136)'}
export const BACKGROUND={dark:'#1a1a1c',light:'#f7f7f8'}
/** Connections with red flags: the theme's link colours with a slight red tint. */
export const FLAGGED={dark:{color:'#4a3135',highlight:'#d9a3a8'},light:{color:'#e2c3c6',highlight:'#8e4a51'}}

// app/controllers/network/show.js networkOptions in Elvis 1
/** Above 6 connections per entity on average, Elvis 1's damping (0.09) leaves the network
 *  oscillating for ever, every node at vis's speed limit; 0.4 lets it come to rest. */
export const DENSE_DAMPING=.4
export const dense=(nodes:number,edges:number)=>nodes>0&&2*edges/nodes>6

export function visOptions(theme:Theme,large=false,crowded=false){
 return {
  nodes:{shape:'dot',scaling:{min:5,max:30},font:{face:'Roboto Condensed',size:9,color:INK[theme]}},
  edges:{
   arrows:{to:{enabled:true,scaleFactor:.1},middle:{enabled:false,scaleFactor:.1},from:{enabled:false,scaleFactor:.1}},
   color:{...LINK[theme]},
   font:{face:'Roboto Condensed',size:8,color:INK[theme],strokeWidth:0},
   scaling:{label:{enabled:false}},
   smooth:large?{enabled:true,type:'continuous',roundness:.5}:{enabled:true,type:'dynamic',roundness:.5},
  },
  layout:{improvedLayout:true},
  physics:{
   enabled:true,maxVelocity:50,minVelocity:.1,solver:'barnesHut',timestep:.3,adaptiveTimestep:true,
   barnesHut:{gravitationalConstant:-2000,springConstant:.04,damping:crowded?DENSE_DAMPING:.09},
   stabilization:{enabled:true,iterations:1000,updateInterval:100,onlyDynamicEdges:false,fit:true},
  },
  // Elvis 1 restyled vis's zoom buttons into its right-hand rail; this app draws that rail itself.
  interaction:{hover:true,hoverConnectedEdges:true,navigationButtons:false,keyboard:false,multiselect:true},
 }
}

// app/transforms/nodes.js: bidders cyan, buyers magenta
export function visNodes(nodes:GraphNode[],settings:Settings){
 return nodes.map(n=>({id:n.id,label:n.name,type:n.type,color:n.type==='buyer'?COLOURS.buyer:COLOURS.supplier,
  value:settings.nodeSize==='count'?n.count:Math.max(0,n.value)}))
}

// app/models/network.js flaggedEdges: one ⚑ per flag as the label, the flag names as the title
export function visEdges(edges:GraphEdge[],settings:Settings,theme:Theme){
 return edges.map(e=>{
  const flags=e.flags??[]
  return {id:e.id,from:e.source,to:e.target,value:settings.edgeSize==='count'?e.count:Math.max(0,e.value),
   label:flags.length?'⚑'.repeat(flags.length):undefined,title:flags.length?flags.map(flagName).join(', '):undefined,
   color:flags.length?{...FLAGGED[theme]}:undefined}
 })
}

export type Range={minX:number,maxX:number,minY:number,maxY:number}
/** vis's Network.fit (a 10% margin, at most scale 1), into the part of the canvas that panels
 *  `inset` px wide on its left leave visible: vis's moveTo centres position shifted by offset. */
export function fitView(range:Range,width:number,height:number,inset:number){
 const visible=Math.max(1,width-inset)
 const x=visible/(Math.abs(range.maxX-range.minX)*1.1),y=height/(Math.abs(range.maxY-range.minY)*1.1)
 const scale=Math.min(1,x<=y?x:y)
 return {position:{x:(range.minX+range.maxX)/2,y:(range.minY+range.maxY)/2},scale,offset:{x:inset/2,y:0}}
}
