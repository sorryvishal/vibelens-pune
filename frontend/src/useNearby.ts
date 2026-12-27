import {useEffect,useRef,useState} from 'react'
import type {Nearby} from './nearby'

export function useNearby(){
 const [near,setNear]=useState<Nearby>()
 const [status,setStatus]=useState('Choose an area or find places nearby.')
 const request=useRef(0)
 function cancel(){request.current++}
 function stop(message:string){
  cancel()
  setNear(undefined)
  setStatus(message)
 }
 function detect(){
  if(!navigator.geolocation)return stop('Location unavailable. Choose an area instead.')
  const id=++request.current
  setNear(undefined)
  setStatus('Checking location…')
  navigator.geolocation.getCurrentPosition(async({coords})=>{
   if(request.current!==id)return
   if(!Number.isFinite(coords.accuracy)||coords.accuracy<0||coords.accuracy>5000)return stop('Location too broad. Choose an area instead.')
   // Load the bundled city index only for an authorized, usable reading.
   const lookup=await import('./nearby').catch(()=>null)
   if(request.current!==id)return
   if(!lookup)return stop('City data unavailable. Choose an area or try again.')
   const result=lookup.locate([coords.latitude,coords.longitude],coords.accuracy)
   setNear(result)
   setStatus((result.city?'Near '+result.city:'City unknown')+
    (result.inRange?' · Straight-line distances, approximate':' · Outside our Pune coverage'))
  },error=>{
   if(request.current===id)stop(error.code===1?'Location blocked. Choose an area instead.':'Location unavailable. Choose an area instead.')
  },{timeout:12000,maximumAge:60000,enableHighAccuracy:false})
 }
 useEffect(()=>{
  return cancel
 },[])
 function choose(enabled:boolean){

  if(enabled)detect()
  else stop('Location off. Choose an area instead.')
 }
 return {near,status,detect:()=>choose(true),disable:()=>choose(false)}
}
