import {expect,test} from 'vitest'
import {project, csv} from './network'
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
