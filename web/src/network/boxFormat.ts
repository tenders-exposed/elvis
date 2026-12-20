/** Elvis 1 printed amounts with numeral's '0,0[.]00 a': 16.32m, 2.5k. */
export function amount(v:number):string{
 const [div,unit]=v>=1e9?[1e9,'b']:v>=1e6?[1e6,'m']:v>=1e3?[1e3,'k']:[1,'']
 return Number((v/div).toFixed(2)).toLocaleString('en-US',{maximumFractionDigits:2})+unit
}
/** Median number of bids per contract: the old box's "Average competitors in contracts". */
export function medianBids(awards:{bidsCount?:number|null}[]):number|null{
 const n=awards.map(a=>a.bidsCount).filter((c):c is number=>typeof c==='number').sort((a,b)=>a-b)
 if(!n.length)return null
 const m=n.length>>1
 return n.length%2?n[m]:(n[m-1]+n[m])/2
}
