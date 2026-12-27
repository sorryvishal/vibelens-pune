import {useId,useRef,useState,type ComponentProps} from 'react'
import {play} from './effects'

// Keep native validity and focus navigation. Only the first invalid field gets feedback.
export function FeedbackForm({children,...props}:ComponentProps<'form'>){
 const id=useId()
 const [message,setMessage]=useState('')
 const active=useRef<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement|null>(null)
 function clear(){
  const field=active.current
  if(!field)return
  field.removeAttribute('aria-invalid')
  const ids=field.getAttribute('aria-describedby')?.split(' ').filter(x=>x!==id).join(' ')
  if(ids)field.setAttribute('aria-describedby',ids)
  else field.removeAttribute('aria-describedby')
  active.current=null
  setMessage('')
 }
 return <form {...props} onInvalidCapture={e=>{
  const field=e.target
  if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement))return
  if(field!==e.currentTarget.querySelector(':invalid'))return
  clear()
  active.current=field
  field.setAttribute('aria-invalid','true')
  field.setAttribute('aria-describedby',[field.getAttribute('aria-describedby'),id].filter(Boolean).join(' '))
  setMessage(field.validationMessage)
  play(field,[0,-6,5,-3,2,0].map(x=>({transform:'translateX('+x+'px)'})),320,'linear')
 }} onInputCapture={e=>{if(e.target===active.current)clear()}}
 onKeyDownCapture={e=>{if(e.key==='Escape'&&e.target===active.current)clear()}}
 onReset={clear}>
  {children}
  {message&&<span className="motionError" role="alert" id={id}>{message}</span>}
 </form>
}
