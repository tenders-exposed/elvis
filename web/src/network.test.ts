import {describe,expect,it,test} from 'vitest'
import {project, csv, threshold} from './network'
import type {Award} from './types'
const awards=['x','y','x'].map((id,i)=>({id:String(i),buyer:{id,name:id},supplier:{id:'s',name:'Z'},value:i+1,title:'=SUM(A1), "hello"'} as Award))
test('merging and splitting preserve each award exactly once',()=>{
 const raw=project(awards,[])
 expect(raw.nodes).toHaveLength(3)
 expect(raw.edges[0]).toMatchObject({value:4,count:2,tenders:['0','2']})
 const groups=[{id:'g',name:'All',members:['x','y']}]
 expect(project(awards,groups).edges).toMatchObject([{source:'g',target:'s',count:3,value:6}])
 expect(project(awards,[])).toEqual(raw)
})
test('CSV escapes formula and quotes',()=>expect(csv(awards)).toContain(`"'=SUM(A1), ""hello"""`))

const award=(id:string,value:number|null,flags:string[]=[]):Award=>({id,tenderId:id,title:id,year:2024,country:'RO',countryName:'Romania',cpv:'1',cpvName:'c',
 value,buyer:{id:'b',name:'B'},supplier:{id:'s',name:'S'},date:'2024-01-01',description:'',synthetic:false,flags})

describe('project',()=>{
 it('counts awards with an unknown amount but adds nothing to the value',()=>{
  const {nodes,edges}=project([award('1',100),award('2',null)],[])
  expect(nodes.map(n=>[n.value,n.count,n.unknown])).toEqual([[100,2,1],[100,2,1]])
  expect([edges[0].value,edges[0].count,edges[0].unknown]).toEqual([100,2,1])
 })
 it('carries the distinct red flags onto nodes and edges',()=>{
  const {nodes,edges}=project([award('1',1,['INTEGRITY_TAX_HAVEN']),award('2',1,['INTEGRITY_TAX_HAVEN','INTEGRITY_PROCEDURE_TYPE'])],[])
  expect(edges[0].flags).toEqual(['INTEGRITY_TAX_HAVEN','INTEGRITY_PROCEDURE_TYPE'])
  expect(nodes[0].flags).toEqual(edges[0].flags)
 })
})
it('csv leaves an unknown amount empty and lists red flags',()=>{
 const [head,row]=csv([award('1',null,['INTEGRITY_TAX_HAVEN'])]).split('\r\n')
 expect(head).toContain('"EUR","Red flags"')
 expect(row).toContain('"","Company from a tax haven"')
})

describe('threshold',()=>{
 const net=project([
  ['b1','s1',100],['b1','s1',100],['b1','s2',5],['b2','s3',1],['b1','s4',50],['b1','s4',50],['b1','s4',null],
 ].map(([buyer,supplier,value],i)=>({id:String(i),buyer:{id:buyer,name:buyer},supplier:{id:supplier,name:supplier},value} as Award)),[])
 it('keeps everything at 0',()=>{
  const out=threshold(net,0,'count')
  expect(out.nodes).toHaveLength(6)
  expect(out.hidden).toBe(0)
 })
 it('hides actors under the minimum, their connections, and actors left unconnected',()=>{
  const out=threshold(net,2,'count')
  expect(out.nodes.map(n=>n.id).sort()).toEqual(['b1','s1','s4'])
  expect(out.edges.map(e=>[e.source,e.target])).toEqual([['b1','s1'],['b1','s4']])
  expect(out.hidden).toBe(3)
 })
 it('measures by money when dots are sized by money',()=>{
  expect(threshold(net,100,'value').nodes.map(n=>n.id).sort()).toEqual(['b1','s1','s4'])
  expect(threshold(net,101,'value').nodes.map(n=>n.id).sort()).toEqual(['b1','s1'])
 })
})
