import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 execFileSync('powershell.exe',['-NoProfile','-File',fileURLToPath(new URL('../api.ps1',import.meta.url)),'auth'],{stdio:'inherit'})
}
export async function suite(origin,sql,request){
 const email='test@example.org',password=randomUUID()
 const account=async(action,body={},status=200,session='')=>{
  const r=await fetch(origin+'/api/account/'+action,{method:'POST',headers:{
   authorization:'Bearer '+process.env.VIBELENS_PROXY_TOKEN,'content-type':'application/json','x-vl-session':session
  },body:JSON.stringify(body)})
  const data=await r.json()
  assert.equal(r.status,status,action+' '+(data.error||'unexpected response'))
  if(r.headers.has('set-cookie')){
   const cookie=r.headers.get('set-cookie')
   for(const attribute of ['HttpOnly','Secure','Path=/','SameSite=Lax'])assert(cookie.includes(attribute))
   data.key=cookie.split(';')[0].split('=')[1]
  }
  return data
 }
 const token=async()=> (await account('capture',{email})).message.split('=').at(-1)
 const signup=await account('register',{email})
 const first=await token()
 assert.deepEqual(await account('resend',{email}),signup)
 const second=await token()
 await account('verify',{token:first,password},400)
 sql("UPDATE account_tokens SET expires_at=now()-interval '1 second'")
 await account('verify',{token:second,password},400)
 await account('resend',{email})
 const valid=await token()
 await account('verify',{token:valid,password})
 await account('verify',{token:valid,password},400)
 assert.match(sql('SELECT password_hash FROM users'),/^\$argon2id\$/)
 assert.deepEqual(await account('login',{email,password:'wrong'},401),await account('login',{email:'nobody@example.org',password},401))
 const login=async(p=password)=>(await account('login',{email,password:p})).key
 const one=await login(),two=await login()
 assert.notEqual(one,two)
 const me=async key=>account('me',{},200,key)
 const {session}=await me(one)
 assert.equal((await me(two)).sessions.length,2)
 const snapshot={saved:[1],fares:{1:'0'},plan:{category:'food',area:'',budget:'250'},ids:[1,2]}
 const body={session,snapshot,revision:0}
 await account('sync',body,401)
 await account('sync',body,401,two)
 await account('sync',body,200,one)
 await account('sync',body,409,one)
 await account('sync',{...body,snapshot:{...snapshot,fares:{1:'-1'}}},400,one)
 assert.deepEqual((await me(two)).snapshot,snapshot)
 await account('revoke',{session},200,one)
 assert.equal((await me(two)).signedIn,false)
 assert.deepEqual(await account('forgot',{email}),await account('forgot',{email:'nobody@example.org'}))
 const reset=await token()
 assert.equal(sql('SELECT octet_length(digest) FROM account_tokens'),'32')
 const next=randomUUID()
 await account('reset',{token:reset,password:next})
 await account('reset',{token:reset,password:next},400)
 assert.match((await account('capture',{email})).message,/signed out/)
 assert.equal((await me(one)).signedIn,false)
 await account('login',{email,password},401)
 const third=await login(next)
 const info=await account('export',{session:(await me(third)).session},200,third)
 assert.deepEqual(info.snapshot,snapshot)
 await account('change',{session:info.session,current:next,password},200,third)
 assert.equal((await me(third)).signedIn,false)
 const fourth=await login()
 await account('logout',{},200,fourth)
 assert.equal((await me(fourth)).signedIn,false)
 const last=await login()
 await account('delete',{session:(await me(last)).session,current:password},200,last)
 for(const table of ['users','sessions','account_data','account_tokens'])assert.equal(sql('SELECT count(*) FROM '+table),'0')
 for(let i=0;i<4;i++)await account('forgot',{email:'limited@example.org'})
 await account('forgot',{email:'limited@example.org'},429)
 const {code}=await request('rooms',200,{title:'Guest'})
 const room='rooms/'+code
 const member={key:'f'.repeat(32),nickname:'Friend',budget:250,area:'',category:'',vibe:''}
 await request(room+'/members',200,member)
 const viewer='rooms/'+(await request(room)).viewCode
 const data=await request(viewer)
 assert.equal(data.access,'view')
 assert.equal(data.viewCode,null)
 assert(!JSON.stringify(data).includes(code))
 await request(viewer+'/members',404,member)
 sql("UPDATE room_permissions SET access='view'")
 await request(room+'/members',403,member)
 sql('DELETE FROM room_permissions')
 await request(room+'/members',200,member)
 console.log('Isolated account, token, rate limit, sync, deletion and room permissions passed')
}
