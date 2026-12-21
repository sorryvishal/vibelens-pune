import {useState,useEffect} from 'react'
import {api,ApiError,money,date,type Venue} from './api'
import {Copy} from './Community'
import {amount} from './outing'

type Member={nickname:string,budget:number,area:string,category:string,vibe:string,vote:number|null}
type Room={title:string,expires:string,members:Member[]}
function identity(code:string){
 const name='vl:member:'+code
 try{
  const old=sessionStorage.getItem(name)
  if(old)return old
  const key=crypto.randomUUID().replaceAll('-','')
  sessionStorage.setItem(name,key)
  return key
 }catch{return crypto.randomUUID().replaceAll('-','')}
}
function message(e:unknown){
 const status=e instanceof ApiError?e.status:0
 return status===404?'Invite expired or unavailable.':status===409?'Room full.':status===429?'Too many updates. Try again later.':'Unable to connect. Please retry.'
}
export function Friends({venues,code,enter}:{venues:Venue[],code:string,enter:(code:string)=>void}){
 const [room,set]=useState<Room>(),[error,warn]=useState(''),[busy,wait]=useState(false)
 const [budget,cost]=useState(''),[mine,remember]=useState<Member>(),[revision,refresh]=useState(0)
 const [key]=useState(()=>code?identity(code):'')
 useEffect(()=>{
  if(!code)return
  let active=true
  async function read(){
   try{const data=await api<Room>('rooms/'+code);if(active)set(data)}
   catch(e){if(active){warn(message(e));if(e instanceof ApiError&&e.status===404)set(undefined)}}
  }
  read()
  const timer=setInterval(()=>{if(!document.hidden)read()},15000)
  return ()=>{active=false;clearInterval(timer)}
 },[code,revision])
 async function send(path:string,data:object){
  wait(true);warn('')
  try{return await api<{code?:string}>(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})}
  catch(e){warn(message(e))}
  finally{wait(false)}
 }
 async function update(m:Member){
  if(await send('rooms/'+code+'/members',{...m,key})){remember(m);refresh(n=>n+1)}
 }
 const people=room?.members||[]
 const limit=Math.min(...people.map(m=>m.budget))
 const vibes=[...new Set(people.map(m=>m.vibe).filter(Boolean))]
 const votes=(v:Venue)=>people.filter(m=>m.vote===v.id).length
 const matches=venues.filter(v=>v.avg_spend_inr!==null&&v.avg_spend_inr<=limit&&people.every(m=>
  (!m.area||m.area===v.area)&&(!m.category||m.category===v.category)
 )).sort((a,b)=>votes(b)-votes(a)||Number(a.avg_spend_inr)-Number(b.avg_spend_inr)).slice(0,3)
 return <><h2 id="title">{room?.title||'Plan with friends'}</h2>
 {error&&<p role="alert">{error}</p>}
 {!code?<form className="compact" onSubmit={async e=>{
  e.preventDefault()
  const result=await send('rooms',{title:new FormData(e.currentTarget).get('title')})
  if(result?.code)enter(result.code)
 }}>
 <label>Outing name<input name="title" required maxLength={60} placeholder="Saturday catch-up"/></label>
 <small>Anyone with the invite link can see the room and join. Use nicknames only. Rooms expire in 48 hours.</small>
 <button className="primary" disabled={busy}>Create invite</button></form>:!room?
 <button onClick={()=>refresh(x=>x+1)}>{error?'Retry':'Opening room…'}</button>:<>
 <small>Expires {date(room.expires,true)} IST · Up to 20 friends</small>
 <Copy label="Copy invite link" text={location.origin+'/plan/'+code}/>
 <p>Anyone with the link can see names, budgets, preferences and votes. Use a nickname.</p>
 <form className="compact" onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  update({nickname:String(f.get('nickname')),budget:Number(budget),area:String(f.get('area')),category:String(f.get('category')),vibe:String(f.get('vibe')),vote:mine?.vote??null})
 }}>
 <label>Nickname<input name="nickname" required maxLength={24}/></label>
 <label>My limit (₹)<input inputMode="numeric" required value={budget} onChange={e=>{if(amount(e.target.value))cost(e.target.value)}}/></label>
 <label>Area<select name="area"><option value="">Any</option>{[...new Set(venues.map(v=>v.area))].map(a=><option key={a}>{a}</option>)}</select></label>
 <label>Category<select name="category"><option value="">Any</option><option value="cafe">Café</option><option value="food">Food</option><option value="movie">Cinema</option></select></label>
 <label>Preferred atmosphere<select name="vibe"><option value="">Any</option><option>Quiet</option><option>Lively</option><option>Loud</option></select></label>
 <button className="primary" disabled={busy}>{mine?'Update preferences':'Join plan'}</button></form>
 {people.length>0&&<><h3>Group limit · {money(limit)} each</h3>
 {people.map((m,i)=><p key={i}>{m.nickname} · {money(m.budget)} {[m.area,m.category,m.vibe].filter(Boolean).join(' · ')}</p>)}
 <small>{vibes.length>1?'Mixed atmosphere preferences. ':vibes.length?'Preferred atmosphere: '+vibes[0]+'. ':''}Matches use shared area, category and venue spend only. Fares and atmosphere are unconfirmed. Unknown prices are excluded.</small>
 {matches.length?matches.map(v=><div key={v.id} className="line vote"><b>{v.name} · {money(v.avg_spend_inr)}</b><button disabled={!mine||busy} aria-pressed={mine?.vote===v.id} onClick={()=>mine&&update({...mine,vote:mine.vote===v.id?null:v.id})}>↑ {votes(v)} {votes(v)===1?'vote':'votes'}</button></div>):<p>No shared match. Try a broader area or category.</p>}</>}
 </>}</>
}
