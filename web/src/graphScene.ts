import { controlPoint, pointOnCurve, type buildNetwork, type Camera, type Link, type XY, type Vertex } from './graphLayout'
import { flagMarks } from './flags'

export type Network = ReturnType<typeof buildNetwork>

// Elvis 1 network colours: magenta buyers, cyan bidders, grey links on #1a1a1c.
export const palettes = {
  dark: {
    background: '#1a1a1c', grid: '#26262a', halo: '#1a1a1c', glow: 1,
    buyer: '#f0308e', supplier: '#27f0fc', buyerMuted: '#4a2236', supplierMuted: '#1d4a4e',
    link: 'rgba(192,192,192,.22)', linkDim: 'rgba(192,192,192,.06)', linkRelated: 'rgba(255,255,255,.55)', linkActive: '#ffffff',
    label: 'rgba(255,255,255,.85)', labelActive: '#ffffff', flag: '#ff0006',
  },
  light: {
    background: '#f7f7f8', grid: '#e2e2e7', halo: '#f7f7f8', glow: .45,
    buyer: '#e0247f', supplier: '#14b9c5', buyerMuted: '#f5d0e2', supplierMuted: '#c8eef1',
    link: 'rgba(26,26,28,.16)', linkDim: 'rgba(26,26,28,.05)', linkRelated: 'rgba(26,26,28,.5)', linkActive: '#1a1a1c',
    label: 'rgba(26,26,28,.85)', labelActive: '#1a1a1c', flag: '#e0000a',
  },
}
export type Palette = typeof palettes.dark
export type Hit = { kind: 'vertex' | 'edge'; id: string } | null
export type Size = { width: number; height: number }
type Box = { x: number; y: number; w: number; h: number }

export function locate(network:Network,view:Camera,mouse:XY):Hit {
  const x = (mouse.x-view.x)/view.scale, y=(mouse.y-view.y)/view.scale
  for (let i=network.points.length-1;i>=0;i--) {
    const n=network.points[i]
    if (Math.hypot(n.x-x,n.y-y)<=Math.max(n.radius+3,9/view.scale)) return {kind:'vertex',id:n.id}
  }
  let best:Hit=null, distance=6/view.scale
  for(const link of network.links) {
    // Orthogonal projection gives the curve parameter because the bend is perpendicular.
    const {source:a,target:b}=link
    const dx=b.x-a.x,dy=b.y-a.y
    const t=((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)
    if(t<0 || t>1) continue
    const p=pointOnCurve(link,t)
    const d=Math.hypot(p.x-x,p.y-y)-link.width/2
    if(d<distance) {
      best={kind:'edge',id:link.id}
      distance=d
    }
  }
  return best
}

function overlaps(a:Box,b:Box) {
  return Math.abs(a.x-b.x)*2 < a.w+b.w && Math.abs(a.y-b.y)*2 < a.h+b.h
}

function abbreviate(ctx:CanvasRenderingContext2D,name:string,width:number) {
  if(ctx.measureText(name).width<=width) return name
  let text=name
  while(text.length>1 && ctx.measureText(text+'…').width>width) text=text.slice(0,-1)
  return text.trimEnd()+'…'
}

/** What to emphasise. A selected or hovered node lights all its connections and neighbours;
 *  a selected or hovered connection (a tender) lights only itself and its two ends. */
export function emphasis(network:Network, selected:string[], hover:Hit, edge?:string|null) {
  const {graph}=network
  const anchors=new Set(selected.filter(id=>graph.hasNode(id)))
  if(hover?.kind==='vertex' && graph.hasNode(hover.id)) anchors.add(hover.id)
  const active=new Set([edge,hover?.kind==='edge'?hover.id:null].filter((id):id is string=>!!id&&graph.hasEdge(id)))
  const focus=new Set(anchors)
  if(edge&&active.has(edge)) graph.extremities(edge).forEach(id=>focus.add(id))
  const lit=new Set(focus)
  for(const id of anchors) graph.forEachNeighbor(id,neighbor=>lit.add(neighbor))
  for(const id of active) graph.extremities(id).forEach(end=>lit.add(end))
  const related=(link:Link)=>anchors.has(link.source.id)||anchors.has(link.target.id)
  return {focus,lit,active,related,dim:lit.size>0}
}

/** Which flag marks to draw: one per 28px screen cell, emphasised ones first, so that on a
 *  big network seen whole they cannot bury the graph. Returns indices into marks. */
export function flagSlots(marks:{x:number,y:number,emphasised:boolean}[], cell=28) {
  const taken=new Set<string>(),drawn:number[]=[]
  const order=marks.map((_,i)=>i).sort((a,b)=>Number(marks[b].emphasised)-Number(marks[a].emphasised)||a-b)
  for(const i of order) {
    const key=Math.floor(marks[i].x/cell)+':'+Math.floor(marks[i].y/cell)
    if(taken.has(key)) continue
    taken.add(key)
    drawn.push(i)
  }
  return drawn.sort((a,b)=>a-b)
}

export function paint(ctx:CanvasRenderingContext2D, network:Network, view:Camera, size:Size,
  selected:string[], hover:Hit, labels:boolean, pixelRatio:number, palette:Palette=palettes.dark, edge?:string|null) {
  const {width,height}=size
  const {scale}=view
  const {points,links}=network
  const {focus,lit,active:activeLinks,related:relates,dim}=emphasis(network,selected,hover,edge)

  ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0)
  ctx.fillStyle=palette.background
  ctx.fillRect(0,0,width,height)
  ctx.fillStyle=palette.grid
  ctx.beginPath()
  for(let x=view.x%22;x<width;x+=22) for(let y=view.y%22;y<height;y+=22) {
    ctx.moveTo(x+.85,y)
    ctx.arc(x,y,.85,0,Math.PI*2)
  }
  ctx.fill()
  ctx.save()
  ctx.translate(view.x,view.y)
  ctx.scale(scale,scale)
  for(const link of links) {
    const {source:a,target:b}=link
    const c=controlPoint(link)
    const active=activeLinks.has(link.id)
    const related=relates(link)
    ctx.beginPath()
    ctx.moveTo(a.x,a.y)
    ctx.quadraticCurveTo(c.x,c.y,b.x,b.y)
    ctx.lineWidth=Math.max(.65/scale,link.width)+(active?2:0)
    ctx.strokeStyle=active?palette.linkActive:related?palette.linkRelated:dim?palette.linkDim:palette.link
    ctx.stroke()
  }
  ctx.restore()
  // red flags sit on the middle of their connection
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='16px "Roboto Condensed",Arial,sans-serif'
  const flagged=[]
  for(const link of links) {
    const marks=flagMarks(link.flags)
    if(!marks) continue
    const p=pointOnCurve(link,.5),x=view.x+p.x*scale,y=view.y+p.y*scale
    if(x<-40||y<-20||x>width+40||y>height+20) continue
    flagged.push({marks,x,y,emphasised:relates(link)||activeLinks.has(link.id)})
  }
  for(const i of flagSlots(flagged)) {
    const {marks,x,y,emphasised}=flagged[i]
    ctx.globalAlpha=dim&&!emphasised?.25:1
    ctx.lineWidth=3
    ctx.strokeStyle=palette.halo
    ctx.strokeText(marks,x,y)
    ctx.fillStyle=palette.flag
    ctx.fillText(marks,x,y)
  }
  ctx.globalAlpha=1
  const visible: (Vertex & {r:number})[]=[]
  const occupied:Box[]=[]
  for(const vertex of points) {
    const {id,type,radius}=vertex
    const x=view.x+vertex.x*scale,y=view.y+vertex.y*scale,r=radius*scale
    if(x+r<0||y+r<0||x-r>width||y-r>height) continue
    visible.push({...vertex,x,y,r})
    occupied.push({x,y,w:2*r+6,h:2*r+6})
    const color=type==='buyer'?palette.buyer:palette.supplier
    const muted=dim&&!lit.has(id)
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    if(r>5) {
      ctx.lineWidth=focus.has(id)?13:9
      ctx.strokeStyle=color+(muted?'09':focus.has(id)?'38':'1b')
      ctx.stroke()
    }
    ctx.fillStyle=muted?(type==='buyer'?palette.buyerMuted:palette.supplierMuted):color
    ctx.shadowColor=muted?'transparent':color
    ctx.shadowBlur=muted?0:Math.min(18,r*.9)*palette.glow
    ctx.fill()
    ctx.shadowBlur=0
    if(focus.has(id)||vertex.members?.length) {
      ctx.beginPath()
      ctx.arc(x,y,r+4,0,Math.PI*2)
      ctx.lineWidth=2
      ctx.strokeStyle=color
      ctx.stroke()
    }
  }

  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.lineJoin='round'
  const rank=(n:Vertex)=> (focus.has(n.id)?200:lit.has(n.id)?100:0) + n.radius
  visible.sort((a,b)=>rank(b)-rank(a))
  let placed=0
  for(const n of visible) {
    const active=focus.has(n.id)
    if(!active && (!labels || placed>Math.max(5,width*height/22000) || (dim&&!lit.has(n.id)))) continue
    const fontSize=n.r>22?13:12
    ctx.font=(active?'700 ':'400 ')+(fontSize+1)+'px "Roboto Condensed",Arial,sans-serif'
    const name=abbreviate(ctx,n.name,Math.min(width-26,active?340:width<550?110:166))
    const w=ctx.measureText(name).width+14,h=fontSize+7
    const dy=n.r+h/2+7, dx=n.r+w/2+6
    const candidates=[[0,dy],[0,-dy],[dx,0],[-dx,0]]
    for(const [ox,oy] of candidates) {
      const x=Math.max(w/2,Math.min(width-w/2,n.x+ox)),y=n.y+oy
      const box={x,y,w,h}
      if(y<h/2||y>height-h/2||occupied.some(b=>overlaps(box,b))) continue
      ctx.lineWidth=5
      ctx.strokeStyle=palette.halo
      ctx.strokeText(name,x,y)
      ctx.fillStyle=active?palette.labelActive:palette.label
      ctx.fillText(name,x,y)
      occupied.push(box)
      placed++
      break
    }
  }
}
