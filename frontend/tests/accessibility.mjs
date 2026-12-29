import assert from 'node:assert/strict'

// Browser-only checks. Never return form values, labels, account details or URLs.
async function inspectView(image){
 let pixels
 if(image){
  const sheet=document.querySelector('[data-contrast-sample]')
  sheet?.remove()
  const bytes=Uint8Array.from(atob(image),c=>c.charCodeAt(0))
  const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
  const screen=document.createElement('canvas')
  screen.width=innerWidth;screen.height=innerHeight
  const cx=screen.getContext('2d')
  cx.drawImage(bitmap,0,0,innerWidth,innerHeight);bitmap.close()
  pixels=cx.getImageData(0,0,innerWidth,innerHeight).data
 }
 const root=[...document.querySelectorAll('dialog[open]')].at(-1)||document.body
 const failures=new Set()
 let pairs=0,complex=0,samples=0,sampled=0,fields=0,rings=0
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const colors=new Map()
 const rgb=value=>{
  if(!colors.has(value)){
   ctx.clearRect(0,0,1,1)
   ctx.fillStyle=value;ctx.fillRect(0,0,1,1)
   const [r,g,b,a]=ctx.getImageData(0,0,1,1).data
   colors.set(value,[r,g,b,a/255])
  }
  return colors.get(value)
 }
 const over=([r,g,b,a],[x,y,z])=>[r*a+x*(1-a),g*a+y*(1-a),b*a+z*(1-a)]
 const light=color=>color.reduce((sum,c,i)=>{
  const v=c/255
  return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 },0)
 function contrast(el,fg,bg,min,kind){
  const top=over(rgb(fg),bg)
  const [low,high]=[light(top),light(bg)].sort((a,b)=>a-b)
  const ratio=(high+.05)/(low+.05)
  pairs++
  if(ratio<min){
   const name=node=>node.tagName.toLowerCase()+[...node.classList].map(c=>'.'+c).join('')
   failures.add(name(el.parentElement)+'>'+name(el)+' '+kind+' '+ratio.toFixed(2)+' '+fg+' on '+bg.map(Math.round))
  }
 }
 function surface(el){
  const layers=[]
  for(let node=el;node;node=node.parentElement){
   const cs=getComputedStyle(node)
   // Photos, gradients and blur are checked separately. Do not claim a flat background.
   if(cs.backgroundImage!=='none'||cs.opacity!=='1'||cs.backdropFilter!=='none')return null
   const layer=rgb(cs.backgroundColor)
   if(layer[3]===1)return layers.reduceRight((out,layer)=>over(layer,out),layer.slice(0,3))
   layers.push(layer)
  }
  return null
 }
 // Take several samples behind visible glyphs, ignoring clipped or covered areas.
 function sample(el,fg,min,kind){
  const rects=[]
  if(el.matches('button:has(svg):not(:has(span))')&&!el.textContent.trim())rects.push(el.querySelector('svg').getBoundingClientRect())
  else if(el.matches('input,textarea,select'))rects.push(el.getBoundingClientRect())
  else for(const node of el.childNodes){
   if(node.nodeType!==3||!node.textContent.trim())continue
   const range=document.createRange()
   range.selectNodeContents(node)
   rects.push(...range.getClientRects())
  }
  const before=samples
  for(const r of rects){
   if(!r.width||!r.height)continue
   for(const fx of [.12,.33,.5,.67,.88])for(const fy of [.25,.75]){
    const x=Math.floor(r.left+r.width*fx),y=Math.floor(r.top+r.height*fy)
    if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue
    const element=document.elementFromPoint(x,y)
    if(!el.contains(element))continue
    const i=4*(y*innerWidth+x)
    contrast(el,fg,Array.from(pixels.slice(i,i+3)),min,'sample '+kind)
    samples++
   }
  }
  if(samples>before)sampled++
 }
 for(const el of root.querySelectorAll('*')){
  if(!el.checkVisibility()||!el.getClientRects().length||el.closest('[hidden],[inert],:disabled,[aria-hidden=true],.srOnly,.swapOld'))continue
  const style=getComputedStyle(el)
  if(style.visibility!=='visible')continue
  if(el.matches('img:not([alt])'))failures.add('Missing alt attribute')
  if(el.matches('a[target="_blank"]')&&!el.relList.contains('noreferrer'))failures.add('Referrer sent')
  for(const key of ['aria-labelledby','aria-describedby','aria-controls']){
   const ids=el.getAttribute(key)
   if(ids&&ids.split(/\s+/).some(id=>!document.getElementById(id)))failures.add('Missing '+key+' target on '+el.tagName)
  }
  const input=el.matches('input:not([type=checkbox]),select,textarea')
  const text=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())
  const icon=el.matches('button')&&!el.textContent.trim()&&el.querySelector('svg')
  if(!(input||text||icon)||el.closest('svg,option,.skipLink:not(:focus)'))continue
  const bg=surface(el)
  const size=parseFloat(style.fontSize)
  const large=size>=24||(size>=18.667&&Number(style.fontWeight)>=700)
  const minimum=(large||icon)?3:4.5
  const kind=icon?'icon':'text'
  const placeholder=input&&el.hasAttribute('placeholder')&&getComputedStyle(el,'::placeholder').color
  if(!bg){
   complex++
   if(pixels){
    if(placeholder&&el.matches(':placeholder-shown'))sample(el,placeholder,4.5,'placeholder')
    else sample(el,style.color,minimum,kind)
   }
   continue
  }
  contrast(el,style.color,bg,minimum,kind)
  if(placeholder)contrast(el,placeholder,bg,4.5,'placeholder')
  if(input&&parseFloat(style.borderTopWidth)>0&&style.borderTopStyle!=='none'){
   contrast(el,style.borderTopColor,bg,3,'field edge')
   fields++
  }
 }
 const focus=document.activeElement
 if(focus?.matches(':focus-visible')&&!focus.matches('body')){
  const control=focus.closest('.find,.exploreSearch,.mSearch label')&&focus.matches('input')?focus.parentElement:focus
  const cs=getComputedStyle(control)
  if(cs.outlineStyle==='none'||parseFloat(cs.outlineWidth)<2)failures.add('Missing focus outline on '+control.tagName)
  else{
   contrast(control,cs.outlineColor,rgb(cs.getPropertyValue('--halo')).slice(0,3),3,'focus against halo')
   rings++
  }
 }
 if(root.matches('dialog')){
  const close=root.querySelector('.close').getBoundingClientRect()
  const title=document.getElementById(root.getAttribute('aria-labelledby'))
  const range=document.createRange();range.selectNodeContents(title)
  if([...range.getClientRects()].some(r=>r.right>close.left&&r.left<close.right&&r.bottom>close.top&&r.top<close.bottom)){
   failures.add('Dialog title obscured by close control')
  }
 }
 const ids=[...document.querySelectorAll('[id]')].map(node=>node.id)
 if(ids.length!==new Set(ids).size)failures.add('Duplicate IDs')
 return {pairs,complex,samples,sampled,fields,rings,failures:[...failures]}
}

export function accessibility(call,js){
 let controls=0,pairs=0,complex=0,views=0,samples=0,sampled=0,rings=0,fields=0,tabs=0
 const issues=new Set()
 const roles=new Set(['button','checkbox','textbox','searchbox','combobox','spinbutton','link','dialog','DisclosureTriangle','image'])
 async function check(label,render=false){
  let image=''
  if(render){
   // Isolated, public-asset-only test page. Suppress foreground paint for one
   // frame while preserving the geometry and the composited background.
   await js(`new Promise(resolve=>{
    const style=document.createElement('style')
    style.dataset.contrastSample=''
    style.textContent='*,*::before,*::after,*::placeholder{-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}svg{visibility:hidden!important}'
    document.head.append(style)
    requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))
   })`)
   image=(await call('Page.captureScreenshot',{captureBeyondViewport:false})).data
  }
  const result=await js('('+inspectView+')('+JSON.stringify(image)+')')
  samples+=result.samples;sampled+=result.sampled;fields+=result.fields;rings+=result.rings
  views++;pairs+=result.pairs;complex+=result.complex
  for(const problem of result.failures)issues.add(label+' '+problem)
  const {nodes}=await call('Accessibility.getFullAXTree')
  for(const node of nodes){
   if(node.ignored||!roles.has(node.role.value))continue
   controls++
   if(!node.name?.value?.trim())issues.add(label+' unnamed '+node.role.value)
  }
 }
 async function tabOrder(view){
  // Use actual browser tab traversal. Stay in the active sheet, and restore
  // its scroll offset and focus before the next interaction.
  const count=await js(`(()=>{
   const root=[...document.querySelectorAll('dialog[open]')].at(-1)||document.body
   const scope=root===document.body?document.scrollingElement:root
   const items=[...root.querySelectorAll('button,a[href],summary,input,select,textarea,[tabindex]')].filter(el=>
    el.tabIndex>=0&&!el.closest('[hidden],[inert],:disabled')&&el.checkVisibility()&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible'&&
    !el.closest('details:not([open])>:not(summary)'))
   const before=document.activeElement,top=scope.scrollTop
   window.traversal={items,restore(){before.focus({preventScroll:true});scope.scrollTop=top}}
   items[0].focus()
   return items.length
  })()`)
  assert(count>=1,view+' does not have tab stops')
  for(let i=1;i<count;i++){
   for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
   const problem=await js(`(()=>{
    const expected=window.traversal.items[${i}],active=document.activeElement
    const name=el=>el.tagName+'.'+el.className
    if(active!==expected)return 'Expected '+name(expected)+', found '+name(active)
    const target=active.matches('input[type=search]')?active.closest('.find,.exploreSearch,.mSearch label'):active
    const style=getComputedStyle(target)
    if(!active.matches(':focus-visible')||style.outlineStyle==='none'||parseFloat(style.outlineWidth)<2)return 'Missing focus on '+name(active)
    const hits=[...active.getClientRects()].map(r=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    if(!hits.some(hit=>active.contains(hit)))return name(active)+' covered by '+(hits[0]?name(hits[0]):'viewport edge')
   })()`)
   if(problem){
    issues.add(view+' tab '+i+': '+problem)
    if(problem.startsWith('Expected'))break
   }
   tabs++
  }
  await js('window.traversal.restore();delete window.traversal')
 }
 function finish(){
  console.log('Accessibility',JSON.stringify({views,controls,tabs,solid:pairs-samples,fields,rings,complex,sampled,samples}))
  if(issues.size)console.log([...issues].slice(0,16))
  assert.equal(issues.size,0,'Unexpected accessibility findings, see the first examples above')
  assert(views>=10&&controls>100&&pairs>100&&fields>=5&&rings>=2&&samples>=10&&tabs>100)
 }
 return {check,tabOrder,finish}
}
