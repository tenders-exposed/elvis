import {create} from 'zustand'

export type Theme='dark'|'light'
const KEY='elvis-theme'

function stored():Theme|null{
 try{const v=localStorage.getItem(KEY);return v==='dark'||v==='light'?v:null}catch{return null}
}
const system=()=>matchMedia('(prefers-color-scheme: light)').matches?'light':'dark' as Theme
const apply=(theme:Theme)=>{document.documentElement.dataset.theme=theme}

/** Dark is Elvis's own look; follow the OS until the user picks one, then remember it. */
export const useTheme=create<{theme:Theme,toggle:()=>void}>(set=>({
 theme:stored()??system(),
 toggle:()=>set(({theme})=>{
  const next=theme==='dark'?'light':'dark'
  try{localStorage.setItem(KEY,next)}catch{/* private mode: keep for this visit */}
  apply(next)
  return {theme:next}
 }),
}))

apply(useTheme.getState().theme)
matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{
 if(stored())return
 const theme=system();apply(theme);useTheme.setState({theme})
})
