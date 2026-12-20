import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type {ReactNode,ComponentProps} from 'react'
import {cva} from 'class-variance-authority'
import {twMerge} from 'tailwind-merge'

// Square-ish Materialize buttons from Elvis 1: cyan raised, white outline, flat.
const button=cva('inline-flex items-center justify-center gap-2 font-bold tracking-wide transition-[filter,background-color,border-color] disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap rounded-[2px] px-4 h-9 text-[14px]',{variants:{variant:{
 default:'bg-[var(--button)] text-[var(--on-accent)] hover:brightness-110',
 outline:'bg-transparent border border-[rgb(var(--fg)/0.5)] text-[var(--ink)] hover:border-[var(--ink)] hover:bg-[rgb(var(--fg)/0.05)]',
 ghost:'text-[rgb(var(--fg)/0.6)] hover:text-[var(--ink)]',
 danger:'bg-[var(--error)] text-[var(--on-accent)] hover:brightness-110'}}})
export function Button({variant='default',className,...props}:ComponentProps<'button'>&{variant?:'default'|'outline'|'ghost'|'danger'}){
return <button className={twMerge(button({variant}),className)} {...props}/>
}
export function Modal({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
return <Dialog.Root open onOpenChange={v=>{if(!v) close()}}><Dialog.Portal><Dialog.Overlay className="veil"/><Dialog.Content className="modal" aria-describedby={undefined}><div className="row justify-between mb-4 items-start"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="icon" aria-label="Close dialog"><X/></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>
}
export function Notice({error}:{error:unknown}){
return <p className="notice" role="alert">{error instanceof Error?error.message:String(error)}</p>
}
