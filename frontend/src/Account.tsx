import {FeedbackForm} from './motion/validation'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {NoticeLink} from './Notices'
import {account,forgetReturn,type EmailLink,type Profile} from './auth'
import {mergeGuest,type Choices,type Snapshot} from './guestMerge'
import './account.css'

const labels={login:'Sign in',register:'Create account',forgot:'Request password reset',resend:'Resend verification',
 verify:'Verify email and set password',reset:'Reset password',change:'Change password',delete:'Delete account'}
type Action=keyof typeof labels

export function Account({guest,apply,close,link,names,remember}:{remember:()=>void,guest:Snapshot,apply:(s:Snapshot)=>void,close:()=>void,
 link:EmailLink,names:Map<number,string>}){
 const [action,setAction]=useState<Action>(link?.action==='verify'?'verify':link?'reset':'login')
 const [profile,setProfile]=useState<Profile>()
 const [error,setError]=useState(''),[status,say]=useState(''),[busy,setBusy]=useState(!link)
 const [choices,choose]=useState<Choices>({})
 const alert=useRef<HTMLParagraphElement>(null)
 const title=useRef<HTMLHeadingElement>(null)
 const [email,setEmail]=useState('')
 const [replace,confirm]=useState(false)
 const authenticated=profile?.signedIn
 const remote=profile?.snapshot??{saved:[],fares:{},ids:[],plan:{area:'',category:'',budget:''}}
 const pending=mergeGuest(guest,remote,{})
 const merged=mergeGuest(guest,remote,choices)
 const describe=(s:Snapshot)=>[s.plan.area,s.plan.category,s.plan.budget&&'₹'+s.plan.budget,...s.ids.map(i=>names.get(i)||'Place '+i)].filter(Boolean).join(' · ')||'No plan'
 async function refresh(){
  const data=await account('me')
  setProfile(data);choose({});confirm(false)
  return data
 }
 async function run(work:()=>Promise<unknown>){
  if(busy)return
  setBusy(true);setError('');say('')
  try{await work()}catch(e){setError(e instanceof Error?e.message:'Please try again.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{
  if(link)return
  let active=true
  account('me').then(data=>{if(active)setProfile(data)})
   .catch(e=>{if(active)setError(e.message)})
   .finally(()=>{if(active)setBusy(false)})
  return ()=>{active=false}
 },[link])
 useEffect(()=>{if(error)alert.current?.focus();else title.current?.focus()},[error,action,authenticated])
 function go(next:Action,message=''){link?.discard();setAction(next);setError('');say(message)}
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  void run(async()=>{
   // Email secrets belong only to the operation that issued the link.
   const token=link?.tokenFor(action)
   const result=await account<{message?:string}>(action,{...fields,session:profile?.session,token})
   if(['register','resend','forgot'].includes(action))remember()
   if(action==='login'){
    if(!(await refresh()).signedIn)throw Error('Session cookie unavailable. Use a secure browser window.')
    forgetReturn()
   }else if(action==='change'||action==='delete'){
    setProfile(undefined)
    go('login',action==='delete'?'Account deleted. Local guest data remains.':'Password changed. Sign in again.')
    await refresh()
   }else if(action==='verify'||action==='reset'){
    go('login',action==='verify'?'Email verified. Sign in on your original tab to continue.':'Password reset. All sessions signed out. Sign in again.')
   }else go('login',result.message)
  })
 }
 const session=profile?.session
 const management=authenticated&&action==='login'
 const current=action==='change'||action==='delete'||action==='login'
 const needsEmail=['login','forgot','register','resend'].includes(action)
 const unavailable=profile?.mail===false&&!authenticated
 return <section className="account">
  <h2 tabIndex={-1} id="accountTitle" ref={title}>{management?'Sync and account':labels[action]}</h2>
  <p>Sync saved places, return fares and your current plan across devices. You can always continue as a guest.</p>
  {!authenticated&&<p>Sign-in uses a seven-day session cookie. Email links expire after 30 minutes. <NoticeLink topic="privacy"/> <NoticeLink topic="storage"/></p>}
  {error&&<p role="alert" id="accountError" ref={alert} tabIndex={-1}>{error}</p>}
  <p role="status" aria-atomic="true">{busy?'Please wait…':status}</p>
  <fieldset disabled={busy}>
  {management&&profile?renderAccount():<>
   {unavailable&&<p>Email registration and recovery are unavailable. Existing accounts can still sign in.</p>}
   {action==='register'&&<p>Verify your email before choosing a password. Keep this tab open to resume your plan.</p>}
   {action==='delete'&&<p>Confirm with your password. This permanently deletes your account, sessions and synced data. Public check-ins and guest room activity are separate.</p>}
   <FeedbackForm key={action} onSubmit={submit} aria-describedby={error?'accountError':undefined}>
    {needsEmail&&<label>Email<input name="email" autoComplete="email" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} aria-describedby={error?'accountError':undefined}/></label>}
    {current&&<label>Current password<input name={action==='login'?'password':'current'} required type="password" autoComplete="current-password" aria-describedby={error?'accountError':undefined}/></label>}
    {['verify','reset','change'].includes(action)&&<label>New password (at least 12 characters)<input required name="password" type="password" minLength={12} autoComplete="new-password" aria-describedby={error?'accountError':undefined}/></label>}
    <button className="primary">{labels[action]}</button>
   </FeedbackForm>
   {action==='login'&&!unavailable&&<>
    <button onClick={()=>go('register')}>Create account</button>
    <button onClick={()=>go('forgot')}>Forgot password?</button>
    <button onClick={()=>go('resend')}>Resend verification</button>
   </>}
   {error&&action==='verify'&&<button onClick={()=>go('resend')}>Resend verification</button>}
   {error&&action==='reset'&&<button onClick={()=>go('forgot')}>Request another link</button>}
   {action!=='login'&&<button onClick={()=>go('login')}>{authenticated?'Cancel':'Back to sign in'}</button>}
  </>}
  {error&&<button onClick={()=>run(async()=>{await refresh();go('login')})}>Reload account</button>}
  </fieldset>
  <button onClick={close}>{management?'Keep separate and close':'Not now'}</button>
 </section>

 function renderAccount(){
  if(!profile)return null
  return <>
   <p className="accountEmail">{profile.email}</p>
   <h3>Choose what to keep</h3>
   <p>Device · {guest.saved.length} saved · {describe(guest)}</p>
   <p>Account · {remote.saved.length} saved · {describe(remote)}</p>
   <p>Merge uploads saved places, applied return fares, area, category, budget and compared places. It combines saved lists, so a place removed locally can return. Nothing syncs automatically. Local copies remain after sign-out.</p>
   <NoticeLink topic="privacy"/>
   {pending.conflicts.map(id=><label key={id}>{id==='plan'?'Which plan?':'Return fare for '+(names.get(+id)||'place '+id)}
    <select value={choices[id]||''} onChange={e=>choose({...choices,[id]:e.target.value as Choices[string]})}>
     <option value="">Choose one</option>
     <option value="device">Device · {id==='plan'?describe(guest):'₹'+guest.fares[+id]}</option>
     <option value="account">Account · {id==='plan'?describe(remote):'₹'+remote.fares[+id]}</option>
    </select></label>)}
   <button className="primary" disabled={!!merged.conflicts.length} onClick={()=>run(async()=>{
    await account('sync',{snapshot:merged.snapshot,revision:profile.revision,session})
    apply(merged.snapshot);close()
   })}>Merge and sync</button>
   {profile.snapshot&&(replace?<><p>Replace all local saves, fares and the current plan with the account copy?</p>
    <button onClick={()=>{apply(remote);close()}}>Confirm replacement</button><button onClick={()=>confirm(false)}>Cancel</button></>:
    <button onClick={()=>confirm(true)}>Use account copy instead</button>)}
   <details><summary>Account settings</summary>
    {profile.sessions.map(s=><p key={s.id} data-technical="">{s.id===session?'This session':'Other session'} · Expires {new Date(s.expires).toLocaleString()}</p>)}
    <button onClick={()=>run(async()=>{await account('revoke',{session});await refresh();say('Other sessions signed out.')})}>Sign out other sessions</button>
    <button onClick={()=>go('change')}>Change password</button>
    <button onClick={()=>run(async()=>{
     const data=await account('export',{session})
     const a=document.createElement('a')
     a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
     a.download='vibelens-account.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    })}>Export account data</button>
    <button onClick={()=>go('delete')}>Delete account</button>
   </details>
   <button onClick={()=>run(async()=>{await account('logout');forgetReturn();setProfile(undefined);go('login','Signed out. Local data remains on this device.');await refresh()})}>Sign out</button>
  </>
 }
}
