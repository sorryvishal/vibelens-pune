import {isIP} from 'node:net'

// Accept a new session only on login. Rebuild its browser attributes instead of
// forwarding arbitrary Set-Cookie attributes or cookies from another action.
function sessionCookie(action,headers){
 if(!['login','logout','change','delete'].includes(action))return
 const cookies=headers.getSetCookie()
 const pair=cookies.length===1?cookies[0].split(';')[0]:''
 const login=action==='login'
 if(login?!/^__Host-vl=[a-f0-9]{64}$/.test(pair):pair!=='__Host-vl=')throw Error('Unexpected session response')
 return pair+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(login?604800:0)
}

// Browser cookies terminate here. Only an allowlisted opaque value reaches Rust.
export async function accountProxy(req,res,origin,upstream,token,trustProxy=false){
 const h=req.headers
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type','application/json')
 const reject=(status,error)=>{res.statusCode=status;res.end(JSON.stringify({error}))}
 if(!/^\/api\/account\/(me|register|resend|verify|forgot|reset|login|logout|sync|export|delete|change|revoke)$/.test(req.url))
  return reject(404,'Unavailable')
 if(req.method!=='POST'||h.host!==new URL(origin).host||h.origin!==origin||
    h['sec-fetch-site']!=='same-origin'||h['x-vl-action']!=='account'||!/^application\/json(?:;|$)/i.test(h['content-type']||''))
  return reject(403,'Use this website to manage your account.')
 const cookies=(h.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-vl='))
 const session=cookies[0]?.slice('__Host-vl='.length)
 if(cookies.length>1||(session&&!/^[a-f0-9]{64}$/.test(session)))return reject(400,'Invalid session')
 const address=trustProxy&&h['x-forwarded-for']?.split(',').at(-1)?.trim()
 const client=address&&isIP(address)?address:req.socket.remoteAddress
 try{
  const chunks=[]
  let size=0
  for await(const chunk of req){
   size+=chunk.length
   if(size>8192)return reject(413,'Account request too large')
   chunks.push(chunk)
  }
  const response=await fetch(upstream+req.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{authorization:'Bearer '+token,'content-type':'application/json','x-vl-client':client,
    ...(session?{'x-vl-session':session}:{})},body:Buffer.concat(chunks)})
  const data=await response.json()
  const cookie=response.ok&&sessionCookie(req.url.slice('/api/account/'.length),response.headers)
  if(cookie)res.setHeader('Set-Cookie',cookie)
  res.statusCode=response.status
  res.end(JSON.stringify(data))
 }catch{reject(503,'Account service unavailable. Continue as a guest.')}
}
