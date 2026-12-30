import {preview} from 'vite'
import {accessibility} from './accessibility.mjs'
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.VL_TEST_API)) throw Error('Use api.ps1 webtest')
const server=await preview({build:{outDir:'dist-test'},preview:{port:4193}})
const local='http://127.0.0.1:4193/'
import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import strict from 'node:assert/strict'
// Supplying the message prevents Node's assertion formatter from parsing
// an incomplete multiline browser expression and hiding the failing line.
const assert=Object.assign((ok,message)=>strict(ok,message??'Browser condition failed'),strict)
const chromeProfile=mkdtempSync(join(tmpdir(),'vl-ui-'))
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless','--disable-background-networking','--no-first-run','--no-default-browser-check',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-pipe','--user-data-dir='+chromeProfile
],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
let sequence=0,buffer='',sessionId
const pending=new Map(), requests=[],errors=[]
chrome.stdio[4].on('data',chunk=>{
  buffer+=chunk.toString()
  let end
  while((end=buffer.indexOf('\0'))>=0){
    const msg=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1)
    if(msg.id){const done=pending.get(msg.id);pending.delete(msg.id);done?.(msg)}
    if(msg.method==='Fetch.requestPaused')void call('Fetch.fulfillRequest',{requestId:msg.params.requestId,responseCode:200,body:'TWFw'})
    if(msg.method==='Network.requestWillBeSent'){
     const {url,method,postData}=msg.params.request
     const accountAction=url.match(/\/api\/account\/(\w+)/)?.[1]
     if(accountAction&&postData&&Object.hasOwn(JSON.parse(postData),'token')&&!['verify','reset'].includes(accountAction)){
      errors.push('Unrelated account request carried an email token')
     }
     requests.push({url,method,postData:url.endsWith('/observations')?postData:undefined})
    }
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.text)
  }
})
function call(method,params={},session=sessionId){
  const id=++sequence
  return new Promise((resolve,reject)=>{
    pending.set(id,m=>m.error?reject(Error(m.error.message)):resolve(m.result))
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId:session})+'\0')
  })
}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
async function js(expression){
  const res=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description)
  return res.result.value
}
const audit=accessibility(call,js)
async function keyPress(key,code){
 for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code,
  ...(key==='Enter'&&type==='keyDown'?{text:'\r'}:{})})
}
const click=async name=>{await js('Array.from(document.querySelectorAll("button")).find(b=>!b.closest("[inert]")&&b.textContent==='+JSON.stringify(name)+').click()');await delay(35)}
async function expectText(str){for(let i=0;i<40;i++){if((await js('document.body?.innerText || ""')).includes(str))return;await delay(50)}throw Error('Missing '+str)}
const timeout=setTimeout(()=>{chrome.kill();process.exit(2)},160000)
try{
  const {targetId}=await call('Target.createTarget',{url:'about:blank'})
  ;({sessionId}=await call('Target.attachToTarget',{targetId,flatten:true}))
  await call('Fetch.enable',{patterns:[{urlPattern:'https://*'}]});await call('Network.enable');await call('Runtime.enable')
const tap=async selector=>{await js('document.querySelector('+JSON.stringify(selector)+').click()');await delay(80)}
const fill=async (selector,value)=>{
 await js(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
 await delay(80)
}
const width=async(w,h)=>{await call('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:w<600,deviceScaleFactor:1});await delay(160)}
const fits=async()=>assert(await js('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog")].every(d=>d.scrollWidth<=d.clientWidth)'))
await fs.mkdir('test-output',{recursive:true})
const phaseWidths=[320,360,390,430,587,768,838,1280,1440]
async function measureView(label){
 for(const w of phaseWidths){
  await width(w,844)
  try{await fits()}catch{throw Error(label+' overflow at '+w)}
  assert((await js('document.title')).startsWith(label),label+' title '+w)
  if(label==='Places in Pune')assert(await js(`[...document.querySelectorAll('.tiles .categoryMark svg')].every(icon=>
   icon.getBoundingClientRect().bottom<=icon.closest('.storyOpen').querySelector('.storyText').getBoundingClientRect().top+1)`),'Fallback overlaps caption at '+w)
  if(label==='Places in Pune')assert(await js(`[...document.querySelectorAll('.tiles .story')].every(card=>{
   const box=selector=>card.querySelector(selector).getBoundingClientRect()
   return box('.storyArea').top>=Math.max(box('.storyLabel').bottom,box('.storySave').bottom)+4
  })`),'Featured caption too close to category or save button at '+w)
 }
}
async function keyboardRing(selector){
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
 const ring=await js(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});b.focus({preventScroll:true})
 const style=getComputedStyle(b);return [b.matches(':focus-visible'),style.outlineStyle,parseFloat(style.outlineWidth)]})()`)
 assert(ring[0]&&ring[1]==='solid'&&ring[2]>=2,'focus '+selector+' '+ring)
}
const shot=async name=>{await delay(370);await fs.writeFile('test-output/'+name+'.png',Buffer.from((await call('Page.captureScreenshot')).data,'base64'))}
for(const opts of [{},{method:'POST',headers:{Origin:'null','Content-Type':'application/json'},body:'{}'}]){
 const denied=await fetch(local+'api/venues',opts)
 assert.equal(denied.status,403)
}
async function checkImages(selector){
 const ok=await js(`(async()=>{
  const images=[...document.querySelectorAll('${selector}')]
  const y=scrollY
  for(const img of images){
   if(!img.complete)img.scrollIntoView({behavior:'instant',block:'center'})
   await img.decode()
   if(!img.naturalWidth||new URL(img.src).origin!==location.origin)return false
  }
  window.scrollTo({top:y,behavior:'instant'})
  return true
 })()`)
 assert(ok,'All venue photos should decode on the same origin')
}
await width(1366,1080)
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
await call('Page.enable')
await call('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.particles={save:0,publish:0}
 const animate=Element.prototype.animate
 Element.prototype.animate=function(...args){
  if(this.closest('.burst'))window.particles[this.closest('.community')?'publish':'save']++
  return animate.apply(this,args)
 }
 window.effectsSeen=new Set()
 document.addEventListener('animationstart',e=>window.effectsSeen.add(e.animationName))
`})
// Hold only the first test navigation so even a fast local API exercises loading.
const hold=await call('Page.addScriptToEvaluateOnNewDocument',{source:`
 const unblock=new Promise(done=>window.showPlaces=done)
 const originalFetch=window.fetch
 window.fetch=async (...args)=>{
  if(String(args[0]).includes('/venues'))await unblock
  return originalFetch(...args)
 }
`})
await call('Page.navigate',{url:local})
await expectText('Loading places')
await call('Page.removeScriptToEvaluateOnNewDocument',hold)
const tileBoxes=()=>js(`Array.from(document.querySelectorAll('.tiles>*'),e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])`)
const skeleton=await tileBoxes()
assert.equal(skeleton.length,3)
assert(await js(`document.querySelector('.shimmerText').getAnimations({subtree:true}).length>0`))
await js('showPlaces()')
await expectText('Places in Pune')
await expectText('Restaurants')
await fits();await shot('Sunset')
console.log('Placeholder and card boxes',skeleton,await tileBoxes())
assert.deepEqual(await tileBoxes(),skeleton)
await js(`document.querySelector('.tiles .storyOpen').dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',bubbles:true}))`)
assert(await js('!document.querySelector("[data-lean]")'))
assert(await js('effectsSeen.has("lineReveal") && effectsSeen.has("loaded")'))
const hoverPoint=await js(`(()=>{
 const b=document.querySelector('.pickTitle button:last-child'), r=b.getBoundingClientRect()
 return {x:r.left+r.width/2,y:r.top+r.height/2,width:b.offsetWidth}
})()`)
await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:hoverPoint.x,y:hoverPoint.y})
await delay(270)
assert(await js(`(()=>{
 const b=document.querySelector('.pickTitle button:last-child')
 return b.offsetWidth===${hoverPoint.width} && getComputedStyle(b.querySelector('.arrowTip')).transform!=='none'
})()`),'Arrow opens without resizing the button')
await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1})
await keyboardRing('.sunTop>button')
await audit.check('home',true);await audit.tabOrder('home')
await measureView('Places in Pune')
// Keyboard access, narrow sheets, focus restoration and no third-party connection.
for(const [i,label] of ['Privacy notice','Cookies and storage','Terms of use','Sources and credits'].entries()){
 await width(i%2?838:320,700)
 await js('document.querySelectorAll(".noticeLinks button")['+i+'].focus()')
 assert(await js('document.activeElement.matches(".noticeLinks button")'))
 await keyPress('Enter',13)
 await expectText(label)
 await delay(280);await fits()
 assert(await js('document.querySelector("dialog").matches(":modal") && document.activeElement.closest("dialog")!==null'))
 assert.equal(await js('document.getElementById("noticeTitle").textContent'),label)
 if(i!==3)await expectText('[TODO — REQUIRES OWNER / LEGAL COUNSEL INPUT]')
 await audit.check(label)
 await audit.tabOrder(label)
 await keyPress('Escape',27);await delay(250)
 assert(await js('document.activeElement===document.querySelectorAll(".noticeLinks button")['+i+']'))
}
assert(!requests.some(r=>r.url.startsWith('https:')))
await width(1440,844)
await tap('.sunNav button:nth-child(4)')
await measureView('Saved places')
await audit.check('saved')
await tap('.dock button:first-child')
await expectText('Places in Pune')
await width(1366,1080)
assert.equal(await js('document.querySelectorAll(".tiles .storyOpen,.placeRows .storyOpen").length'),15)
assert.equal(await js('new Set([...document.querySelectorAll("#picks [data-place]")].map(e=>e.dataset.place)).size'),15)
assert.deepEqual(await js('[...document.querySelectorAll(".tiles .storyOpen")].map(e=>e.dataset.category)'),['food','cafe','movie'])
assert.deepEqual(await js('[...document.querySelectorAll("#picks img")].map(i=>i.getAttribute("src")).sort()'),
 ['goodluck','pavillion','r-deccan','roopali','vaishali','wadeshwar'].map(n=>'/'+n+'-card.jpg'))
assert(await js('[...document.querySelectorAll(".tiles img")].every(i=>i.loading==="eager") && [...document.querySelectorAll(".placeRows img")].every(i=>i.loading==="lazy")'))
assert(!requests.some(r=>r.url.includes('/assets/nearby-')))
await checkImages('#picks img')
for(const [file,subject,author,license] of [
 ['r-deccan','Mall exterior · 2012','Ranepictography','by-sa/3.0'],
 ['pavillion','Mall exterior · 2024','DesiBoy101','by/4.0'],
 ['wadeshwar','2012','Nehakale','by-sa/3.0']
]){
 const selector='#picks .storyOpen:has(img[src="/'+file+'-card.jpg"])'
 if(file!=='wadeshwar')assert((await js('document.querySelector('+JSON.stringify(selector)+').innerText')).includes(subject))
 await tap(selector)
 await expectText(subject+' · Photo by '+author)
 assert.equal(await js('document.querySelector("dialog .detailMedia img").getAttribute("src")'),'/'+file+'.jpg')
 assert.equal(await js('document.querySelector(\'dialog a[href*="creativecommons.org"]\').href'),'https://creativecommons.org/licenses/'+license+'/')
 await checkImages('dialog .detailMedia img')
 if(file==='wadeshwar'){
  await tap('dialog .visitInfo details:first-child summary')
  await expectText('Sun · 07:00–23:00')
  await expectText('Checked 30 Dec 2026')
  await expectText('Confirm before an early visit.')
  assert.equal(await js('document.querySelector("dialog .visitInfo details a").hostname'),'wadeshwar.com')
  await tap('dialog .visitInfo details:nth-child(2) summary')
  await expectText('Current prices unverified.')
  assert((await js('document.querySelector("dialog .visitInfo details:nth-child(2)").innerText')).includes('Checked 26 Dec 2026'))
 }
 await fits();await tap('.close');await delay(300)
}
await click('Desserts')
await expectText('Theobroma')
assert(await js('[...document.querySelectorAll(".searchRows .storyText")].every(e=>e.textContent.includes("Desserts"))'),'Cuisine shortcut returned unrelated places')
await click('Clear filters ×')
await tap('.agendaLink')
await expectText('My plans')
await js(`const selectVenue=document.querySelector('.itinerary select');selectVenue.selectedIndex=1;selectVenue.dispatchEvent(new Event('change',{bubbles:true}))`)
await click('Save draft')
await expectText('No date yet')
await click('Set date')
await click('Add to upcoming')
await expectText('Upcoming')
assert(await js("JSON.parse(localStorage.getItem('vibelens:visits:v1')).length===1 && !!document.querySelector('.planRow small')?.textContent.match(/^\\d{4}-/)"),'Draft should become one upcoming plan')
await tap('.planRow button:last-child')
assert(await js("!localStorage.getItem('vibelens:visits:v1')"),'Removing a plan must erase the last entry')
await tap('.close');await delay(280)
console.log('Cuisine search, local drafts, scheduling and removal passed')
await tap('.storySave');assert(await js('document.querySelector(".storySave").getAttribute("aria-pressed")==="true"'))
assert.equal(await js('particles.save'),9)
await tap('.storySave')
assert.equal(await js('particles.save'),9)
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
await tap('.storySave');await tap('.storySave')
assert.equal(await js('particles.save'),9)
assert(await js('!document.querySelector(".burst")'))
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
for(const [w,h] of [[320,700],[390,844],[838,729],[1366,1080]]){
 await width(w,h);await fits()
 assert(await js('[...document.querySelectorAll(".placeGroups section")].every(s=>s.offsetWidth===s.parentElement.clientWidth)'))
 assert(await js('[...document.querySelectorAll("#picks [data-place]")].every(b=>b.scrollWidth<=b.clientWidth)'))
 if(w===838){
  await js('document.querySelector(".placeGroups").scrollIntoView()')
  await shot('Bundles-838')
  await js('document.querySelector(".placeGroups section:nth-child(2)").scrollIntoView()')
  await shot('Cafe-grid')
  await js('window.scrollTo(0,0)')
 }
}
for(const [label,count] of [['Restaurants',4],['Cafés',8],['Theatres',3]]){
 await tap('[aria-label="See all '+count+' '+label+'"]')
 assert.equal(await js('document.querySelectorAll(".searchRows .storyOpen").length'),count)
 await click('Clear filters ×')
}
await tap('.tiles .storyOpen:has(img[src="/roopali-card.jpg"])');await expectText('2012 · Photo by')
assert(await js('document.querySelector(".detailMedia img").alt.includes("Roopali")'))
await audit.check('venue');await audit.tabOrder('venue')
await fits();await tap('.close');await delay(300)
const firstMix=await js('[...document.querySelectorAll(".tiles [data-place]")].map(b=>b.dataset.place)')
await tap('.refreshPicks')
assert(await js('[...document.querySelectorAll(".tiles [data-place]")].every(b=>!'+JSON.stringify(firstMix)+'.includes(b.dataset.place))'))
assert.equal(await js('new Set([...document.querySelectorAll("#picks [data-place]")].map(e=>e.dataset.place)).size'),15)
// A real venue opens above the selected card. The same dialog must still fit
// after its details arrive and after a switch to a phone-sized viewport.
await width(1280,900)
await js(`(()=>{
 const b=document.querySelector('.placeRows .storyOpen')
 window.scrollBy({top:b.getBoundingClientRect().top-675,behavior:'instant'})
 b.focus({preventScroll:true})
})()`)
await keyPress('Enter',13);await expectText('Recent reviews');await shot('Popup-venue')
assert(await js(`(()=>{
 const card=document.querySelector('dialog[open][data-placement=top]')
 const a=document.querySelector('.placeRows .storyOpen').getBoundingClientRect()
 const p=card?.getBoundingClientRect()
 return p && Math.abs(p.bottom-a.top+10)<2 &&
  Math.abs(p.left-Math.max(16,(a.left+a.right-p.width)/2))<2 && p.top>=15
})()`),'Venue popup tracks the activating card')
await width(390,650);await fits()
assert(await js(`(()=>{
 const d=document.querySelector('dialog[open]'), r=d.getBoundingClientRect()
 return d.dataset.placement==='center' && r.top>=15 && r.bottom<=innerHeight-15 &&
  Math.abs((r.left+r.right)/2-innerWidth/2)<1 && d.contains(document.activeElement)
})()`),'Narrow screens preserve a readable sheet with focus inside')
await keyPress('Escape',27);await delay(250)
assert(await js('document.activeElement===document.querySelector(".placeRows .storyOpen")'))
await js("window.scrollTo({top:0,behavior:'instant'})")
const menuFailures=[]
let menuCount=0
async function menus(names,reduced=false){
 for(const name of names){
  menuCount++
  const selector='.'+name+'>button'
  const result=await js(`(async()=>{
   const b=document.querySelector('${selector}'), p=b.nextElementSibling
   b.scrollIntoView({behavior:'instant',block:'center'})
   const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   await next()
   const key=key=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
   b.focus({preventScroll:true});b.click()
   await next();await next()
   const animated=()=>p.getAnimations().some(a=>a.transitionProperty==='opacity')
   const opening=animated()
   await Promise.allSettled(p.getAnimations().map(a=>a.finished))
   const r=p.getBoundingClientRect()
   const anchor=b.getBoundingClientRect()
   const x=Math.max(8,Math.min((anchor.left+anchor.right-r.width)/2,document.documentElement.clientWidth-r.width-8))
   const gap=p.dataset.placement==='top'?anchor.top-r.bottom:r.top-anchor.bottom
   const aligned=Math.abs(r.left-x)<2 && Math.abs(gap-10)<2
   const bottom=document.querySelector('.mNav,.sunNav')?.getBoundingClientRect().top??innerHeight
   const visible=r.left>=0 && r.right<=document.documentElement.clientWidth+1 && r.top>=0 && r.bottom<=bottom+1
   const hit=[r.top+12,r.bottom-12].every(y=>p.contains(document.elementFromPoint(r.left+r.width/2,y)))
   key('ArrowDown');await next();await next()
   const focused=p.contains(document.activeElement)
   key('Escape');await next();await next()
   const closing=animated()
   await Promise.allSettled(p.getAnimations().map(a=>a.finished))
   const closed=document.activeElement===b&&p.inert&&getComputedStyle(p).visibility==='hidden'
   return {name:'${name}',w:innerWidth,h:innerHeight,opening,closing,visible,aligned,hit,focused,closed,bounds:[r.left,r.right,r.top,r.bottom,bottom].map(Math.round)}
  })()`)
  if(!result.visible||!result.aligned||!result.hit||!result.focused||!result.closed||result.opening===reduced||result.closing===reduced)menuFailures.push(result)
 }
 await js("window.scrollTo({top:0,behavior:'instant'})")
}
for(const [w,h] of [[320,568],[390,844],[838,729],[844,390],[1366,900]]){
 await width(w,h)
 if(w<=760)await tap('[aria-label="More filters"]')
 await menus(['area','budget','distance'])
 if(w<=760)await tap('[aria-label="More filters"]')
}
await width(1366,1080)
await tap('.quick .distance>button');await shot('Popup-filter')
assert(await js('document.querySelector(".quick .distance .pop").dataset.placement==="top"'))
await js("window.scrollTo({top:160,behavior:'instant'})");await delay(100)
assert(await js(`(()=>{
 const b=document.querySelector('.quick .distance>button'),p=b.nextElementSibling
 return p.dataset.placement==='bottom' && Math.abs(p.getBoundingClientRect().top-b.getBoundingClientRect().bottom-10)<2
})()`),'The open filter flips below its trigger on scroll')
await js("window.scrollTo({top:460,behavior:'instant'})");await delay(240)
assert(await js(`document.querySelector('.quick .distance .pop').inert &&
 !document.querySelector('.quick .distance .pop').style.left`),'An offscreen trigger leaves no floating menu or stale offsets')
await js("window.scrollTo({top:0,behavior:'instant'})")

// Exercise the deferred index without asking for the operator's location.
await js("Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:ok=>ok({coords:{latitude:18.517429,longitude:73.841128,accuracy:30}})}})")
await tap('.quick .distance>button')
await click('Within 2 km')
await expectText('Straight-line distances from your location')
assert(requests.some(r=>r.url.startsWith(local+'assets/nearby-')))
await tap('.searchRows .storyOpen')
await expectText('Directions')
await tap('.directions summary')
assert(await js('document.querySelector(".originToggle").getAttribute("aria-pressed")==="false" && !document.querySelector("iframe")'))
await tap('.originToggle');await click('Bike')
await audit.check('bike',true);await audit.tabOrder('bike')
assert(await js('new URL(document.querySelector(".bikeRoute a").href).searchParams.get("origin")==="18.5174,73.8411"'))
assert(!requests.some(r=>r.url.includes('google.com')))
await tap('.directions summary');await tap('.directions summary')
await fill('.directions input','Pune Station')
await tap('.directions summary');await tap('.directions summary')
assert(await js('!document.querySelector(".directions input").value'))
assert(await js('document.querySelector(".originToggle").getAttribute("aria-pressed")==="false" && !document.querySelector(".bikeRoute")'))
await tap('.close');await delay(280)
await click('Clear distance')
await js('delete navigator.geolocation')
await expectText('Places in Pune')

await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
await menus(['area','budget','distance'],true)
await tap('.sunNav .create')
assert(await js(`(()=>{
 const d=document.querySelector('dialog[data-placement=top]')
 return d && !d.getAnimations().length && Math.abs(d.getBoundingClientRect().bottom+10-document.querySelector('.sunNav .create').getBoundingClientRect().top)<2
})()`),'The outing planner anchors above the navigation without motion')
await keyPress('Escape',27)
assert(await js('!document.querySelector("dialog[open]") && document.activeElement.matches(".sunNav .create")'))
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
await js(`for(let i=0;i<100;i++)document.querySelector('.quick .budget>button').click()`)
await delay(310)
assert(await js('document.querySelector(".quick .budget .pop").inert'))
await fill('.find input','A'.repeat(400));await fits()
await js(`document.querySelector('.clearQuery').click()`)
assert(await js(`document.activeElement.matches('.find input') && !document.activeElement.value && !!document.querySelector('.dissolve[aria-hidden=true]')`))
await delay(330)
assert(await js('!document.querySelector(".dissolve")'))
await fill('.find input','old search')
assert(await js(`(()=>{
 const input=document.querySelector('.find input')
 document.querySelector('.clearQuery').click()
 if(!document.querySelector('.dissolve'))return false
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'tea')
 input.dispatchEvent(new Event('input',{bubbles:true}))
 return !document.querySelector('.dissolve')
})()`),'Typing again must remove the previous search text immediately')
assert(await js(`(()=>{
 document.querySelector('.clearQuery').click()
 if(!document.querySelector('.dissolve'))return false
 window.dispatchEvent(new Event('resize'))
 return !document.querySelector('.dissolve')
})()`),'A resized search field must discard the old overlay geometry')
for(const [w,h] of [[838,729],[390,844],[320,700]]){
 await width(w,h)
 await js("document.querySelector('.find input').focus()")
 await fill('.find input','cafe');await fits()
 assert(await js(`document.querySelector('.numberPop')?.getAttribute('aria-label')==='8' && effectsSeen.has('digitRise')`))
 assert(await js(`[...document.querySelectorAll('.find>*')].every(e=>{
  const r=e.getBoundingClientRect(),f=e.parentElement.getBoundingClientRect()
  return Math.abs((r.top+r.bottom-f.top-f.bottom)/2)<1
 })`))
 assert(await js('getComputedStyle(document.querySelector(".find input")).backgroundColor==="rgba(0, 0, 0, 0)"'))
 assert(await js('getComputedStyle(document.querySelector(".find input")).outlineStyle==="none" && document.querySelector(".find input").scrollWidth<=document.querySelector(".find input").clientWidth'))
 if(w===838)assert(await js('document.querySelector(".quick").offsetHeight<=46'))
 await shot('Search-'+w)
 await tap('.clearQuery');await expectText('Places in Pune')
 assert(await js('document.activeElement===document.querySelector(".find input")'))
}
await width(1366,1080)
assert(await js('!document.querySelector(".motion")'))
await tap('.quick>button');await expectText('Cafe Goodluck')
await click('Clear filters ×')
await click('Scheduled now');await expectText('Clear filters ×');await click('Clear filters ×')
for(const w of [320,360,390,587,768,1024]){
 await width(w,844);await fits()
 if(w===390)await shot('Sunset-phone')
}
await width(390,844)
await tap('[aria-label="More filters"]');await tap('.quick .budget>button')
await click('Up to ₹100');await expectText('Clear filters ×');await click('Clear filters ×')
await fill('.find input','goodluck');await expectText('Cafe Goodluck')
await tap('.searchRows .storyOpen');await expectText('Recent reviews');await tap('.close');await delay(300)
await click('Clear filters ×');await width(1366,1080)
await tap('.sunNav button:nth-child(2)')
await expectText('Cafe Goodluck')
await expectText('TRYST Café & Diner')
for(const [w,h] of [[320,568],[390,844],[838,729],[844,390],[1366,900]]){
 await width(w,h)
 if(w<=760){
  await tap('.mTabs button:nth-child(2)')
  await menus(['area','sort'])
  await tap('.mTabs button:first-child')
 }else await menus(['area','category','budget','sort'])
}
console.log('Menu checks',menuCount,JSON.stringify(menuFailures))
assert.equal(menuFailures.length,0)
await width(1366,1080)
assert.equal(await js('document.querySelectorAll("article").length'),15)
assert.deepEqual(await js('[...document.querySelectorAll(".collection")].map(s=>[s.querySelector("h3").id,s.querySelectorAll("article").length])'),[['section-food',4],['section-cafe',8],['section-movie',3]])
assert(await js('!document.querySelector(".spotlight,.fan,.mInvite")'))
await tap('.collection>.line button')
assert.equal(await js('document.activeElement.id'),'collections')
await tap('.collection:first-of-type .pick')
await tap('.collection:last-of-type .pick')
await expectText('Compare (2/2)')
await tap('.collection:first-of-type .pick')
await tap('.collection:last-of-type .pick')
await js('window.scrollTo({top:0,behavior:"instant"})')
await delay(500)
await checkImages('img')
await shot('Website')
await audit.check('explore-dark',true);await audit.tabOrder('explore-dark')
await fill('.exploreSearch input','kothrud')
assert(await js('[...document.querySelectorAll("article")].every(a=>a.innerText.includes("Kothrud")) && document.querySelectorAll("article").length>0'))
await fill('.exploreSearch input','');await expectText('Cafe Goodluck')
await js(`document.querySelector('.cover').dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:100,clientY:200,bubbles:true}))`)
assert(await js('document.querySelector(".cover").style.getPropertyValue("--pitch")!==""'))
await width(844,390);await fits()
await width(375,812);await fits()
for(const w of [320,360,390,430,490,587,760,761,768,838,1024,1280,1440]){
 await width(w,844);await fits()
 if(w<=760){
  await tap('.mFilter');await fits();await tap('.close');await delay(230)
  await tap('.area>button');await fits();await tap('.area>button')
  assert(await js('document.querySelectorAll(".mOpen").length===15 && document.querySelector(".mList article").offsetHeight<=122'))
  continue
 }
 await tap('.bar .primary');await fits()
 await tap('.close');await delay(220)
 for(const menu of ['area','category','budget','sort']){
  await tap('.'+menu+'>button');await fits()
  assert(await js(`document.querySelector('.${menu} .pop:not([inert])').getBoundingClientRect().right<=innerWidth`))
  await tap('.'+menu+'>button')
 }
}
await width(390,844)
await shot('Phone')
await width(360,568);await fits()
assert(await js('document.querySelector(".mList article").getBoundingClientRect().bottom<=document.querySelector(".mNav").getBoundingClientRect().top'))
await width(390,844)
await fill('.mSearch input','zzzz');await expectText('No places match')
await fill('.mSearch input','roopali');await tap('.mOpen');await expectText('Save place')
await tap('.mDetail>button');await tap('.close');await delay(250)
await tap('.mNav button:nth-child(3)');await expectText('Roopali')
await tap('.mOpen');await tap('.mDetail>button');await tap('.close');await delay(250)
await tap('.mNav button');await tap('.sunNav button:nth-child(2)');await tap('.mTabs button:nth-child(2)')
await width(587,514);await fits();await shot('Restaurants-test');await audit.check('mobile',true);await audit.tabOrder('mobile')
assert(await js('document.querySelector(".mList article:nth-child(2)").getBoundingClientRect().bottom<=document.querySelector(".mNav").getBoundingClientRect().top'))
assert(await js(`(async()=>{
 const b=document.querySelector('.mPick'),icon=b.querySelector('.iconSwap'),size=[b.offsetWidth,b.offsetHeight]
 b.click();await Promise.resolve()
 return icon.getAnimations({subtree:true}).length===2 && b.offsetWidth===size[0] && b.offsetHeight===size[1]
})()`))
await tap('.mList article:nth-child(2) .mPick')
await click('Compare both');await fits();await tap('.close');await delay(250)
assert(await js(`(async()=>{
 const b=document.querySelector('.mPick'),icon=b.querySelector('.iconSwap'),size=[b.offsetWidth,b.offsetHeight]
 b.click();await Promise.resolve()
 return icon.getAnimations({subtree:true}).length===2 && b.offsetWidth===size[0] && b.offsetHeight===size[1]
})()`))
await tap('.mList article:nth-child(2) .mPick')
await tap('.mNav button');await tap('.sunNav button:nth-child(2)');await width(360,800);await tap('.mFilter')
await click('Deccan');await click('Café');await click('₹100');await audit.check('planner');await audit.tabOrder('planner');await tap('form .primary');await expectText('No matches within your budget')
await tap('.notice button');await tap('.mNav button:last-child');await fits()
await tap('.close');await delay(250);await width(1024,844)
await tap('.bar .primary')
await click('Deccan');await click('Café');await click('₹100');await audit.check('planner');await audit.tabOrder('planner');await tap('form .primary');await expectText('No matches within your budget');await tap('.bar .primary');await click('₹300')
await tap('form .primary')
await expectText('Over budget')
assert.equal(await js('document.querySelectorAll("article").length'),3)
await fill('article:has([aria-label="View Cafe Goodluck"]) input','50')
await tap('.fare button')
await expectText('Within budget')
assert.equal(await js('document.querySelector("article .costs input").value'),'50')
await fill('article:has([aria-label="View Cafe Goodluck"]) input','51')
await tap('.fare button')
await expectText('Over budget')
await fill('article:has([aria-label="View Shrooms Cafe"]) input','0')
await tap('.fare button')
await expectText('Within budget')
await tap('article:has([aria-label="View Shrooms Cafe"]) .heart');await tap('.dock button:last-child')
assert.equal(await js('document.querySelectorAll("article").length'),1)
await tap('.bar .primary');await click('Reset plan');await delay(120)
assert(await js('[...document.querySelectorAll("article input")].every(e=>!e.value)'))
await tap('.sort button');await click('Lowest spend');await delay(90)
assert.equal(await js('document.querySelector(".collection:has(#section-cafe) article h4").textContent'),'Shrooms Cafe')
await tap('.collection:has(#section-cafe) article .view');await expectText('No reviews yet.')
await fits()
await tap('details:last-of-type summary')
assert(!requests.some(r=>r.url.includes('google.com')))
await js('window.open=()=>{window.redirected=true}')
await tap('details .primary')
assert.equal(await js('new URL(document.querySelector("iframe").src).searchParams.get("q").includes("Shrooms")'),true)
await tap('.mapFrame button:last-of-type')
await fill('details input','Pune Station')
for(const [mode,flag] of [['Transit','r'],['Car','d'],['Walk','w']]){
 await click(mode)
 assert(!await js('!!document.querySelector("iframe")'))
 await tap('details .primary')
 const url=new URL(await js('document.querySelector("iframe").src'))
 assert.equal(url.searchParams.get('dirflg'),flag)
 assert.equal(url.searchParams.get('saddr'),'Pune Station')
 assert(url.searchParams.get('daddr').includes('Shrooms'))
 await fits()
 await tap('.mapFrame button:last-of-type')
}
assert(await js('!window.redirected && location.href==="'+local+'#explore"'))
await tap('details:last-of-type summary')
await expectText('Add review')
await tap('.add');await fits()
await expectText('Write a review')
await audit.check('review');await audit.tabOrder('review')
await tap('.report button');await expectText('Enter a note or amount.')
assert(!requests.some(r=>r.url.endsWith('/observations')))
await expectText('Save review')
assert.equal(await js('document.querySelectorAll(".report input[type=datetime-local],.report [name=visit]").length'),0)
assert.equal(await js('document.querySelectorAll("[name=crowd]").length'),0)
await fill('[name=spend]','0')
await fill('textarea','Test only <b>safe</b>')
await call('Network.setBlockedURLs',{urls:['*/observations']})
await tap('.report button')
await expectText('Save not confirmed')
assert(await js('!document.querySelector(".successMark")'))
assert.equal(await js('document.querySelector("textarea").value'),'Test only <b>safe</b>')
await call('Network.setBlockedURLs',{urls:[]})
const prior=requests.length
await tap('.report button')
await expectText('Review saved locally.')
assert(await js('!!document.querySelector(".successMark") && !particles.publish'))
await tap('.close')
await call('Page.reload');await expectText('Cafe Goodluck')
await tap('article:has([aria-label="View Shrooms Cafe"]) .view');await expectText('Test only <b>safe</b>')
assert(!await js('document.querySelector("dialog").innerText.includes("Crowd")'))
await fits()
const posts=requests.slice(prior).filter(r=>r.method==='POST')
assert.equal(posts.length,1)
assert.deepEqual(Object.keys(JSON.parse(posts[0].postData)).sort(),['actual_spend_inr','note'])
assert(!requests.some(r=>/^https?:/.test(r.url)&&!r.url.startsWith(local)&&!r.url.startsWith("https://www.google.com/maps?")))
assert(!requests.some(r=>r.url.includes('fare')))

await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
await tap('.close');await tap('.area>button')
assert(await js('document.getAnimations().length===0 && getComputedStyle(document.querySelector(".cover button:first-child")).transform==="none"'))
await click('Deccan')
assert(await js('document.querySelector(".area>button").innerText.includes("Deccan")'))
await tap('.bar .primary');await click('Reset plan');await delay(150)
await tap('article:has([aria-label="View Cafe Goodluck"]) .pick')
await tap('article:has([aria-label="View Vaishali"]) .pick')
assert(await js('location.search.includes("compare=")'))
await tap('.compareBar .primary');await fits()
await fill('.duo input','50');await tap('.duo .fare button')
assert.equal(await js('document.querySelector(\'article:has([aria-label="View Cafe Goodluck"]) .fare input\').value'),'50')
await expectText('₹300');await expectText('Copy WhatsApp summary')
await js('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{}}})')
await click('Copy WhatsApp summary')
await expectText('Copied')
assert(await js('document.querySelector(".successMark").getAnimations({subtree:true}).length===0 && particles.publish===0'))
await js('delete navigator.clipboard')
await audit.check('compare');await audit.tabOrder('compare')
await measureView('Compare places')
await width(320,700);await fits();await shot('Compare-test')
await width(1024,844)
await tap('.close');await delay(200)
await call('Page.reload');await expectText('Compare (2/2)')
await audit.check('ready-to-compare',true)
assert.equal(await js('document.querySelector(\'article:has([aria-label="View Cafe Goodluck"]) .fare input\').value'),'50')
await tap('article:has([aria-label="View Cafe Goodluck"]) .view')
await expectText('Weekly hours');await expectText('Check in now')
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
async function disclosure(label){
 const state=await js(`(async()=>{
  const s=[...document.querySelectorAll('dialog summary')].find(el=>el.innerText.includes('${label}'))
  const d=s.parentElement
  const cycle=async()=>{
   s.click()
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const transitions=d.getAnimations({subtree:true})
   await Promise.allSettled(transitions.map(a=>a.finished))
   return [d.open,transitions.length]
  }
  return [await cycle(),await cycle()]
 })()`)
 assert(state[0][0]&&!state[1][0]&&state.every(x=>x[1]>0),label+JSON.stringify(state))
}
await disclosure('Weekly hours')
await disclosure('Check in now')
await tap('.community details summary')
for(const field of ['seating','voice','outside']){
 const options=await js(`Array.from(document.querySelector('[name=${field}]').options,o=>o.value)`)
 for(const value of options){
  await js(`(()=>{const select=document.querySelector('[name=${field}]');select.value=${JSON.stringify(value)};select.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  assert.equal(await js(`document.querySelector('[name=${field}]').value`),value)
 }
}
await fill('[name=seating]','Comfortable')
await tap('.community form button')
assert(await js(`document.querySelector('[name=consent]').getAttribute('aria-describedby')===document.querySelector('.community .motionError').id`))
assert.equal(await js('particles.publish'),0)
await audit.check('check-in')
await audit.tabOrder('check-in')
await keyboardRing('[name=consent]')
for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32})
await delay(90)
await call('Network.setBlockedURLs',{urls:['*/checkins','*/check-ins']})
assert(await js('effectsSeen.has("traceCheck") && !document.querySelector(".community .motionError")'))
await tap('.community form button')
await expectText('Unable to post')
assert(await js('document.querySelector(".community .swap").getAnimations({subtree:true}).length>0'))
assert.equal(await js('particles.publish'),0)
await call('Network.setBlockedURLs',{urls:[]})
await tap('.community form button')
await expectText('Check-in published')
assert.equal(await js('particles.publish'),24)
await expectText('Check-in published');await expectText('Reported 0 min ago');await disclosure('Recent firsthand reports');await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
await tap('.close');await delay(200)
await tap('.extras button')
await audit.tabOrder('create room')
await fill('[name=title]','Test friends')
await tap('.compact button');await expectText('Join plan')
assert(await js('!Object.keys(sessionStorage).some(k=>k.startsWith("vl:member:"))'))
await audit.check('room');await audit.tabOrder('room')
for(const [w,h] of [[838,729],[360,568]]){
 await width(w,h);await fits()
 assert(await js(`(()=>{
  const dialog=document.querySelector('dialog')
  dialog.scrollTop=dialog.scrollHeight
  return dialog.scrollTop>0 && getComputedStyle(dialog).scrollbarWidth==='none' && getComputedStyle(document.documentElement).overflowY==='hidden'
 })()`))
 await shot('Sheet-'+w)
 await audit.check('room-scrolled-'+w,true)
 await js('document.querySelector("dialog").scrollTop=0')
}
await width(1024,844)
await fill('[name=nickname]','Friend');await fill('.compact input[inputmode=numeric]','400')
await tap('.compact button');await expectText('Group limit')
await tap('.vote button');await expectText('1 vote');await fits()
assert(await js('Object.keys(sessionStorage).some(k=>k.startsWith("vl:member:"))'))
assert(await js('location.pathname.startsWith("/plan/")'))
// Account interaction stays on the invitation, including dismissal and login.
const roomPath=await js('location.pathname')
// Use a synthetic clipboard and another isolated tab, never the system clipboard.
await js('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async value=>{window.viewer=value}}})')
await click('Copy view-only link')
const viewerLink=await js('window.viewer')
await js('delete window.viewer;delete navigator.clipboard')
assert(viewerLink?.startsWith(local+'plan/')&&new URL(viewerLink).pathname!==roomPath)
const joinSession=sessionId
const viewer=await call('Target.createTarget',{url:'about:blank'})
sessionId=(await call('Target.attachToTarget',{targetId:viewer.targetId,flatten:true})).sessionId
await call('Network.enable')
await call('Page.navigate',{url:viewerLink})
await expectText('View only. You cannot join or vote.')
await delay(400)
assert(await js('!document.querySelector("dialog input[name=nickname],dialog .vote button:enabled") && !Object.keys(sessionStorage).some(key=>key.startsWith("vl:member:"))'))
await audit.check('view-only');await audit.tabOrder('view-only')
await call('Target.closeTarget',{targetId:viewer.targetId})
sessionId=joinSession
await tap('.syncAction')
await expectText('Forgot password?')
await click('Not now');await delay(180)
assert.equal(await js('location.pathname'),roomPath)
await tap('.syncAction');await expectText('Forgot password?')
await audit.check('sign-in');await audit.tabOrder('sign-in')
await click('Create account')
await js('document.querySelector(".account .noticeLink").focus()')
await keyPress('Enter',13)
await expectText('Privacy notice')
await delay(300);await fits()
assert.equal(await js('document.querySelectorAll("dialog[open]").length'),3)
await keyPress('Escape',27);await delay(250)
assert.equal(await js('document.querySelectorAll("dialog[open]").length'),2)
assert(await js('document.activeElement.matches(".account .noticeLink")'))
await audit.check('register');await audit.tabOrder('register')
const email='browser@example.org'
await fill('.account input[name=email]',email)
await tap('.account form button')
await expectText('check your inbox')
const capture=await fetch(process.env.VL_TEST_API+'/api/account/capture',{method:'POST',
 headers:{authorization:'Bearer '+process.env.VIBELENS_PROXY_TOKEN,'content-type':'application/json'},body:JSON.stringify({email})})
const link=(await capture.json()).message.split('\n').at(-1)
assert(link.startsWith(local+'#verify='))
const password=crypto.randomUUID()
const original=sessionId
const extra=await call('Target.createTarget',{url:'about:blank'})
sessionId=(await call('Target.attachToTarget',{targetId:extra.targetId,flatten:true})).sessionId
await call('Network.enable')
await call('Page.navigate',{url:link})
await expectText('Verify email and set password')
await delay(370);await audit.tabOrder('verify')
await fill('.account input[name=password]',password)
await tap('.account form button')
await expectText('Email verified')
assert(!await js('location.href.includes("verify=")'))
await fill('.account input[name=email]',email)
await fill('.account input[name=password]',crypto.randomUUID())
await tap('.account form button')
for(let i=0;i<50&&!await js('!!document.getElementById("accountError")');i++)await delay(100)
assert(await js('document.activeElement.id==="accountError"'),'Sign-in failure should focus the error')
await audit.check('login-error')
sessionId=original
await call('Target.closeTarget',{targetId:extra.targetId})
await fill('.account input[name=email]',email)
await fill('.account input[name=password]',password)
await tap('.account form button')
await expectText('Choose what to keep')
assert(!await js('document.cookie.includes("__Host-vl")'))
await audit.check('sync');await audit.tabOrder('sync')
assert(await js('!sessionStorage.getItem("vl:account-return")'))
await measureView('Account and sync')
await width(360,720);await fits()
await click('Merge and sync');await delay(300)
assert.equal(await js('location.pathname'),roomPath)
await expectText('1 vote')
await width(1024,844)
await tap('.syncAction');await expectText('Sign out')
async function accountKey(label){
 const focus=await js(`(()=>{
  const button=[...document.querySelectorAll('.account button,.account summary')].find(el=>el.textContent===${JSON.stringify(label)}&&!el.disabled)
  if(!button)return false
  button.focus()
  return document.activeElement===button
 })()`)
 assert(focus,'Unreachable account control '+label)
 await keyPress('Enter',13);await delay(140)
}
for(const label of ['Change password','Delete account']){
 await accountKey('Account settings')
 await audit.check('account settings')
 await audit.tabOrder('account settings')
 await accountKey(label)
 await audit.check(label)
 await audit.tabOrder(label)
 await accountKey('Cancel')
}
await click('Sign out');await expectText('Signed out.')
await accountKey('Resend verification')
await audit.check('resend')
await audit.tabOrder('resend')
await accountKey('Back to sign in')
await accountKey('Forgot password?')
await audit.check('recovery')
await audit.tabOrder('recovery')
await fill('.account input[name=email]',email)
await tap('.account form button')
await expectText('check your inbox')
const recovery=await fetch(process.env.VL_TEST_API+'/api/account/capture',{method:'POST',
 headers:{authorization:'Bearer '+process.env.VIBELENS_PROXY_TOKEN,'content-type':'application/json'},body:JSON.stringify({email})})
const resetLink=(await recovery.json()).message.split('\n').at(-1)
assert(resetLink.startsWith(local+'#reset='))
await call('Page.navigate',{url:resetLink})
await expectText('Reset password')
await delay(370);await audit.tabOrder('reset')
await fill('.account input[name=password]',crypto.randomUUID())
await tap('.account form button')
await expectText('Password reset.')
await click('Not now');await delay(200)
assert.equal(await js('location.pathname'),roomPath)
await expectText('1 vote')
await tap('.close');await delay(150)
await click('Light mode');await keyboardRing('.bar .primary')
await audit.check('explore-light',true);await audit.tabOrder('explore-light')
await width(360,740)
await shot('Light-test')
await audit.check('mobile-light',true);await audit.tabOrder('mobile-light')
await tap('.mFilter');await expectText('Plan your outing')
await audit.check('light-settings',true);await audit.tabOrder('light-settings')
await click('Clear saved places & fares')
assert(await js('document.activeElement.matches(".clearActions button:first-of-type")'))
await fits();await audit.check('confirm-clear')
await keyPress('Escape',27)
assert(await js('document.activeElement.textContent==="Clear saved places & fares" && !!localStorage.getItem("vibelens:tab:v1")'))
await keyPress('Escape',27);await delay(260)
await width(1024,844)
await click('Dark mode');await keyboardRing('.bar .primary')
await fits();await width(390,850);await shot('Dark-test')
await audit.check('mobile-compare',true);await audit.tabOrder('mobile-compare')
await width(1024,844)
await tap('article:has([aria-label="View City Pride Kothrud"]) .view')
await expectText('Check live showtimes')
await audit.check('theatre')
await tap('.close');await delay(250)
await click('Clear saved places & fares')
await keyPress('Tab',9)
assert(await js('document.activeElement.textContent==="Remove all"'))
await keyPress('Enter',13);await delay(90)
assert(await js('document.activeElement.textContent==="Clear saved places & fares" && !localStorage.getItem("vibelens:tab:v1") && !sessionStorage.getItem("vibelens:tab:v1")'))
assert(await js('Object.keys(sessionStorage).some(k=>k.startsWith("vl:member:"))'),'Clearing places should preserve independent room participation')
audit.finish()
assert.deepEqual(errors,[])
console.log('Responsive widths, landscape, 3D tilt, keyboard, reduced motion, photos, planner, costs, saves, sorting, details, directions interception, POST, reload and privacy checks passed')
 }finally{
 clearTimeout(timeout)
 if(chrome.exitCode===null){
  const closed=new Promise(done=>chrome.once('close',done))
  chrome.kill()
  await closed
 }
 await server.close()
 await fs.rm(chromeProfile,{recursive:true,force:true,maxRetries:5})
}
