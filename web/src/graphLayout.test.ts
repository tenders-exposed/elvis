import {emphasis,flagSlots,locate} from './graphScene'
import { describe, expect, it } from 'vitest'
import { buildNetwork, easeInOut, fitView, focusView, pointOnCurve, tweenView, zoomAt } from './graphLayout'
import type { GraphNode, GraphEdge } from './types'

const nodes: GraphNode[] = Array.from({ length: 16 }, (_, i) => ({
  id: String(i), name: 'Entity ' + i, value: i ? i : 200, count: i ? 1 : 15,
  type: i ? 'supplier' : 'buyer',
}))
const edges: GraphEdge[] = nodes.slice(1).map(({ id }) => ({
  id: 'e' + id, source: '0', target: id, count: 1, value: +id, tenders: [],
}))

describe('network layout', () => {
  it('places a hub and its suppliers reproducibly without moving input data', () => {
    const { points, graph } = buildNetwork(nodes, edges)
    expect(points).toEqual(buildNetwork(nodes, edges).points)
    expect(nodes[0]).not.toHaveProperty('x')
    expect(graph.neighbors('0')).toHaveLength(15)
    for (const a of points) {
      for (const b of points) {
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.radius + b.radius)
      }
    }
    expect(points[0].radius).toBeGreaterThan(points[1].radius)
  })
  it('supports parallel awards and skips unavailable endpoints', () => {
    const { links } = buildNetwork(nodes.slice(0, 2), [...edges, { ...edges[0], id: 'other' }])
    expect(links).toHaveLength(2)
    expect(pointOnCurve(links[0], .5)).not.toEqual(pointOnCurve(links[1], .5))
  })
  it('fits a phone viewport including empty and isolated data', () => {
    for (const group of [[], nodes.slice(0, 1), nodes]) {
      const { points } = buildNetwork(group, [])
      const view = fitView(points, 320, 480)
      expect(view.scale).toBeGreaterThan(0)
      for (const p of points) {
        expect(Math.abs(view.x + p.x * view.scale - 160) + p.radius * view.scale).toBeLessThan(160)
        expect(Math.abs(view.y + p.y * view.scale - 240) + p.radius * view.scale).toBeLessThan(240)
      }
    }
  })
  it('rotates wide layouts into portrait orientation for phones', () => {
    const { points } = buildNetwork(nodes, edges, true)
    const span=(axis:'x'|'y')=>Math.max(...points.map(n=>n[axis]))-Math.min(...points.map(n=>n[axis]))
    expect(span('y')).toBeGreaterThan(span('x'))
  })
  it('keeps the cursor anchored when zooming', () => {
    const view = { x: 10, y: 30, scale: 2 }
    expect(zoomAt(view, { x: 50, y: 90 }, 2)).toEqual({ x: -30, y: -30, scale: 4 })
  })
})

describe('graph pointer targets', () => {
  it('distinguishes parallel curves through a pan and zoom', () => {
    const network = buildNetwork(nodes.slice(0, 2), [edges[0], { ...edges[0], id:'other' }])
    const view = { x: 45, y: 170, scale: 2.4 }
    for(const edge of network.links) {
      const {x,y}=pointOnCurve(edge,.5)
      expect(locate(network,view,{ x:view.x+x*view.scale, y:view.y+y*view.scale })).toEqual({kind:'edge',id:edge.id})
    }
  })
  it('moves the edge hit target with a dragged node',()=>{
    const network = buildNetwork(nodes.slice(0, 2), [edges[0]])
    const view={x:0,y:0,scale:1}
    const edge=network.links[0]
    const before=pointOnCurve(edge,.5)
    network.points[0].y+=500
    expect(locate(network,view,before)).toBeNull()
    expect(locate(network,view,pointOnCurve(edge,.5))).toEqual({kind:'edge',id:edge.id})
    expect(locate(network,view,network.points[0])).toEqual({kind:'vertex',id:'0'})
  })
})

describe('measure-based sizing', () => {
  const pair: GraphNode[] = [
    { id: 'busy', name: 'Busy', type: 'supplier', count: 10, value: 1 },
    { id: 'rich', name: 'Rich', type: 'supplier', count: 1, value: 1000 },
  ]
  const radius = (nodeSize: 'count' | 'value', id: string) =>
    buildNetwork(pair, [], false, { nodeSize, edgeSize: 'value' }).byId.get(id)!.radius
  it('sizes dots by number of contracts or by money', () => {
    expect(radius('count', 'busy')).toBeGreaterThan(radius('count', 'rich'))
    expect(radius('value', 'rich')).toBeGreaterThan(radius('value', 'busy'))
  })
  it('sizes lines by contracts or by money flow', () => {
    const ends: GraphNode[] = [pair[0], pair[1], { id: 'b', name: 'B', type: 'buyer', count: 11, value: 1001 }]
    const two: GraphEdge[] = [
      { id: 'many', source: 'b', target: 'busy', count: 10, value: 1, tenders: [] },
      { id: 'big', source: 'b', target: 'rich', count: 1, value: 1000, tenders: [] },
    ]
    const width = (edgeSize: 'count' | 'value', id: string) =>
      buildNetwork(ends, two, false, { nodeSize: 'value', edgeSize }).links.find(l => l.id === id)!.width
    expect(width('count', 'many')).toBeGreaterThan(width('count', 'big'))
    expect(width('value', 'big')).toBeGreaterThan(width('value', 'many'))
  })
})

describe('focusView',()=>{
 const pt=(x:number,y:number)=>({id:String(x),name:'',type:'buyer' as const,value:1,count:1,x,y,radius:10})
 it('centres one node in the visible area right of the panels, never zooming out',()=>{
  const v=focusView([pt(100,50)],{x:0,y:0,scale:.5},1000,600,400)
  expect(v.scale).toBe(1)
  expect(100*v.scale+v.x).toBeCloseTo(700)
  expect(50*v.scale+v.y).toBeCloseTo(300)
 })
 it('keeps a closer zoom when already zoomed in',()=>{
  expect(focusView([pt(0,0)],{x:0,y:0,scale:3},800,600,0).scale).toBe(3)
 })
 it('fits several nodes inside the visible area',()=>{
  const v=focusView([pt(0,0),pt(200,0)],{x:0,y:0,scale:1},1000,600,400)
  const left=-10*v.scale+v.x,right=210*v.scale+v.x
  expect(left).toBeGreaterThanOrEqual(400);expect(right).toBeLessThanOrEqual(1000)
 })
})

describe('tweenView',()=>{
 const from={x:0,y:0,scale:1},to={x:-300,y:-100,scale:4}
 it('eases in and out between 0 and 1',()=>{
  expect([easeInOut(0),easeInOut(.5),easeInOut(1)]).toEqual([0,.5,1])
  expect(easeInOut(.1)).toBeLessThan(.1);expect(easeInOut(.9)).toBeGreaterThan(.9)
 })
 it('starts and ends on the given cameras',()=>{
  expect(tweenView(from,to,0,800,600)).toEqual(from)
  const end=tweenView(from,to,1,800,600)
  expect(end.scale).toBeCloseTo(4);expect(end.x).toBeCloseTo(-300);expect(end.y).toBeCloseTo(-100)
 })
 it('zooms at a steady rate and moves the world point at the centre in a straight line',()=>{
  const mid=tweenView(from,to,.5,800,600)
  expect(mid.scale).toBeCloseTo(2)
  const centre=(v:{x:number,y:number,scale:number})=>({x:(400-v.x)/v.scale,y:(300-v.y)/v.scale})
  const a=centre(from),b=centre(to),m=centre(mid)
  expect(m.x).toBeCloseTo((a.x+b.x)/2);expect(m.y).toBeCloseTo((a.y+b.y)/2)
 })
})

describe('emphasis',()=>{
 const network=buildNetwork(nodes,edges)   // buyer 0 connected to suppliers 1..15
 it('a selected tender lights only itself and its two ends',()=>{
  const e=emphasis(network,[],null,'e1')
  expect([...e.active]).toEqual(['e1'])
  expect([...e.lit].sort()).toEqual(['0','1'])
  expect(e.related(network.links.find(l=>l.id==='e2')!)).toBe(false)
  expect(e.dim).toBe(true)
 })
 it('a selected node still lights all its connections and neighbours',()=>{
  const e=emphasis(network,['0'],null)
  expect(network.links.every(e.related)).toBe(true)
  expect(e.lit.size).toBe(16)
  expect(e.active.size).toBe(0)
 })
 it('a hovered connection is active, like a selected one',()=>{
  const e=emphasis(network,[],{kind:'edge',id:'e3'})
  expect([...e.active]).toEqual(['e3']);expect([...e.lit].sort()).toEqual(['0','3'])
 })
})

describe('flagSlots',()=>{
 it('keeps one flag mark per 28px cell, so marks never pile up',()=>{
  const at=(x:number,y:number,emphasised=false)=>({x,y,emphasised})
  expect(flagSlots([at(5,5),at(10,12),at(40,5),at(70,70)])).toEqual([0,2,3])
 })
 it('places emphasised marks first, so they win their cell',()=>{
  expect(flagSlots([{x:5,y:5,emphasised:false},{x:9,y:9,emphasised:true}])).toEqual([1])
 })
})
