import {Plans} from './Plans'
import {usePlans} from './usePlans'
import {matchesPlace} from './discovery'
import {Account} from './Account'
import {Notice,NoticeProvider,NoticeLinks,type Topic} from './Notices'
import {forgetReturn,emailLink,readLink,releaseStartupData,rememberView,resumeView} from './auth'
import {refreshListing} from './venues'
import {useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode} from 'react'

import {ApiError, api, date, money, photoCredit, photos, type Venue, type Detail, type Visit} from './api'
import {estimate, rupees} from './budget'
import {proximity} from './distance'
import {useNearby} from './useNearby'
import type {Point} from './nearby'
import {Friends} from './Friends'
import {CheckIn,Schedule,Hours,Copy} from './Community'
import {amount,initialPlan,max,planURL} from './outing'
import MapPanel from './MapPanel'
import './mint.css'
import './depth.css'
import './upgrade.css'
import './sections.css'
import './mobile.css'
import './sunset.css'
import './tokens.css'
import './motion/motion.css'
import './notices.css'
import './discovery.css'
import {FeedbackForm} from './motion/validation'
import {LoadingText,NumberPop,Swap,Success,Reveal} from './motion/Feedback'
import {motionOff,tilt,resetTilt,dissolve,saveFeedback} from './motion/effects'
import {updateMetadata,type View} from './metadata'
import {hours,scheduledNow} from './outing'
import {anchorPopup} from './popup'

const pilot=import.meta.env.MODE==='pilot'
const paths = {
 refresh:'M20 11a8 8 0 0 0-14-4L3 10m0-6v6h6M4 13a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
 clear:'M6 6l12 12M18 6 6 18',
 calendar:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M9 15h6M12 12v6',
 food:'M4 3v7q3 4 6 0V3M7 3v18M20 21V3q-6 3-5 11h5',
 movie:'M2 8h20v12H2zM2 8l-1-4 20-3 1 4zM7 4l3 3M14 3l3 3',
 explore:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 5-5 3 3-5Z',
 home:'M3 10L12 3l9 7v11h-6v-7H9v7H3Z',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
 friends:'M15 21v-2q0-4-6-4t-7 4v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3q6 4 0 8M18 15q4 1 4 6',
 compare:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 pin:'M12 22Q3 14 4 9a8 8 0 1 1 16 0q1 5-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 heart:'M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z',
 tune:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 cup:'M3 5h14v8a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 6h2a3 3 0 0 1 0 6h-2M2 22h17',
 wallet:'M20 7H4V5l14-3v5M4 7v13h16V7m0 5h-6v4h6',
 arrow:'M3 12h17m-7-7 7 7-7 7'
}
function Icon({name}:{name:keyof typeof paths}){
 return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{name==='arrow'?<><path d="M3 12h17"/><path className="arrowTip" d="M13 5l7 7-7 7"/></>:<path d={paths[name]}/>}</svg>
}
function Modal({anchor,close,children,label='title'}:{anchor?:HTMLButtonElement,close:()=>void,children:ReactNode,label?:string}){
 const dialog=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{
  const opener=anchor??document.activeElement
  const el=dialog.current!
  el.showModal()
  const detach=anchor&&anchorPopup(anchor,el,'card')
  return ()=>{
   detach?.()
   el.close()
   if(opener instanceof HTMLElement && opener.isConnected)opener.focus({preventScroll:true})
  }
 },[anchor])
 function dismiss(){
  const el=dialog.current!
  if(!el.open||el.classList.contains('leaving'))return
  if(motionOff())return close()
  el.classList.add('leaving')
  Promise.allSettled(el.getAnimations().map(a=>a.finished)).then(close)
 }
 return <dialog ref={dialog} aria-labelledby={label} onKeyDown={e=>{
   // A single Escape must only dismiss the top sheet, even in a chain of modal dialogs.
   if(e.key!=='Escape'||e.defaultPrevented||e.nativeEvent.isComposing)return
   e.preventDefault()
   e.stopPropagation()
   if(!e.repeat)dismiss()
  }} onCancel={e=>{e.preventDefault();dismiss()}} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
  <div className="sheet"><button className="close" aria-label="Close" onClick={dismiss}><Icon name="clear"/></button>{children}</div>
 </dialog>
}

function amountInput(value:string,change:(s:string)=>void,placeholder:string){
 return <input inputMode="numeric" type="text" placeholder={placeholder} value={value} onChange={e=>{
  const s=e.target.value
  if(amount(s))change(s)
 }}/>
}
type Plan={area:string,category:string,budget:string}
const empty:Plan={area:'',category:'',budget:''}
const categories:Record<string,string>={cafe:'Café',food:'Restaurant',movie:'Theatre',hangout:'Hangout'}
const collections=[
 {key:'food',label:'Restaurants'},
 {key:'cafe',label:'Cafés'},
 {key:'movie',label:'Theatres'},
 {key:'hangout',label:'Hangouts'},
]

function jumpTo(id:string){
 const target=document.getElementById(id)
 target?.focus({preventScroll:true})
 target?.scrollIntoView({behavior:motionOff()?'instant':'smooth'})
}

function Brand(){
 return <strong className="brand"><i aria-hidden="true"/>Vibe<span>Lens</span></strong>
}

function Planner({all,current,apply}:{all:Venue[],current:Plan,apply:(p:Plan,reset?:boolean)=>void}){
 const [p,set]=useState(current)
 const options=(key:'area'|'category',label:string)=><fieldset><legend>{label}</legend><div className="options">
 {['',...new Set(all.map(v=>v[key]).sort())].map(value=><button type="button" key={value} aria-pressed={p[key]===value} onClick={()=>set({...p,[key]:value})}>{value?(key==='area'?value:categories[value]):key==='area'?'Pune city':'All'}</button>)}
 </div></fieldset>
 return <FeedbackForm onSubmit={e=>{e.preventDefault();apply(p)}}>
  <h2 id="title">Plan your outing</h2>
  {options('area','Where in Pune?')}{options('category','What kind of place?')}
  <label>Budget per person (₹){amountInput(p.budget,budget=>set({...p,budget}),'Any budget')}</label>
  <div className="options">{[100,300,500,800].map(n=><button key={n} type="button" aria-pressed={Number(p.budget)===n} onClick={()=>set({...p,budget:String(n)})}>{money(n)}</button>)}</div>
  <p className="hint">Enter your return fare for each place in Compare. Reset clears every fare and filter.</p>
  <div className="line"><button type="button" onClick={()=>apply(empty,true)}>Reset plan</button><button className="primary">Show places <Icon name="arrow"/></button></div>
 </FeedbackForm>
}
const pageReviews=new Map<number,Visit[]>()
function VisitForm({id,done}:{id:number,done:(visit:Visit)=>void}){
 const [error,setError]=useState(''),[pending,setPending]=useState(false)
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(pending)return
  const data=new FormData(e.currentTarget)
  if(!amount(String(data.get('spend'))))return setError('Enter a nonnegative whole amount.')
  const body={actual_spend_inr:rupees(String(data.get('spend'))),note:String(data.get('note')).trim()||null}
  if(!body.note&&body.actual_spend_inr===null)return setError('Enter a note or amount.')
  if(pilot){
   const now=new Date().toISOString()
   const visit={...body,id:Date.now(),observed_at:now,created_at:now}
   pageReviews.set(id,[visit,...(pageReviews.get(id)??[])].slice(0,20))
   done(visit)
   return
  }
  setPending(true)
  try{done(await api<Visit>('venues/'+id+'/observations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}))}
  catch(err){
   const status=err instanceof ApiError?err.status:0
   setError(status===422?'Check the amount and note.':status===429?'Wait a minute before saving again.':
    status===403?'Reload VibeLens to reconnect.':'Save not confirmed. Your draft is here. Check recent reviews before retrying.')
   setPending(false)
  }
 }
 return <FeedbackForm className="report" onSubmit={submit}>
  <h3>{pilot?'Private note · clears on refresh':'Write a review'}</h3>
  <label>Venue spend per person (₹, optional)<input type="number" inputMode="numeric" min="0" max={max} name="spend"/></label>
  <label>Note (optional, up to 280 characters)<textarea aria-describedby="reviewInfo" name="note" maxLength={280} placeholder="What did you see? Leave out personal details."/></label>
  <p className="hint" id="reviewInfo">{pilot?'Only visible on this page. Refreshing clears your review.':'Saved in this laptop’s database. Anyone using this local installation can read it. Leave out personal details.'}</p>
  {error&&<p role="alert">{error}</p>}
  <button className="primary" disabled={pending}>{pending?'Saving…':pilot?'Save private note':'Save review'}</button>
 </FeedbackForm>
}
function ClearStorage({clear}:{clear:()=>void}){
 const [confirm,ask]=useState(false)
 const focus=useRef<HTMLButtonElement>(null)
 const moveFocus=useRef(false)
 function prompt(open:boolean){moveFocus.current=true;ask(open)}
 useLayoutEffect(()=>{
  if(moveFocus.current)focus.current?.focus()
  moveFocus.current=false
 },[confirm])
 if(!confirm)return <button ref={focus} onClick={()=>prompt(true)}>Clear saved places &amp; fares</button>
 return <div className="clearActions" role="group" aria-label="Confirm clearing browser data" onKeyDown={e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();prompt(false)}
 }}>
  Remove all saved places and fares from this browser?
  <button ref={focus} onClick={()=>prompt(false)}>Cancel</button>
  <button onClick={()=>{clear();prompt(false)}}>Remove all</button>
 </div>
}

// Cuisine tags come from the matching District listings. Cinema landmarks
// come from the catalog addresses. These are not live atmosphere reports.
const profiles:Record<string,[number,string,string?,string?]>={
 'Cafe Goodluck':[0,'North Indian · Street food'],
 'Vaishali':[1,'South Indian · Continental'],
 'Roopali Restaurant':[2,'South Indian · Street food'],
 'Wadeshwar':[3,'Maharashtrian · South Indian'],
 'Cafe Kathaa':[4,'Coffee · Desserts'],
 'Cafe Peter':[5,'Asian · Indo-Chinese'],
 'Shrooms Cafe':[6,'Coffee · Continental'],
 'Cafe Durga':[7,'South Indian · Maharashtrian'],
 'Theobroma':[8,'Bakery · Desserts'],
 'Third Wave Coffee':[9,'Coffee · Continental'],
 'Cafe Black Cat & Wolf':[10,'Italian · Desserts'],
 'TRYST Café & Diner':[11,'Continental · Indo-Chinese'],
 'City Pride Kothrud':[12,'Near Tara Residency','Yappe','https://yappe.in/maharashtra/pune/city-pride-kothrud/132910'],
 'City Pride R Deccan':[13,'R Deccan Mall · Level 2','Mappls','https://www.mappls.com/c8a6sd'],
 'PVR ICON The Pavillion':[14,'The Pavillion · Level 3','MouthShut','https://www.mouthshut.com/product-reviews/pvr-icon-pavilion-mall-shivajinagar-pune-reviews-925917255'],
}
const localPhotos:Record<number,string>=import.meta.env.LOCAL_PHOTOS
function imageFor(v:Venue){
 const profile=profiles[v.name]
 return photos[v.name]?.src||(profile&&localPhotos[profile[0]])
}
function LoadingPlaces({home=false}:{home?:boolean}){
 return <div role="status" className="loadingPlaces">
  <div className={home?'pickTitle':'mHeading'}><LoadingText>Loading places…</LoadingText></div>
  <div aria-hidden="true" className={home?'tiles':'loadingGrid'}>
   <i/><i/><i/>
  </div>
 </div>
}
function VenueMedia({v,lazy=false,detail=false}:{v:Venue,lazy?:boolean,detail?:boolean}){
 const [failed,setFailed]=useState('')
 const original=imageFor(v)
 const preview=!detail&&photos[v.name]?.src?.replace('.jpg','-card.jpg')
 const src=preview&&failed!==preview&&failed!==original?preview:original
 if(src&&failed!==src)return <img src={src} alt={detail?(photos[v.name]?.alt??'Listing photo for '+v.name):''} loading={lazy?"lazy":"eager"} decoding="async" onError={()=>setFailed(src)}/>
 return <i aria-hidden="true" className={'categoryMark '+v.category}><Icon name={v.category==='food'?'food':v.category==='movie'?'movie':v.category==='cafe'?'cup':'pin'}/></i>
}

function Place({venue,origin,now,children}:{venue:Venue,origin?:Point,now:number,children?:ReactNode}){
 const [data,set]=useState<Detail>(),[retry,reload]=useState(0),[failed,fail]=useState(false)
 const [writing,write]=useState(false),[saved,confirm]=useState(false)
 useEffect(()=>{const controller=new AbortController()
 api<Detail>('venues/'+venue.id,{signal:controller.signal}).then(refreshListing).then(v=>{if(!controller.signal.aborted)set(pilot?{...v,observations:pageReviews.get(venue.id)??[]}:v)}).catch(()=>{if(!controller.signal.aborted)fail(true)})
 return ()=>controller.abort()
 },[venue.id,retry])
 return <><h2 id="title" className="placeTitle">{venue.name}</h2>
 {failed?<><p>{venue.address||venue.area}</p><MapPanel origin={origin} venue={venue}/><button onClick={()=>{fail(false);reload(retry+1)}}>Couldn’t load details. Retry</button></>:!data?<p role="status"><LoadingText>Loading venue…</LoadingText></p>:<>
 <div className="venueIntro">
 {imageFor(data)&&<><div className="detailMedia"><VenueMedia v={data} detail/></div><PhotoCredit venue={data}/></>}
 <p>{profiles[data.name]?.[1]}</p>
 <p><strong>{categories[data.category]} · {data.area}</strong></p>
 {data.address&&<small>{data.address}</small>}
 <Hours venue={data} now={now}/>
 </div>
 <section className="costPanel" aria-label="Your outing">
 <h3>Your outing</h3>
 <p>Venue estimate <b>{data.avg_spend_inr===null?'Price unknown':money(data.avg_spend_inr)+' / person'}</b></p>
 <small>{data.category==='movie'?'Ticket prices vary by screening.':'A planning estimate, not a minimum order. Check prices with the venue.'}</small>
 {children}
 </section>
 <div className="visitInfo">
 <Schedule venue={data}/>
 <details><summary>Source · checked {date(data.last_checked_at)}</summary><small>{data.source}</small></details>
 </div>
 {data.source?.startsWith('https://www.district.in/dining/pune/')&&<a className="galleryLink" href={data.source} target="_blank" rel="noopener noreferrer">View venue photos on District ↗</a>}
 <MapPanel origin={origin} venue={data}/>
 <CheckIn id={data.id} now={now}/>
 <h3>{pilot?'Private notes':'Recent reviews'}</h3>
 {saved&&<p role="status"><Success/>{pilot?'Private review added. It clears on refresh.':'Review saved locally.'}</p>}
 {writing?<VisitForm id={venue.id} done={visit=>{
  set({...data,observations:[visit,...data.observations].sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at)||b.id-a.id).slice(0,20)})
  write(false);confirm(true)
 }}/> : <button className="primary add" onClick={()=>{write(true);confirm(false)}}>{pilot?'Add private note':'Add review'}</button>}
 {!data.observations.length&&<p>{pilot?'No private notes yet.':'No reviews yet.'}</p>}
 {data.observations.map(o=><div className="report" key={o.id}>
 <p>Spend {money(o.actual_spend_inr)} · {date(o.observed_at,true)} IST</p>
 {o.note&&<blockquote>{o.note}</blockquote>}</div>)}
 </>}</>
}

function PhotoCredit({venue}:{venue:Venue}){
 const info=photos[venue.name]
 if(!info){
  const [id,,credit,url]=profiles[venue.name]??[]
  const source=url??venue.source
  if(!source?.startsWith('https://'))return null
  return <small>{[7,11].includes(id)?'Chain photo':'Listing photo'} · <a href={source} target="_blank" rel="noreferrer">{credit??'District'} ↗</a> · View may have changed</small>
 }
 const credit=photoCredit(info)
 return <small>{info.subject&&info.subject+' · '}{info.year} · Photo by <a href={credit.source} target="_blank" rel="noreferrer">{info.author}</a> · <a href={credit.url} target="_blank" rel="noreferrer">{credit.label}</a> · Resized preview, cropped to fit</small>
}

function PhotoSubject({v}:{v:Venue}){
 const photo=photos[v.name]
 return photo?.subject?<small>{photo.subject} · {photo.year}</small>:null
}

function Fare({value,onApply}:{value:string,onApply:(s:string)=>void}){
 const [edit,setEdit]=useState({base:value,raw:value})
 const set=(raw:string)=>setEdit({base:value,raw})
 const draft=edit.raw
 const input=useRef<HTMLInputElement>(null)
 // Details, Compare and the venue card can edit the same fare.
 if(edit.base!==value)set(value)
 useLayoutEffect(()=>{input.current?.setCustomValidity('')},[value])
 return <FeedbackForm className="fare" onSubmit={e=>{
  e.preventDefault()
  onApply(draft)
  requestAnimationFrame(()=>{input.current?.focus({preventScroll:true});input.current?.scrollIntoView({block:'nearest'})})
 }}>
  <label>Round trip (₹)<input ref={input} inputMode="numeric" placeholder="Unknown" value={draft}
   pattern="[0-9]*" title="Whole rupees only" onChange={e=>{
    const raw=e.target.value
    e.target.setCustomValidity(amount(raw)?'':'Enter a nonnegative whole amount.')
    set(raw)
   }} onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.setCustomValidity('');set(value)}}}/></label>
  {draft!==value&&<button type="submit">Apply</button>}
 </FeedbackForm>
}

function Dropdown({label,value,choices,pick,children,kind}:{
 label:string,value:string,choices:[string,string][],pick:(v:string,trigger:HTMLButtonElement)=>void,children:ReactNode,kind:string
}){
 const [open,toggle]=useState(false)
 const root=useRef<HTMLDivElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 function close(){toggle(false);trigger.current?.focus({preventScroll:true})}
 useLayoutEffect(()=>{
  if(!open||!root.current||!trigger.current)return
  const panel=root.current.querySelector<HTMLElement>('.pop')!
  panel.scrollTop=0
  return anchorPopup(trigger.current,panel,'menu',close)
 },[open])
 useEffect(()=>{
  if(!open)return
  const dismiss=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))toggle(false)}
  document.addEventListener('pointerdown',dismiss)
  return ()=>document.removeEventListener('pointerdown',dismiss)
 },[open])
 return <div className={'dropdown '+kind} ref={root}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))toggle(false)}}
  onKeyDown={e=>{
   if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   const items=Array.from(root.current!.querySelectorAll<HTMLButtonElement>('.pop button'))
   const i=items.indexOf(document.activeElement as HTMLButtonElement)
   if(!items.length)return
   toggle(true)
   requestAnimationFrame(()=>items[i<0?(e.key==='ArrowDown'?0:items.length-1):(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus())
  }}>
  <button ref={trigger} aria-label={label+' · '+(choices.find(([id])=>id===value)?.[1]||value)} aria-expanded={open} aria-controls={kind+'-choices'} onClick={()=>toggle(current=>!current)}>{children}<i aria-hidden="true"/></button>
  <div className="pop" id={kind+'-choices'} role="group" aria-label={label} inert={!open}>
   {choices.map(([k,text],i)=><button key={k} style={{animationDelay:i*30+'ms'}} aria-pressed={value===k} onClick={()=>{close();pick(k,trigger.current!)}}>{text}</button>)}
  </div>
 </div>
}


const storeKey='vibelens:tab:v1'
function restore(){
 const saved:number[]=[],fares:Record<number,string>={}
 try{
  const data=JSON.parse(localStorage.getItem(storeKey)||sessionStorage.getItem(storeKey)||'{}')
  if(Array.isArray(data?.saved))for(const id of data.saved){
   if(Number.isSafeInteger(id)&&id>0&&!saved.includes(id))saved.push(id)
  }
  for(const [id,value] of Object.entries(data?.fares??{})){
   if(/^[1-9]\d*$/.test(id)&&typeof value==='string'&&/^\d+$/.test(value)&&Number(value)<=2147483647)fares[Number(id)]=value
  }
 }catch{/* Storage may be unavailable in a private browser. */}
 return {saved,fares}
}

export default function App(){
 const [notice,showNotice]=useState<Topic>()
 const [accountOpen,openAccount]=useState(!!emailLink)
 const [entry,setEntry]=useState(emailLink)
 const [mobile,setMobile]=useState(()=>matchMedia('(max-width:760px)').matches)
 const [query,search]=useState(resumeView?.query??'')
 useEffect(()=>{
  releaseStartupData()
  function handleLink(){
   const match=readLink()
   if(match){setEntry(match);openAccount(true)}
  }
  window.addEventListener('hashchange',handleLink)
  return ()=>window.removeEventListener('hashchange',handleLink)
 },[])
 const [choosing,choose]=useState(false)
 useEffect(()=>{
  const media=matchMedia('(max-width:760px)')
  function resize(){setMobile(media.matches);search('');choose(false)}
  media.addEventListener('change',resize)
  return ()=>media.removeEventListener('change',resize)
 },[])
 const {near,status,detect,disable}=useNearby()
 const distances=near?.inRange?near.distances:undefined
 const [initial]=useState(restore)
 const book=usePlans()
 const [agenda,openAgenda]=useState<{anchor:HTMLButtonElement,venueId?:number}>()
 const [storageFailed,warn]=useState(false)
 const [venues,setVenues]=useState<Venue[]>(),[error,fail]=useState(false),[retry,reload]=useState(0)
 const [start]=useState(()=>initialPlan(resumeView?.search??location.search))
 const [selected,select]=useState<number[]>(start.ids),[comparing,compare]=useState<HTMLButtonElement>()
 const [code,room]=useState(location.pathname.match(/^\/plan\/([a-f0-9]{32})$/)?.[1]||'')
 const [friends,invite]=useState<{anchor?:HTMLButtonElement}|undefined>(code?{}:undefined)
 const [dark,theme]=useState(true)
 const [home,setHome]=useState(!code&&location.hash!=='#explore'&&(!location.search||location.hash==='#home'))
 const [openNow,setOpenNow]=useState(false)
 const [radius,setRadius]=useState('')
 const [more,setMore]=useState(false)
 const [round,changePicks]=useState(0)
 function explore(saves=false){
  setRadius('');setOpenNow(false);setHome(false);showSaved(saves);choose(false)
  window.scrollTo(0,0)
 }
 function goHome(){
  setHome(true);openTab(false);setMore(false);setOpenNow(false);setRadius('');update(empty)
 }
 const [now,tick]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>tick(Date.now()),30000);return ()=>clearInterval(id)},[])
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light'},[dark])
 const [plan,update]=useState<Plan>(start.plan),[editing,edit]=useState<HTMLButtonElement>()
 const [detail,view]=useState<{venue:Venue,anchor:HTMLButtonElement}>()
 const place=detail?.venue
 const [saved,setSaved]=useState<number[]>(initial.saved),[only,showSaved]=useState(resumeView?.saved??false)
 const [revision,renew]=useState(0);const [fares,setFares]=useState<Record<number,string>>(initial.fares),[sort,sortBy]=useState('Featured')
 function persist(nextSaved:number[],nextFares:Record<number,string>){
  try{
   if(!nextSaved.length&&!Object.values(nextFares).some(Boolean)){
    localStorage.removeItem(storeKey)
    sessionStorage.removeItem(storeKey)
   }else localStorage.setItem(storeKey,JSON.stringify({saved:nextSaved,fares:nextFares}))
   try{sessionStorage.removeItem(storeKey)}catch{/* Local save succeeded. */}
   warn(false)
  }catch{warn(true)}
 }
 function save(ids:number[]){setSaved(ids);persist(ids,fares)}
 function change(costs:Record<number,string>){setFares(costs);persist(saved,costs)}
 useEffect(()=>{
  const controller=new AbortController()
  api<Venue[]>('venues',{signal:controller.signal}).then(v=>{if(!controller.signal.aborted){
   setVenues(v.map(refreshListing))
   update(p=>({...p,area:v.some(x=>x.area===p.area)?p.area:'',category:v.some(x=>x.category===p.category)?p.category:''}))
   select(ids=>ids.filter(id=>v.some(x=>x.id===id)))
  }}).catch(()=>{if(!controller.signal.aborted)fail(true)})
  return ()=>controller.abort()
 },[retry])
 const all=venues||[],limit=rupees(plan.budget)
 const picked=selected.flatMap(id=>all.filter(v=>v.id===id))
 const link=planURL(plan,selected)
 useEffect(()=>{history.replaceState(null,'',code?'/plan/'+code:link+(home?(link==='/'?'':'#home'):'#explore'))},[link,code,home])
 const totals=picked.map(v=>({v,...estimate(v.avg_spend_inr,rupees(fares[v.id]??''),limit)}))
 const summaryText=totals.map(({v,total})=>v.name+' · '+money(total)+' total per person').join(' vs ')+'\n'+location.origin+link
 const range=(v:Venue)=>{
  const result=proximity(distances?.[v.name],near?.accuracy,Number(radius))
  const uncertainty=near?.pinError[v.name]
  if(!uncertainty||result==='coarse'||!near)return result
  const adjusted=proximity(distances?.[v.name],near.accuracy+uncertainty,Number(radius))
  return adjusted==='coarse'?'boundary':adjusted
 }
 const coarse=!!distances&&proximity(0,near?.accuracy,Number(radius))==='coarse'
 const rows=all.filter(v=>(!openNow||scheduledNow(v,now))&&(!only||saved.includes(v.id))&&(!plan.area||v.area===plan.area)&&(!plan.category||plan.category===v.category))
 .map(v=>({v,...estimate(v.avg_spend_inr,rupees(fares[v.id]??''),limit)}))
 if(distances&&sort==='Featured')rows.sort((a,b)=>(distances[a.v.name]??Infinity)-(distances[b.v.name]??Infinity))
 if(sort==='Lowest spend')rows.sort((a,b)=>(a.v.avg_spend_inr??Infinity)-(b.v.avg_spend_inr??Infinity))
 if(sort==='Lowest total')rows.sort((a,b)=>(a.total??Infinity)-(b.total??Infinity))
 const groups:Record<string,string>={fits:'Within budget',priced:'Total estimated',unknown:'Total unknown',over:'Over budget'}
 const priority=Object.keys(groups)
 function apply(p:Plan,reset=false){
  update(p);edit(undefined);setOpenNow(false);setRadius('')
  if(home&&!reset)explore()
  search('')
  if(reset){select([]);renew(revision+1);change({});showSaved(false);sortBy('Featured')}
 }
 const normalize=(s:string)=>s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
 const term=normalize(query)
 const filtered=rows.filter(({v})=>matchesPlace(v,categories[v.category],profiles[v.name]?.[1]??'',term))
 const matches=filtered.filter(({v})=>range(v)==='inside')
 const uncertain=radius&&distances&&!coarse?filtered.filter(({v,status})=>status!=='over'&&['unknown','boundary'].includes(range(v))):[]
 const ordered=matches.slice()
 if(sort==='Featured'&&!distances)ordered.sort((a,b)=>
  priority.indexOf(a.status)-priority.indexOf(b.status)||
  Number(!!photos[b.v.name])-Number(!!photos[a.v.name])||
  (a.v.avg_spend_inr??Infinity)-(b.v.avg_spend_inr??Infinity))
 const sections=collections.map(c=>{
  const items=matches.filter(r=>r.v.category===c.key)
  if(sort==='Featured'&&!distances)items.sort((a,b)=>priority.indexOf(a.status)-priority.indexOf(b.status))
  return {...c,items}
 }).filter(c=>c.items.length)
 const within=ordered.filter(r=>r.status==='fits').length
 const pending=ordered.filter(r=>r.status==='unknown').length
 const budgetSummary=limit===null?null:<p className="budgetSummary" role="status">
  <strong>{within} within {money(limit)}</strong> · {pending} missing costs · {ordered.length-within-pending} over budget
  {pending>0&&<small>Check missing prices or add a round-trip fare before deciding.</small>}
 </p>
 const featured=ordered.filter(r=>r.status!=='over').map(r=>r.v)
 function togglePick(id:number){
  select(selected.includes(id)?selected.filter(x=>x!==id):[...selected,id])
 }
 function openTab(saves:boolean){
  showSaved(saves);search('');choose(false);update({...plan,area:'',category:''})
  window.scrollTo(0,0)
 }
 const categoriesOnHome=collections.map(c=>{
  const places=featured.filter(v=>v.category===c.key)
  const offset=round%(places.length||1)
  return {...c,places:places.slice(offset).concat(places.slice(0,offset))}
 })
 const shortcuts=([
  {label:'Coffee stops',icon:'cup',query:'coffee',count:featured.filter(v=>profiles[v.name]?.[1].includes('Coffee')).length},
  {label:'Around Deccan',icon:'pin',area:'Deccan',count:featured.filter(v=>v.area==='Deccan').length},
  {label:'Desserts',icon:'food',query:'desserts',count:featured.filter(v=>profiles[v.name]?.[1].includes('Desserts')).length},
  {label:'₹300 budget',icon:'wallet',budget:'300',count:featured.filter(v=>v.avg_spend_inr!==null&&v.avg_spend_inr<=300).length},
 ] satisfies {label:string,icon:keyof typeof paths,query?:string,area?:string,budget?:string,count:number}[]).filter(c=>c.count)
 const highlights=categoriesOnHome.flatMap(c=>c.places.slice(0,1))
 const browseGroups=categoriesOnHome.map(c=>({...c,places:c.places.slice(1)})).filter(c=>c.places.length)
 function discoveryCard(v:Venue,total:number|null=null,lazy=false){
  const isSaved=saved.includes(v.id)
  const distance=distances?.[v.name]
  const price=total!==null?money(total)+' incl. travel':v.avg_spend_inr===null?'Price unknown':money(v.avg_spend_inr)+(limit!==null?' + fare unknown':' / person')
  return <div key={v.id} className="story" data-category={v.category}>
   <button className="storyOpen" data-place={v.id} data-category={v.category} onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt} aria-haspopup="dialog" onClick={e=>view({venue:v,anchor:e.currentTarget})}>
    <span className="storyPhoto"><VenueMedia v={v} lazy={lazy}/>
     {!imageFor(v)&&<span className="venueWord" aria-hidden="true">{v.category==='movie'?'Cinema':v.area}</span>}
    </span>
    <span className="storyLabel">{categories[v.category]}</span>
    <span className="storyText">
     <small className="storyArea"><Icon name="pin"/>{v.area}{distance!=null?' · ≈'+distance.toFixed(1)+' km':radius?' · Distance unknown':''}</small>
     <strong>{v.name}</strong>
     <small className={photos[v.name]?.subject?'mallFloor':undefined}>{profiles[v.name]?.[1]}</small>
     <PhotoSubject v={v}/>
     <span className="storyFacts"><span>{price}</span><span>{hours(v,now)}</span></span>
    </span>
   </button>
   <button className="storySave" aria-label={'Save '+v.name} aria-pressed={isSaved} onClickCapture={e=>saveFeedback(e.currentTarget)} onClick={()=>save(isSaved?saved.filter(id=>id!==v.id):[...saved,v.id])}><Icon name="heart"/></button>
  </div>
 }
 const friendsCard=<button className="friendsBanner" aria-haspopup="dialog" onClick={e=>invite({anchor:e.currentTarget})}><Icon name="friends"/><span>Plan with friends<small>Set a budget and vote together.</small></span><Icon name="arrow"/></button>
 const [first,second]=totals
 const difference=first?.total!=null&&second?.total!=null?first.total-second.total:null
 const activeView:View=accountOpen?'account':place?'venue':editing?'planner':comparing?'compare':
  friends?'friends':only?'saved':choosing?'compare':
  term||(home&&(plan.area||plan.category||plan.budget||openNow||radius))?'results':home?'home':'explore'
 useEffect(()=>updateMetadata(activeView,place?.name),[activeView,place?.name])
 const syncButton=<button className="syncAction" onClick={()=>openAccount(true)}>Sync across devices</button>
 const closeAccount=()=>{entry?.discard();openAccount(false);setEntry(null)}
 const cost=place&&estimate(place.avg_spend_inr,rupees(fares[place.id]??''),limit)
 return <NoticeProvider open={showNotice}>
 <button className="skipLink" onClick={()=>document.querySelector<HTMLButtonElement>('.noticeLinks button')?.focus()}>Skip to site information</button>
 {home?<main className="sunset">
  <div className="sunTop">
   <Brand/>
   <Dropdown kind="area" label="Area" value={plan.area} choices={[['','Pune'],...[...new Set(all.map(v=>v.area))].sort().map((a):[string,string]=>[a,a])]} pick={area=>update({...plan,area})}><Icon name="pin"/>{plan.area||'Pune'}</Dropdown>
   <button aria-label="Edit plan" aria-haspopup="dialog" onClick={e=>edit(e.currentTarget)}><Icon name="calendar"/></button>
  </div>
  <section className="discover">
   <div className="dayHeading"><h1><Reveal>Where to <em>in Pune?</em></Reveal></h1>
    <time>{new Date(now).toLocaleString('en-IN',{weekday:'long',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})} IST</time>
   </div>
   <FeedbackForm role="search" className="find" onSubmit={e=>{e.preventDefault();if(!term&&!plan.category&&!plan.area&&!plan.budget&&!radius&&!openNow)explore();else document.getElementById('picks')?.scrollIntoView({block:'start'})}}>
    <Icon name="search"/><input type="search" placeholder="Search places, areas, cuisines…" aria-label="Search Pune" value={query} onChange={e=>search(e.target.value)}/>
    {query&&<button className="clearQuery" type="button" aria-label="Clear search" onClick={e=>{
      const input=e.currentTarget.form!.querySelector('input')!
      dissolve(input);search('');input.focus({preventScroll:true})
     }}><Icon name="clear"/></button>}
    <button type="submit" aria-label="Show results"><Icon name="arrow"/></button>
   </FeedbackForm>
   <div className="quick" role="group" aria-label="Quick filters">
    {(['cafe','food','movie'] as const).map(k=><button key={k} data-category={k} aria-pressed={plan.category===k} onClick={()=>update({...plan,category:plan.category===k?'':k})}><Icon name={k==='cafe'?'cup':k}/>{collections.find(c=>c.key===k)?.label}</button>)}
    {mobile&&<button aria-expanded={more} aria-label="More filters" onClick={()=>setMore(current=>!current)}><Icon name="tune"/></button>}
    {(!mobile||more)&&<>
     <Dropdown kind="budget" label="Budget" choices={[['','Any budget'],...['100','300','500','800'].map((n):[string,string]=>[n,'Up to ₹'+n])]} value={plan.budget} pick={budget=>update({...plan,budget})}><Icon name="wallet"/>{plan.budget?'≤ ₹'+plan.budget:'Budget'}</Dropdown>
     <Dropdown kind="distance" label="Distance" choices={[['','Any distance'],['2','Within 2 km'],['5','Within 5 km'],['10','Within 10 km']]} value={radius} pick={r=>{setRadius(r);if(!r)disable();else if(!near)detect()}}><Icon name="pin"/>{radius?radius+' km':'Distance'}</Dropdown>
     <button aria-pressed={openNow} onClick={()=>setOpenNow(current=>!current)}>Scheduled now</button>
    </>}
   </div>
   {openNow&&<p role="status" className="geo">Based on regular hours in Pune. Check the listing before visiting, especially on holidays.</p>}
   {radius&&<p role="status" className="geo">{distances&&!coarse?'Straight-line distances from your location · approximate (±'+Math.ceil(near!.accuracy)+' m)':coarse?'Location too broad for '+radius+' km. Choose a wider radius or try again.':status} {(!distances||coarse)&&status!=='Checking location…'&&<button onClick={detect}>Try again</button>}  <button onClick={()=>{setRadius('');disable()}}>Clear distance</button></p>}

   {storageFailed&&<p role="alert">Couldn’t save on this device. Changes may be lost on refresh.</p>}
   <section id="picks" tabIndex={-1}>
    {error?<div role="alert">Couldn’t load places. <button onClick={()=>{fail(false);reload(retry+1)}}>Retry</button></div>:!venues?<LoadingPlaces home/>:term||plan.category||plan.area||plan.budget||radius||openNow?<>
     <div className="pickTitle"><h2 aria-live="polite" aria-atomic="true"><NumberPop value={featured.length}/> {featured.length===1?'place':'places'}{limit!==null&&pending?' to check':''}</h2><button onClick={goHome}>Clear filters ×</button></div>
     {budgetSummary}
     {limit!==null&&pending>0&&within===0&&<p role="status" className="budgetMissing">No confirmed matches yet. These places still need a price or return fare.</p>}
     {!featured.length&&!coarse&&(!radius||distances)&&<p role="status">{uncertain.length?'No places confirmed within this radius.':'No matching places. Try a wider search.'}</p>}
     {!featured.length&&!uncertain.length&&<button className="changeFilters" aria-haspopup="dialog" onClick={e=>edit(e.currentTarget)}>Edit plan</button>}
     <div className="searchRows">{(limit===null?ordered:ordered.filter(r=>r.status==='fits').concat(ordered.filter(r=>r.status==='unknown'))).map(({v,total},i)=>discoveryCard(v,total,i>=3))}</div>
     {uncertain.length>0&&<section><h3>Distance uncertain</h3>
      <p className="hint">These places lack a verified pin or may fall outside your radius.</p>
      <div className="searchRows">{uncertain.map(({v,total})=>discoveryCard(v,total,true))}</div>
     </section>}
     {friendsCard}
    </>:<>
     <div className="pickTitle"><h2>Places in Pune</h2>
      <button className="refreshPicks" aria-label="Show another mix" onClick={()=>changePicks(n=>n+1)}><Icon name="refresh"/><span>New mix</span></button><button onClick={()=>explore()}>See all <Icon name="arrow"/></button></div>
     <div className="tiles" aria-live="polite">{highlights.map(v=>discoveryCard(v))}</div>
     <div className="planPair">{friendsCard}
      <button className="agendaLink" aria-haspopup="dialog" onClick={e=>openAgenda({anchor:e.currentTarget})}><Icon name="calendar"/><span>My plans<small>{book.plans.length?book.plans.length+' on this device':'Drafts & upcoming'}</small></span></button>
     </div>
     <div className="routes" role="group" aria-label="Browse by outing">
      {shortcuts.map(c=><button key={c.label} onClick={()=>{
       search(c.query??'');if(mobile&&c.budget)setMore(true);update({...empty,area:c.area??'',budget:c.budget??''})
       requestAnimationFrame(()=>document.getElementById('picks')?.focus({preventScroll:true}))
       document.querySelector('.find')?.scrollIntoView({block:'nearest'})
      }}><Icon name={c.icon}/><span>{c.label}</span></button>)}
     </div>
     <div className="placeGroups">{browseGroups.map(({key,label,places})=>
      <section key={key} aria-label={label}>
       <div className="bundleTitle"><h3>{label}</h3>
        <button aria-label={'See all '+(places.length+1)+' '+label} onClick={()=>{
         update({...plan,category:key})
         document.querySelector<HTMLButtonElement>('.quick [data-category="'+key+'"]')?.focus({preventScroll:true})
         document.querySelector('.quick')?.scrollIntoView({block:'start'})
        }}>See all {places.length+1}<Icon name="arrow"/></button>
       </div>
       <div className="placeRows">{places.map(v=>discoveryCard(v,null,true))}</div>
      </section>)}</div>
     <p className="priceNote">Estimated spend per person. Travel is extra.</p>
    </>}
   </section>
  </section>
  <NoticeLinks/>
  <nav className="sunNav" aria-label="Main">
   <button aria-current="page" onClick={goHome}><Icon name="home"/>Home</button>
   <button onClick={()=>{search('');explore()}}><Icon name="explore"/>Explore</button>
   {!mobile&&<button className="create" aria-haspopup="dialog" onClick={e=>edit(e.currentTarget)}>✦ Create outing plan</button>}
   <button onClick={()=>{goHome();explore(true)}}><Icon name="heart"/>Saved</button>
   <button aria-haspopup={picked.length===2?'dialog':undefined} onClick={e=>{if(picked.length===2)compare(e.currentTarget);else{search('');explore();choose(true)}}}><Icon name="compare"/>Compare{picked.length?' '+picked.length:''}</button>
  </nav>
 </main>:mobile?<main className="mobileHome">
  <div className="mTop"><Brand/>
   <Dropdown kind="area" label="Area" value={plan.area} choices={[['','Pune city'],...[...new Set(all.map(v=>v.area))].sort().map((a):[string,string]=>[a,a])]} pick={area=>{update({...plan,area});search('')}}>
    <Icon name="pin"/>{plan.area||'Pune city'}</Dropdown></div>
  <h1><Reveal key={activeView}>{only?'Saved places':choosing?'Choose two places':'Explore Pune'}</Reveal></h1>
  {only&&syncButton}
  <div className="mSearch"><label><Icon name="search"/><input type="search" placeholder="Search places or areas" aria-label="Search places or areas" value={query} onChange={e=>search(e.target.value)}/></label>
  <button className="mAgenda" aria-label="My plans" aria-haspopup="dialog" onClick={e=>openAgenda({anchor:e.currentTarget})}><Icon name="calendar"/></button>
   <button className="mFilter" aria-label="Edit plan and settings" aria-haspopup="dialog" onClick={e=>edit(e.currentTarget)}><Icon name="tune"/></button></div>
  <div className="mTabs" role="group" aria-label="Category">
   {[{key:'',label:'All'},...collections.filter(c=>all.some(v=>v.category===c.key))].map(c=>
    <button key={c.key} aria-pressed={plan.category===c.key} onClick={()=>{update({...plan,category:c.key})}}>{c.label}</button>)}
  </div>
  {limit!==null&&<button className="mBudget" aria-haspopup="dialog" onClick={e=>edit(e.currentTarget)}>Budget {money(limit)} per person · Edit</button>}
  {error?<div role="alert">Couldn’t load places. <button onClick={()=>{fail(false);reload(retry+1)}}>Retry</button></div>:!venues?<LoadingPlaces/>:<>
   <div className="mHeading"><h2>{choosing?'Compare '+picked.length+' of 2':only?'Saved ('+matches.length+')':query?'Search results':collections.find(c=>c.key===plan.category)?.label||'Places to compare'}</h2>
    <Dropdown kind="sort" label="Sort" value={sort} choices={['Featured','Lowest spend','Lowest total'].map(s=>[s,s==='Featured'&&distances?'Nearest':s])} pick={sortBy}>Sort</Dropdown></div>
   {selected.length>0&&<div className="mPicks">{picked.map(v=><button key={v.id} aria-label={'Remove '+v.name} onClick={()=>togglePick(v.id)}>{v.name} ×</button>)}
    {picked.length===2&&<button className="primary" aria-haspopup="dialog" onClick={e=>compare(e.currentTarget)}>Compare both</button>}</div>}
   {!featured.length&&<div className="notice"><b>{only&&!saved.length?'No saved places yet':!matches.length?'No places match these filters':'No matches within your budget'}</b><button onClick={()=>{apply(empty);showSaved(false);choose(false)}}>Clear filters ↗</button></div>}
   {budgetSummary}
   <div className="mList">
   {ordered.map(({v,total,status},index)=>
    <article key={v.id} data-venue={v.id}>
     <button className="mOpen" aria-haspopup="dialog" onClick={e=>view({venue:v,anchor:e.currentTarget})}>
      <VenueMedia v={v} lazy={index>=4}/>
      <span><b>{v.name}</b><small>{v.area} · {categories[v.category]}{distances?.[v.name]!=null?' · '+distances[v.name].toFixed(1)+' km':''}</small>
       <PhotoSubject v={v}/>
       <span className="mPrice">{total!==null?money(total)+' total / person':v.avg_spend_inr==null?'Price unknown':<>{money(v.avg_spend_inr)} / person <small>+ travel</small></>}</span>
       {limit!==null&&<small className={'budgetState '+status}>{groups[status]}</small>}</span>
     </button>
     <button className="mPick" aria-label={(selected.includes(v.id)?'Remove from comparison ':'Compare ')+v.name} aria-pressed={selected.includes(v.id)} disabled={selected.length>=2&&!selected.includes(v.id)} onClick={()=>togglePick(v.id)}><Swap icon value={selected.includes(v.id)?'✓':'+'}/></button>
    </article>)}
   </div>
   <p className="hint">{storageFailed?'Storage unavailable. Changes may not persist.':'Estimates per person. Open a place for fares, hours, sources and image credits.'}</p>
  </>}
  <NoticeLinks/>
  <nav className="mNav" aria-label="Mobile navigation">
   <button onClick={goHome}><Icon name="home"/>Home</button>
   <button aria-current={!only&&!choosing?'page':undefined} onClick={()=>openTab(false)}><Icon name="explore"/>Explore</button>
   <button aria-current={only?'page':undefined} onClick={()=>openTab(true)}><Icon name="heart"/>Saved</button>
   <button aria-current={choosing?'page':undefined} aria-haspopup={picked.length===2?'dialog':undefined} onClick={e=>{if(picked.length===2)compare(e.currentTarget);else{choose(true);showSaved(false);search('');window.scrollTo(0,0)}}}><Icon name="compare"/>Compare{picked.length?' '+picked.length:''}</button>
   <button aria-haspopup="dialog" onClick={e=>invite({anchor:e.currentTarget})}><Icon name="friends"/>Friends</button>
  </nav>
 </main>:<>
 <header className="exploreHeader" id="collections" tabIndex={-1}>
  <nav className="wrap" aria-label="Main"><Brand/>
  <div className="dock"><button onClick={goHome}>Home</button><button aria-pressed={!only} onClick={()=>openTab(false)}>Explore</button><button aria-pressed={only} onClick={()=>openTab(true)}><Icon name="heart"/> Saved {saved.length||''}</button></div>
  </nav>
 </header>
 <main className="wrap">
  <h1 className="srOnly">{only?'Saved places':choosing?'Compare places':'Explore Pune'}</h1>
  <div className="bar">
   <Dropdown kind="area" label="Area" value={plan.area} choices={[['','Pune city'],...[...new Set(all.map(v=>v.area))].sort().map((a):[string,string]=>[a,a])]} pick={area=>update({...plan,area})}>
    <Icon name="pin"/><span><small>Area</small>{plan.area||'Pune city'}</span></Dropdown>
   <Dropdown kind="category" label="Category" value={plan.category} choices={[['','All places'],...Object.entries(categories).filter(([k])=>all.some(v=>v.category===k))]} pick={category=>update({...plan,category})}>
    <Icon name="cup"/><span><small>Category</small>{categories[plan.category]||'All places'}</span></Dropdown>
   <Dropdown kind="budget" label="Per person" value={plan.budget} choices={[['','Any budget'],...[100,300,500,800].map((n):[string,string]=>[String(n),money(n)]),['custom','Custom amount…']]} pick={(budget,button)=>budget==='custom'?edit(button):update({...plan,budget})}>
    <Icon name="wallet"/><span><small>Per person</small>{limit===null?'Any budget':money(limit)}</span></Dropdown>
   <button className="primary" aria-haspopup="dialog" onClick={e=>edit(e.currentTarget)}><Icon name="tune"/> Edit plan</button>
  </div>
  <label className="exploreSearch"><Icon name="search"/><input type="search" placeholder="Search places or areas" aria-label="Search places or areas" value={query} onChange={e=>search(e.target.value)}/></label>
  <div className="extras"><button aria-haspopup="dialog" onClick={e=>invite({anchor:e.currentTarget})}>Plan with friends</button>
   <button aria-haspopup="dialog" onClick={e=>openAgenda({anchor:e.currentTarget})}>My plans</button>
   {only&&syncButton}
   <Copy label="Copy plan link" text={location.origin+link} disclosure="Includes selected filters, budget and compared places. Excludes fares."/>
   <button onClick={()=>theme(!dark)}>{dark?'Light mode':'Dark mode'}</button>
   <ClearStorage clear={()=>{forgetReturn();setSaved([]);setFares({});persist([],{});renew(x=>x+1)}}/>
  </div>
  <div className="nearby">
   <Icon name="pin"/><div><b role="status"><Swap value={status}/></b>
    <small>{near?'Nearest city via GeoNames. Location stays here unless you request directions.':'Optional location for nearby places. You can also browse Pune city or Deccan.'}</small></div>
   {near?<button onClick={disable}>Turn off</button>:<button onClick={detect} disabled={status==='Checking location…'}>Locate me</button>}
  </div>
  <div className="line heading" id="places" tabIndex={-1}><h2><Reveal key={activeView}>{only?'Saved':choosing?'Choose two':'Explore'} places</Reveal></h2>
   <Dropdown kind="sort" label="Sort" value={sort} choices={['Featured','Lowest spend','Lowest total'].map(k=>[k,distances&&k==='Featured'?'Nearest':k])} pick={sortBy}>{distances&&sort==='Featured'?'Nearest':sort}</Dropdown></div>
  {error?<div role="alert">Service unavailable. Please retry in a moment. <button className="primary" onClick={()=>{fail(false);reload(retry+1)}}>Retry</button></div>:!venues?<LoadingPlaces/>:<>
  {budgetSummary??<p className="hint">Add a round-trip fare for your total. Leave it blank if unknown, or enter ₹0 for free travel.</p>}
  {!featured.length&&<div className="notice"><b>{only&&!saved.length?'No saved places yet':!matches.length?'No places match these filters':'No matches within your budget'}</b><button onClick={()=>{apply(empty);showSaved(false);choose(false)}}>Clear filters ↗</button></div>}
  {sections.map(({key,label,items})=>
   <section className="collection" key={key} aria-labelledby={'section-'+key}>
    <div className="line">
     <h3 id={'section-'+key} tabIndex={-1}>{label} <span>{items.length}</span></h3>
     <button onClick={()=>jumpTo('collections')}>Back to top ↑</button>
    </div>
    <div className="grid">
    {items.map(({v,total,status})=>
    <article key={v.id} data-venue={v.id}>
     <div className="cover" onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt}><button aria-haspopup="dialog" onClick={e=>view({venue:v,anchor:e.currentTarget})} aria-label={'View '+v.name}><VenueMedia v={v} lazy/></button>
     <span><Icon name="pin"/>{v.area}</span><button className="heart" aria-label={'Save '+v.name} aria-pressed={saved.includes(v.id)} onClickCapture={e=>saveFeedback(e.currentTarget)} onClick={()=>save(saved.includes(v.id)?saved.filter(id=>id!==v.id):[...saved,v.id])}><Icon name="heart"/></button></div>
     <div className="body"><h4>{v.name}</h4><small className={'budgetState '+status}>{groups[status]}{distances?.[v.name]!=null&&' · '+(distances[v.name]<0.1?'Under 100 m':distances[v.name].toFixed(1)+' km away')}</small>
     <small>{profiles[v.name]?.[1]}</small><PhotoSubject v={v}/><Hours venue={v} now={now}/>
     <button className="pick" aria-label={(selected.includes(v.id)?'Selected · Remove from comparison ':'Compare ')+v.name} aria-pressed={selected.includes(v.id)} disabled={selected.length>=2&&!selected.includes(v.id)} onClick={()=>select(selected.includes(v.id)?selected.filter(id=>id!==v.id):[...selected,v.id])}>{selected.includes(v.id)?'✓ Selected':'+ Compare'}</button>
     <div className="costs"><div><small>Venue estimate</small><b>{money(v.avg_spend_inr)}</b></div>
      <Fare key={revision} value={fares[v.id]??''} onApply={s=>change({...fares,[v.id]:s})}/></div>
      <div className="line"><div><small>Total / person</small><b aria-live="polite" aria-atomic="true">{total!==null&&'₹'}<NumberPop value={total}/></b></div><button className="view" aria-label={'Details for '+v.name} aria-haspopup="dialog" onClick={e=>view({venue:v,anchor:e.currentTarget})}>Details <Icon name="arrow"/></button></div>
     <small>{v.source.startsWith('https://in.bookmyshow.com/')?'BookMyShow':v.source.startsWith('https://www.district.in/')?'District':'Venue record'} · Checked {date(v.last_checked_at)}</small></div>
    </article>)}
    </div>
   </section>)}
  <p className="hint">Dining estimates generally use half the District listing price for two. Photos are credited in Details. Listing photos may differ from current interiors.</p>
  <p className="hint">{storageFailed?'Storage unavailable. Changes may not persist.':'Saved places and fares stay here unless you sync. Plan links can include your area, category, budget and compared places.'}</p>
  </>}
 <NoticeLinks/>
 </main>
 {picked.length>0&&<div className="compareBar"><button onClick={()=>select([])}>Clear</button><button className="primary" aria-haspopup="dialog" disabled={picked.length!==2} onClick={e=>compare(e.currentTarget)}>Compare ({picked.length}/2)</button></div>}
 </>}
 {friends&&<Modal anchor={friends.anchor} close={()=>{invite(undefined);room('')}}><Friends key={code} sync={syncButton} venues={all} code={code} enter={room} fares={fares} renderFare={id=><Fare value={fares[id]??''} onApply={s=>change({...fares,[id]:s})}/>}/></Modal>}
 {comparing&&<Modal anchor={comparing} close={()=>compare(undefined)}><h2 id="title">Compare places</h2>
 {totals.length===2&&<p className="compareNote" aria-live="polite">{difference===null?'Check venue prices and add both round-trip fares to compare totals.':difference===0?'Both outings cost the same per person.':(difference<0?first:second).v.name+' costs '+money(Math.abs(difference))+' less per person including travel.'}</p>}
 <div className="duo" role="group" aria-label="Per-person cost comparison">{totals.map(({v,total,status})=><section key={v.id}>
 <VenueMedia v={v}/><h3>{v.name}</h3><PhotoSubject v={v}/><small>{v.area} · {distances?.[v.name]!=null?distances[v.name].toFixed(1)+' km':'Distance unknown'}</small>
 <Hours venue={v} now={now}/>
 <small>Venue / person</small><b>{money(v.avg_spend_inr)}</b>
 <Fare value={fares[v.id]??''} onApply={s=>change({...fares,[v.id]:s})}/>
 <small>Total / person</small><strong className={status}>{total!==null&&'₹'}<NumberPop value={total}/></strong><small>{groups[status]}</small>
 </section>)}</div>
 <Copy text={summaryText} label="Copy WhatsApp summary" disclosure="Includes totals with applied fares and a plan link that can include your budget. Copying does not send a message."/>
 </Modal>}
 {editing&&<Modal anchor={editing} close={()=>edit(undefined)}><Planner all={all} current={plan} apply={apply}/>
  {mobile&&<div className="mSettings">
   <p role="status">{status}</p>
   {near?<button onClick={disable}>Turn off location</button>:<button onClick={detect}>Locate me</button>}
   <button onClick={()=>theme(!dark)}>{dark?'Light mode':'Dark mode'}</button>
   <Copy label="Copy plan link" text={location.origin+link} disclosure="Includes selected filters, budget and compared places. Excludes fares."/>
   <ClearStorage clear={()=>{forgetReturn();setSaved([]);setFares({});persist([],{});renew(x=>x+1)}}/>
  </div>}
 </Modal>}
 {agenda&&<Modal label="plansTitle" anchor={agenda.anchor} close={()=>openAgenda(undefined)}><Plans initialId={agenda.venueId} book={book} all={all} now={now} show={(venue,anchor)=>{if(!place)view({venue,anchor});else{openAgenda(undefined);view({venue,anchor:detail.anchor})}}}/></Modal>}
 {place&&<Modal key={place.id} anchor={detail.anchor} close={()=>view(undefined)}><Place venue={place} now={now} origin={near?.point}>
  {cost&&<div className="mDetail">
   <Fare value={fares[place.id]??''} onApply={s=>change({...fares,[place.id]:s})}/>
   <p aria-live="polite">Total / person <b>{cost.total===null?'Unknown':money(cost.total)}</b>{cost.status!=='unknown'&&' · '+groups[cost.status]}</p>
   <button className="detailSave" aria-pressed={saved.includes(place.id)} onClickCapture={e=>saveFeedback(e.currentTarget)} onClick={()=>save(saved.includes(place.id)?saved.filter(id=>id!==place.id):[...saved,place.id])}><Icon name="heart"/>{saved.includes(place.id)?'Saved':'Save place'}</button>
   <button disabled={!selected.includes(place.id)&&selected.length===2} onClick={()=>togglePick(place.id)}>{selected.includes(place.id)?'Remove from comparison':'+ Compare'}</button>
   <button className="visitAction primary" aria-haspopup="dialog" onClick={e=>openAgenda({anchor:e.currentTarget,venueId:place.id})}><Icon name="calendar"/>Plan a visit</button>
  </div>}
 </Place></Modal>}
 {accountOpen&&<Modal close={closeAccount} label="accountTitle">
  <Account key={entry?.action||'sync'} remember={()=>rememberView(only,query,link)} link={entry} close={closeAccount} guest={{saved,fares,plan,ids:selected}}
   names={new Map(all.map(v=>[v.id,v.name]))}
   apply={s=>{setSaved(s.saved);setFares(s.fares);update(s.plan);select(s.ids);persist(s.saved,s.fares)}}/>
 </Modal>}
 {notice&&<Modal label="noticeTitle" close={()=>showNotice(undefined)}><Notice topic={notice}/></Modal>}
 </NoticeProvider>
}
