import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {metadata} from '../src/metadata.ts'
import config from '../vite.config.js'
import assets from '../public-assets.json' with {type:'json'}

const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const html=read('index.html').toString()
const tag=key=>{
 const matches=[...html.matchAll(new RegExp('<meta (?:name|property)="'+key+'" content="([^"]+)"','g'))]
 assert.equal(matches.length,1,key)
 return matches[0][1]
}
test('public preview and fallback stay aligned without a deployment hostname',()=>{
 const {title,description}=metadata('home')
 assert(html.includes('<title>'+title+'</title>'))
 assert(!html.includes('onrender.com'))
 assert.equal(tag('description'),description)
 assert.equal(tag('og:type'),'website')
 assert.equal(tag('og:url'),'/')
 assert.equal(tag('twitter:card'),'summary_large_image')
 for(const prefix of ['og:','twitter:']){
  assert.equal(tag(prefix+'title'),title)
  assert.equal(tag(prefix+'description'),description)
  assert.equal(tag(prefix+'image'),'/social-preview.png')
  assert.match(tag(prefix+'image:alt'),/VibeLens/)
 }
 const png=read('public/social-preview.png')
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
 assert.equal(png.readUInt32BE(16),1200)
 assert.equal(png.readUInt32BE(20),630)
})
test('ordinary and pilot builds emit only reviewed public media and reject a swapped file',()=>{
 const allowed=Object.keys(assets).sort()
 const docker=read('../.dockerignore').toString().split(/\r?\n/)
 assert.deepEqual(docker.filter(line=>line.startsWith('!frontend/public/')).map(line=>line.split('/').at(-1)).sort(),allowed)
 assert(docker.includes('!frontend/public-assets.json'))
 for(const mode of ['production','pilot']){
  const {build,plugins,define}=config({mode,command:'build'})
  assert.equal(build.copyPublicDir,false)
  assert.equal(define['import.meta.env.LOCAL_PHOTOS'],'{}')
  const emitted=[]
  const context={emitFile:file=>emitted.push(file.fileName)}
  const source=plugins.find(plugin=>plugin.name==='reviewed-public-assets')
  source.generateBundle.call(context)
  plugins.find(plugin=>plugin.name==='private-venue-preview').generateBundle.call(context)
  assert.deepEqual(emitted.sort(),allowed)
  // In-memory mismatch only. Never change a source asset on disk.
  const digest=assets['pin.svg']
  try{
   assets['pin.svg']='0'.repeat(64)
   assert.throws(()=>source.generateBundle.call(context),/Public artwork changed/)
  }finally{assets['pin.svg']=digest}
 }
})
test('distinct view titles and descriptions ignore personal data',()=>{
 const views=['home','results','explore','saved','compare','planner','friends','venue','account']
 const pages=views.map(v=>metadata(v))
 for(const key of ['title','description'])assert.equal(new Set(pages.map(p=>p[key])).size,views.length)
 for(const view of views.filter(v=>v!=='venue'))assert.deepEqual(metadata(view,'private data'),metadata(view))
 assert.equal(metadata('venue','Cafe Goodluck').title,'Cafe Goodluck in Pune · VibeLens')
})
test('palette text, captions and focus colors have sufficient contrast on token surfaces',()=>{
 const css=read('src/tokens.css').toString()
 const luminance=hex=>{
  const [r,g,b]=hex.match(/../g).map(s=>parseInt(s,16)/255).map(c=>c<=0.04045?c/12.92:((c+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
 }
 for(const [foreground,surface] of [['fff8ee','081920'],['83dfd1','16313b'],['ffb477','081920'],
  ['c8dbdf','20414b'],['005549','fffefa'],['415e59','edf5f1'],['932d19','fffefa'],['ffc3ad','16313b']]){
  for(const color of [foreground,surface])assert(css.includes('#'+color))
  const [a,b]=[foreground,surface].map(luminance).sort((x,y)=>y-x)
  assert((a+.05)/(b+.05)>=4.5,foreground+' on '+surface)
 }
})
