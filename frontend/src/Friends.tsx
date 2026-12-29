import {LoadingText} from './motion/Feedback'
import {FeedbackForm} from './motion/validation'
import {NoticeLink} from './Notices'
import {useState,useEffect,useRef,type ReactNode} from 'react'
import {api,ApiError,money,date,type Venue} from './api'
import {Copy} from './Community'
import {estimate,rupees} from './budget'
import {amount} from './outing'

type Member={nickname:string,budget:number,area:string,category:string,vibe:string,vote:number|null}
type Room={access?:'view'|'join',viewCode?:string,title:string,expires:string,members:Member[]}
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
 if(status===422)return 'Check your entries and the latest group choices. Your update was not saved.'
 return status===404?'Invite expired or unavailable.':status===409?'Room full.':status===429?'Too many updates. Try again later.':'Unable to connect. Please retry.'
}
export function Friends({venues,code,enter,fares,renderFare,sync}:{sync:ReactNode,fares:Record<number,string>,renderFare:(id:number)=>ReactNode,venues:Venue[],code:string,enter:(code:string)=>void}){
 const [expanded,expand]=useState(false)
 const [room,set]=useState<Room>(),[error,warn]=useState(''),[busy,wait]=useState(false)
 const [budget,cost]=useState(''),[mine,remember]=useState<Member>(),[revision,refresh]=useState(0)
 const [readError,readWarning]=useState('')
 // Guests who only read a room need no participant key.
 const participant=useRef('')
 useEffect(()=>{
  if(!code)return
  const controller=new AbortController()
  const {signal}=controller
  let timer:ReturnType<typeof setTimeout>
  async function read(){
   if(!document.hidden){
    try{
     const data=await api<Room>('rooms/'+code,{signal})
     if(signal.aborted)return
     set(data)
     readWarning('')
    }catch(e){
     if(signal.aborted)return
     readWarning(message(e))
     if(e instanceof ApiError&&e.status===404){
      try{sessionStorage.removeItem('vl:member:'+code)}catch{/* Storage can be disabled. */}
      set(undefined);return
     }
    }
   }
   // A slow read can outlast the interval. Never let an older poll win.
   timer=setTimeout(read,15000)
  }
  void read()
  return ()=>{controller.abort();clearTimeout(timer)}
 },[code,revision])
 async function send(path:string,data:object){
  wait(true);warn('')
  try{return await api<{code?:string}>(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})}
  catch(e){
   warn(message(e))
   if(code&&e instanceof ApiError&&[404,422].includes(e.status))refresh(n=>n+1)
  }
  finally{wait(false)}
 }
 async function update(m:Member){
  if(!participant.current)participant.current=identity(code)
  if(await send('rooms/'+code+'/members',{...m,key:participant.current})){remember(m);refresh(n=>n+1)}
 }
 const people=room?.members||[]
 const limit=Math.min(...people.map(m=>m.budget))
 const vibes=[...new Set(people.map(m=>m.vibe).filter(Boolean))]
 const votes=(v:Venue)=>people.filter(m=>m.vote===v.id).length
 const matches=venues.filter(v=>v.avg_spend_inr!==null&&v.avg_spend_inr<=limit&&people.every(m=>
  (!m.area||m.area===v.area)&&(!m.category||m.category===v.category)
 )).sort((a,b)=>votes(b)-votes(a)||Number(a.avg_spend_inr)-Number(b.avg_spend_inr))
 const shortlist=expanded?matches:matches.slice(0,3)
 return <><h2 id="title">{room?.title||'Plan with friends'}</h2>
 {error&&<p role="alert">{error}</p>}
 {readError&&<p role="alert">{readError}</p>}
 {!code?<FeedbackForm className="compact" onSubmit={async e=>{
  e.preventDefault()
  const result=await send('rooms',{title:new FormData(e.currentTarget).get('title')})
  if(result?.code)enter(result.code)
 }}>
 <label>Outing name<input name="title" pattern=".*\S.*" title="Enter an outing name" required maxLength={60} placeholder="Saturday catch-up"/></label>
 <small>Anyone with the invite link can read the title and join. Leave personal details out of the name. Rooms expire after 48 hours.</small>
 <button className="primary" disabled={busy}>Create invite</button></FeedbackForm>:!room?
 readError?<button onClick={()=>{readWarning('');refresh(x=>x+1)}}>Retry</button>:<p role="status"><LoadingText>Opening room…</LoadingText></p>:<>
 {sync}
 <div className="roomInfo">
 <small>Expires {date(room.expires,true)} IST · Up to 20 friends</small>
 <Copy label={room.access==='view'?'Copy view-only link':'Copy invite link'} text={location.origin+'/plan/'+code}/>
 {room.viewCode&&<Copy label="Copy view-only link" text={location.origin+'/plan/'+room.viewCode}/>}
 </div>
 <p>{room.access==='view'?'View only. You cannot join or vote.':'Invitees can join and edit their own choices in this tab. View-only links allow reading only.'}</p>
 <p>Anyone with the link can see nicknames, budgets, preferences and votes. {room.access!=='view'&&'Use a nickname. Joining uses an edit key in this tab.'}</p>
 <NoticeLink topic="privacy"/>
 {room.access!=='view'&&<FeedbackForm className="compact" onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  const area=String(f.get('area')),category=String(f.get('category'))
  const choice=matches.find(v=>v.id===mine?.vote)
  const keep=choice&&(!area||choice.area===area)&&(!category||choice.category===category)
    &&estimate(choice.avg_spend_inr,rupees(fares[choice.id]??''),Number(budget)).status!=='over'
  update({nickname:String(f.get('nickname')),budget:Number(budget),area,category,vibe:String(f.get('vibe')),vote:keep?choice.id:null})
 }}>
 <label>Nickname<input name="nickname" pattern=".*\S.*" title="Enter a nickname" required maxLength={24}/></label>
 <label>My limit (₹)<input inputMode="numeric" required value={budget} onChange={e=>{if(amount(e.target.value))cost(e.target.value)}}/></label>
 <label>Area<select name="area"><option value="">Any</option>{[...new Set(venues.map(v=>v.area))].map(a=><option key={a}>{a}</option>)}</select></label>
 <label>Category<select name="category"><option value="">Any</option><option value="cafe">Café</option><option value="food">Food</option><option value="movie">Cinema</option></select></label>
 <label>Preferred atmosphere<select name="vibe"><option value="">Any</option><option>Quiet</option><option>Lively</option><option>Loud</option></select></label>
 {mine?.vote!=null&&<small>Updating preferences clears your vote if the place no longer fits.</small>}
 <button className="primary" disabled={busy}>{mine?'Update preferences':'Join plan'}</button></FeedbackForm>}
 {people.length>0&&<><h3>Group limit · {money(limit)} each</h3>
 {people.map((m,i)=><p key={i}>{m.nickname} · {money(m.budget)} {[m.area,m.category,m.vibe].filter(Boolean).join(' · ')}</p>)}
 <small>{vibes.length>1?'Mixed atmosphere preferences. ':vibes.length?'Preferred atmosphere: '+vibes[0]+'. ':''}These options use area, category and venue price. Atmosphere and other people’s fares are unknown. Places without prices are excluded.</small>
 {mine&&<p>Your total includes your return fare. Fares are not shared with the room. Apply any edits before voting.</p>}
 {shortlist.map(v=>{
  const cost=estimate(v.avg_spend_inr,rupees(fares[v.id]??''),mine?.budget??null)
  const selected=mine?.vote===v.id
  const over=cost.status==='over'
  return <section key={v.id}>
   <div className="line vote"><b>{v.name} · {money(v.avg_spend_inr)}</b>
    <button disabled={!mine||busy||(over&&!selected)} aria-label={(selected?'Remove vote for ':'Vote for ')+v.name+' · '+votes(v)+(votes(v)===1?' vote':' votes')} aria-pressed={selected}
     onClick={()=>mine&&update({...mine,vote:selected?null:v.id})}>↑ {votes(v)} {votes(v)===1?'vote':'votes'}</button>
   </div>
   {mine&&<>
    <small role="status">{cost.total===null?'Your total is unknown. Add a return fare.':'Your total '+money(cost.total)+(over?' · Over your limit':' · Within your limit')}</small>
    <details><summary>My travel cost for {v.name}</summary>{renderFare(v.id)}</details>
   </>}
  </section>
 })}
 {matches.length>3&&<button onClick={()=>expand(!expanded)}>{expanded?'Show top three':'Show all '+matches.length+' options'}</button>}
 {!matches.length&&<p>No priced option meets everyone’s preferences. Try a broader area or category.</p>}</>}
 </>}</>
}
