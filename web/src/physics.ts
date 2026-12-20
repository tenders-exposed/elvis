/** vis-network's physics (PhysicsEngine with the barnesHut, spring and central gravity solvers),
 *  ported step for step onto typed arrays so that it can run in a worker. It gives the layout vis
 *  would, for edges without support nodes (smooth: continuous), and every node of mass 1. */

export type PhysicsOptions={
 gravitationalConstant:number,centralGravity:number,springLength:number,springConstant:number,damping:number,
 theta:number,maxVelocity:number,minVelocity:number,timestep:number,adaptiveTimestep:boolean,
}
// Elvis 1's networkOptions.physics, with vis defaults for what it left out
export const ELVIS_PHYSICS:PhysicsOptions={
 gravitationalConstant:-2000,centralGravity:.3,springLength:95,springConstant:.04,damping:.09,
 theta:.5,maxVelocity:50,minVelocity:.1,timestep:.3,adaptiveTimestep:true,
}

// A quadtree in flat arrays. A branch is a leaf (one body), a split (four children) or empty.
const EMPTY=0,LEAF=1,SPLIT=4

export class Physics {
 readonly x:Float64Array
 readonly y:Float64Array
 stabilized=false
 private vx:Float64Array
 private vy:Float64Array
 private fx:Float64Array
 private fy:Float64Array
 private px:Float64Array
 private py:Float64Array
 private pvx:Float64Array
 private pvy:Float64Array
 private rx:Float64Array|null=null
 private ry:Float64Array|null=null
 private timestep:number
 private adaptiveCounter=0
 private adaptiveEnabled=true
 private seed=1
 // tree
 private count=new Uint8Array(0)
 private body=new Int32Array(0)
 private child=new Int32Array(0)
 private mass=new Float64Array(0)
 private cx=new Float64Array(0)
 private cy=new Float64Array(0)
 private minX=new Float64Array(0)
 private minY=new Float64Array(0)
 private size=new Float64Array(0)
 private calc=new Float64Array(0)
 private branches=0
 private packed=new Float64Array(0)
 private links2=new Int32Array(0)

 /** exact: compute d³ with Math.pow as vis does, for results identical to vis bit for bit.
  *  Otherwise d·d·d, twice as fast; rounding then differs in the last bit, so a chaotic layout
  *  ends up arranged differently in detail, as vis's own does from one browser to another. */
 constructor(x:Float64Array,y:Float64Array,private links:Uint32Array,private o:PhysicsOptions=ELVIS_PHYSICS,private exact=false) {
  const n=x.length
  this.x=x
  this.y=y
  this.vx=new Float64Array(n); this.vy=new Float64Array(n)
  this.fx=new Float64Array(n); this.fy=new Float64Array(n)
  this.px=new Float64Array(n); this.py=new Float64Array(n)
  this.pvx=new Float64Array(n); this.pvy=new Float64Array(n)
  this.timestep=o.timestep
  this.grow(Math.max(64,n*8))
 }

 /** PhysicsEngine.physicsTick: one iteration, with vis's adaptive timestep. */
 tick() {
  if(this.stabilized) return
  if(this.o.adaptiveTimestep&&this.adaptiveEnabled) {
   if(this.adaptiveCounter%3===0) {
    this.timestep*=2
    this.step()
    this.revert()
    this.timestep*=.5
    this.step()
    this.step()
    this.adjustTimestep()
   } else this.step()
   this.adaptiveCounter++
  } else {
   this.timestep=this.o.timestep
   this.step()
  }
  if(this.stabilized) this.revert()
 }

 /** Iterates like vis's stabilize(): until stable or out of iterations. Returns the iterations run. */
 stabilize(iterations:number,progress?:(done:number)=>void,every=50) {
  let done=0
  while(!this.stabilized&&done<iterations) {
   this.tick()
   done++
   if(progress&&done%every===0) progress(done)
  }
  return done
 }

 /** PhysicsEngine.physicsStep */
 step() {
  this.centralGravity()
  this.repulsion()
  this.springs()
  this.move()
 }

 private adjustTimestep() {
  if(this.stepQuality()) this.timestep*=1.2
  else if(this.timestep/1.2<this.o.timestep) this.timestep=this.o.timestep
  else {
   this.adaptiveCounter=-1
   this.timestep=Math.max(this.o.timestep,this.timestep/1.2)
  }
 }

 private stepQuality() {
  const {x,y,rx,ry}=this
  if(!rx||!ry) return true
  for(let i=0;i<x.length;i++) if(Math.sqrt(Math.pow(x[i]-rx[i],2)+Math.pow(y[i]-ry[i],2))>.3) return false
  return true
 }

 private revert() {
  const {x,y,vx,vy,px,py,pvx,pvy}=this
  this.rx=Float64Array.from(x)
  this.ry=Float64Array.from(y)
  vx.set(pvx); vy.set(pvy); x.set(px); y.set(py)
 }

 private centralGravity() {
  const {x,y,fx,fy}=this,g=this.o.centralGravity
  for(let i=0;i<x.length;i++) {
   const dx=-x[i],dy=-y[i],d=Math.sqrt(dx*dx+dy*dy),f=d===0?0:g/d
   fx[i]=dx*f
   fy[i]=dy*f
  }
 }

 private springs() {
  const {x,y,fx,fy,links}=this,k=this.o.springConstant,length=this.o.springLength*1.5
  for(let e=0;e<links.length;e+=2) {
   const a=links[e],b=links[e+1]
   if(a===b) continue
   const dx=x[a]-x[b],dy=y[a]-y[b],d=Math.max(Math.sqrt(dx*dx+dy*dy),.01),f=k*(length-d)/d
   fx[a]+=dx*f; fy[a]+=dy*f
   fx[b]-=dx*f; fy[b]-=dy*f
  }
 }

 private move() {
  const {x,y,vx,vy,fx,fy,px,py,pvx,pvy}=this,{damping,maxVelocity,minVelocity}=this.o,t=this.timestep,max=maxVelocity||1e9
  let fastest=0,total=0
  for(let i=0;i<x.length;i++) {
   px[i]=x[i]; py[i]=y[i]; pvx[i]=vx[i]; pvy[i]=vy[i]
   let v=vx[i]+(fx[i]-damping*vx[i])*t
   if(Math.abs(v)>max) v=v>0?max:-max
   vx[i]=v
   x[i]+=v*t
   v=vy[i]+(fy[i]-damping*vy[i])*t
   if(Math.abs(v)>max) v=v>0?max:-max
   vy[i]=v
   y[i]+=v*t
   const speed=Math.sqrt(Math.pow(vx[i],2)+Math.pow(vy[i],2))
   if(speed>fastest) fastest=speed
   total+=speed
  }
  this.adaptiveEnabled=total/x.length<5
  this.stabilized=fastest<minVelocity
 }

 // BarnesHutSolver

 private random() {
  // vis uses a seeded Alea; any small deterministic jitter does the same job
  this.seed=(this.seed*16807)%2147483647
  return this.seed/2147483647
 }

 private grow(capacity:number) {
  const copy=<T extends Float64Array|Int32Array|Uint8Array>(old:T,make:(n:number)=>T)=>{const next=make(capacity);next.set(old);return next}
  this.count=copy(this.count,n=>new Uint8Array(n))
  this.body=copy(this.body,n=>new Int32Array(n))
  this.child=copy(this.child,n=>new Int32Array(n))
  this.mass=copy(this.mass,n=>new Float64Array(n))
  this.cx=copy(this.cx,n=>new Float64Array(n))
  this.cy=copy(this.cy,n=>new Float64Array(n))
  this.minX=copy(this.minX,n=>new Float64Array(n))
  this.minY=copy(this.minY,n=>new Float64Array(n))
  this.size=copy(this.size,n=>new Float64Array(n))
  this.calc=copy(this.calc,n=>new Float64Array(n))
 }

 private branch(minX:number,minY:number,size:number,calc:number) {
  if(this.branches+1>=this.count.length) this.grow(this.count.length*2)
  const b=this.branches++
  this.count[b]=EMPTY; this.body[b]=-1; this.child[b]=-1
  this.mass[b]=0; this.cx[b]=0; this.cy[b]=0
  this.minX[b]=minX; this.minY[b]=minY; this.size[b]=size; this.calc[b]=calc
  return b
 }

 /** _splitBranch: four children NW, NE, SW, SE, stored consecutively from child[b]. */
 private split(b:number) {
  let held=-1
  if(this.count[b]===LEAF) {
   held=this.body[b]
   this.mass[b]=0; this.cx[b]=0; this.cy[b]=0
  }
  this.count[b]=SPLIT
  this.body[b]=-1
  const half=.5*this.size[b],calc=2*this.calc[b],x=this.minX[b],y=this.minY[b]
  const first=this.branch(x,y,half,calc)
  this.branch(x+half,y,half,calc)
  this.branch(x,y+half,half,calc)
  this.branch(x+half,y+half,half,calc)
  this.child[b]=first
  if(held>=0) this.place(b,held)
 }

 private addMass(b:number,i:number) {
  const total=this.mass[b]+1,inv=1/total
  this.cx[b]=(this.cx[b]*this.mass[b]+this.x[i])*inv
  this.cy[b]=(this.cy[b]*this.mass[b]+this.y[i])*inv
  this.mass[b]=total
 }

 /** _placeInTree and _placeInRegion */
 private place(b:number,i:number) {
  for(;;) {
   this.addMass(b,i)
   const first=this.child[b],half=.5*this.size[b]
   const right=!(this.minX[b]+half>this.x[i]),down=!(this.minY[b]+half>this.y[i])
   const c=first+(down?2:0)+(right?1:0)
   if(this.count[c]===EMPTY) {
    this.count[c]=LEAF
    this.body[c]=i
    this.addMass(c,i)
    return
   }
   if(this.count[c]===LEAF) {
    const j=this.body[c]
    if(this.x[j]===this.x[i]&&this.y[j]===this.y[i]) {
     this.x[i]+=this.random()
     this.y[i]+=this.random()
     return
    }
    this.split(c)
   }
   b=c
  }
 }

 private repulsion() {
  const {x,y}=this,n=x.length
  if(this.o.gravitationalConstant===0||!n) return
  let minX=x[0],maxX=x[0],minY=y[0],maxY=y[0]
  for(let i=1;i<n;i++) {
   if(x[i]<minX) minX=x[i]; if(x[i]>maxX) maxX=x[i]
   if(y[i]<minY) minY=y[i]; if(y[i]>maxY) maxY=y[i]
  }
  const diff=Math.abs(maxX-minX)-Math.abs(maxY-minY)
  if(diff>0) { minY-=.5*diff; maxY+=.5*diff } else { minX+=.5*diff; maxX-=.5*diff }
  const size=Math.max(1e-5,Math.abs(maxX-minX)),half=.5*size,centreX=.5*(minX+maxX),centreY=.5*(minY+maxY)
  this.branches=0
  const root=this.branch(centreX-half,centreY-half,size,1/size)
  this.split(root)
  for(let i=0;i<n;i++) this.place(root,i)
  // Pack the tree so the walk below reads each branch from one place: [cx, cy, mass, calc] and
  // [kind, body or first child]. The walk is vis's, in vis's order, skipping empty quadrants.
  const branches=this.branches
  if(this.packed.length<branches*4) { this.packed=new Float64Array(branches*8); this.links2=new Int32Array(branches*4) }
  const P=this.packed,L=this.links2
  for(let b=0;b<branches;b++) {
   P[4*b]=this.cx[b]; P[4*b+1]=this.cy[b]; P[4*b+2]=this.mass[b]; P[4*b+3]=this.calc[b]
   L[2*b]=this.count[b]; L[2*b+1]=this.count[b]===LEAF?this.body[b]:this.child[b]
  }
  const stack=new Int32Array(branches)
  const thetaInv=1/this.o.theta,G=this.o.gravitationalConstant
  const first=this.child[root]
  if(this.exact) this.walk(n,first,stack,thetaInv,G,true)
  else this.walk(n,first,stack,thetaInv,G,false)
 }

 private walk(n:number,first:number,stack:Int32Array,thetaInv:number,G:number,exact:boolean) {
  const {x,y,packed:P,links2:L,fx:forceX,fy:forceY}=this
  for(let i=0;i<n;i++) {
   let top=0
   for(let c=first+3;c>=first;c--) if(L[2*c]!==EMPTY) stack[top++]=c
   const xi=x[i],yi=y[i]
   while(top) {
    const b=stack[--top],o=4*b,kind=L[2*b]
    let dx=P[o]-xi,dy=P[o+1]-yi,d=Math.sqrt(dx*dx+dy*dy)
    if(d*P[o+3]>thetaInv||(kind===LEAF&&L[2*b+1]!==i)) {
     if(d===0) { d=.1; dx=d }
     const f=G*P[o+2]/(exact?Math.pow(d,3):d*d*d)
     // added one by one, in vis's order, so that rounding matches vis bit for bit
     forceX[i]+=dx*f; forceY[i]+=dy*f
    } else if(kind===SPLIT) {
     const c=L[2*b+1]
     if(L[2*c+6]!==EMPTY) stack[top++]=c+3
     if(L[2*c+4]!==EMPTY) stack[top++]=c+2
     if(L[2*c+2]!==EMPTY) stack[top++]=c+1
     if(L[2*c]!==EMPTY) stack[top++]=c
    }
   }
  }
 }
}
