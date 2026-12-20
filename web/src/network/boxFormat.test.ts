import {expect,test} from 'vitest'
import {amount,euros,medianBids} from './boxFormat'

test('amount follows numeral "0,0[.]00 a", uppercased like the old helper',()=>{
 expect(amount(16_310_000)).toBe('16.31 M')
 expect(amount(2_500)).toBe('2.5 K')
 expect(amount(1_200_000_000)).toBe('1.2 B')
 expect(amount(7)).toBe('7')
 expect(amount(0)).toBe('0')
})
test('amount with no decimals follows the sidebar "0,0[.]a"',()=>{
 expect(amount(16_310_000,0)).toBe('16M')
 expect(amount(6,0)).toBe('6')
 expect(amount(317_400,0)).toBe('317K')
})
test('euros follows "0,0.00 €"',()=>{
 expect(euros(8_879_000)).toBe('8,879,000.00 €')
})
test('medianBids ignores missing counts',()=>{
 expect(medianBids([{bidsCount:3},{bidsCount:1},{bidsCount:null},{bidsCount:8}])).toBe(3)
 expect(medianBids([{bidsCount:2},{bidsCount:5}])).toBe(3.5)
 expect(medianBids([{},{bidsCount:null}])).toBeNull()
})
