import {expect,it} from 'vitest'
import {source} from './Details'
import type {Award} from '../types'

const award={id:'a',tenderId:'136664-2025',country:'RO'} as Award
it('links an award to where it was published',()=>{
 expect(source(award)).toEqual({href:'https://opentender.eu/ro/tender/136664-2025',label:'view on opentender.eu'})
 expect(source({...award,source:'ted'})).toEqual({href:'https://ted.europa.eu/en/notice/-/detail/136664-2025',label:'view on TED'})
})

it('links a current opentender award to its tender page by record id',()=>{
 expect(source({...award,tenderId:'RO_300d8_1',sourceId:'1d19e4ed-7183'}).href)
  .toBe('https://opentender.eu/ro/tender/1d19e4ed-7183?pid=RO_300d8_1')
})
