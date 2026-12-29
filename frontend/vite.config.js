import {defineConfig} from 'vite'
import {accountProxy} from '../deploy/account.mjs'
import react from '@vitejs/plugin-react'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import reviewedAssets from './public-assets.json' with {type:'json'}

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
 // A normal production build must be safe to distribute. Only a deliberately
 // selected loopback preview build may enumerate the private source directory.
 const privatePreview=mode==='private-preview'&&!process.env.VL_TEST_BUILD&&!process.env.VL_TEST_API
 const files=command==='build'&&privatePreview&&existsSync(dir)
  ?readdirSync(dir).filter(name=>/^(?:[3-9]|1[0-4])\.(jpg|png|webp)$/.test(name)):[]
 const localPhotos=Object.fromEntries(files.map(name=>[name.split('.')[0],'/private-photos/'+name]))
 return {
  build:{
   copyPublicDir:false,
   outDir:process.env.VL_TEST_BUILD?'dist-test':privatePreview?'dist-private':'dist'
  },
  define:{'import.meta.env.LOCAL_PHOTOS':JSON.stringify(localPhotos)},
  plugins:[react(),{name:'local-api',configureServer:install,configurePreviewServer:install},
   // Copy only reviewed public media, including card crops and social artwork.
   {name:'reviewed-public-assets',apply:'build',generateBundle(){
    for(const [fileName,digest] of Object.entries(reviewedAssets)){
     if(!/^[a-z-]+\.(jpg|svg|png)$/.test(fileName))throw Error('Unexpected asset path in public-assets.json')
     const source=readFileSync(new URL('./public/'+fileName,import.meta.url))
     if(createHash('sha256').update(source).digest('hex')!==digest)
      throw Error('Public artwork changed. Review credits and rights before updating public-assets.json for '+fileName)
     this.emitFile({type:'asset',fileName,source})
    }
   }},
   {name:'private-venue-preview',configResolved(config){
    if(privatePreview&&config.build.outDir!=='dist-private')throw Error('Private preview requires its own output directory.')
   },generateBundle(){
    if(command==='build')for(const name of files){
     this.emitFile({type:'asset',fileName:'private-photos/'+name,source:readFileSync(new URL(name,dir))})
    }
   }}],
  server:{...local,fs:{deny:[
   '.env','.env.*','*.{crt,pem,key,p12,pfx,cer,der}','.npmrc','.yarnrc.yml',
   '**/.git/**','**/private-photos/**','**/dist-private/**'
  ]}},preview:local,
 }
})
