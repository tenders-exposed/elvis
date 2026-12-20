import {describe,expect,it,test} from 'vitest'
import {buildCpvTree,checkState,filterTree,leaves,toggle,toggleAll} from './cpvTree'

const cpvs=[{code:'45233120',name:'Road construction works',count:3},{code:'45233000',name:'Highways',count:2},{code:'30200000',name:'Computer equipment',count:1}]
const tree=buildCpvTree(cpvs,{'45000000':'Construction work'})

test('nests codes under divisions with summed counts',()=>{
 expect(tree.map(n=>n.code)).toEqual(['30000000','45000000'])
 const div=tree[1]
 expect(div).toMatchObject({name:'Construction work',count:5})
 const highways=div.children[0]
 expect(highways.code).toBe('45233000')
 expect(highways.children.map(n=>n.code)).toEqual(['45233120'])
 expect(tree[0].name).toBe('30000000')
 expect(leaves(div).sort()).toEqual(['45233000','45233120'])
})
test('tri-state selection',()=>{
 const road=tree[1].children[0].children[0]
 const one=toggle(road,new Set())
 expect(checkState(tree[1],one)).toBe('some')
 expect(checkState(road,one)).toBe('all')
 const all=toggle(tree[1],one)
 expect(checkState(tree[1],all)).toBe('all')
 expect(checkState(tree[1],toggle(tree[1],all))).toBe('none')
})
test('search keeps matching branches with their ancestors',()=>{
 expect(filterTree(tree,'ROAD').map(n=>n.code)).toEqual(['45000000'])
 expect(filterTree(tree,'302').map(n=>n.code)).toEqual(['30000000'])
 expect(filterTree(tree,'nothing')).toEqual([])
})

describe('toggleAll',()=>{
 const tree=buildCpvTree(cpvs,{})
 const all=tree.flatMap(leaves)
 it('selects every market, then clears them',()=>{
  const on=toggleAll(tree,new Set())
  expect([...on].sort()).toEqual([...all].sort())
  expect(toggleAll(tree,on).size).toBe(0)
 })
 it('completes a partial selection first',()=>expect(toggleAll(tree,new Set(['30200000'])).size).toBe(all.length))
 it('touches only the markets shown, leaving the others selected',()=>{
  const shown=filterTree(tree,'computer')
  const next=toggleAll(shown,new Set(['45233120','30200000']))
  expect([...next]).toEqual(['45233120'])
 })
})
