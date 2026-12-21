import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {gateway} from './gateway.mjs'

test('pilot authentication, restricted paths and write protection',async t=>{
 const start=async handler=>{
  const server=createServer(handler).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  return '127.0.0.1:'+server.address().port
 }
 const token=randomBytes(32).toString('hex')
 const password=randomBytes(24).toString('hex')
 const upstream=await start((req,res)=>{
  assert.equal(req.headers.authorization,'Bearer '+token)
  assert.equal(req.headers.cookie,undefined)
  res.end('[]')
 })
 let handle
 const host=await start((req,res)=>handle(req,res))
 handle=gateway(host,password,token,'http://'+upstream)
 const root='http://'+host
 const headers={Authorization:'Basic '+Buffer.from('pilot:'+password).toString('base64')}
 const post={method:'POST',body:'{}',headers:{...headers,'Content-Type':'application/json'}}
 for(const file of ['/goodluck.jpg','/vaishali.jpg'])assert.equal((await fetch(root+file)).status,401)
 assert.equal((await fetch(root+'/other.jpg',{headers})).status,404)
 const health=await fetch(root+'/healthz')
 assert.equal(health.status,200)
 assert.equal(health.headers.get('permissions-policy'),'geolocation=(self), camera=(), microphone=()')
 assert.equal((await fetch(root+'/api/venues')).status,401)
 assert.equal((await fetch(root+'/',{headers:{Authorization:'Basic wrong'}})).status,401)
 assert.equal((await fetch(root+'/api/venues',{headers})).status,200)
 assert.equal((await fetch(root+'/.env',{headers})).status,404)
 const write=root+'/api/venues/1/observations'
 assert.equal((await fetch(write,post)).status,403)
 post.headers.Origin='https://'+host
 assert.equal((await fetch(write,post)).status,200)
 assert.equal((await fetch(write,{...post,body:'x'.repeat(8200)})).status,413)
})
