import {describe,expect,it} from 'vitest'
import {FRUITS,flagMarks,flagName,flagNames,fruit,unknownShare} from './flags'

describe('red flags',()=>{
 it('names the three flags Elvis 1 named, and reads any other indicator type',()=>{
  expect(flagName('INTEGRITY_CALL_FOR_TENDER_PUBLICATION')).toBe('No call for tender published')
  expect(flagName('INTEGRITY_TAX_HAVEN')).toBe('Company from a tax haven')
  expect(flagName('INTEGRITY_PROCEDURE_TYPE')).toBe('Non-open tender procedure')
  expect(flagName('INTEGRITY_SINGLE_BID')).toBe('Single bid')
  expect(flagName('TRANSPARENCY_NUMBER_OF_KEY_MISSING_FIELDS')).toBe('Number of key missing fields')
 })
 it('marks an edge with one ⚑ per flag',()=>{
  expect(flagMarks(['INTEGRITY_TAX_HAVEN','INTEGRITY_PROCEDURE_TYPE'])).toBe('⚑⚑')
  expect(flagMarks(undefined)).toBe('')
 })
 it('lists the distinct flags of several awards, first seen first',()=>{
  expect(flagNames([{flags:['INTEGRITY_TAX_HAVEN']},{},{flags:['INTEGRITY_PROCEDURE_TYPE','INTEGRITY_TAX_HAVEN']}]))
   .toEqual(['Company from a tax haven','Non-open tender procedure'])
 })
})

describe('unknown amounts',()=>{
 it('stand in with one of the old fruits, the same one for the same thing',()=>{
  expect(FRUITS).toEqual(['🍓','🍍','🍋','🍌','🍇','🍆','🍉'])
  expect(FRUITS).toContain(fruit('award-1'))
  expect(fruit('award-1')).toBe(fruit('award-1'))
  expect(new Set(['a','b','c','d','e','f','g','h'].map(fruit)).size).toBeGreaterThan(1)
 })
 it('share of awards without an amount, in percent',()=>{
  expect(unknownShare([{value:1},{value:null},{value:3},{value:null}])).toBe(50)
  expect(unknownShare([])).toBe(0)
 })
})
