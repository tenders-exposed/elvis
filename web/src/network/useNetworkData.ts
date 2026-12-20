import {useEffect,useMemo,useRef} from 'react'
import {useNavigate} from 'react-router-dom'
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query'
import {api,status,useSession} from '../api'
import {defaultSettings,type Draft} from '../draft'
import type {Award,Filters,Group,Project,Settings} from '../types'
import {useWorkspace} from './workspace'

export type Mode={kind:'draft',draft:Draft}|{kind:'project',id:string,edit?:Draft}|{kind:'shared',token:string}
export type ProjectEdit={name?:string,public?:boolean,gallery?:boolean,synopsis?:string}

export const clean=(f:Filters):Filters=>({demo:f.demo,
 ...(f.countries?.length?{countries:f.countries}:{}),...(f.years?.length?{years:f.years}:{}),
 ...(f.cpvs?.length?{cpvs:f.cpvs}:{}),...(f.actors?.length?{actors:f.actors}:{}),
 ...(f.query?.trim()?{query:f.query.trim()}:{}),
 ...(f.minValue!=null&&Number.isFinite(f.minValue)?{minValue:f.minValue}:{}),
 ...(f.maxValue!=null&&Number.isFinite(f.maxValue)?{maxValue:f.maxValue}:{})})
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

/** Drop members that left the results; the API rejects groups over absent actors. */
export function prune(groups:Group[],awards:Award[]){
 const present=new Set(awards.flatMap(a=>[a.buyer.id,a.supplier.id]))
 return groups.map(g=>({...g,members:g.members.filter(m=>present.has(m))})).filter(g=>g.members.length>1)
}

export function explain(error:unknown,what='awards'){
 switch(status(error)){
  case 0:case 502:case 503:return 'The data service is unavailable. Check that the API and OrientDB are running, then retry.'
  case 401:return 'Sign in to open this project.'
  case 404:return 'This project or link is unavailable. It may have been deleted or its sharing revoked.'
  case 409:return 'This project changed in another tab. Reload it before saving.'
  case 422:return (error as Error).message
  default:return `Could not load ${what}. ${(error as Error)?.message??''}`
 }
}

/**
 * Everything the network page shows: a draft runs a live search, a project or shared link loads its pinned
 * awards. A project opened with ?edit= shows the edited criteria as unsaved changes.
 */
export function useNetworkData(mode:Mode){
 const session=useSession(),user=session.data?.user
 const cache=useQueryClient(),navigate=useNavigate()
 const {groups,reset,setGroups}=useWorkspace()

 const savedPath=mode.kind==='project'?'/networks/'+mode.id:mode.kind==='shared'?'/shared/'+mode.token:''
 const saved=useQuery({queryKey:[savedPath],queryFn:()=>api<Project>(savedPath),
  enabled:mode.kind==='shared'||mode.kind==='project'&&!!user,retry:false})
 const p=saved.data
 const edit=mode.kind==='draft'?mode.draft:mode.kind==='project'?mode.edit:undefined

 const filters=useMemo(()=>edit?clean(edit.filters):p?clean(p.filters):null,[edit,p])
 const settings:Settings=edit?.settings??p?.settings??defaultSettings
 const name=edit?.name||p?.name||''
 const live=!!edit

 // Groups come from the project once per load (or after Reload); renaming or sharing must not wipe unsaved merges.
 const synced=useRef<string|null>(null),resync=useRef(false)
 useEffect(()=>{
  const key=mode.kind==='draft'?'draft':p?.id
  if(!key||synced.current===key&&!resync.current)return
  reset(mode.kind==='draft'?[]:p?.groups??[]);synced.current=key;resync.current=false
 },[mode.kind,p?.id,p?.revision]) // eslint-disable-line react-hooks/exhaustive-deps

 const pinned=savedPath+'/awards'
 const results=useQuery({
  queryKey:live?['search',filters]:[pinned],
  queryFn:()=>live?api<Award[]>('/search','POST',filters):api<Award[]>(pinned),
  enabled:!!filters&&(live||!!p),placeholderData:previous=>previous,
 })
 const awards=useMemo(()=>results.data??[],[results.data])

 const dirty=mode.kind==='project'&&!!p&&!!filters&&!same(
  {f:clean(p.filters),g:p.groups,s:p.settings,n:p.name},{f:filters,g:groups,s:settings,n:name})

 const persist=useMutation({
  mutationFn:(body:{name?:string}&ProjectEdit&{save?:boolean})=>{
   const draft={name:(body.name??name).trim()||'Untitled investigation',filters:filters!,groups:prune(groups,awards),settings,synopsis:p?.synopsis??''}
   if(mode.kind!=='project')return api<Project>('/networks','POST',draft)
   const base=p!
   if(body.save)return api<Project>('/networks/'+mode.id,'PATCH',{revision:base.revision,draft})
   if(body.synopsis!==undefined)return api<Project>('/networks/'+mode.id,'PATCH',{revision:base.revision,
    draft:{name:base.name,filters:clean(base.filters),groups:base.groups,settings:base.settings,synopsis:body.synopsis}})
   const {name:rename,public:pub,gallery}=body
   return api<Project>('/networks/'+mode.id,'PATCH',{revision:base.revision,
    ...(rename!==undefined?{name:rename}:{}),...(pub!==undefined?{public:pub}:{}),...(gallery!==undefined?{gallery}:{})})
  },
  onSuccess:(next,body)=>{
   cache.setQueryData(['/networks/'+next.id],next)
   cache.invalidateQueries({queryKey:['projects']})
   cache.invalidateQueries({queryKey:['gallery']})
   if(mode.kind!=='project'||body.save&&mode.edit){cache.invalidateQueries({queryKey:['/networks/'+next.id+'/awards']});navigate('/network/'+next.id)}
   else if(body.save)cache.invalidateQueries({queryKey:['/networks/'+next.id+'/awards']})
  },
 })

 const error=saved.error??results.error
 const signedOut=mode.kind==='project'&&!session.isPending&&!user
 return {
  awards,filters,settings,name,synopsis:p?.synopsis??'',project:mode.kind==='project'?p:undefined,shared:mode.kind==='shared'?p:undefined,
  readOnly:mode.kind==='shared',dirty,live,signedOut,user,
  status:(signedOut||error?'error':!filters||results.isPending?'loading':'ready') as 'loading'|'ready'|'error',
  error:signedOut?'Sign in to open this project.':error?explain(error,saved.error?'the project':'awards'):undefined,
  errorStatus:status(error),
  fetching:results.isFetching,
  saving:persist.isPending,saveError:persist.error,resetSaveError:persist.reset,
  save:(saveName?:string)=>persist.mutateAsync(mode.kind==='project'?{save:true}:{name:saveName}),
  update:(edit:ProjectEdit)=>persist.mutateAsync(edit),
  reload:()=>{resync.current=true;persist.reset();cache.invalidateQueries({queryKey:[savedPath]});results.refetch()},
  setGroups,
 }
}
export type NetworkData=ReturnType<typeof useNetworkData>
