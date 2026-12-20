import type {StepFacets} from './types'

/** A CPV code in the market tree. `own` counts awards with exactly this code; `count` includes descendants. */
export type CpvNode={code:string,name:string,count:number,own:number,children:CpvNode[]}

/** Parent codes of an 8-digit CPV, nearest first, down to its division (mirrors the API). */
export function cpvAncestors(code:string):string[]{
 const digits=code.slice(0,8)
 let last=0
 for(let i=0;i<digits.length;i++)if(digits[i]!=='0')last=i
 const out:string[]=[]
 for(let i=last;i>1;i--)out.push(digits.slice(0,i).padEnd(8,'0'))
 return out
}

export function buildCpvTree(cpvs:StepFacets['cpvs'],names:Record<string,string>):CpvNode[]{
 const nodes=new Map<string,CpvNode>()
 const node=(code:string)=>{
  let n=nodes.get(code)
  if(!n){n={code,name:names[code]??code,count:0,own:0,children:[]};nodes.set(code,n)}
  return n
 }
 for(const c of cpvs){const n=node(c.code);n.own+=c.count;if(c.name)n.name=c.name}
 // Named ancestors and divisions become branches; other gaps are skipped.
 for(const c of cpvs){
  const chain=cpvAncestors(c.code)
  chain.forEach((a,i)=>{if(names[a]||i===chain.length-1)node(a)})
 }
 const roots:CpvNode[]=[]
 for(const n of nodes.values()){
  const parent=cpvAncestors(n.code).find(a=>nodes.has(a))
  if(parent)nodes.get(parent)!.children.push(n);else roots.push(n)
 }
 const finish=(n:CpvNode):number=>{
  n.children.sort((a,b)=>a.code.localeCompare(b.code))
  n.count=n.own+n.children.reduce((s,c)=>s+finish(c),0)
  return n.count
 }
 roots.forEach(finish)
 return roots.sort((a,b)=>a.code.localeCompare(b.code))
}

/** Codes in this subtree that have awards of their own: what a filter can select. */
export function leaves(n:CpvNode):string[]{
 return [...(n.own?[n.code]:[]),...n.children.flatMap(leaves)]
}

export function checkState(n:CpvNode,selected:Set<string>):'all'|'some'|'none'{
 const codes=leaves(n),hits=codes.filter(c=>selected.has(c)).length
 return hits===0?'none':hits===codes.length?'all':'some'
}

export function toggle(n:CpvNode,selected:Set<string>):Set<string>{
 const next=new Set(selected),codes=leaves(n)
 if(checkState(n,selected)==='all')codes.forEach(c=>next.delete(c));else codes.forEach(c=>next.add(c))
 return next
}

/** Select every market in these nodes, or clear them all when all are already selected. */
export function toggleAll(nodes:CpvNode[],selected:Set<string>):Set<string>{
 return toggle({code:'',name:'',count:0,own:0,children:nodes},selected)
}

export function filterTree(tree:CpvNode[],term:string):CpvNode[]{
 const t=term.trim().toLowerCase()
 if(!t)return tree
 return tree.flatMap(n=>{
  if(n.code.includes(t)||n.name.toLowerCase().includes(t))return [n]
  const children=filterTree(n.children,t)
  return children.length?[{...n,children}]:[]
 })
}
