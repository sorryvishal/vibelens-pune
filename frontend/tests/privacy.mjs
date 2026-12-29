import {test} from 'node:test'
import assert from 'node:assert/strict'

const key='vl:account-return'
const room='/plan/'+'b'.repeat(32)
const secret='a'.repeat(64)
const now=Date.parse('2026-12-28T00:00:00Z')
let run=0
async function browser(t,href,record,blocked=false){
 t.mock.timers.enable({apis:['Date','setTimeout'],now})
 const location=new URL(href,'https://example.invalid/')
 const history={replaceState(_state,_title,url){location.href=new URL(url,location).href}}
 const items=new Map()
 if(record)items.set(key,JSON.stringify(record))
 const sessionStorage={
  getItem(k){if(blocked)throw Error('denied');return items.get(k)??null},
  setItem(k,v){if(blocked)throw Error('denied');items.set(k,v)},
  removeItem(k){if(blocked)throw Error('denied');items.delete(k)}
 }
 for(const [name,value] of Object.entries({location,history,sessionStorage})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{value,configurable:true})
  t.after(()=>{
   if(previous)Object.defineProperty(globalThis,name,previous)
   else delete globalThis[name]
  })
 }
 return {auth:await import('../src/auth.ts?case='+ ++run),location,items}
}

test('guest tab stores nothing until requested, then deletes the return record after 30 minutes',async t=>{
 const {auth,items}=await browser(t,room)
 assert.equal(items.size,0)
 auth.rememberView(true,'Pune','/?budget=300')
 assert.equal(JSON.parse(items.get(key)).path,room)
 t.mock.timers.tick(1799999)
 assert(items.has(key))
 t.mock.timers.tick(1)
 assert.equal(items.size,0)
 auth.rememberView(false,'','/')
 auth.forgetReturn()
 assert.equal(items.size,0)
})

const pending={until:now+60000,query:'tea',plan:'/?budget=300',path:room,hash:'#explore',saved:true}
test('account link restores the room once and the proof only works for the matching action',async t=>{
 const {auth,location,items}=await browser(t,'/#verify='+secret,pending)
 assert.equal(location.pathname,room)
 assert.equal(location.hash,'')
 assert.equal(items.size,0)
 assert.equal(auth.resumeView?.query,'tea')
 const link=auth.emailLink
 auth.releaseStartupData()
 assert.equal(auth.emailLink,null)
 assert.equal(auth.resumeView,undefined)
 assert.equal(link.tokenFor('verify'),secret)
 for(const action of ['login','forgot','reset','register','me'])assert.equal(link.tokenFor(action),undefined)
 link.discard()
 assert(!link.tokenFor('verify'))
})

test('reloading a tab does not extend the return record lifetime',async t=>{
 const {auth,items}=await browser(t,'/',pending)
 assert.equal(auth.resumeView,undefined)
 t.mock.timers.tick(60000)
 assert.equal(items.size,0)
})

test('a blocked storage API does not break email links or guest use',async t=>{
 const {auth,location}=await browser(t,'/#reset='+secret,null,true)
 assert.equal(location.hash,'')
 assert.equal(auth.emailLink.tokenFor('reset'),secret)
 assert.equal(auth.emailLink.tokenFor('verify'),undefined)
 auth.rememberView(false,'','/')
 auth.forgetReturn()
})

for(const [label,extra] of [
 ['expired',{until:now}],['implausible expiry',{until:now+1800001}],
 ['external path',{path:'//other.invalid/'}],['external plan',{plan:'//other.invalid/'}],
 ['invalid shape',{path:[room]}],['second fragment',{plan:'/?budget=2#reset=abc'}]
])test('rejects and clears a return record with '+label,async t=>{
 const {auth,location,items}=await browser(t,'/#reset='+secret,{...pending,...extra})
 assert.equal(auth.resumeView,undefined)
 assert.equal(items.size,0)
 assert.equal(location.href,'https://example.invalid/')
})
