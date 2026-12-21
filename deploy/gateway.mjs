import {readFile} from 'node:fs/promises'
import {gzip} from 'node:zlib'
import {promisify} from 'node:util'

const compress=promisify(gzip)
async function representation(raw,compressible=true){
 const zipped=compressible&&raw.length>512?await compress(raw):null
 return {raw,zipped}
}
function send(req,res,{raw,zipped}){
 let body=raw
 if(zipped){
  res.setHeader('Vary','Accept-Encoding')
  const gzipOffer=req.headers['accept-encoding']?.split(',').find(s=>/^\s*gzip\s*(;|$)/i.test(s))
  if(gzipOffer&&!/;\s*q\s*=\s*0(?:\.0*)?\s*$/i.test(gzipOffer)){
   body=zipped
   res.setHeader('Content-Encoding','gzip')
  }
 }
 res.setHeader('Content-Length',body.length)
 res.end(req.method==='HEAD'?'':body)
}

// Never forward arbitrary upstream fields or fetch private pilot reviews.
function listing({id,name,area,category,address,avg_spend_inr,nearest_bus_stop,source,last_checked_at,weekly_hours,hours_checked_at}){
 return {id,name,area,category,address,avg_spend_inr,nearest_bus_stop,source,last_checked_at,weekly_hours,hours_checked_at}
}

export function gateway(host,token,upstream='http://127.0.0.1:8787'){
 if(!host||!token)throw Error('Missing service configuration')
 let catalog,expires=0,pending
 // A deployment has a fixed dist directory. Share reads across simultaneous visitors.
 const limits=new Map()
 function allow(ip,kind){
  const now=Date.now()
  if(limits.size>5000)for(const [key,entry] of limits)if(entry.until<=now)limits.delete(key)
  const key=kind+ip
  let entry=limits.get(key)
  if(!entry||entry.until<=now){
   if(limits.size>10000)return false
   entry={until:now+600000,count:0}
   limits.set(key,entry)
  }
  return ++entry.count<=(kind==='join'?40:5)
 }
 const assets=new Map()
 function asset(file){
  if(!assets.has(file)){
   const load=readFile('dist'+file).then(data=>representation(data,!file.endsWith('.jpg')))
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
  const end=(status,body='')=>{res.statusCode=status;res.end(req.method==='HEAD'?'':body)}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Permissions-Policy','geolocation=(self), camera=(), microphone=()')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.google.com; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'")
  try{
   const path=req.url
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
     const ip=req.headers['x-forwarded-for']?.split(',').at(-1)?.trim()||req.socket.remoteAddress
     if(!allow(ip,check?'check':join?'join':'create'))return end(429)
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
   if(!/^\/(index\.html|assets\/[\w-]+\.(js|css)|(cafe|food|movie|hangout|pin)\.svg|(goodluck|vaishali|preview)\.jpg)$/.test(file))return end(404)
   const payload=await asset(file)
   if(file.startsWith('/assets/'))res.setHeader('Cache-Control','public, max-age=31536000, immutable')
   else if(file!=='/index.html')res.setHeader('Cache-Control','public, max-age=3600')
   res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg'})[file.split('.').pop()])
   send(req,res,payload)
  }catch{return end(503)}
 }
}
