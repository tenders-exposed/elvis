import {useQuery} from '@tanstack/react-query'
import type {ActorHit,StepFacets,User} from './types'

/** Carries the HTTP status so screens can tell outages, auth, conflicts and bad filters apart. */
export class ApiError extends Error {
 constructor(message:string,readonly status:number){super(message)}
}

export async function api<T>(path:string,method='GET',body?:unknown):Promise<T>{
 let res:Response
 try{res=await fetch('/api'+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body===undefined?undefined:JSON.stringify(body)})}
 catch{throw new ApiError('Could not reach the Elvis API. Please retry.',0)}
 if(res.status===204)return undefined as T
 const data=await res.json().catch(()=>null)
 if(!res.ok||!data) throw new ApiError(typeof data?.detail==='string'?data.detail:data?.detail?.[0]?.msg??'Could not reach the Elvis API. Please retry.',res.ok?502:res.status)
 return data
}

export const status=(error:unknown)=>error instanceof ApiError?error.status:undefined

export function useSession(){
 return useQuery({queryKey:['account'],queryFn:()=>api<{user:User|null}>('/account'),staleTime:60000})
}

export type FacetQuery={demo:boolean,countries?:string[],actors?:string[],years?:number[],cpvs?:string[]}
export const stepFacets=(body:FacetQuery)=>api<StepFacets>('/facets','POST',body)
export const findActors=(q:string,demo:boolean)=>api<ActorHit[]>(`/actors?q=${encodeURIComponent(q)}&demo=${demo}`)
