import {describe,expect,it} from 'vitest'
import {DENSE_DAMPING,dense,visEdges,visNodes,visOptions} from './visGraph'
import type {GraphEdge,GraphNode} from './types'

const nodes:GraphNode[]=[
 {id:'buyer-1',name:'City Hall',type:'buyer',value:900,count:2},
 {id:'supplier-1',name:'Roads SA',type:'supplier',value:400,count:5},
]
const edges:GraphEdge[]=[
 {id:'e1',source:'buyer-1',target:'supplier-1',value:400,count:5,tenders:['t1'],flags:['INTEGRITY_SINGLE_BID','INTEGRITY_TAX_HAVEN']},
 {id:'e2',source:'buyer-1',target:'supplier-1',value:0,count:1,tenders:['t2']},
]

describe('visOptions',()=>{
 const o=visOptions('dark')
 it('keeps the Elvis 1 physics: barnesHut, 1000 stabilization iterations reported every 100',()=>{
  expect(o.physics).toMatchObject({enabled:true,solver:'barnesHut',maxVelocity:50,minVelocity:.1,timestep:.3,adaptiveTimestep:true,
   barnesHut:{gravitationalConstant:-2000,springConstant:.04,damping:.09},
   stabilization:{enabled:true,iterations:1000,updateInterval:100,onlyDynamicEdges:false,fit:true}})
  expect(o.layout).toEqual({improvedLayout:true})
 })
 it('keeps the Elvis 1 nodes, edges and interaction',()=>{
  expect(o.nodes).toMatchObject({shape:'dot',scaling:{min:5,max:30},font:{face:'Roboto Condensed',size:9,color:'rgba(255, 255, 255, .5)'}})
  expect(o.edges).toMatchObject({arrows:{to:{enabled:true,scaleFactor:.1},middle:{enabled:false},from:{enabled:false}},
   color:{color:'#313939',highlight:'#b1b1b1'},font:{face:'Roboto Condensed',size:8,color:'rgba(255, 255, 255, .5)'},scaling:{label:{enabled:false}}})
  expect(o.interaction).toMatchObject({hover:true,hoverConnectedEdges:true,keyboard:false})
 })
 it('uses dark-on-light text and edges in light mode',()=>{
  const light=visOptions('light')
  expect(light.nodes.font.color).not.toBe(o.nodes.font.color)
  expect(light.edges.color.color).not.toBe('#313939')
 })
})

describe('visNodes',()=>{
 it('colours bidders cyan and buyers magenta, labelled by name',()=>{
  const [buyer,supplier]=visNodes(nodes,{nodeSize:'value',edgeSize:'value'})
  expect(buyer).toMatchObject({id:'buyer-1',label:'City Hall',color:'rgb(246, 49, 136)',value:900})
  expect(supplier).toMatchObject({id:'supplier-1',label:'Roads SA',color:'rgb(36, 243, 255)',value:400})
 })
 it('sizes dots by the number of contracts when asked',()=>{
  expect(visNodes(nodes,{nodeSize:'count',edgeSize:'value'}).map(n=>n.value)).toEqual([2,5])
 })
})

describe('visEdges',()=>{
 const [flagged,plain]=visEdges(edges,{nodeSize:'value',edgeSize:'count'})
 it('labels a connection with one ⚑ per flag and lists the flags as its tooltip',()=>{
  expect(flagged).toMatchObject({id:'e1',from:'buyer-1',to:'supplier-1',value:5,label:'⚑⚑',title:'Single bid, Company from a tax haven'})
  expect(plain.label).toBeUndefined()
  expect(plain.title).toBeUndefined()
 })
 it('sizes connections by money when asked',()=>{
  expect(visEdges(edges,{nodeSize:'value',edgeSize:'value'}).map(e=>e.value)).toEqual([400,0])
 })
})

describe('dense networks',()=>{
 it('are those with more than 6 connections per entity on average',()=>{
  expect(dense(278,615)).toBe(false)   // Sweden, 4.4: settles with Elvis 1's physics
  expect(dense(508,1798)).toBe(true)   // Germany, 7.1: oscillates for ever with it
  expect(dense(0,0)).toBe(false)
 })
 it('get more damping so that they come to rest; others keep Elvis 1\'s',()=>{
  expect(visOptions('dark',false,true).physics.barnesHut.damping).toBe(DENSE_DAMPING)
  expect(visOptions('dark').physics.barnesHut.damping).toBe(.09)
 })
})
