import {describe,expect,it} from 'vitest'
import {Physics,ELVIS_PHYSICS} from './physics'

const options={...ELVIS_PHYSICS,adaptiveTimestep:false}

describe('Physics (a port of vis-network barnesHut, spring and central gravity solvers)',()=>{
 it('takes one vis step for two connected nodes exactly',()=>{
  const p=new Physics(Float64Array.from([-50,50]),Float64Array.from([0,0]),Uint32Array.from([0,1]),options)
  p.step()
  // on the node at x=50: central gravity 0.3 toward 0 (−0.3), repulsion −2000/100³·(−100) (+0.2),
  // spring 0.04·(142.5−100)/100·100 (+1.7); v = F·timestep, then x += v·timestep
  const expected=(-.3+.2+1.7)*.3
  expect(p.x[1]).toBeCloseTo(50+expected*.3,10)
  expect(p.x[0]).toBeCloseTo(-50-expected*.3,10)
  expect(p.y[0]).toBe(0)
 })
 it('settles a triangle into a nearly equilateral one and reports that it is stable',()=>{
  const p=new Physics(Float64Array.from([0,120,30]),Float64Array.from([0,10,90]),Uint32Array.from([0,1,1,2,2,0]),ELVIS_PHYSICS)
  const iterations=p.stabilize(5000)
  expect(p.stabilized).toBe(true)
  expect(iterations).toBeLessThan(5000)
  const side=(a:number,b:number)=>Math.hypot(p.x[a]-p.x[b],p.y[a]-p.y[b])
  // vis stops below minVelocity, and pulls toward the origin rather than the centroid: equal within 1%
  const sides=[side(0,1),side(1,2),side(2,0)]
  expect(Math.max(...sides)/Math.min(...sides)).toBeLessThan(1.01)
 })
 it('stops at the iteration budget, as vis stabilization does',()=>{
  const n=200,x=new Float64Array(n),y=new Float64Array(n),links:number[]=[]
  for(let i=0;i<n;i++){x[i]=Math.cos(i)*i;y[i]=Math.sin(i)*i;if(i)links.push(i,i>>1)}
  const p=new Physics(x,y,Uint32Array.from(links),ELVIS_PHYSICS)
  expect(p.stabilize(7)).toBe(7)
  expect(p.x.every(Number.isFinite)).toBe(true)
 })
 it('takes the same step in fast mode as with vis\'s Math.pow, up to rounding',()=>{
  const n=300,x=new Float64Array(n),y=new Float64Array(n),links:number[]=[]
  for(let i=0;i<n;i++){x[i]=Math.cos(i*2.4)*Math.sqrt(i)*40;y[i]=Math.sin(i*2.4)*Math.sqrt(i)*40;if(i)links.push(i,(i*7)%i)}
  const fast=new Physics(x.slice(),y.slice(),Uint32Array.from(links),options)
  const exact=new Physics(x.slice(),y.slice(),Uint32Array.from(links),options,true)
  fast.step(); exact.step()
  for(let i=0;i<n;i++) expect(Math.abs(fast.x[i]-exact.x[i])).toBeLessThan(1e-9)
 })
 it('separates nodes that start on the same spot',()=>{
  const p=new Physics(Float64Array.from([0,0,0]),Float64Array.from([0,0,0]),new Uint32Array(),options)
  p.stabilize(50)
  expect(new Set(p.x).size).toBe(3)
 })
})
