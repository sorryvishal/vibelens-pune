import {useState} from 'react'
import type {Venue} from './api'
import {planGroup,puneDay} from './discovery'

import type {usePlans} from './usePlans'

export function Plans({all,now,book,show,initialId}:{all:Venue[],now:number,initialId?:number,book:ReturnType<typeof usePlans>,show:(v:Venue,button:HTMLButtonElement)=>void}){
 const today=puneDay(now)
 const [tab,select]=useState(book.plans.some(p=>!p.date)&&!book.plans.some(p=>p.date>=today)?'Drafts':'Upcoming')
 const [venue,setVenue]=useState(initialId?String(initialId):'')
 const [day,setDay]=useState('')
 const records=book.plans.filter(p=>planGroup(p.date,today)===tab).sort((a,b)=>tab==='Past'?b.date.localeCompare(a.date):a.date.localeCompare(b.date))
 const exists=book.plans.some(p=>p.id===Number(venue)&&p.date===day)
 return <section className="itinerary">
  <h2 id="plansTitle">My plans</h2>
  <small>Saved in this browser only. Dates follow Pune time. No reservations are made.</small>
  <form onSubmit={e=>{
   e.preventDefault()
   if(!venue||exists||day&&day<today)return
   const id=Number(venue)
   book.change([...book.plans.filter(p=>p.id!==id||p.date!==''),{id,date:day}])
   select(day?'Upcoming':'Drafts');setVenue('');setDay('')
  }}>
   <label>Place<select required value={venue} onChange={e=>setVenue(e.target.value)}>
    <option value="">Choose a place</option>
    {all.map(v=><option key={v.id} value={v.id}>{v.name} · {v.area}</option>)}
   </select></label>
   <label>Date (optional)<input type="date" min={today} value={day} onChange={e=>setDay(e.target.value)}/></label>
   <button className="primary" disabled={!venue||exists}>{exists?'Already in plans':day?'Add to upcoming':'Save draft'}</button>
  </form>
  {book.temporary&&<p role="alert">Storage unavailable. Changes may be lost on refresh.</p>}
  <div className="planTabs" role="group" aria-label="My plans">
   {['Upcoming','Drafts','Past'].map(label=><button key={label} aria-pressed={tab===label} onClick={()=>select(label)}>{label}</button>)}
  </div>
  {!records.length&&<p role="status">{tab==='Past'?'Past dates will appear here.':tab==='Drafts'?'Choose a place without a date to save a draft.':'Choose a place and date to plan a visit.'}</p>}
  {records.map(p=>{
   const v=all.find(a=>a.id===p.id)
   return <div className="planRow" key={p.id+'-'+p.date}>
    <button disabled={!v} onClick={e=>v&&show(v,e.currentTarget)}>{v?.name||'Unavailable place'}<small>{p.date||'No date yet'}</small></button>
    {!p.date&&v&&<button onClick={()=>{setVenue(String(v.id));setDay(today)}}>Set date</button>}
    <button aria-label={'Remove plan for '+(v?.name||'unavailable place')} onClick={()=>book.change(book.plans.filter(a=>a!==p))}>Remove</button>
   </div>
  })}
 </section>
}
