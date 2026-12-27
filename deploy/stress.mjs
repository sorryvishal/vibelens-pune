import {gateway} from './gateway.mjs'
import {createServer,request,Agent} from 'node:http'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

// Fixed loopback-only workload. Use the running local API, never a hosted endpoint.
process.chdir(fileURLToPath(new URL('../frontend/',import.meta.url)))
const token=process.env.VIBELENS_PROXY_TOKEN||readFileSync(join(process.env.LOCALAPPDATA,'VibeLens/private-db/proxy-token'),'utf8').trim()
const dist=process.env.VL_TEST_API?'dist-pilot':'dist'
const html=readFileSync(dist+'/index.html','utf8')
const files=html.match(/\/assets\/[\w-]+\.(?:js|css)/g)
if(!files?.length)throw Error('Build the pilot before testing')
let serve
const server=createServer((req,res)=>serve(req,res)).listen(0,'127.0.0.1')
await once(server,'listening')
const port=server.address().port
const origin=process.env.VL_TEST_API||'http://127.0.0.1:8787'
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('Loopback only')
serve=gateway('127.0.0.1:'+port,token,origin,undefined,{dist})
const agent=new Agent({keepAlive:true,maxSockets:48})
function get(path){
 return new Promise((resolve,reject)=>{
  const req=request({host:'127.0.0.1',port,path,agent,headers:{'accept-encoding':'gzip'}},res=>{
   let bytes=0
   res.on('data',chunk=>{bytes+=chunk.length})
   res.on('error',reject)
   res.on('end',()=>res.statusCode===200&&bytes?resolve(bytes):reject(Error('HTTP '+res.statusCode)))
  })
  req.on('error',reject)
  req.setTimeout(10000,()=>req.destroy(Error('timeout')))
  req.end()
 })
}
try{
 const catalog=await fetch('http://127.0.0.1:'+port+'/api/venues')
 if(!catalog.ok)throw Error('Start the local API first')
 const venues=await catalog.json()
 if(!venues.length)throw Error('The local catalog is empty')
 const paths=['/',...files,'/api/venues','/api/venues/'+venues[0].id,'/goodluck.jpg','/vaishali.jpg','/roopali.jpg','/pin.svg']
 const sizes=await Promise.all(paths.map(get))
 console.log('Warm-up bytes',Object.fromEntries(paths.map((p,i)=>[p,sizes[i]])))
 // Keep the original mixed workload unchanged to compare with earlier runs.
 const originals=paths.filter(p=>p.endsWith('.jpg'))
 const thumbs=await Promise.all(originals.map(p=>get(p.replace('.jpg','-card.jpg'))))
 const fullBytes=originals.reduce((sum,p)=>sum+sizes[paths.indexOf(p)],0)
 const cardBytes=thumbs.reduce((a,b)=>a+b,0)
 assert(cardBytes<fullBytes)
 console.log('Public gallery bytes (full/card)',fullBytes,cardBytes)
 const root='http://127.0.0.1:'+port
 for(const path of [...files,'/api/venues']){
  const plain=await fetch(root+path,{headers:{'Accept-Encoding':'gzip;q=0'}})
  const zipped=await fetch(root+path,{headers:{'Accept-Encoding':'gzip'}})
  assert.equal(plain.headers.get('content-encoding'),null)
  assert.equal(zipped.headers.get('content-encoding'),'gzip')
  assert.equal(zipped.headers.get('vary'),'Accept-Encoding')
  assert.equal(zipped.headers.get('cache-control'),path.startsWith('/api/')?'no-store':'public, max-age=31536000, immutable')
  const br=await fetch(root+path,{headers:{'Accept-Encoding':'br, gzip'}})
  assert.equal(br.headers.get('content-encoding'),'br')
  const bytes=await plain.arrayBuffer()
  assert.deepEqual(bytes,await zipped.arrayBuffer())
  assert.deepEqual(bytes,await br.arrayBuffer())
  console.log(path,'bytes (identity/gzip/br)',bytes.byteLength,zipped.headers.get('content-length'),br.headers.get('content-length'))
  const head=await fetch(root+path,{method:'HEAD',headers:{'Accept-Encoding':'gzip'}})
  assert.equal(head.headers.get('content-length'),zipped.headers.get('content-length'))
  assert.equal((await head.arrayBuffer()).byteLength,0)
 }
 for(const concurrency of [4,16,48]){
  const times=[]
  let errors=0,bytes=0
  const start=performance.now()
  await Promise.all(Array.from({length:concurrency},async(_,i)=>{
   for(let j=0;j<paths.length*2;j++){
    const t=performance.now()
    try{const size=await get(paths[(i+j)%paths.length]);bytes+=size}
    catch{errors++}
    times.push(performance.now()-t)
   }
  }))
  const seconds=(performance.now()-start)/1000
  times.sort((a,b)=>a-b)
  console.log(JSON.stringify({concurrency,requests:times.length,errors,bytes,rps:Math.round(times.length/seconds),p95ms:+times[Math.ceil(times.length*.95)-1].toFixed(1)}))
  if(errors)process.exitCode=1
 }
 const checks=[]
 await Promise.all(Array.from({length:8},async()=>{
  for(let i=0;i<12;i++){
   const t=performance.now()
   const response=await fetch(root+'/healthz',{signal:AbortSignal.timeout(10000)})
   await response.arrayBuffer()
   assert.equal(response.status,200)
   checks.push(performance.now()-t)
  }
 }))
 checks.sort((a,b)=>a-b)
 console.log('Uncached Rust/PostgreSQL health checks:',checks.length,'p95 ms:',checks[Math.ceil(checks.length*.95)-1].toFixed(1))
}finally{agent.destroy();server.close()}
