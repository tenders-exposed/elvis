import {expect,test} from 'vitest'
import {amount,medianBids} from './boxFormat'

test('amount follows the old 0,0[.]00 a format',()=>{
 expect(amount(16_320_000)).toBe('16.32m')
 expect(amount(2_500)).toBe('2.5k')
 expect(amount(1_200_000_000)).toBe('1.2b')
 expect(amount(7)).toBe('7')
 expect(amount(999.5)).toBe('999.5')
})
test('medianBids ignores missing counts',()=>{
 expect(medianBids([{bidsCount:3},{bidsCount:1},{bidsCount:null},{bidsCount:8}])).toBe(3)
 expect(medianBids([{bidsCount:2},{bidsCount:5}])).toBe(3.5)
 expect(medianBids([{},{bidsCount:null}])).toBeNull()
})
