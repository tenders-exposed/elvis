import {useState} from 'react'
import {Copy,RotateCcw,X} from 'lucide-react'
import {ELVIS_LAYOUT,plan,useLayout,visConfig,type LayoutOptions,type Solver} from '../layoutOptions'
import {Button} from '../ui'

type Field={key:string,label:string,step?:number,min?:number,hint?:string}
const NUMBER_HINTS:Record<string,string>={
 gravitationalConstant:'repulsion between actors (more negative: further apart)',
 centralGravity:'pull towards the centre',springLength:'rest length of a connection',
 springConstant:'stiffness of a connection',damping:'share of speed lost every step (0–1)',
 avoidOverlap:'0–1; not in the worker',theta:'Barnes–Hut accuracy (lower: exact, slower)',nodeDistance:'range of the repulsion',
}

/** A panel beside the network for trying vis's layout options: they are kept in this browser
 *  and used from the next redraw on. Values that differ from Elvis's are marked. */
export default function DebugPanel({nodes,edges,redraw,close}:{nodes:number,edges:number,redraw:()=>void,close:()=>void}){
 const {options:o,last,set}=useLayout()
 const [copied,setCopied]=useState(false)
 const p=plan(o,nodes,edges)
 const changed=(a:unknown,b:unknown)=>JSON.stringify(a)!==JSON.stringify(b)
 const patch=(next:Partial<LayoutOptions>)=>{set({...o,...next});setCopied(false)}
 const forces=o.solvers[o.solver] as Record<string,number>
 const setForce=(key:string,value:number)=>patch({solvers:{...o.solvers,[o.solver]:{...forces,[key]:value}}})

 const num=(label:string,value:number,elvis:number,onChange:(v:number)=>void,f:Partial<Field>={})=>
  <label key={label} className={changed(value,elvis)?'changed':undefined} title={f.hint}>
   <span>{label}</span>
   <input type="number" value={value} step={f.step??'any'} min={f.min} onChange={e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v))onChange(v)}}/>
  </label>
 const check=(label:string,value:boolean,elvis:boolean,onChange:(v:boolean)=>void,hint?:string)=>
  <label key={label} className={'check'+(value!==elvis?' changed':'')} title={hint}>
   <input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/><span>{label}</span>
  </label>
 const choice=<T extends string>(label:string,value:T,elvis:T,values:T[],onChange:(v:T)=>void,hint?:string)=>
  <label key={label} className={value!==elvis?'changed':undefined} title={hint}>
   <span>{label}</span>
   <select value={value} onChange={e=>onChange(e.target.value as T)}>{values.map(v=><option key={v}>{v}</option>)}</select>
  </label>
 const D=ELVIS_LAYOUT

 return <aside className="debug-panel" aria-label="Layout debug">
  <header><h2>Layout debug</h2><button type="button" className="icon" aria-label="Close debug panel" onClick={close}><X/></button></header>
  <form noValidate onSubmit={e=>{e.preventDefault();redraw()}}>
   <p className="hint">Changes apply on Redraw and are kept in this browser. Marked values differ from Elvis's.</p>

   <fieldset><legend>Engine</legend>
    {choice('engine',o.engine,D.engine,['auto','vis','worker'],engine=>patch({engine}),'auto: the worker above the large-network threshold')}
    {num('large above (edges)',o.largeEdges,D.largeEdges,largeEdges=>patch({largeEdges}),{step:100,min:0})}
    <p className="hint now">This network: {nodes} actors, {edges} connections → {p.worker?'worker':'vis on the page'}{!p.worker&&p.why?` (${p.why})`:''}</p>
   </fieldset>

   <fieldset><legend>Physics</legend>
    {choice('solver',o.solver,D.solver,['barnesHut','forceAtlas2Based','repulsion'] as Solver[],solver=>patch({solver}))}
    {Object.keys(forces).map(key=>num(key,forces[key],(D.solvers[o.solver] as Record<string,number>)[key],v=>setForce(key,v),{hint:NUMBER_HINTS[key]}))}
    {num('dense damping',o.denseDamping,D.denseDamping,denseDamping=>patch({denseDamping}),{hint:'replaces damping above 6 connections per actor; 0: off'})}
    {num('maxVelocity',o.maxVelocity,D.maxVelocity,maxVelocity=>patch({maxVelocity}))}
    {num('minVelocity',o.minVelocity,D.minVelocity,minVelocity=>patch({minVelocity}),{hint:'at rest once every actor is slower'})}
    {num('timestep',o.timestep,D.timestep,timestep=>patch({timestep}))}
    {check('adaptive timestep',o.adaptiveTimestep,D.adaptiveTimestep,adaptiveTimestep=>patch({adaptiveTimestep}))}
   </fieldset>

   <fieldset><legend>Stabilization</legend>
    {check('stabilize before showing',o.stabilize,D.stabilize,stabilize=>patch({stabilize}),'off: the network is shown moving from the start')}
    {num('iterations',o.iterations,D.iterations,iterations=>patch({iterations}),{step:50,min:0})}
    {num('updateInterval',o.updateInterval,D.updateInterval,updateInterval=>patch({updateInterval}),{step:10,hint:'iterations between progress updates (vis)'})}
    {check('fit when done',o.fit,D.fit,fit=>patch({fit}))}
    {num('freeze after (s)',o.settleSeconds,D.settleSeconds,settleSeconds=>patch({settleSeconds}),{min:0,hint:'still moving this long after the stabilization: frozen; 0: never'})}
   </fieldset>

   <fieldset><legend>Starting layout</legend>
    {choice('edges',o.smooth,D.smooth,['auto','dynamic','continuous','discrete','straight'],smooth=>patch({smooth}),'auto: dynamic, continuous when large')}
    {check('improvedLayout',o.improvedLayout,D.improvedLayout,improvedLayout=>patch({improvedLayout}),'vis places the nodes with Kamada–Kawai first')}
    <label className={o.seed!==null?'changed':undefined} title="the same seed gives the same starting positions, to compare options">
     <span>seed</span>
     <span className="row gap-2">
      <input type="number" value={o.seed??''} placeholder="new each redraw" onChange={e=>patch({seed:Number.isFinite(e.target.valueAsNumber)?e.target.valueAsNumber:null})}/>
      {last&&o.seed===null&&<button type="button" className="link" onClick={()=>patch({seed:Number(last.seed)})}>keep {last.seed}</button>}
     </span>
    </label>
   </fieldset>

   <fieldset><legend>Clustering</legend>
    {choice('cluster',o.cluster,D.cluster,['none','outliers','hubsize'],cluster=>patch({cluster}),'clusters are laid out by vis on the page; click one to open it')}
    {o.cluster!=='none'&&num(o.cluster==='outliers'?'rounds':'hub size (connections)',o.clusterValue,D.clusterValue,clusterValue=>patch({clusterValue}),{step:1,min:1})}
   </fieldset>

   {last&&<dl className="debug-last" aria-live="polite">
    <dt>Last run</dt><dd>{last.engine==='worker'?'worker':'vis'} · {last.state}</dd>
    <dt>Stabilization</dt><dd>{last.ms===undefined?'…':`${last.ms} ms, ${last.iterations} iterations`}</dd>
    <dt>Seed</dt><dd>{last.seed}</dd>
    {last.clusters!==undefined&&<><dt>Clusters</dt><dd>{last.clusters}</dd></>}
   </dl>}

   <div className="debug-actions">
    <Button><RotateCcw size={15}/>Redraw</Button>
    <Button type="button" variant="outline" disabled={!changed(o,D)} onClick={()=>{set(D);setCopied(false)}}>Reset</Button>
    <Button type="button" variant="ghost" onClick={()=>navigator.clipboard?.writeText(JSON.stringify(visConfig(o,nodes,edges),null,2)).then(()=>setCopied(true),()=>{})}>
     <Copy size={15}/>{copied?'Copied':'Copy options'}</Button>
   </div>
  </form>
 </aside>
}
