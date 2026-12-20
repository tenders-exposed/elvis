import {describe,expect,it} from 'vitest'
import {ELVIS_LAYOUT,plan,visConfig,type LayoutOptions} from './layoutOptions'
import {visOptions} from './visGraph'
import {ELVIS_PHYSICS} from './physics'

const with_=(patch:Partial<LayoutOptions>):LayoutOptions=>({...ELVIS_LAYOUT,...patch})

describe('plan',()=>{
 it('reproduces the current behaviour with the Elvis defaults',()=>{
  const small=plan(ELVIS_LAYOUT,278,615),large=plan(ELVIS_LAYOUT,2912,12960),crowded=plan(ELVIS_LAYOUT,508,1798)
  expect(small).toMatchObject({worker:false,settleMs:30000,iterations:1000})
  expect(small.physics).toMatchObject({...visOptions('dark').physics,enabled:true})
  expect(small.smooth).toEqual(visOptions('dark').edges.smooth)
  expect(large).toMatchObject({worker:true,smooth:visOptions('dark',true).edges.smooth})
  expect(large.physics.enabled).toBe(false)
  expect(crowded.physics.barnesHut).toMatchObject(visOptions('dark',true,true).physics.barnesHut)
  expect(large.workerOptions).toEqual({...ELVIS_PHYSICS,damping:.4})
 })
 it('runs on the page when the worker cannot reproduce vis',()=>{
  for(const patch of [
   {solver:'forceAtlas2Based'},{engine:'vis'},{smooth:'dynamic'},{cluster:'outliers'},
   {solvers:{...ELVIS_LAYOUT.solvers,barnesHut:{...ELVIS_LAYOUT.solvers.barnesHut,avoidOverlap:.5}}},
  ] as Partial<LayoutOptions>[]) {
   const p=plan(with_(patch),2912,12960)
   expect(p.worker,JSON.stringify(patch)).toBe(false)
   expect(p.physics.enabled).toBe(true)
   expect(p.why).toBeTruthy()
  }
 })
 it('can force the worker on a small network',()=>{
  const p=plan(with_({engine:'worker'}),278,615)
  expect(p.worker).toBe(true)
  expect(p.smooth.type).toBe('continuous')
 })
 it('passes the edited values on, with the dense damping only when crowded',()=>{
  const o=with_({maxVelocity:20,timestep:.5,denseDamping:0,iterations:300,settleSeconds:0,
   solvers:{...ELVIS_LAYOUT.solvers,barnesHut:{...ELVIS_LAYOUT.solvers.barnesHut,springLength:150,damping:.2}}})
  const p=plan(o,2912,12960)
  expect(p.workerOptions).toMatchObject({maxVelocity:20,timestep:.5,springLength:150,damping:.2})
  expect(p.physics).toMatchObject({maxVelocity:20,timestep:.5,stabilization:{iterations:300}})
  expect(p.settleMs).toBe(Infinity)
 })
 it('uses the chosen solver with its own values',()=>{
  const p=plan(with_({solver:'repulsion'}),100,120)
  expect(p.physics.solver).toBe('repulsion')
  expect(p.physics.repulsion).toEqual(ELVIS_LAYOUT.solvers.repulsion)
 })
 it('turns the stabilization off',()=>{
  expect(plan(with_({stabilize:false}),100,120).physics.stabilization.enabled).toBe(false)
 })
 it('straight edges have no curves',()=>{
  expect(plan(with_({smooth:'straight'}),100,120).smooth.enabled).toBe(false)
 })
})

describe('visConfig',()=>{
 it('is the vis options a run used, ready to paste',()=>{
  const c=visConfig(ELVIS_LAYOUT,2912,12960)
  expect(c.physics.solver).toBe('barnesHut')
  expect(c.edges.smooth.type).toBe('continuous')
  expect(c.layout).toEqual({improvedLayout:true})
  expect(JSON.parse(JSON.stringify(c))).toEqual(c)
 })
})
