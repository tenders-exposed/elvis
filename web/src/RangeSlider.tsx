/** Two-thumb integer range, built from two native range inputs so keyboard and touch work. */
export default function RangeSlider({min,max,value,onChange,label}:{min:number,max:number,value:[number,number],onChange:(v:[number,number])=>void,label:string}){
 const [lo,hi]=value
 const span=Math.max(1,max-min)
 const pct=(v:number)=>((v-min)/span)*100
 return <div className="range" role="group" aria-label={label}>
  <div className="range-values"><b>{lo}</b><span>–</span><b>{hi}</b></div>
  <div className="range-track">
   <div className="range-fill" style={{left:pct(lo)+'%',right:100-pct(hi)+'%'}}/>
   <input type="range" min={min} max={max} step={1} value={lo} aria-label={label+' from'} disabled={min===max}
    onChange={e=>onChange([Math.min(Number(e.target.value),hi),hi])}/>
   <input type="range" min={min} max={max} step={1} value={hi} aria-label={label+' to'} disabled={min===max}
    onChange={e=>onChange([lo,Math.max(Number(e.target.value),lo)])}/>
  </div>
  <div className="range-ends"><span>{min}</span><span>{max}</span></div>
 </div>
}
