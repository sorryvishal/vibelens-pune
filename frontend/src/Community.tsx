import {FeedbackForm} from './motion/validation'
import {burst} from './motion/effects'
import {Check,Success,Swap} from './motion/Feedback'
import {checked,listingFor,matchesPublishedHours,cinemas,alternateDeccan} from './venues'
import {NoticeLink} from './Notices'
import {useEffect,useId,useState} from 'react'
import {api,ApiError,date,money,type Venue} from './api'
import {amount,bucket,hours,summary,today,visibleReports,type Report} from './outing'

export function Hours({venue:v,now}:{venue:Venue,now:number}){
 const text=hours(v,now)
 return <span className={'hours '+(text.startsWith('Open')?'open':text.startsWith('Closed')?'closed':'')}>{text}</span>
}
export function Schedule({venue:v}:{venue:Venue}){
 const listing=listingFor(v)
 const cinema=v.category==='movie'?cinemas[v.name]:undefined
 const sourced=listing&&matchesPublishedHours(v,listing)
 const hoursChecked=sourced?listing.hoursReviewed??checked:v.hours_checked_at
 const link=(url:string,label:string)=><a href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a>
 return <>
 {v.weekly_hours&&<details><summary>Weekly hours · IST</summary>
 {v.weekly_hours.map((periods,i)=><p key={i}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i]} · {periods.map(([start,end])=>start+'–'+end+(end<start?' next day':'')).join(', ')||'Closed'}</p>)}
 <small>{sourced?link(listing.hoursSource,listing.hoursSource===v.source?'District':'Venue website'):'Stored schedule'} · {hoursChecked&&Number.isFinite(Date.parse(hoursChecked))?'Checked '+date(hoursChecked):'Check date unknown'}. Holiday hours can differ.</small>
 {sourced&&v.name==='Wadeshwar'&&<p>Wadeshwar and {link(listing.source,'District')} list 7 am. {link(listing.menu,'Magicpin')} lists 8 am. Confirm before an early visit.</p>}
 </details>}
 {listing&&<details><summary>Menu prices · examples</summary>
  {listing.items.map(([item,price])=><p key={item}>{item} · {money(price)}</p>)}
  <small>{listing.dated==='official'?'Venue menu.':listing.dated?'Older listing · '+listing.dated+'. Current prices unverified.':'Undated third-party listing. Current prices unverified.'} Dine-in prices may differ. {link(listing.menu,'Menu source')} · Checked {date(listing.menuReviewed??checked)}</small>
 </details>}
 {cinema&&<details><summary>Location sources</summary>
  <small>Approximate venue pin · {date(checked)} · {link(cinema.source,'Coordinates')} · {link(cinema.reference,'Cross-check')}</small>
  {v.name==='City Pride R Deccan'&&<p>Using the mall location. An {link(alternateDeccan.source,'alternate listing')} differs. Confirm the entrance before travelling.</p>}
  <p>Opening hours unverified. Check the screening schedule.</p>
 </details>}
 {v.category==='movie'&&v.source.startsWith('https://in.bookmyshow.com/')&&<a className="galleryLink" target="_blank" rel="noreferrer" href={v.source+'/'+today()}>Check live showtimes ↗</a>}
 </>
}
export function CheckIn({id,now}:{id:number,now:number}){
 const path='venues/'+id+'/checkins'
 // A newly returned post can be newer than the parent's last 30-second tick.
 const [receivedAt,received]=useState(0)
 const asOf=Math.max(receivedAt,now)
 const [reports,set]=useState<Report[]>(),[retry,refresh]=useState(0),[failed,fail]=useState(false)
 const [status,say]=useState(''),[cost,spend]=useState('')
 useEffect(()=>{
  const controller=new AbortController()
  api<Report[]>(path,{signal:controller.signal}).then(r=>{if(!controller.signal.aborted){received(Date.now());set(r);fail(false)}}).catch(()=>{if(!controller.signal.aborted)fail(true)})
  return ()=>controller.abort()
 },[path,retry])
 const visible=reports&&visibleReports(reports,asOf)
 return <section className="community" aria-label="Community check-ins"><h3>At this time · {bucket(asOf)}</h3>
 <p role="status">{failed?'Reports unavailable':reports?summary(reports,asOf):'Checking reports…'}</p>
 {failed&&<button onClick={()=>refresh(retry+1)}>Retry reports</button>}
 {visible&&visible.length>0&&<details><summary>Recent firsthand reports</summary>{visible.slice(0,10).map((r,i)=><p key={i}>{date(r.reported_at,true)} · {r.seating} {r.conversation} {r.outdoor_quieter===true?'· Quieter outdoors':r.outdoor_quieter===false?'· No quieter outdoors':''} {r.spend!=null?money(r.spend):''}</p>)}</details>}
 <details><summary>Check in now</summary>
 <p>Anyone who opens this venue can see the time and your report. You can’t remove it yourself once posted.</p>
 <NoticeLink topic="privacy"/>
 <FeedbackForm className="compact" onSubmit={async e=>{
  e.preventDefault()
  if(status==='Sending…')return
  const form=e.currentTarget,f=new FormData(form),outside=f.get('outside')
  say('Sending…')
  try{
   await api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    seating:f.get('seating'),conversation:f.get('voice')||null,outdoor_quieter:outside?outside==='yes':null,
    spend:cost?Number(cost):null,consent:f.has('consent')
   })})
   const button=form.querySelector<HTMLButtonElement>('button.primary')
   if(button)burst(button,true)
   say('Check-in published.');form.reset();spend('');refresh(x=>x+1)
  }catch(err){say(err instanceof ApiError&&err.status===429?'Too many reports. Try again in 10 minutes.':'Unable to post. Check your choices or connection.')}
 }}>
 <label>Seating<select name="seating" required><option value="">Choose what you see</option><option>Empty</option><option>Comfortable</option><option>Packed</option></select></label>
 <label>Conversation (optional)<select name="voice"><option value="">Unknown</option><option value="Quiet">Quiet · normal voice</option><option value="Lively">Lively · easy to talk</option><option value="Loud">Loud · raise your voice</option></select></label>
 <label>Quieter outdoors?<select name="outside"><option value="">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></label>
 <label>Spend per person (₹, optional)<input inputMode="numeric" value={cost} onChange={e=>{if(amount(e.target.value))spend(e.target.value)}}/></label>
 <label className="consent"><Check/> I’m here and agree to share this venue, my choices, any spend and the time publicly for up to 30 days.</label>
 <button className="primary" disabled={status==='Sending…'}>Post check-in</button>
 </FeedbackForm><p role="status" aria-atomic="true"><Swap value={status}/></p></details></section>
}
export function Copy({text,label,disclosure}:{text:string,label:string,disclosure?:string}){
 const id=useId()
 const [state,set]=useState('')
 const [copyCount,copied]=useState(0)
 return <div className="copyAction">
 {disclosure&&<small id={id}>{disclosure}</small>}
 <button type="button" aria-describedby={disclosure?id:undefined} onClick={async()=>{try{await navigator.clipboard.writeText(text);set('Copied');copied(n=>n+1)}catch{set('Copy manually')}}}>{label}</button>
 {state&&<small role="status">{state==='Copied'&&<Success key={copyCount}/>}<Swap value={state}/></small>}{state==='Copy manually'&&<textarea readOnly aria-label={label+' manually'} value={text} onFocus={e=>e.target.select()}/>}</div>
}
