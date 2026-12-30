// Run against a pilot build, never the private preview.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'

const root=fileURLToPath(new URL('../',import.meta.url))
const dist=resolve(root,process.argv[2]||'dist')
assert([resolve(root,'dist'),resolve(root,'dist-pilot')].includes(dist),'Expected a pilot output directory')
const files=new Map()
const originals=['goodluck.jpg','roopali.jpg','vaishali.jpg','wadeshwar.jpg','r-deccan.jpg','pavillion.jpg']
const photos=originals.flatMap(name=>[name,name.replace('.jpg','-card.jpg')])
for(const item of readdirSync(dist,{recursive:true,withFileTypes:true})){
 const path=resolve(item.parentPath,item.name)
 const name=relative(dist,path).replaceAll('\\','/')
 if(item.isDirectory()){assert.equal(name,'assets');continue}
 assert(item.isFile()&&(['index.html','pin.svg','social-preview.png',...photos].includes(name)||/^assets\/(?:index|nearby)-[\w-]+\.(js|css)$/.test(name)),'Unexpected pilot artifact')
 const data=readFileSync(path)
 if(photos.includes(name))assert.deepEqual(data,readFileSync(resolve(root,'public',name)))
 else assert(!data.includes('private-photos'),'Private photo reference')
 files.set('/'+name,data)
}
const reviewed=JSON.parse(readFileSync(resolve(root,'public-assets.json'),'utf8'))
assert.deepEqual(Object.keys(reviewed).sort(),['pin.svg','social-preview.png',...photos].sort())
assert(files.has('/index.html'))
for(const [name,digest] of Object.entries(reviewed)){
 assert(files.has('/'+name),'Missing reviewed public asset')
 assert.equal(createHash('sha256').update(files.get('/'+name)).digest('hex'),digest,'Public artwork differs from review')
}
for(const name of originals)assert(files.get('/'+name.replace('.jpg','-card.jpg')).length<files.get('/'+name).length)
console.log('Pilot originals, previews and artifact allowlist passed')

// The page and all responses are synthetic except the built application itself.
function fixture(){
 const places=['Cafe Goodluck','Roopali Restaurant','Vaishali','Cafe Durga','City Pride Kothrud','City Pride R Deccan','PVR ICON The Pavillion','Unmapped cinema'].map((name,i)=>({
  id:i+1,name,category:i>=4?'movie':i===1||i===2?'food':'cafe',area:'Pune',
  avg_spend_inr:i>=4?null:250,source:i===0?'https://www.district.in/dining/pune/cafe-goodluck-deccan-gymkhana':'test',last_checked_at:'2026-01-01',
  weekly_hours:i===0?Array(7).fill([['08:00','23:15']]):null,
  hours_checked_at:i===0?'2026-12-21T15:30:00+05:30':null
 }))
 let members=[]
 window.writes=[]
 window.unexpectedWrites=0
 window.fetch=async(path,options={})=>{
  if(options.method==='POST'&&!path.startsWith('/api/rooms'))window.unexpectedWrites++
  if(path==='/api/venues')return Response.json(places)
  if(path==='/api/venues/1')return Response.json({...places[0],observations:[]})
  if(path.endsWith('/checkins'))return Response.json([])
  if(path==='/api/rooms')return Response.json({code:'a'.repeat(32)})
  if(path.endsWith('/members')){
   const body=JSON.parse(options.body)
   window.writes.push(body)
   members=[body]
   return Response.json({})
  }
  if(path.startsWith('/api/rooms/'))return Response.json({members,title:'Test room',expires:'2030-01-01'})
  throw Error('Unexpected request')
 }
 Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:ok=>ok({coords:{latitude:18.517429,longitude:73.841528,accuracy:window.accuracy}})}})
}
async function check(){
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const one=selector=>document.querySelector(selector)
 const ensure=(value,message)=>{if(!value)throw Error(message)}
 const tap=async selector=>{ensure(one(selector),selector);one(selector).click();await wait(350)}
 const click=async text=>{
  const b=[...document.querySelectorAll('button')].find(b=>b.textContent===text&&!b.closest('[inert]'))
  ensure(b,text);b.click();await wait(350)
 }
 const fill=async(selector,value)=>{
  const el=one(selector)
  ensure(el,selector)
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value)
  el.dispatchEvent(new Event('input',{bubbles:true}));await wait(50)
 }
 const has=text=>ensure(document.body.innerText.includes(text),text)
 const fits=()=>ensure(document.documentElement.scrollWidth<=innerWidth&&(!one('dialog')||one('dialog').scrollWidth<=one('dialog').clientWidth),'overflow '+[innerWidth,document.documentElement.scrollWidth,one('dialog')?.clientWidth,one('dialog')?.scrollWidth,window.accuracy,...[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(e=>e.tagName+'.'+e.className)])
 await wait(600)
 fits()
 if(parent.document.body.dataset.reload){
  await tap('.storyOpen[data-place="1"]')
  has('No private notes yet.')
  ensure(!document.body.innerText.includes('Page-only note'),'Private note survived refresh')
  parent.document.body.dataset.test='passed-'+innerWidth
  return
 }
 if(innerWidth===838)ensure(one('.quick').offsetHeight<=46,'Filters wrapped')
 if(one('[aria-label="More filters"]'))await tap('[aria-label="More filters"]')
 await tap('.quick .budget>button')
 const rect=one('.quick .budget .pop').getBoundingClientRect()
 ensure(rect.left>=0&&rect.right<=innerWidth,'Budget menu clipped')
 one('.quick .budget>button').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
 await wait(350)
 ensure(one('.quick .budget .pop').inert&&document.activeElement===one('.quick .budget>button'),'Menu focus')
 await click('Scheduled now')
 has('Based on regular hours')
 await click('Scheduled now')
 for(const accuracy of [4500,30]){
  window.accuracy=accuracy
  await tap('.quick .distance>button')
  const bounds=one('.quick .distance .pop').getBoundingClientRect()
  ensure(bounds.left>=0&&bounds.right<=innerWidth,'Distance menu clipped')
  await click('Within 2 km')
  if(accuracy===4500){
   has('Location too broad')
   ensure(!one('.storyOpen'),'Coarse reading produced matches')
  }else{
   has('Distance uncertain');has('Unmapped cinema');has('City Pride R Deccan')
   ensure(!one('.storyOpen[data-place="5"]')&&!one('.storyOpen[data-place="7"]'),'Outside cinemas included')
   ensure(one('.searchRows [data-place="1"]'),'No nearby result')
  }
  fits();await click('Clear distance')
 }
 ensure(one('.storyOpen[data-place="1"] img').src.endsWith('/goodluck-card.jpg'),'Card preview')
 await tap('.storyOpen[data-place="1"]')
 ensure(one('dialog .detailMedia img').src.endsWith('/goodluck.jpg'),'Full detail image')
 await clickSummary('Weekly hours')
 has('Sun · 08:00–23:15')
 await clickSummary('Menu prices')
 has('French toast + tea · ₹150')
 has('Current prices unverified')
 if(innerWidth===390||innerWidth===1280){
  await click('Add private note')
  await click('Save private note');has('Enter a note or amount.')
  one('textarea[name=note]').value='Page-only note'
  await click('Save private note');has('Page-only note')
  ensure(!window.unexpectedWrites,'Pilot note sent to the server')
  for(const store of [localStorage,sessionStorage]){
   ensure(!JSON.stringify(store).includes('Page-only note'),'Pilot note persisted in browser storage')
  }
 }
 fits()
 await tap('.close')
 async function clickSummary(label){
  const item=[...document.querySelectorAll('dialog summary')].find(s=>s.textContent.includes(label))
  ensure(item,label);item.click();await wait(200)
 }
 await tap('.friendsBanner')
 await fill('[name=title]','Test room');await click('Create invite')
 await fill('[name=nickname]','Guest');await fill('.compact input[inputmode=numeric]','300')
 await click('Join plan');has('Your total is unknown')
 await click('Show all 4 options')
 ensure(document.querySelectorAll('.vote').length===4,'Shortlist')
 await tap('dialog section details summary')
 for(const fare of ['80','50']){
  await fill('dialog section .fare input',fare);await click('Apply')
  has(fare==='80'?'Your total ₹330 · Over your limit':'Your total ₹300 · Within your limit')
  ensure(one('.vote button').disabled===(fare==='80'),'Vote affordability')
  fits()
 }
 await tap('.vote button');has('1 vote')
 ensure(window.writes.length===2&&window.writes.every(w=>Object.keys(w).sort().join(',')==='area,budget,category,key,nickname,vibe,vote'&&w.budget===300),'Unexpected shared fields')
 await fill('.compact input[inputmode=numeric]','200')
 await click('Update preferences')
 ensure(window.writes.at(-1).vote===null,'Over-budget vote not removed on edit')
 has('No priced option')
 if(innerWidth===390||innerWidth===1280){
  parent.document.body.dataset.reload='yes'
  location.replace('/')
  return
 }
 parent.document.body.dataset.test='passed-'+innerWidth
}
const server=createServer((req,res)=>{
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; frame-src 'self'")
 if(/^\/frame\/\d+$/.test(req.url)){
  res.setHeader('Content-Type','text/html')
  return res.end('<!doctype html><body><iframe src="/" width="'+req.url.slice(7)+'" height="850"></iframe></body>')
 }
 if(req.url==='/'){
  res.setHeader('Content-Type','text/html')
  const test='<script>('+fixture+')();addEventListener("load",()=>('+check+')().catch(e=>parent.document.body.dataset.test="failed-"+e.message))</script>'
  return res.end(files.get('/index.html').toString().replace('<head>','<head>'+test))
 }
 if(!files.has(req.url)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.css')?'text/css':req.url.endsWith('.svg')?'image/svg+xml':req.url.endsWith('.png')?'image/png':'image/jpeg')
 res.end(files.get(req.url))
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
try{
 for(const width of [320,360,390,430,500,587,768,838,1280,1366,1440]){
  const profile=await mkdtemp(resolve(tmpdir(),'vl-audit-'))
  try{
   const chrome=spawn(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'google-chrome',[
    '--headless','--disable-background-networking','--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--user-data-dir='+profile,'--window-size='+width+',850','--virtual-time-budget=23000','--dump-dom','http://127.0.0.1:'+server.address().port+'/frame/'+width
   ],{windowsHide:true,stdio:['ignore','pipe','ignore'],timeout:45000})
   let output=''
   chrome.stdout.on('data',chunk=>{output+=chunk})
   await once(chrome,'close')
   const result=output.match(/<body[^>]*data-test="([^"]+)"/)?.[1]
   console.log('Pilot browser',width,result)
   assert.equal(result,'passed-'+width)
  }finally{await rm(profile,{recursive:true,force:true,maxRetries:4})}
 }
}finally{server.close()}
