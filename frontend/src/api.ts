export type Venue = {
  weekly_hours?: [string,string][][] | null
  hours_checked_at?: string | null
  id: number
  name: string
  area: string
  address: string | null
  category: string
  avg_spend_inr: number | null
  nearest_bus_stop: string | null
  maps_url: string | null
  source: string
  last_checked_at: string
}
export type Visit = {
  id: number
  observed_at: string
  created_at: string
  actual_spend_inr: number | null
  note: string | null
}
export type Detail = Venue & { observations: Visit[] }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const read=!init.method||init.method==='GET'
  for(let attempt=0;;attempt++){
    try{
      const response=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(9000),...init})
      if(!response.ok) throw new ApiError(response.status)
      return await response.json()
    }catch(err){
      if(!read||attempt>=2||(err instanceof ApiError&&err.status<500))throw err
      await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
    }
  }
}
export class ApiError extends Error{
  constructor(public status:number){super('Request failed: '+status)}
}

export const photos: Record<string,{src:string,author:string,file:string,license:string}> = {
 'Cafe Goodluck':{src:'/goodluck.jpg',author:'Djknusper',file:'Coffee_Good_Luck_in_Pune_(2025).jpg',license:'4.0'},
 'Vaishali':{src:'/vaishali.jpg',author:'Spandanbhatt94',file:'Vaishali_Restaurant,_FC_Road.JPG',license:'3.0'}
}
export function photo(v: Venue) {
  if(photos[v.name])return photos[v.name].src
  return ['movie','hangout','cafe'].includes(v.category)?'/'+v.category+'.svg':'/food.svg'
}
export function date(value: string, time = false) {
  return new Date(value).toLocaleString('en-IN', {
    timeZone:'Asia/Kolkata', dateStyle:'medium', timeStyle:time?'short':undefined
  })
}
export const money = (n: number|null) => n === null ? 'Unknown' : '₹' + n.toLocaleString('en-IN')
