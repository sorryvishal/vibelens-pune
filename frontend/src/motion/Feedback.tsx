import {Children,useLayoutEffect,useRef,type ReactNode} from 'react'
import {motionOff,play} from './effects'
import {spring} from './spring'

const pop=spring(400,28,.25)
export function NumberPop({value}:{value:number|null}){
 const ref=useRef<HTMLSpanElement>(null)
 useLayoutEffect(()=>{
  if(value===null||motionOff())return
  ref.current!.style.setProperty('--digit-color',getComputedStyle(ref.current!).color)
  const digits=ref.current!.querySelectorAll<HTMLElement>('.digit')
  const start=performance.now()
  const tick=(time:number)=>{
   const fraction=Math.min(1,Math.max(0,(time-start)/300))
   const current=String(Math.floor(value*(1-(1-fraction)**3))).padStart(digits.length,'0')
   digits.forEach((d,i)=>{d.dataset.count=current[i]})
   if(fraction<1&&!motionOff())frame=requestAnimationFrame(tick)
   else finish()
  }
  const finish=()=>digits.forEach(d=>delete d.dataset.count)
  let frame=0
  tick(start)
  return ()=>{cancelAnimationFrame(frame);finish()}
 },[value])
 if(value===null)return <>Unknown</>
 return <span ref={ref} className="numberPop" aria-label={String(value)} role="img">
  {value.toLocaleString('en-IN').split('').map((d,i)=>d===','?d:<span aria-hidden="true" key={value+'-'+i} className="digit"
   style={{animationDelay:i*35+'ms',animationTimingFunction:pop}}>{d}</span>)}
 </span>
}

export function Swap({value,icon=false}:{value:string,icon?:boolean}){
 const node=useRef<HTMLSpanElement>(null)
 const last=useRef(value)
 useLayoutEffect(()=>{
  const el=node.current!
  const old=last.current
  last.current=value
  if(value===old||motionOff())return
  const ghost=document.createElement('span')
  ghost.ariaHidden='true'
  ghost.className='swapOld'
  ghost.textContent=old
  el.append(ghost)
  const out=play(ghost,[{opacity:1},{opacity:0,filter:icon?'blur(4px)':'blur(6px)',
   transform:icon?'rotate(-10deg) scale(.7)':'translateY(-4px)'}],icon?110:140)
  const enter=play(el.firstElementChild!,[{opacity:0,filter:icon?'blur(4px)':'blur(6px)',
   transform:icon?'scale(.7)':'translateY(4px)'},{opacity:1,transform:'none',filter:'blur(0)'}],
   icon?180:200,icon?pop:'ease-out',icon?0:140)
  out?.finished.then(()=>ghost.remove(),()=>ghost.remove())
  return ()=>{out?.cancel();enter?.cancel();ghost.remove()}
 },[value,icon])
 return <span ref={node} className={icon?'swap iconSwap':'swap'} aria-hidden={icon||undefined}>
  <span>{value}</span>
 </span>
}

const successSpring=spring(320,20,.42)
export function LoadingText({children}:{children:string}){
 return <span className="shimmerText">{children}<span aria-hidden="true"><span>{children}</span></span></span>
}

export function Success(){
 return <svg style={{animationTimingFunction:successSpring}} className="successMark" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
  <circle cx="12" cy="12" r="11" fill="currentColor"/>
  <path d="M6 12l4 4 8-8" fill="none" stroke="var(--surface)" strokeWidth="2.5" pathLength="1"/>
 </svg>
}

export function Check(){
 return <span className="checkMotion">
  <input name="consent" type="checkbox" required/>
  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10l4 4 8-9" fill="none" stroke="white" strokeWidth="2.5" pathLength="1"/></svg>
 </span>
}

export function Reveal({children}:{children:ReactNode}){
 const ref=useRef<HTMLSpanElement>(null)
 useLayoutEffect(()=>{
  const lines=new Set<number>()
  for(const mask of ref.current!.querySelectorAll<HTMLElement>('.lineMask')){
   lines.add(mask.offsetTop)
   const word=mask.firstElementChild as HTMLElement
   word.style.animationDelay=(lines.size-1)*90+'ms'
  }
 },[])
 const parts=Children.toArray(children).flatMap<ReactNode>(child=>typeof child==='string'?child.split(/(\s+)/):[child])
 return <span ref={ref}>{parts.map((part,i)=>typeof part==='string'&&!part.trim()?part:
  <span className="lineMask" key={i}><span>{part}</span></span>)}</span>
}
