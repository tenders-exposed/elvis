import {describe,expect,it,test} from 'vitest'
import {decodeDraft,defaultSettings,encodeDraft,type Draft,draftSearch} from './draft'

test('round trips a full draft through the address',()=>{
 const d:Draft={name:'Roads, Cluj & co',settings:{nodeSize:'count',edgeSize:'value'},
  filters:{demo:true,countries:['RO','BG'],actors:['buyer-demo-1'],years:[2021,2022],cpvs:['45233120'],query:'ring road',minValue:10,maxValue:5000}}
 expect(decodeDraft(encodeDraft(d))).toEqual(d)
 expect(decodeDraft('?'+encodeDraft(d))).toEqual(d)
})
test('omits empty lists and defaults',()=>{
 const s=encodeDraft({name:'',settings:defaultSettings,filters:{demo:false}})
 expect(s).not.toMatch(/countries|years|cpvs|actors|name|q=/)
})
test('decodeDraft tolerates junk',()=>{
 const d=decodeDraft('nodes=banana&years=x,2021,&countries=,&min=abc&demo=yes')
 expect(d.settings).toEqual(defaultSettings)
 expect(d.filters.years).toEqual([2021])
 expect(d.filters.countries).toBeUndefined()
 expect(d.filters.minValue).toBeUndefined()
 expect(d.filters.demo).toBe(false)
 expect(d.name).toBe('')
})

describe('draftSearch',()=>{
 it('ignores the network page view parameters',()=>{
  const base='demo=1&countries=RO&nodes=count'
  expect(draftSearch(base+'&tab=companies&actor=supplier-x&edge=e&contract=c&threshold=3')).toBe(draftSearch(base))
  expect(draftSearch('?'+base+'&tab=tenders')).toBe(draftSearch(base))
  expect(draftSearch(base+'&sidebar=0')).toBe(draftSearch(base))
 })
 it('keeps every draft parameter',()=>{
  expect(draftSearch('demo=1&countries=RO&years=2024&q=road&min=5&nodes=count&name=X')).toBe('demo=1&countries=RO&years=2024&q=road&min=5&nodes=count&name=X')
 })
})
