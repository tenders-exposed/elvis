import type {Filters,Measure,Settings} from './types'

/** An unsaved network: criteria, how to size it, and its name. Lives in the network page's address. */
export type Draft={filters:Filters,settings:Settings,name:string}
export const defaultSettings:Settings={nodeSize:'value',edgeSize:'value'}

const LISTS=['countries','actors','years','cpvs'] as const

export function encodeDraft({filters:f,settings,name}:Draft):string{
 const p=new URLSearchParams({demo:f.demo?'1':'0'})
 for(const key of LISTS){const v=f[key];if(v?.length)p.set(key,v.join(','))}
 if(f.query?.trim())p.set('q',f.query.trim())
 if(f.minValue!=null)p.set('min',String(f.minValue))
 if(f.maxValue!=null)p.set('max',String(f.maxValue))
 p.set('nodes',settings.nodeSize);p.set('edges',settings.edgeSize)
 if(name.trim())p.set('name',name.trim())
 return p.toString()
}

export function decodeDraft(search:string):Draft{
 const p=new URLSearchParams(search)
 const list=(key:string)=>{const v=(p.get(key)??'').split(',').map(s=>s.trim()).filter(Boolean);return v.length?v:undefined}
 const amount=(key:string)=>{const raw=p.get(key);const n=raw===null||raw===''?NaN:Number(raw);return Number.isFinite(n)&&n>=0?n:undefined}
 const measure=(key:string,fallback:Measure):Measure=>{const v=p.get(key);return v==='count'||v==='value'?v:fallback}
 const years=list('years')?.map(Number).filter(Number.isInteger)
 const filters:Filters={demo:p.get('demo')==='1'}
 const countries=list('countries'),actors=list('actors'),cpvs=list('cpvs')
 if(countries)filters.countries=countries
 if(actors)filters.actors=actors
 if(years?.length)filters.years=years
 if(cpvs)filters.cpvs=cpvs
 const query=p.get('q')?.trim();if(query)filters.query=query
 const min=amount('min'),max=amount('max')
 if(min!==undefined)filters.minValue=min
 if(max!==undefined)filters.maxValue=max
 return {filters,settings:{nodeSize:measure('nodes',defaultSettings.nodeSize),edgeSize:measure('edges',defaultSettings.edgeSize)},name:p.get('name')?.trim()??''}
}

/** The network page's own view state, kept in the same address as a draft. */
export const VIEW_PARAMS=['sidebar','tab','actor','edge','contract','edit','threshold'] as const
/** The draft part of an address: what decides the network, without which panel is open. */
export function draftSearch(search:string):string{
 const p=new URLSearchParams(search)
 for(const k of VIEW_PARAMS)p.delete(k)
 return p.toString()
}
