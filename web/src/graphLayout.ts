import { MultiUndirectedGraph } from 'graphology'
import { forceSimulation, forceX, forceY, forceLink, forceManyBody, forceCollide } from 'd3-force'
import type { GraphNode, GraphEdge, Settings } from './types'
import { defaultSettings } from './draft'

export type XY = { x: number; y: number }
export type Camera = XY & { scale: number }
export type Vertex = GraphNode & XY & { radius: number }
export type Link = Omit<GraphEdge, 'source' | 'target'> & {
  source: Vertex
  target: Vertex
  bend: number
  width: number
}

export function buildNetwork(nodes: GraphNode[], edges: GraphEdge[], portrait=false, settings: Settings=defaultSettings) {
  const byCount = settings.nodeSize === 'count', edgeByCount = settings.edgeSize === 'count'
  const graph = new MultiUndirectedGraph()
  const maxValue = nodes.reduce((v,n) => Math.max(v,n.value), 1)
  const maxCount = nodes.reduce((v,n) => Math.max(v,n.count), 1)
  const maxEdge = edges.reduce((v,e) => Math.max(v,edgeByCount?e.count:e.value), 1)
  const points = nodes.map((node, i) => {
    graph.addNode(node.id)
    const money = Math.max(0,node.value) / maxValue, contracts = node.count / maxCount
    const size = byCount ? .94 * contracts + .06 * money : .94 * money + .06 * contracts
    const radius = 7 + Math.sqrt(size) * 31
    const distance = Math.sqrt(i) * 65
    return { ...node, radius, x: Math.cos(i * 2.4) * distance, y: Math.sin(i * 2.4) * distance }
  })
  const byId = new Map(points.map(n => [n.id, n]))
  const links: Link[] = []
  for (const edge of edges) {
    const source = byId.get(edge.source), target = byId.get(edge.target)
    if (!source || !target || source === target) continue
    const index = graph.edges(source.id,target.id).length
    graph.addEdgeWithKey(edge.id,source.id,target.id)
    links.push({ ...edge, source, target,
      bend: (index % 2 ? -1 : 1) * (.085 + .12 * Math.floor(index / 2)),
      width: 1 + 4 * Math.sqrt(Math.max(0,edgeByCount?edge.count:edge.value) / maxEdge),
    })
  }
  if (points.length > 1) {
    const simulation = forceSimulation<Vertex>(points).stop()
      .force('links',forceLink<Vertex, Link>(links).distance(128).strength(.21))
      .force('repel',forceManyBody().strength(-1360))
      .force('centerX',forceX().strength(.08))
      .force('centerY',forceY().strength(.13))
      .force('collision',forceCollide<Vertex>(n => n.radius + 31))
    simulation.tick(points.length > 500 ? 34 : 140)
    const span=(axis:'x'|'y')=>points.reduce((high,n)=>Math.max(high,n[axis]),-Infinity)-points.reduce((low,n)=>Math.min(low,n[axis]),Infinity)
    if ((span('x') > span('y')) === portrait) {
      for (const point of points) [point.x,point.y]=[-point.y,point.x]
    }
  }
  return { graph, points, links, byId }
}

export function fitView(points: Vertex[], width: number, height: number): Camera {
  if (!points.length) return { x:width/2,y:height/2,scale:1 }
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const {x,y,radius} of points) {
    left = Math.min(left,x-radius)
    top = Math.min(top,y-radius)
    right = Math.max(right,x+radius)
    bottom = Math.max(bottom,y+radius)
  }
  const scale = Math.max(.001, Math.min(1.45, (width - Math.min(width*.26,148))/(right-left),
    (height - Math.min(height*.32,140))/(bottom-top)))
  return {scale, x:(width - scale*(right+left))/2, y:(height - scale*(bottom+top))/2 - 4}
}

/** Bring nodes into the part of the canvas not covered by panels (left inset): one node is centred
 *  without zooming out, several are fitted. Elvis 1 did this when a sidebar row's circle was clicked. */
export function focusView(points: Vertex[], view: Camera, width: number, height: number, inset = 0): Camera {
  const visible = Math.max(1, width - inset)
  if (!points.length) return view
  if (points.length === 1) {
    const scale = Math.max(view.scale, 1), [p] = points
    return { scale, x: inset + visible/2 - p.x*scale, y: height/2 - p.y*scale }
  }
  const fitted = fitView(points, visible, height)
  return { ...fitted, x: fitted.x + inset }
}

export const easeInOut=(t:number)=>t<.5?4*t*t*t:1-(-2*t+2)**3/2

/** Camera part-way (t from 0 to 1) from one view to another: the zoom changes at a
 *  steady rate and the world point at the canvas centre travels in a straight line. */
export function tweenView(from: Camera, to: Camera, t: number, width: number, height: number): Camera {
  if (t <= 0) return from
  const centre = (v: Camera) => ({ x: (width/2 - v.x)/v.scale, y: (height/2 - v.y)/v.scale })
  const a = centre(from), b = centre(to)
  const scale = from.scale * (to.scale/from.scale) ** t
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t
  return { scale, x: width/2 - x*scale, y: height/2 - y*scale }
}

export function zoomAt(view: Camera, anchor: XY, factor: number) {
  const scale = Math.max(.001,Math.min(10,view.scale*factor))
  return {scale, x:anchor.x+(view.x-anchor.x)*scale/view.scale, y:anchor.y+(view.y-anchor.y)*scale/view.scale}
}

export function controlPoint({ source:a,target:b,bend }:Link):XY {
  return { x:(a.x+b.x)/2-(b.y-a.y)*bend, y:(a.y+b.y)/2+(b.x-a.x)*bend }
}

export function pointOnCurve(link:Link,t:number):XY {
  const {source:a,target:b}=link
  const c=controlPoint(link)
  const u=1-t
  return { x:u*u*a.x+2*t*u*c.x+t*t*b.x, y:u*u*a.y+2*t*u*c.y+t*t*b.y }
}
