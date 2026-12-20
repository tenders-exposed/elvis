/** Above this many markets a search still works, but each one is a term of its query. */
export const LARGE_SELECTION=500

export function selectionWarning(count:number,what:'markets'){
 if(count<=LARGE_SELECTION)return null
 return `${count} ${what} selected: the search may be slow. Leaving the selection empty includes every market.`
}
