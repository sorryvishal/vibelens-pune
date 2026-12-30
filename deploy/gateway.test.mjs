import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {gateway} from './gateway.mjs'
import {mkdtemp,copyFile,readFile,unlink,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('public preview uses the configured origin and never includes invitation data',async t=>{
 const dist=await mkdtemp(join(tmpdir(),'vl-preview-'))
 const manifest=JSON.parse(await readFile(new URL('../frontend/public-assets.json',import.meta.url),'utf8'))
 const photos=Object.keys(manifest).filter(name=>name.endsWith('.jpg'))
 const files=['index.html','social-preview.png',...photos]
 t.after(async()=>{
  for(const name of files)await unlink(join(dist,name))
  await rmdir(dist)
 })
 for(const name of files)await copyFile(new URL('../frontend/'+(name==='index.html'?'':'public/')+name,import.meta.url),join(dist,name))
 let handle
 const server=createServer((req,res)=>handle(req,res)).listen(0,'127.0.0.1')
 t.after(()=>server.close())
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 handle=gateway(host,'test',undefined,undefined,{dist})
 const read=path=>fetch('http://'+host+path)
 const privateResponse=await read('/plan/'+'a'.repeat(32)+'?budget=777&nickname=Secret')
 const room=await privateResponse.text()
 for(const page of [privateResponse,await read('/?budget=777'),await read('/plan/'+'b'.repeat(32))]){
  assert.equal(page.headers.get('x-robots-tag'),'noindex, nofollow')
  assert.equal(page.headers.get('cache-control'),'no-store')
  assert.equal(page.headers.get('referrer-policy'),'no-referrer')
  assert.equal(page.headers.get('cross-origin-resource-policy'),'same-origin')
 }
 assert.equal((await read('/')).headers.get('x-robots-tag'),null)
 assert.equal(privateResponse.headers.get('x-frame-options'),'DENY')
 assert.equal(privateResponse.headers.get('x-dns-prefetch-control'),'off')
 const csp=privateResponse.headers.get('content-security-policy')
 for(const clause of ["script-src 'self'","connect-src 'self'","frame-src https://www.google.com","frame-ancestors 'none'","form-action 'self'"])assert(csp.split('; ').includes(clause))
 assert.equal(room,await (await read('/')).text())
 assert(!room.includes('Secret')&&!room.includes('777')&&!room.includes('/plan/'))
 assert(room.includes('property="og:url" content="https://'+host+'/"'))
 assert.equal(room.split('content="https://'+host+'/social-preview.png"').length,3)
 const image=await read('/social-preview.png')
 assert.equal(image.headers.get('content-type'),'image/png')
 assert.equal(Buffer.from(await image.arrayBuffer()).readUInt32BE(16),1200)
 assert.equal((await read('/unknown.png')).status,404)
 for(const name of photos){
  const response=await read('/'+name)
  assert.equal(response.status,200,name)
  assert.equal(response.headers.get('content-type'),'image/jpeg')
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(join(dist,name)))
 }
})

test('account origin, CSRF, service and browser credentials stay separate',async t=>{
 const start=async handler=>{
  const server=createServer(handler).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  return '127.0.0.1:'+server.address().port
 }
 const service=randomBytes(32).toString('hex'),session=randomBytes(32).toString('hex')
 let calls=0
 const api=await start((req,res)=>{
  calls++
  assert.equal(req.headers.authorization,'Bearer '+service)
  assert.equal(req.headers['x-vl-session'],session)
  assert.equal(req.headers.cookie,undefined)
  assert.equal(req.headers.origin,undefined)
  res.setHeader('Set-Cookie','__Host-vl='+(req.url.endsWith('/logout')?'':session)+'; Path=/; Domain=irrelevant.example; Max-Age=99999999')
  res.end('{}')
 })
 let handle
 const host=await start((req,res)=>handle(req,res))
 handle=gateway(host,service,'http://'+api)
 const send=(change={},action='me')=>fetch('http://'+host+'/api/account/'+action,{
  method:'POST',body:'{}',headers:{origin:'https://'+host,'sec-fetch-site':'same-origin','x-vl-action':'account',
   'content-type':'application/json',cookie:'other=discard; __Host-vl='+session,authorization:'Bearer browser','x-vl-session':'discard',...change}})
 for(const headers of [{origin:'null'},{'x-vl-action':'no'},{'sec-fetch-site':'cross-site'},{'content-type':'text/plain'}])
  assert.equal((await send(headers)).status,403)
 assert.equal((await send({},'capture')).status,404)
 assert.equal((await send({},'google')).status,404)
 const profile=await send()
 assert.equal(profile.headers.get('set-cookie'),null)
 assert.equal(profile.headers.get('x-robots-tag'),'noindex, nofollow')
 const response=await send({},'login')
 assert.equal(response.status,200)
 assert.match(response.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/)
 assert.equal(response.headers.get('cache-control'),'no-store')
 assert.equal(response.headers.get('set-cookie'),'__Host-vl='+session+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800')
 const logout=await send({},'logout')
 assert.equal(logout.headers.get('set-cookie'),'__Host-vl=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0')
 assert.equal(calls,3)
})

test('public catalog, private reviews, restricted paths and write protection',async t=>{
 const start=async handler=>{
  const server=createServer(handler).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  return '127.0.0.1:'+server.address().port
 }
 const token=randomBytes(32).toString('hex')
 const calls=[]
 const upstream=await start((req,res)=>{
  calls.push(req.url)
  assert.equal(req.headers.authorization,'Bearer '+token)
  assert.equal(req.headers.cookie,undefined)
  res.end(JSON.stringify([{id:1,name:'Cafe',observations:[{note:'private'}],internal:token}]))
 })
 let handle
 const host=await start((req,res)=>handle(req,res))
 handle=gateway(host,token,'http://'+upstream)
 const root='http://'+host
 const list=await fetch(root+'/api/venues')
 assert.equal(list.status,200)
 assert.equal(list.headers.has('www-authenticate'),false)
 assert.deepEqual(await list.json(),[{id:1,name:'Cafe'}])
 const detail=await fetch(root+'/api/venues/1',{headers:{authorization:'Basic obsolete',cookie:'old=value'}})
 assert.deepEqual(await detail.json(),{id:1,name:'Cafe',observations:[]})
 for(const path of ['/api/venues/2','/api/venues/1/observations','/other.jpg','/private-photos/3.jpg','/other-card.jpg','/.env','/server.mjs','/api/health']){
  assert.equal((await fetch(root+path)).status,404)
 }
 for(const method of ['POST','PUT','DELETE','PATCH']){
  const r=await fetch(root+'/api/venues/1/observations',{method})
  assert.equal(r.status,405)
  assert.equal(r.headers.has('www-authenticate'),false)
 }
 assert.deepEqual(calls,['/api/venues'])
 const health=await fetch(root+'/healthz')
 assert.equal(health.status,200)
 assert.equal(health.headers.get('permissions-policy'),'geolocation=(self), camera=(), microphone=()')
 const check=root+'/api/venues/1/checkins'
 const opts={method:'POST',headers:{origin:'https://'+host,'content-type':'application/json'},body:'{}'}
 assert.equal((await fetch(check,{method:'POST'})).status,403)
 for(let n=0;n<5;n++)assert.equal((await fetch(check,opts)).status,200)
 const limited=await fetch(check,{...opts,headers:{...opts.headers,'x-forwarded-for':'192.0.2.1'}})
 assert.equal(limited.status,429)
 assert(Number(limited.headers.get('retry-after'))>0)
 assert.equal((await fetch(root+'/api/rooms',opts)).status,200)
 assert.equal((await fetch(root+'/api/rooms/short')).status,404)
 assert.equal((await fetch(root+'/api/rooms/'+'a'.repeat(32))).status,200)
 assert.equal((await fetch(root+'/api/rooms/'+'a'.repeat(32)+'/members',{...opts,body:'x'.repeat(2049)})).status,413)
})

test('catalog recovers after failure, coalesces reads and negotiates compression',async t=>{
 const start=async handler=>{
  const server=createServer(handler).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  return '127.0.0.1:'+server.address().port
 }
 let calls=0,handle
 const logs=[]
 const upstream=await start((req,res)=>{
  if(++calls===1){res.writeHead(503);res.end('private failure');return}
  res.end(JSON.stringify([{id:1,name:'x'.repeat(1200),private:'hidden'}]))
 })
 const host=await start((req,res)=>handle(req,res))
 handle=gateway(host,'private-test-token','http://'+upstream,line=>logs.push(JSON.parse(line)))
 const url='http://'+host+'/api/venues'
 assert.equal((await fetch(url+'/123456')).status,503)
 assert.equal(logs.length,1)
 assert.deepEqual(Object.keys(logs[0]).sort(),['durationMs','event','route','status'])
 assert.equal(logs[0].route,'venues')
 assert.equal(logs[0].status,503)
 const headers=['br, gzip','gzip, br;q=0','gzip;q=0, br;q=0','br;q=0.2, gzip;q=0.9','identity','*;q=1, gzip;q=0']
 const results=await Promise.all(headers.map(value=>fetch(url,{headers:{'accept-encoding':value}})))
 assert.equal(calls,2)
 assert.deepEqual(results.map(r=>r.headers.get('content-encoding')),['br','gzip',null,'gzip',null,'br'])
 for(const res of results){
  assert.equal(res.headers.get('vary'),'Accept-Encoding')
  assert.equal(res.headers.get('cache-control'),'no-store')
  assert.deepEqual(await res.json(),[{id:1,name:'x'.repeat(1200)}])
 }
 const head=await fetch(url,{method:'HEAD',headers:{'accept-encoding':'br'}})
 assert.equal(head.headers.get('content-length'),results[0].headers.get('content-length'))
 assert.equal((await head.arrayBuffer()).byteLength,0)
 assert.equal(calls,2)
})

test('catalog expiry refreshes once and latency reports contain only aggregate fields',async t=>{
 let now=Date.now(),calls=0
 t.mock.method(Date,'now',()=>now)
 const logs=[]
 const upstream=createServer((_,res)=>res.end(JSON.stringify([{id:1,name:String(++calls)}]))).listen(0,'127.0.0.1')
 await once(upstream,'listening')
 let handler
 const server=createServer((req,res)=>handler(req,res)).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>{server.close();upstream.close()})
 const host='127.0.0.1:'+server.address().port
 handler=gateway(host,'test','http://127.0.0.1:'+upstream.address().port,undefined,{logLatency:s=>logs.push(JSON.parse(s)),trustProxy:true})
 const get=async()=> (await (await fetch('http://'+host+'/api/venues/1')).json()).name
 assert.equal(await get(),'1')
 now+=59999
 assert.equal(await get(),'1')
 now++
 for(let i=0;i<7;i++)assert.deepEqual(await Promise.all(Array.from({length:14},get)),Array(14).fill('2'))
 assert.equal(calls,2)
 assert.equal(logs.length,1)
 assert.deepEqual(logs[0],{event:'gateway_latency',method:'read',route:'venues',requests:100,p95ms:logs[0].p95ms})
 assert(Number.isFinite(logs[0].p95ms))
 const post=ip=>fetch('http://'+host+'/api/rooms',{method:'POST',headers:{origin:'https://'+host,'content-type':'application/json','x-forwarded-for':ip},body:'{}'})
 for(let i=0;i<5;i++)assert.equal((await post('192.0.2.2')).status,200)
 assert.equal((await post('192.0.2.3, 192.0.2.2')).status,429)
 assert.equal((await post('192.0.2.3')).status,200)
})
