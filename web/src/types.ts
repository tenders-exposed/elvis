export type Actor={id:string,name:string}
/** value sums the known amounts; unknown counts awards whose amount was not disclosed; flags are indicator types. */
export type GraphNode=Actor & {type:'buyer'|'supplier',value:number,count:number,unknown?:number,flags?:string[],members?:string[]}
export type GraphEdge={id:string,source:string,target:string,value:number,count:number,unknown?:number,flags?:string[],tenders:string[]}
export type Award={id:string,tenderId:string,sourceId?:string,title:string,lotTitle?:string,year:number,country:string,countryName:string,cpv:string,cpvName:string,value:number|null,buyer:Actor,supplier:Actor,date:string,description:string,synthetic:boolean,bidsCount?:number|null,procedureType?:string|null,source?:'ted',buyers?:Actor[],suppliers?:Actor[],flags?:string[]}
export type Group=Actor & {members:string[]}
export type Filters={demo:boolean,countries?:string[],years?:number[],cpvs?:string[],actors?:string[],minValue?:number,maxValue?:number,query?:string}
export type Facets={countries:{code:string,name:string}[],years:number[],cpvs:{code:string,name:string}[],actors:(Actor&{type:string})[]}
export type Project={id:string,name:string,revision:number,updated:string,filters:Filters,groups:Group[],ids:string[],share?:string|null,settings:Settings,synopsis:string,gallery:boolean,stats:ProjectStats}
export type User=Actor & {email:string|null}
export type Measure='count'|'value'
export type Settings={nodeSize:Measure,edgeSize:Measure}
export type ProjectStats={awards:number,nodes:number|null,edges:number|null,countries:string[]}
export type StepFacets={countries:{code:string,name:string,count:number}[],years:{year:number,count:number}[],cpvs:{code:string,name:string,count:number}[],cpvNames:Record<string,string>,matches:number}
export type ActorHit={id:string,name:string,type:'buyer'|'supplier',count:number}
export type GalleryItem={name:string,synopsis:string,updated:string,stats:ProjectStats,share:string}
