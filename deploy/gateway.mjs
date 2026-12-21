import {timingSafeEqual} from 'node:crypto'
import {readFile} from 'node:fs/promises'

export function gateway(host,password,token,upstream='http://127.0.0.1:8787'){
 if(!password || password.length<24 || !token)throw Error('Missing pilot credentials')
 const expected=Buffer.from('Basic '+Buffer.from('pilot:'+password).toString('base64'))
 let writes=[]
 return async(req,res)=>{
  const end=(status,body='')=>{res.statusCode=status;res.end(body)}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Permissions-Policy','geolocation=(self), camera=(), microphone=()')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.google.com; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'")
  try{
   const path=req.url
   const post=req.method==='POST'
   const headers=req.headers
   if(req.method==='GET'&&path==='/healthz'){
    const r=await fetch(upstream+'/api/health',{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(4000)})
    return end(r.ok?200:503)
   }
   if(headers.host!==host)return end(403)
   const auth=Buffer.from(headers.authorization||'')
   if(auth.length!==expected.length||!timingSafeEqual(auth,expected)){
    res.setHeader('WWW-Authenticate','Basic realm="VibeLens pilot"')
    return end(401)
   }
   if(post){
    if(headers.origin!=='https://'+host||!/^application\/json(;|$)/i.test(headers['content-type']||''))return end(403)
    if(!/^\/api\/venues\/\d+\/observations$/.test(path))return end(404)
    writes=writes.filter(t=>t>Date.now()-60000)
    if(writes.length>=30)return end(429)
    writes.push(Date.now())
   }else if(req.method!=='GET')return end(405)
   if(path.startsWith('/api/')){
    if(!post&&!/^\/api\/venues(\/\d+)?$/.test(path))return end(404)
    let size=0
    const chunks=[]
    if(post)for await(const chunk of req){
     size+=chunk.length
     if(size>8192)return end(413)
     chunks.push(chunk)
    }
    const r=await fetch(upstream+path,{method:req.method,redirect:'error',signal:AbortSignal.timeout(8000),
     headers:{authorization:'Bearer '+token,'content-type':'application/json'},
     body:post?Buffer.concat(chunks):undefined})
    res.setHeader('Content-Type','application/json')
    return end(r.status,await r.text())
   }
   const file=path==='/'?'/index.html':path
   if(!/^\/(index\.html|assets\/[\w-]+\.(js|css)|(cafe|food)\.svg|(goodluck|vaishali)\.jpg)$/.test(file))return end(404)
   const asset=await readFile('dist'+file)
   res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg'})[file.split('.').pop()])
   end(200,asset)
  }catch{return end(503)}
 }
}
