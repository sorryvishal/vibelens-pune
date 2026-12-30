import {path,pose,spring} from './spring.ts'
import type {PointerEvent} from 'react'

const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const fine=matchMedia('(hover: hover) and (pointer: fine)')
export const motionOff=()=>reduce.matches
const running=new Set<Animation>()
reduce.addEventListener('change',()=>{
 if(!reduce.matches)return
 for(const animation of running)animation.cancel()
 document.querySelectorAll<HTMLElement>('[data-lean]').forEach(clear)
 document.querySelectorAll('.burst,.dissolve,.swapOld').forEach(node=>node.remove())
})

export function play(el:Element,frames:Keyframe[],duration:number,easing='ease-out',delay=0){
 if(motionOff()||!el.isConnected)return
 const curve=CSS.supports('animation-timing-function',easing)?easing:'ease-out'
 const a=el.animate(frames,{duration,easing:curve,delay,fill:'backwards'})
 running.add(a)
 const done=()=>running.delete(a)
 a.finished.then(done,done)
 return a
}

const settle=spring(180,20,.55)
function clear(el:HTMLElement){
 delete el.dataset.lean
 for(const k of ['--pitch','--yaw','--light'])el.style.removeProperty(k)
}
export function tilt(e:PointerEvent<HTMLElement>){
 if(e.pointerType!=='mouse'||motionOff()||!fine.matches)return
 const el=e.currentTarget
 const box=el.parentElement?.classList.contains('story')?el.parentElement.getBoundingClientRect():el.getBoundingClientRect()
 if(!box.width||!box.height)return
 const p=pose((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height)
 el.dataset.lean=''
 el.style.setProperty('--pitch',p.pitch+'deg')
 el.style.setProperty('--yaw',p.yaw+'deg')
 el.style.setProperty('--light',p.x+'% '+p.y+'%')
 el.style.setProperty('--settle',settle)
}
export function resetTilt(e:PointerEvent<HTMLElement>){clear(e.currentTarget)}

export function burst(button:HTMLElement,confetti:boolean){
 if(motionOff()||!button.isConnected)return
 const layer=document.createElement('span')
 layer.className='burst'
 layer.ariaHidden='true'
 button.append(layer)
 const count=confetti?24:9
 for(let i=0;i<count;i++){
  const piece=document.createElement('i')
  const size=(confetti?4:3)+i%3
  piece.style.cssText='width:'+size+'px;height:'+(confetti?size*1.7:size)+'px;border-radius:'+(confetti?'1px':'50%')
  layer.append(piece)
  play(piece,path(i,confetti),confetti?700:380,'linear')
 }
 const remove=()=>layer.remove()
 Promise.allSettled(layer.getAnimations({subtree:true}).map(a=>a.finished)).then(remove)
}

const heartSpring=spring(400,18,.46)
export function saveFeedback(button:HTMLButtonElement){
 button.querySelectorAll('.burst').forEach(layer=>layer.remove())
 if(motionOff()||button.getAttribute('aria-pressed')!=='false')return
 const heart=button.querySelector('svg')
 if(!heart)return
 play(heart,[{transform:'scale(.8)'},{transform:'scale(1.25)',offset:.68},{transform:'scale(1)'}],460,heartSpring)
 burst(button,false)
}

// Clip to the old input box. Only the inert visual copy is animated.
export function dissolve(input:HTMLInputElement){
 if(motionOff()||!input.value)return
 const host=input.form!
 const overlay=document.createElement('span')
 overlay.className='dissolve'
 overlay.ariaHidden='true'
 const style=getComputedStyle(input)
 overlay.style.cssText='left:'+input.offsetLeft+'px;top:'+input.offsetTop+'px;width:'+input.offsetWidth+
  'px;height:'+input.offsetHeight+'px;font:'+style.font+';padding-inline:'+style.paddingInline
 host.append(overlay)
 const text=document.createElement('span')
 text.style.transform='translateX(-'+input.scrollLeft+'px)'
 overlay.append(text)
 const words=input.value.match(/\s*\S+\s*/g)??[]
 for(const [i,word] of words.entries()){
  const part=document.createElement('span')
  part.textContent=word
  text.append(part)
  if(part.offsetLeft+part.offsetWidth<input.scrollLeft)continue
  if(part.offsetLeft>input.scrollLeft+input.clientWidth)break
  const a=play(part,[{opacity:1,filter:'blur(0)',transform:'translateY(0)'},{opacity:0,filter:'blur(6px)',transform:'translateY(-4px)'}],260,'ease-out',Math.min(12,i)*25)
  if(a)a.finished.then(()=>part.style.opacity='0',()=>{})
 }
 // The overlay is a snapshot of the old text and the old input geometry.
 // Retire it immediately when either changes, including on mobile rotation.
 const animations=overlay.getAnimations({subtree:true})
 const events=new AbortController()
 const clear=()=>{
  events.abort()
  overlay.remove()
 }
 const interrupt=()=>{
  clear()
  for(const animation of animations)animation.cancel()
 }
 input.addEventListener('input',interrupt,{signal:events.signal})
 window.addEventListener('resize',interrupt,{signal:events.signal})
 Promise.allSettled(animations.map(a=>a.finished)).then(clear)
}
