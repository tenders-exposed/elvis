import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type {ReactNode,ComponentProps} from 'react'
import {cva} from 'class-variance-authority'
import {twMerge} from 'tailwind-merge'

const button=cva('inline-flex items-center justify-center gap-2 font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap rounded-lg px-3.5 h-9 text-[13px]',{variants:{variant:{default:'bg-[#305ce8] text-white hover:bg-[#2448bf]',outline:'bg-white border border-[#dce2ec] text-[#243551] hover:bg-slate-50',ghost:'text-[#51617c] hover:bg-slate-100',danger:'bg-red-700 text-white'}}})
export function Button({variant='default',className,...props}:ComponentProps<'button'>&{variant?:'default'|'outline'|'ghost'|'danger'}){
return <button className={twMerge(button({variant}),className)} {...props}/>
}
export function Modal({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
return <Dialog.Root open onOpenChange={v=>{if(!v) close()}}><Dialog.Portal><Dialog.Overlay className="veil"/><Dialog.Content className="modal" aria-describedby={undefined}><div className="row justify-between mb-4"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="icon" aria-label="Close dialog"><X/></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>
}
export function Notice({error}:{error:unknown}){
return <p className="notice" role="alert">{error instanceof Error?error.message:String(error)}</p>
}
