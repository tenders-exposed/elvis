import {create} from 'zustand'
import type {Group} from '../types'

/* Selection and groups on the network page. Panels live in the URL (?sidebar=0, ?tab=, ?actor=, ?edge=, ?contract=). */
export type Workspace={
 selected:string[];edge:string|null;groups:Group[]
 select:(id:string|null,multi:boolean)=>void
 /** Select exactly this circle, without the toggle a second click gives. */
 focus:(id:string)=>void
 pickEdge:(id:string|null)=>void
 setGroups:(groups:Group[])=>void
 reset:(groups?:Group[])=>void
}
export const useWorkspace=create<Workspace>(set=>({
 selected:[],edge:null,groups:[],
 select:(id,multi)=>set(s=>({edge:null,selected:id===null?[]:multi?(s.selected.includes(id)?s.selected.filter(x=>x!==id):[...s.selected,id]):(s.selected.length===1&&s.selected[0]===id?[]:[id])})),
 focus:id=>set({selected:[id],edge:null}),
 pickEdge:id=>set({edge:id,selected:[]}),
 setGroups:groups=>set({groups,selected:[],edge:null}),
 reset:(groups=[])=>set({selected:[],edge:null,groups}),
}))
