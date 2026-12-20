import {describe,expect,it} from 'vitest'
import {layout,type LayoutMessage} from './layout'
import {ELVIS_PHYSICS} from './physics'

function run(x:number[],y:number[],links:number[],options={},maxFrames=50) {
 const messages:LayoutMessage[]=[]
 const queue:(()=>void)[]=[]
 layout({x:Float64Array.from(x),y:Float64Array.from(y),links:Uint32Array.from(links),iterations:20,options,maxFrames},m=>messages.push(m),f=>queue.push(f))
 while(queue.length) queue.shift()!()
 return messages
}

describe('layout',()=>{
 it('reports a network that comes to rest as stable',()=>{
  const messages=run([0,120,30],[0,10,90],[0,1,1,2,2,0],{},5000)
  const done=messages.at(-1)!
  expect(done.kind).toBe('done')
  expect(done.kind==='done'&&done.stable).toBe(true)
 })
 it('gives up after its frames and says the network is not stable',()=>{
  const n=60,x:number[]=[],y:number[]=[],links:number[]=[]
  for(let i=0;i<n;i++){x.push(Math.cos(i)*i);y.push(Math.sin(i)*i);for(let j=0;j<i;j+=2)links.push(i,j)}
  const messages=run(x,y,links,{},5)
  expect(messages.filter(m=>m.kind==='frame')).toHaveLength(5)
  const done=messages.at(-1)!
  expect(done.kind==='done'&&done.stable).toBe(false)
 })
 it('gives up when its time is up, whatever the frame count',()=>{
  const messages:LayoutMessage[]=[],queue:(()=>void)[]=[]
  const n=60,x=new Float64Array(n),y=new Float64Array(n),links:number[]=[]
  for(let i=0;i<n;i++){x[i]=Math.cos(i)*i;y[i]=Math.sin(i)*i;for(let j=0;j<i;j+=2)links.push(i,j)}
  layout({x,y,links:Uint32Array.from(links),iterations:20,maxFrames:1e6,maxMs:0},m=>messages.push(m),f=>queue.push(f))
  while(queue.length) queue.shift()!()
  expect(messages.filter(m=>m.kind==='frame').length).toBeLessThan(2)
  expect(messages.at(-1)).toMatchObject({kind:'done',stable:false})
 })
 it('uses the physics it is given',()=>{
  expect(()=>run([0,1],[0,1],[0,1],{damping:.4})).not.toThrow()
  expect(ELVIS_PHYSICS.damping).toBe(.09)
 })
})
