import {useState} from 'react'
import {validatedPlans,type VisitPlan} from './discovery'

const key='vibelens:visits:v1'
export function usePlans(){
 const [plans,setPlans]=useState(()=>{
  try{return validatedPlans(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return []}
 })
 const [temporary,warn]=useState(false)
 function change(next:VisitPlan[]){
  setPlans(next)
  try{
   if(next.length)localStorage.setItem(key,JSON.stringify(next))
   else localStorage.removeItem(key)
   warn(false)
  }catch{warn(true)}
 }
 return {plans,temporary,change}
}
