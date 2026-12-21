import {readFile} from 'node:fs/promises'

// Never forward arbitrary upstream fields or fetch private pilot reviews.
function listing({id,name,area,category,address,avg_spend_inr,nearest_bus_stop,source,last_checked_at}){
 return {id,name,area,category,address,avg_spend_inr,nearest_bus_stop,source,last_checked_at}
}

export function gateway(host,token,upstream='http://127.0.0.1:8787'){
 if(!host||!token)throw Error('Missing service configuration')
 let catalog,expires=0,pending
 async function read(path){
  return fetch(upstream+path,{headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(8000)})
 }
 async function venues(){
  if(catalog&&Date.now()<expires)return catalog
  if(!pending)pending=read('/api/venues').then(async response=>{
   if(!response.ok)throw Error('Catalog unavailable')
   catalog=(await response.json()).map(listing)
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
   if(!['GET','HEAD'].includes(req.method)){
    res.setHeader('Allow','GET, HEAD')
    return end(405)
   }
   const path=req.url
   if(path==='/healthz')return end((await read('/api/health')).ok?200:503)
   if(req.headers.host!==host)return end(403)
   if(path.startsWith('/api/')){
    const match=/^\/api\/venues(?:\/([1-9]\d*))?$/.exec(path)
    if(!match)return end(404)
    const rows=await venues()
    const item=match[1]?rows.find(v=>String(v.id)===match[1]):null
    if(match[1]&&!item)return end(404)
    res.setHeader('Content-Type','application/json')
    return end(200,JSON.stringify(item?{...item,observations:[]}:rows))
   }
   const file=path==='/'?'/index.html':path
   if(!/^\/(index\.html|assets\/[\w-]+\.(js|css)|(cafe|food)\.svg|(goodluck|vaishali)\.jpg)$/.test(file))return end(404)
   const asset=await readFile('dist'+file)
   res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg'})[file.split('.').pop()])
   end(200,asset)
  }catch{return end(503)}
 }
}
