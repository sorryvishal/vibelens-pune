import {isIP} from 'node:net'
import {readFile} from 'node:fs/promises'
import {gzip,brotliCompress,constants} from 'node:zlib'
import {promisify} from 'node:util'

const compress=promisify(gzip)
const brotli=promisify(brotliCompress)
// Compress only reusable representations, once per asset or catalog refresh.
async function representation(raw,compressible=true){
 if(!compressible||raw.length<=512)return {raw}
 const [zipped,br]=await Promise.all([
  compress(raw),brotli(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:6}})
 ])
 return {raw,zipped,br}
}
function encoding(header){
 const quality=new Map()
 for(const part of (header||'').toLowerCase().split(',')){
  const [name,q]=part.trim().split(/\s*;\s*q\s*=\s*/)
  const weight=q===undefined?1:Number(q)
  quality.set(name,weight>=0&&weight<=1?weight:0)
 }
 const fallback=quality.get('*')??0
 const br=quality.get('br')??fallback
 const gz=quality.get('gzip')??fallback
 if((quality.get('identity')??0)>Math.max(br,gz))return
 if(br>0&&br>=gz)return 'br'
 if(gz>0)return 'gzip'
}
function send(req,res,{raw,zipped,br}){
 let body=raw
 if(zipped){
  res.setHeader('Vary','Accept-Encoding')
  const codec=encoding(req.headers['accept-encoding'])
  if(codec){
   body=codec==='br'?br:zipped
   res.setHeader('Content-Encoding',codec)
  }
 }
 res.setHeader('Content-Length',body.length)
 res.end(req.method==='HEAD'?'':body)
}

// Never forward arbitrary upstream fields or fetch private pilot reviews.
function listing({id,name,area,category,address,avg_spend_inr,nearest_bus_stop,source,last_checked_at,weekly_hours,hours_checked_at}){
 return {id,name,area,category,address,avg_spend_inr,nearest_bus_stop,source,last_checked_at,weekly_hours,hours_checked_at}
}

import {accountProxy} from './account.mjs'
export function gateway(host,token,upstream='http://127.0.0.1:8787',logFailure=console.error,{trustProxy=false,logLatency,dist='dist'}={}){
 if(!host||!token)throw Error('Missing service configuration')
 // Use the configured service name only. Never interpolate a request URL or room data.
 const origin=new URL('https://'+host).origin
 let catalog,expires=0,pending
 // A deployment has a fixed dist directory. Share reads across simultaneous visitors.
 const samples=new Map()
 const limits=new Map()
 let nextSweep=0
 function retryAfter(ip,kind){
  const now=Date.now()
  if(limits.size>=5000&&now>=nextSweep){
   nextSweep=now+30000
   for(const [key,entry] of limits)if(entry.until<=now)limits.delete(key)
  }
  const key=kind+ip
  let entry=limits.get(key)
  if(!entry||entry.until<=now){
   if(limits.size>=10000)return 600
   entry={until:now+600000,count:0}
   limits.set(key,entry)
  }
  return ++entry.count<=(kind==='join'?40:5)?0:Math.ceil((entry.until-now)/1000)
 }
 const assets=new Map()
 function asset(file){
  if(!assets.has(file)){
   const load=readFile(dist+file).then(data=>{
    if(file==='/index.html'){
     const html=data.toString().replace(/(<meta (?:property="og:(?:url|image)"|name="twitter:image") content=")\//g,
      (_,tag)=>tag+origin+'/')
     return representation(Buffer.from(html))
    }
    return representation(data,!/\.(jpg|png)$/.test(file))
   })
    .catch(error=>{assets.delete(file);throw error})
   assets.set(file,load)
  }
  return assets.get(file)
 }
 async function read(path){
  return fetch(upstream+path,{headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(8000)})
 }
 async function venues(){
  if(catalog&&Date.now()<expires)return catalog
  if(!pending)pending=read('/api/venues').then(async response=>{
   if(!response.ok)throw Error('Catalog unavailable')
   const rows=(await response.json()).map(listing)
   catalog={rows,body:await representation(Buffer.from(JSON.stringify(rows)))}
   expires=Date.now()+60000
   return catalog
  }).finally(()=>{pending=undefined})
  return pending
 }
 return async(req,res)=>{
  const start=performance.now()
  // Only fixed labels. Never include invite paths, IPs, queries or bodies.
  res.once('finish',()=>{
   const route=req.url.startsWith('/api/account/')?'account':req.url.startsWith('/api/rooms')?'rooms':req.url.startsWith('/api/venues')?
    (req.url.endsWith('/checkins')?'checkins':'venues'):req.url==='/healthz'?'health':'static'
   const durationMs=performance.now()-start
   if(res.statusCode>=500)logFailure(JSON.stringify({event:'gateway_failure',route,status:res.statusCode,durationMs:Math.round(durationMs)}))
   if(!logLatency)return
   const method=req.method==='POST'?'write':'read'
   const key=method+route
   if(!samples.has(key))samples.set(key,[])
   const times=samples.get(key)
   times.push(durationMs)
   if(times.length===100){
    const p95ms=Number(times.sort((a,b)=>a-b)[94].toFixed(1))
    times.length=0
    logLatency(JSON.stringify({event:'gateway_latency',route,method,requests:100,p95ms}))
   }
  })
  const end=(status,body='')=>{res.statusCode=status;res.end(req.method==='HEAD'?'':body)}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-DNS-Prefetch-Control','off')
  if(req.url.startsWith('/api/')||req.url.startsWith('/plan/')||req.url.includes('?')){
   res.setHeader('X-Robots-Tag','noindex, nofollow')
   res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  }
  res.setHeader('Permissions-Policy','geolocation=(self), camera=(), microphone=()')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.google.com; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'")
  try{
   const path=req.url
   if(path.startsWith('/api/account/'))return accountProxy(req,res,'https://'+host,upstream,token,trustProxy)
   const post=req.method==='POST'
   const check=/^\/api\/venues\/[1-9]\d{0,17}\/checkins$/.test(path)
   const room=/^\/api\/rooms\/[a-f0-9]{32}$/.test(path)
   const join=/^\/api\/rooms\/[a-f0-9]{32}\/members$/.test(path)
   if((post&&(check||join||path==='/api/rooms'))||(!post&&req.method==='GET'&&(check||room))){
    if(req.headers.host!==host)return end(403)
    const headers={authorization:'Bearer '+token}
    let body
    if(post){
     if(req.headers.origin!=='https://'+host||!/^application\/json(;|$)/i.test(req.headers['content-type']||''))return end(403)
     // Direct servers use the socket. Opt in only behind a verified appending proxy.
     const forwarded=trustProxy&&req.headers['x-forwarded-for']?.split(',').at(-1)?.trim()
     const ip=forwarded&&isIP(forwarded)?forwarded:req.socket.remoteAddress
     const wait=retryAfter(ip,check?'check':join?'join':'create')
     if(wait){res.setHeader('Retry-After',wait);return end(429)}
     const chunks=[]
     let length=0
     for await(const part of req){
      length+=part.length
      if(length>2048)return end(413)
      chunks.push(part)
     }
     body=Buffer.concat(chunks)
     headers['content-type']='application/json'
    }
    const response=await fetch(upstream+path,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(8000)})
    res.setHeader('Content-Type','application/json')
    return end(response.status,response.ok?await response.text():'{}')
   }
   if(!['GET','HEAD'].includes(req.method)){
    res.setHeader('Allow','GET, HEAD')
    return end(405)
   }
   if(path==='/healthz')return end((await read('/api/health')).ok?200:503)
   if(req.headers.host!==host)return end(403)
   if(path.startsWith('/api/')){
    const match=/^\/api\/venues(?:\/([1-9]\d*))?$/.exec(path)
    if(!match)return end(404)
    const {rows,body}=await venues()
    const item=match[1]?rows.find(v=>String(v.id)===match[1]):null
    if(match[1]&&!item)return end(404)
    res.setHeader('Content-Type','application/json')
    if(!item)return send(req,res,body)
    return end(200,JSON.stringify({...item,observations:[]}))
   }
   const page=path.split('?')[0]
   const file=page==='/'||/^\/plan\/[a-f0-9]{32}$/.test(page)?'/index.html':path
   if(!/^\/(index\.html|assets\/[\w-]+\.(js|css)|pin\.svg|social-preview\.png|(goodluck|vaishali|roopali|wadeshwar|r-deccan|pavillion)(?:-card)?\.jpg)$/.test(file))return end(404)
   const payload=await asset(file)
   if(file.startsWith('/assets/'))res.setHeader('Cache-Control','public, max-age=31536000, immutable')
   else if(file!=='/index.html')res.setHeader('Cache-Control','public, max-age=3600')
   res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png'})[file.split('.').pop()])
   send(req,res,payload)
  }catch(error){return end(error?.code==='ENOENT'?404:503)}
 }
}
