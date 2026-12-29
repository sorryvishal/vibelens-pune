import type {Venue} from './api'

const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const aliases:Record<string,string>={movie:'movie movies cinema cinemas theater theaters theatres',food:'restaurants',cafe:'cafes'}
export function matchesPlace(v:Pick<Venue,'name'|'area'|'category'>,category:string,profile:string,query:string){
 const terms=normalize(query).split(' ')
 const index=normalize([v.name,v.area,category,profile,aliases[v.category]].join(' '))
 return terms.every(word=>index.includes(word))
}

export type VisitPlan={id:number,date:string}
export function puneDay(now:number){
 return new Date(now+330*60000).toISOString().slice(0,10)
}
export function validatedPlans(input:unknown):VisitPlan[]{
 if(!Array.isArray(input))return []
 const plans:VisitPlan[]=[]
 for(const item of input){
  if(!Number.isSafeInteger(item?.id)||item.id<1||typeof item.date!=='string')continue
  const {id,date}=item
  if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))continue
  if(!plans.some(p=>p.id===id&&p.date===date))plans.push({id,date})
 }
 return plans
}
export function planGroup(date:string,today:string){
 return !date?'Drafts':date<today?'Past':'Upcoming'
}
