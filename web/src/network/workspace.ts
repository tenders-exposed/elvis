import {create} from 'zustand'
import type {Group} from '../types'

/* Selection, groups and the open panel on the network page. The page resets it on every route. */
export type Workspace={
 selected:string[];edge:string|null;groups:Group[];panel:'none'|'sidebar'
 select:(id:string|null,multi:boolean)=>void
 /** Select exactly this circle, without the toggle a second click gives. */
 focus:(id:string)=>void
 pickEdge:(id:string|null)=>void
 setGroups:(groups:Group[])=>void
 setPanel:(panel:'none'|'sidebar')=>void
 reset:(groups?:Group[])=>void
}
export const useWorkspace=create<Workspace>(set=>({
 selected:[],edge:null,groups:[],panel:'none',
 select:(id,multi)=>set(s=>({edge:null,selected:id===null?[]:multi?(s.selected.includes(id)?s.selected.filter(x=>x!==id):[...s.selected,id]):(s.selected.length===1&&s.selected[0]===id?[]:[id])})),
 focus:id=>set({selected:[id],edge:null}),
 pickEdge:id=>set({edge:id,selected:[]}),
 setGroups:groups=>set({groups,selected:[],edge:null}),
 setPanel:panel=>set({panel}),
 reset:(groups=[])=>set({selected:[],edge:null,groups}),
}))
