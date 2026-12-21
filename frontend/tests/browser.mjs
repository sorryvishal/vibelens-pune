import {preview} from 'vite'
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.VL_TEST_API)) throw Error('Use api.ps1 webtest')
const server=await preview({preview:{port:4193}})
const local='http://127.0.0.1:4193/'
import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless','--disable-background-networking','--no-first-run','--no-default-browser-check',
  '--remote-debugging-pipe','--user-data-dir='+mkdtempSync(join(tmpdir(),'vl-ui-'))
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
    if(msg.method==='Network.requestWillBeSent')requests.push(msg.params.request)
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
  const res=await call('Runtime.evaluate',{expression,returnByValue:true})
  if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description)
  return res.result.value
}
const click=async name=>{await js('Array.from(document.querySelectorAll("button")).find(b=>!b.closest("[inert]")&&b.textContent==='+JSON.stringify(name)+').click()');await delay(35)}
async function expectText(str){for(let i=0;i<40;i++){if((await js('document.body?.innerText || ""')).includes(str))return;await delay(50)}throw Error('Missing '+str)}
const timeout=setTimeout(()=>{chrome.kill();process.exit(2)},60000)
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
const shot=async name=>{await delay(370);await fs.writeFile('../'+name+'.png',Buffer.from((await call('Page.captureScreenshot')).data,'base64'))}
for(const opts of [{},{method:'POST',headers:{Origin:'null','Content-Type':'application/json'},body:'{}'}]){
 const denied=await fetch(local+'api/venues',opts)
 assert.equal(denied.status,403)
}
await width(1366,1080)
await call('Page.navigate',{url:local})
await expectText('Cafe Goodluck')
await expectText('TRYST Café & Diner')
assert.equal(await js('document.querySelectorAll("article").length'),15)
assert.deepEqual(await js('[...document.querySelectorAll(".collection")].map(s=>[s.querySelector("h3").id,s.querySelectorAll("article").length])'),[['section-food',4],['section-cafe',8],['section-movie',3]])
for(const key of ['movie','cafe','food']){
 await tap('.fan button[aria-controls="section-'+key+'"]')
 assert.equal(await js('document.activeElement.id'),'section-'+key)
 await tap('.collection>.line button')
}
await tap('.collection:first-of-type .pick')
await tap('.collection:last-of-type .pick')
await expectText('Compare (2/2)')
await tap('.collection:first-of-type .pick')
await tap('.collection:last-of-type .pick')
await js('window.scrollTo({top:0,behavior:"instant"})')
await delay(500)
assert(await js('[...document.images].every(x=>x.naturalWidth>0)'))
await shot('Website')
const featured=()=>js('document.querySelector(".caption,.mobileCaption").innerText')
const initial=await featured()
if(await js('document.querySelector(".motion").getAttribute("aria-pressed")==="false"'))await tap('.motion')
await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:860,y:205})
await delay(530)

assert(await js('getComputedStyle(document.querySelector(".stack")).transform.startsWith("matrix3d")'))
await js(`document.querySelector('.postcard').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'ArrowRight'}))`)
await delay(150)
assert.notEqual(await featured(),initial)
await tap('.postcard');await expectText('Recent reviews')
assert((await featured()).includes(await js('document.querySelector("dialog h2").textContent')))
await tap('.close');await delay(320)
await width(844,390);await fits()
await width(375,812);await fits()
const before=await featured()
await js(`for(const [event,clientX] of [['pointerdown',240],['pointerup',90]])document.querySelector('.stage').dispatchEvent(new PointerEvent(event,{pointerType:'touch',clientX,bubbles:true}))`)
await delay(180)
assert.notEqual(await featured(),before)
for(const w of [320,360,390,490,587,760,761,768,1024,1440]){
 await width(w,844);await fits()
 if(w<=760){
  await tap('.mFilter');await fits();await tap('.close');await delay(230)
  await tap('.area>button');await fits();await tap('.area>button')
  assert(await js('document.querySelectorAll(".mOpen").length===2 && document.querySelector(".mList article").offsetHeight<=122'))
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
await tap('.mNav button');await tap('.mTabs button:nth-child(2)')
await width(587,514);await fits();await shot('Restaurants-test')
assert(await js('document.querySelector(".mList article:nth-child(2)").getBoundingClientRect().bottom<=document.querySelector(".mNav").getBoundingClientRect().top'))
await tap('.mPick');await tap('.mList article:nth-child(2) .mPick')
await click('Compare both');await fits();await tap('.close');await delay(250)
await tap('.mPick');await tap('.mList article:nth-child(2) .mPick')
await tap('.mNav button');await width(360,800);await tap('.mFilter')
await click('Deccan');await click('Café');await click('₹100');await tap('form .primary');await expectText('No matches within your budget')
await tap('.notice button');await tap('.mNav button:last-child');await fits()
await tap('.close');await delay(250);await width(1024,844)
await tap('.slides button:last-child')
await tap('.bar .primary')
await click('Deccan');await click('Café');await click('₹100');await tap('form .primary');await expectText('No matches within your budget');await tap('.bar .primary');await click('₹300')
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
assert(await js('!window.redirected && location.href==="'+local+'"'))
await tap('details:last-of-type summary')
await expectText('Add review')
await tap('.add');await fits()
await expectText('Write a review')
await expectText('Save review')
assert.equal(await js('document.querySelectorAll(".report input[type=datetime-local],.report [name=visit]").length'),0)
assert.equal(await js('document.querySelectorAll("[name=crowd]").length'),0)
await fill('[name=spend]','0')
await fill('textarea','Test only <b>safe</b>')
await call('Network.setBlockedURLs',{urls:['*/observations']})
await tap('.report button')
await expectText('Save not confirmed')
assert.equal(await js('document.querySelector("textarea").value'),'Test only <b>safe</b>')
await call('Network.setBlockedURLs',{urls:[]})
const prior=requests.length
await tap('.report button')
await expectText('Review saved locally.')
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
if(await js('document.querySelector(".motion").getAttribute("aria-pressed")==="true"'))await tap('.motion')
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
await tap('.close');await tap('.area>button')
assert(await js('document.getAnimations().length===0 && getComputedStyle(document.querySelector(".stack")).transform==="none"'))
await click('Deccan')
assert(await js('document.querySelector(".area>button").innerText.includes("Deccan")'))
await tap('.bar .primary');await click('Reset plan');await delay(150)
await tap('article:has([aria-label="View Cafe Goodluck"]) .pick')
await tap('article:has([aria-label="View Vaishali"]) .pick')
assert(await js('location.search.includes("compare=")'))
await tap('.compareBar .primary');await fits()
await fill('.duo input','50');await tap('.duo .fare button')
await expectText('₹300');await expectText('Copy WhatsApp summary')
await width(320,700);await fits();await shot('Compare-test')
await width(1024,844)
await tap('.close');await delay(200)
await call('Page.reload');await expectText('Compare (2/2)')
assert.equal(await js('document.querySelector(\'article:has([aria-label="View Cafe Goodluck"]) .fare input\').value'),'50')
await tap('article:has([aria-label="View Cafe Goodluck"]) .view')
await expectText('Weekly hours');await expectText('Check in now')
await tap('.community details summary')
await fill('[name=seating]','Comfortable')
await tap('[name=consent]');await tap('.community form button')
await expectText('Check-in published');await expectText('Reported 0 min ago')
await tap('.close');await delay(200)
await tap('.extras button');await fill('[name=title]','Test friends')
await tap('.compact button');await expectText('Join plan')
await fill('[name=nickname]','Friend');await fill('.compact input[inputmode=numeric]','400')
await tap('.compact button');await expectText('Group limit')
await tap('.vote button');await expectText('1 vote');await fits()
assert(await js('location.pathname.startsWith("/plan/")'))
await tap('.close');await delay(150)
await click('Dark mode');await fits();await width(390,850);await shot('Dark-test')
await width(1024,844)
await tap('article:has([aria-label="View City Pride Kothrud"]) .view')
await expectText('Check live showtimes')
assert.deepEqual(errors,[])
console.log('9 widths, landscape, 3D tilt, keyboard, swipe, reduced motion, photos, planner, costs, saves, sorting, details, directions interception, POST, reload and privacy checks passed')
}finally{clearTimeout(timeout);chrome.kill();await server.close()}
