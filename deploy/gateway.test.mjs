import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {gateway} from './gateway.mjs'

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
 for(const path of ['/api/venues/2','/api/venues/1/observations','/other.jpg','/.env','/server.mjs','/api/health']){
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
 assert.equal((await fetch(check,opts)).status,429)
 assert.equal((await fetch(root+'/api/rooms',opts)).status,200)
 assert.equal((await fetch(root+'/api/rooms/short')).status,404)
 assert.equal((await fetch(root+'/api/rooms/'+'a'.repeat(32))).status,200)
 assert.equal((await fetch(root+'/api/rooms/'+'a'.repeat(32)+'/members',{...opts,body:'x'.repeat(2049)})).status,413)
})
