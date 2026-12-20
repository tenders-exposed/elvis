/** Red flags and undisclosed amounts, the way Elvis 1 showed them. */

// Elvis 1 named these Digiwhist indicators; any other type is read from its name.
const NAMES:Record<string,string>={
 INTEGRITY_CALL_FOR_TENDER_PUBLICATION:'No call for tender published',
 INTEGRITY_TAX_HAVEN:'Company from a tax haven',
 INTEGRITY_PROCEDURE_TYPE:'Non-open tender procedure',
}
export function flagName(type:string){
 if(NAMES[type])return NAMES[type]
 const words=type.replace(/^(INTEGRITY|TRANSPARENCY|ADMINISTRATIVE)_/,'').toLowerCase().replaceAll('_',' ')
 return words.charAt(0).toUpperCase()+words.slice(1)
}
/** Distinct flag names over several awards (or nodes, edges), first seen first. */
export const flagNames=(items:{flags?:string[]}[])=>[...new Set(items.flatMap(i=>i.flags??[]))].map(flagName)

// Elvis 1 printed a fruit where an amount was not disclosed. It picked one at random
// on every render; here the same award keeps its fruit.
export const FRUITS=['🍓','🍍','🍋','🍌','🍇','🍆','🍉']
export function fruit(seed:string){
 let h=0
 for(const c of seed)h=(h*31+c.charCodeAt(0))>>>0
 return FRUITS[h%FRUITS.length]
}
/** Percent of awards whose amount is unknown ("Awarded amount unknown in X% tenders"). */
export const unknownShare=(awards:{value:number|null}[])=>awards.length?100*awards.filter(a=>a.value==null).length/awards.length:0
/** Edge label: one ⚑ per flag, as Elvis 1's flaggedEdges drew them. */
export const flagMarks=(types?:string[])=>'⚑'.repeat(types?.length??0)
