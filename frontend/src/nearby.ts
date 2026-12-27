import {cinemas,alternateDeccan} from './venues.ts'
import cities from './cities.json' with {type:'json'}

export type Point = readonly [number,number]
// Coordinates from the corresponding District listing in backend/seeds/pune.sql.
export const pins:Record<string,Point>={
 ...Object.fromEntries(Object.entries(cinemas).map(([name,c])=>[name,c.point])),
 'Cafe Goodluck':[18.517429,73.841528],
 'Vaishali':[18.52095,73.841128],
 'Roopali Restaurant':[18.519473,73.841394],
 'Wadeshwar':[18.518713,73.841511],
 'Cafe Kathaa':[18.520686,73.840602],
 'Cafe Peter':[18.53994,73.875378],
 'Shrooms Cafe':[18.513933,73.833871],
 'Cafe Durga':[18.496751,73.802141],
 'Theobroma':[18.502072,73.821882],
 'Third Wave Coffee':[18.52351,73.841141],
 'Cafe Black Cat & Wolf':[18.519165,73.830486],
 'TRYST Café & Diner':[18.526817,73.842341]
}
export function km([lat,lon]:Point,[y,x]:Point){
 const r=Math.PI/180
 const a=Math.sin((lat-y)*r/2)**2+Math.cos(lat*r)*Math.cos(y*r)*Math.sin((lon-x)*r/2)**2
 return 12742*Math.asin(Math.min(1,Math.sqrt(a)))
}
export function locate(point:Point,accuracy:number){
 let city='',closest=25
 for(const [name,y,x] of cities as [string,number,number][]){
  const d=km(point,[y,x])
  if(d<closest){closest=d;city=name}
 }
 const distances:Record<string,number>={}
 for(const [name,pin] of Object.entries(pins))distances[name]=km(point,pin)
 const inRange=Math.min(...Object.values(distances))<=15
 // Keep conflicting Deccan references from producing a definite radius decision.
 const alternate=km(point,alternateDeccan.point)
 const pinError:Record<string,number>={'City Pride R Deccan':Math.abs(distances['City Pride R Deccan']-alternate)*1000}
 return {point,city,distances,inRange,accuracy,pinError}
}
export type Nearby=ReturnType<typeof locate>
