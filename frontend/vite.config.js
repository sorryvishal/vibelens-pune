import {defineConfig} from 'vite'
import {accountProxy} from '../deploy/account.mjs'
import react from '@vitejs/plugin-react'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'

const target=process.env.VL_TEST_API || 'http://127.0.0.1:8787'
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(target)) throw Error('Expected loopback API')

function install(server){
 const token=process.env.VIBELENS_PROXY_TOKEN ||
  readFileSync(join(process.env.LOCALAPPDATA,'VibeLens','private-db','proxy-token'),'utf8')
 if(!token || token.length<32)throw Error('Start the local API first')
 let writes=[]
 server.middlewares.use(async(req,res,next)=>{
  if(!req.url.startsWith('/api/'))return next()
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  function reject(status,error){
   res.statusCode=status
   res.end(JSON.stringify({error}))
  }
  const host='127.0.0.1:'+req.socket.localPort
  if(req.url.startsWith('/api/account/'))return accountProxy(req,res,'http://'+host,target,token)
  const h=req.headers
  const post=req.method==='POST'
  if(h.host!==host || h['sec-fetch-site']!=='same-origin' ||
     ((post||h.origin!==undefined)&&h.origin!=='http://'+host))
    return reject(403,'Open VibeLens on this laptop')
  if(!post&&req.method!=='GET')return reject(405,'Method unavailable')
  if(!/^\/api\/(health|rooms(\/[a-f0-9]{32}(\/members)?)?|venues(\/\d+(\/(observations|checkins))?)?)(\?[^#]*)?$/.test(req.url))
   return reject(404,'Unknown API route')
  if(post&&!/^application\/json(?:;|$)/i.test(h['content-type']||''))return reject(415,'Expected JSON')
  try{
   let body
   if(post){
    writes=writes.filter(t=>Date.now()-t<60000)
    if(writes.length>=30)return reject(429,'Wait a minute before saving again')
    writes.push(Date.now())
    const chunks=[]
    let size=0
    for await(const chunk of req){
     size+=chunk.length
     if(size>8192)return reject(413,'Observation too large')
     chunks.push(chunk)
    }
    body=Buffer.concat(chunks)
   }
   const upstream=await fetch(target+req.url,{method:req.method,body,redirect:'error',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(7000)})
   const data=await upstream.json()
   res.statusCode=upstream.status
   res.end(JSON.stringify(data))
  }catch{reject(503,'Local API unavailable')}
 })
}
const local = {
 host:'127.0.0.1',strictPort:true,cors:false,
 headers:{'X-DNS-Prefetch-Control':'off','Referrer-Policy':'no-referrer',
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
 'Permissions-Policy':'geolocation=(self), camera=(), microphone=()',
 'Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; object-src 'none'; frame-src https://www.google.com; form-action 'self'",
 'Cache-Control':'no-store'}
}
export default defineConfig(({mode,command})=>{
 const dir=new URL('./private-photos/',import.meta.url)
 const files=mode!=='pilot'&&!process.env.VL_TEST_BUILD&&!process.env.VL_TEST_API&&existsSync(dir)
  ?readdirSync(dir).filter(name=>/^(?:[3-9]|1[0-4])\.(jpg|png|webp)$/.test(name)):[]
 const localPhotos=Object.fromEntries(files.map(name=>[name.split('.')[0],'/private-photos/'+name]))
 return {
  build:process.env.VL_TEST_BUILD?{outDir:'dist-test'}:{},
  define:{'import.meta.env.LOCAL_PHOTOS':JSON.stringify(localPhotos)},
  plugins:[react(),{name:'local-api',configureServer:install,configurePreviewServer:install},
   {name:'private-venue-preview',generateBundle(){
    if(command==='build')for(const name of files){
     this.emitFile({type:'asset',fileName:'private-photos/'+name,source:readFileSync(new URL(name,dir))})
    }
   }}],
  server:local,preview:local,
 }
})
