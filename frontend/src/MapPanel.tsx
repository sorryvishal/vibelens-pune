import {useState} from 'react'
import type {Venue} from './api'

const modes={transit:'Transit',driving:'Car',walking:'Walk',bike:'Bike'}
type Mode=keyof typeof modes
const flags={transit:'r',driving:'d',walking:'w'}

export default function MapPanel({venue}:{venue:Venue}){
 const [mode,choose]=useState<Mode>('transit')
 const [start,edit]=useState('')
 const [revision,reload]=useState(0)
 const [src,show]=useState('')
 const destination=venue.name+', '+(venue.address||venue.area+', Pune')
 const bike=mode==='bike' && !!start.trim()
 const bikeUrl='https://www.google.com/maps/dir/?'+new URLSearchParams({
  api:'1',origin:start.trim(),destination,travelmode:'two-wheeler'
 })
 function load(){
  const route=start.trim()
  const url=new URL('https://www.google.com/maps')
  url.search=new URLSearchParams(route && mode!=='bike'
   ? {saddr:route,daddr:destination,dirflg:flags[mode],output:'embed'}
   : {q:destination,z:'16',output:'embed'}).toString()
  show(url.href)
  requestAnimationFrame(()=>document.querySelector('.mapFrame')?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}))
 }
 return <details onToggle={e=>{if(!e.currentTarget.open)show('')}}>
  <summary>Directions</summary>
  <p>Nearest bus stop · {venue.nearest_bus_stop||'Unknown'}</p>
  <label>Start area or landmark (optional)<input value={start} onChange={e=>{edit(e.target.value);show('')}} placeholder="e.g. Pune Station"/></label>
  {start.trim()&&<div className="options">{(Object.keys(modes) as Mode[]).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>{choose(m);show('')}}>{modes[m]}</button>)}</div>}
  {bike?<div className="bikeRoute">
   <p className="hint">Motorbike directions open in Google Maps. Google receives both places and your IP address. Two-wheeler routes depend on local coverage.</p>
   <a className="primary" href={bikeUrl} target="_blank" rel="noopener noreferrer">Open bike route in Google Maps ↗</a>
  </div>:<>
  <p className="hint">Loading sends the destination{start.trim()?' and your entered start and mode':''} and your IP address to Google. GPS stays off.</p>
  {src?<div className="mapFrame"><iframe key={revision} src={src} title={'Google Maps · '+venue.name} sandbox="allow-scripts allow-same-origin" allow="geolocation 'none'" referrerPolicy="no-referrer"/>
   <button onClick={()=>reload(revision+1)}>Reload map</button>
   <button onClick={()=>show('')}>Hide map</button>
   <small>Google Maps needs internet access. If it’s blank, check your connection and reload. Destination · {destination}</small></div>:
   <button className="primary" onClick={load}>{start.trim()?'Show route':'Show map here'}</button>}
  </>}
 </details>
}
