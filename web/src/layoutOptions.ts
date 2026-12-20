import {create} from 'zustand'
import {ELVIS_PHYSICS,type PhysicsOptions} from './physics'
import {dense} from './visGraph'

/** Everything about how a network is laid out, editable in the debug panel to try other values.
 *  ELVIS_LAYOUT is what the app does without it: Elvis 1's options and this app's additions. */
export type Solver='barnesHut'|'forceAtlas2Based'|'repulsion'
type Forces={theta:number,gravitationalConstant:number,centralGravity:number,springLength:number,springConstant:number,damping:number,avoidOverlap:number}
export type LayoutOptions={
 solver:Solver
 solvers:{barnesHut:Forces,forceAtlas2Based:Forces,repulsion:{nodeDistance:number,centralGravity:number,springLength:number,springConstant:number,damping:number}}
 /** replaces the solver's damping above 6 connections per actor on average; 0 keeps it */
 denseDamping:number
 maxVelocity:number,minVelocity:number,timestep:number,adaptiveTimestep:boolean
 stabilize:boolean,iterations:number,updateInterval:number,fit:boolean
 /** how long the network may keep moving after its stabilization before it is frozen; 0: never */
 settleSeconds:number
 smooth:'auto'|'dynamic'|'continuous'|'discrete'|'straight'
 /** above this many connections the network counts as large: continuous curves and the worker */
 largeEdges:number
 engine:'auto'|'vis'|'worker'
 improvedLayout:boolean
 /** the starting positions; null draws new ones on every redraw */
 seed:number|null
 cluster:'none'|'outliers'|'hubsize'
 /** outliers: how many rounds; hubsize: the least connections of a hub */
 clusterValue:number
}

export const ELVIS_LAYOUT:LayoutOptions={
 solver:'barnesHut',
 solvers:{
  // Elvis 1's G, spring constant and damping, vis's defaults for the rest
  barnesHut:{theta:.5,gravitationalConstant:-2000,centralGravity:.3,springLength:95,springConstant:.04,damping:.09,avoidOverlap:0},
  forceAtlas2Based:{theta:.5,gravitationalConstant:-50,centralGravity:.01,springLength:100,springConstant:.08,damping:.4,avoidOverlap:0},
  repulsion:{nodeDistance:100,centralGravity:.2,springLength:200,springConstant:.05,damping:.09},
 },
 denseDamping:.4,
 maxVelocity:50,minVelocity:.1,timestep:.3,adaptiveTimestep:true,
 stabilize:true,iterations:1000,updateInterval:100,fit:true,
 settleSeconds:30,
 smooth:'auto',largeEdges:1500,engine:'auto',improvedLayout:true,seed:null,
 cluster:'none',clusterValue:1,
}

/** What a network of this size gets from these options: vis's physics and curves, and whether the
 *  worker lays it out (only where its port of vis gives the same layout), or `why` not. */
export function plan(o:LayoutOptions,nodes:number,edges:number){
 const large=edges>o.largeEdges
 const smoothType=o.smooth==='auto'?(large||o.engine==='worker'?'continuous':'dynamic'):o.smooth
 const why=o.solver!=='barnesHut'?`${o.solver} is not in the worker`
  :o.solvers.barnesHut.avoidOverlap>0?'avoidOverlap is not in the worker'
  :smoothType==='dynamic'?'dynamic curves add bodies the worker does not have'
  :o.cluster!=='none'?'clusters are laid out by vis'
  :o.engine==='vis'?'chosen'
  :null
 const worker=!why&&(o.engine==='worker'||large)
 const forces={...o.solvers[o.solver]}
 if(o.denseDamping>0&&dense(nodes,edges)) forces.damping=o.denseDamping
 const b=o.solver==='barnesHut'?forces as Forces:o.solvers.barnesHut
 return {
  large,worker,why:worker?null:why??(large?null:'small network'),
  smooth:smoothType==='straight'?{enabled:false,type:'continuous',roundness:.5}:{enabled:true,type:smoothType,roundness:.5},
  physics:{
   enabled:!worker,maxVelocity:o.maxVelocity,minVelocity:o.minVelocity,solver:o.solver,timestep:o.timestep,adaptiveTimestep:o.adaptiveTimestep,
   [o.solver]:forces,
   stabilization:{enabled:o.stabilize,iterations:o.iterations,updateInterval:o.updateInterval,onlyDynamicEdges:false,fit:o.fit},
  } as {enabled:boolean,solver:Solver,stabilization:{enabled:boolean,iterations:number,updateInterval:number,onlyDynamicEdges:boolean,fit:boolean}}&Record<string,unknown>,
  workerOptions:{...ELVIS_PHYSICS,theta:b.theta,gravitationalConstant:b.gravitationalConstant,centralGravity:b.centralGravity,
   springLength:b.springLength,springConstant:b.springConstant,damping:forces.damping,
   maxVelocity:o.maxVelocity,minVelocity:o.minVelocity,timestep:o.timestep,adaptiveTimestep:o.adaptiveTimestep} as PhysicsOptions,
  iterations:o.stabilize?o.iterations:0,
  settleMs:o.settleSeconds>0?o.settleSeconds*1000:Infinity,
 }
}

/** The vis options of a network of this size, to paste into the code once decided. */
export function visConfig(o:LayoutOptions,nodes:number,edges:number){
 const p=plan(o,nodes,edges)
 return {
  edges:{smooth:p.smooth},
  layout:o.seed===null?{improvedLayout:o.improvedLayout}:{improvedLayout:o.improvedLayout,randomSeed:o.seed},
  physics:{...p.physics,enabled:true},
  elvis:{worker:p.worker,largeEdges:o.largeEdges,denseDamping:o.denseDamping,settleSeconds:o.settleSeconds,cluster:o.cluster,clusterValue:o.clusterValue},
 }
}

export type LastRun={engine:'vis'|'worker',seed:string,nodes:number,edges:number,ms?:number,iterations?:number,
 state:'stabilizing'|'settling'|'at rest'|'frozen',clusters?:number}

const KEY='elvis-layout'
function stored():LayoutOptions{
 try{
  const saved=JSON.parse(localStorage.getItem(KEY)??'null')
  return saved?{...ELVIS_LAYOUT,...saved,solvers:{...ELVIS_LAYOUT.solvers,...saved.solvers}}:ELVIS_LAYOUT
 }catch{return ELVIS_LAYOUT}
}
/** The debug panel's options, kept in this browser, and what the last layout did with them. */
export const useLayout=create<{options:LayoutOptions,last:LastRun|null,set:(o:LayoutOptions)=>void}>(set=>({
 options:stored(),last:null,
 set:options=>{
  try{options===ELVIS_LAYOUT?localStorage.removeItem(KEY):localStorage.setItem(KEY,JSON.stringify(options))}catch{/* private mode */}
  set({options})
 },
}))
