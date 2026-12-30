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

function retryDelay(ms:number,signal?:AbortSignal|null){
  return new Promise<void>((resolve,reject)=>{
    function abort(){clearTimeout(timer);reject(signal?.reason)}
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve()},ms)
    if(signal?.aborted)abort()
    else signal?.addEventListener('abort',abort,{once:true})
  })
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const read=!init.method||init.method==='GET'
  for(let attempt=0;;attempt++){
    try{
      const parent=init.signal
      if(parent?.aborted)throw parent.reason??new DOMException('Cancelled','AbortError')
      const controller=new AbortController()
      const cancel=()=>controller.abort(parent?.reason)
      parent?.addEventListener('abort',cancel,{once:true})
      const timer=setTimeout(()=>controller.abort(new DOMException('Timed out','TimeoutError')),9000)
      try{
        const response=await fetch('/api/'+path,{cache:'no-store',...init,credentials:'omit',signal:controller.signal})
        if(!response.ok)throw new ApiError(response.status)
        return await response.json()
      }finally{
        clearTimeout(timer)
        parent?.removeEventListener('abort',cancel)
      }
    }catch(err){
      if(init.signal?.aborted||!read||attempt>=2||(err instanceof ApiError&&err.status<500))throw err
      await retryDelay(500*(attempt+1),init.signal)
    }
  }
}
export class ApiError extends Error{
  readonly status:number
  constructor(status:number){super('Request failed: '+status);this.status=status}
}

type Photo={
 src:string,author:string,file:string,license:'by-sa/3.0'|'by-sa/4.0'|'by/4.0',
 year:number,alt:string,subject?:'Mall exterior'
}
export function photoCredit(photo:Photo){
 const [kind,version]=photo.license.split('/')
 return {
  source:'https://commons.wikimedia.org/wiki/File:'+photo.file,
  url:'https://creativecommons.org/licenses/'+photo.license+'/',
  label:'CC '+kind.toUpperCase()+' '+version
 }
}
export const photos:Record<string,Photo> = {
 'Roopali Restaurant':{src:'/roopali.jpg',author:'Spandanbhatt94',file:'Roopali_Restaurant,_FC_Road.JPG',license:'by-sa/3.0',year:2012,alt:'The Roopali entrance on FC Road with a red awning and white umbrellas in 2012.'},
 'Cafe Goodluck':{src:'/goodluck.jpg',author:'Djknusper',file:'Coffee_Good_Luck_in_Pune_(2025).jpg',license:'by-sa/4.0',year:2025,alt:'The red Cafe Goodluck storefront across Good Luck Chowk in 2025.'},
 'Vaishali':{src:'/vaishali.jpg',author:'Spandanbhatt94',file:'Vaishali_Restaurant,_FC_Road.JPG',license:'by-sa/3.0',year:2012,alt:'Vaishali’s tree-lined entrance and red tiled roof on FC Road in 2012.'},
 'Wadeshwar':{src:'/wadeshwar.jpg',author:'Nehakale',file:'Wadeshwar_Indian_restuarant,_FC_Raod.jpg',license:'by-sa/3.0',year:2012,alt:'Wadeshwar’s orange and green sign under the trees on FC Road in 2012.'},
 'City Pride R Deccan':{src:'/r-deccan.jpg',author:'Ranepictography',file:'Mall_R_deccan_in_pune_by_vaibhav_rane.JPG',license:'by-sa/3.0',year:2012,subject:'Mall exterior',alt:'The red R Deccan Mall building seen from across the street in 2012.'},
 'PVR ICON The Pavillion':{src:'/pavillion.jpg',author:'DesiBoy101',file:'Full_view_of_The_Pavillion_Mall,_Pune.jpg',license:'by/4.0',year:2024,subject:'Mall exterior',alt:'The PVR ICON sign high on the exterior of The Pavillion Mall in 2024.'}
}
export function date(value: string, time = false) {
  return new Date(value).toLocaleString('en-IN', {
    timeZone:'Asia/Kolkata', dateStyle:'medium', timeStyle:time?'short':undefined
  })
}
export const money = (n: number|null) => n === null ? 'Unknown' : '₹' + n.toLocaleString('en-IN')
