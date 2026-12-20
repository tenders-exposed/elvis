import {expect,it} from 'vitest'
import {selectionWarning} from './selectionWarning'

it('warns about very large selections only',()=>{
 expect(selectionWarning(500,'markets')).toBeNull()
 expect(selectionWarning(3473,'markets')).toBe('3473 markets selected: the search may be slow. Leaving the selection empty includes every market.')
 expect(selectionWarning(0,'markets')).toBeNull()
})
