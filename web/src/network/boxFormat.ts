/** Elvis 1 printed amounts with numeral and uppercased them: '0,0[.]00 a' → "16.31 M", '0,0[.]a' → "16M". */
export function amount(v:number,decimals=2):string{
 if(!v)return '0'
 const [div,unit]=v>=1e9?[1e9,'B']:v>=1e6?[1e6,'M']:v>=1e3?[1e3,'K']:[1,'']
 const n=Number((v/div).toFixed(decimals)).toLocaleString('en-US',{maximumFractionDigits:decimals})
 return unit?n+(decimals?' ':'')+unit:n
}
/** Contract tables used '0,0.00' followed by €. */
export const euros=(v:number)=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'
/** Median number of bids per contract: the old "AVG. Competition" / "Average competitors in contracts". */
export function medianBids(awards:{bidsCount?:number|null}[]):number|null{
 const n=awards.map(a=>a.bidsCount).filter((c):c is number=>typeof c==='number').sort((a,b)=>a-b)
 if(!n.length)return null
 const m=n.length>>1
 return n.length%2?n[m]:(n[m-1]+n[m])/2
}
