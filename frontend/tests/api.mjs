import {test} from 'node:test'
import assert from 'node:assert/strict'
import {api,ApiError} from '../src/api.ts'

test('guest calls never attach the signed-in account cookie',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({}))
 await api('venues')
 await api('rooms',{method:'POST',credentials:'include'})
 for(const call of fetch.mock.calls)assert.equal(call.arguments[1].credentials,'omit')
})

test('a failed write and a rate limited read are never replayed',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async(_,init)=>new Response(null,{status:init.method==='POST'?503:429}))
 await assert.rejects(api('rooms',{method:'POST'}),e=>e instanceof ApiError&&e.status===503)
 await assert.rejects(api('venues'),e=>e.status===429)
 assert.equal(fetch.mock.callCount(),2)
})

test('closing a view aborts a pending read without retrying it',async t=>{
 const controller=new AbortController()
 const fetch=t.mock.method(globalThis,'fetch',(_,init)=>new Promise((_,reject)=>{
  init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true})
 }))
 const request=api('venues',{signal:controller.signal})
 controller.abort()
 await assert.rejects(request,{name:'AbortError'})
 assert.equal(fetch.mock.callCount(),1)
})

test('a transient read failure recovers and a cancelled backoff stops',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}))
 fetch.mock.mockImplementationOnce(async()=>Response.json([{id:1}]),1)
 assert.deepEqual(await api('venues'),[{id:1}])
 const controller=new AbortController()
 const request=api('venues',{signal:controller.signal})
 await new Promise(resolve=>setImmediate(resolve))
 controller.abort()
 await assert.rejects(request,{name:'AbortError'})
 assert.equal(fetch.mock.callCount(),3)
})

test('older browser can load venues and time out without signal combinators',async t=>{
 const original=globalThis.AbortSignal
 try{
  globalThis.AbortSignal=class {}
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json([{id:2}]))
  assert.deepEqual(await api('venues',{signal:new AbortController().signal}),[{id:2}])
  t.mock.timers.enable({apis:['setTimeout']})
  fetch.mock.mockImplementation((_,{signal})=>new Promise((_,reject)=>{
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
  }))
  const pending=api('rooms',{method:'POST'})
  t.mock.timers.tick(9000)
  await assert.rejects(pending,{name:'TimeoutError'})
  assert.equal(fetch.mock.callCount(),2)
 }finally{globalThis.AbortSignal=original}
})
