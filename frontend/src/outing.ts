import type {Venue} from './api'

export const max=2147483647
export const amount=(value:string)=>/^\d*$/.test(value)&&Number(value)<=max
export function initialPlan(search:string){
 const q=new URLSearchParams(search)
 const budget=q.get('budget')||''
 const ids=[...new Set((q.get('compare')||'').split(',').map(Number).filter(x=>Number.isSafeInteger(x)&&x>0))].slice(0,2)
 return {ids,plan:{area:q.get('area')||'',category:q.get('category')||'',budget:amount(budget)?budget:''}}
}
export function planURL(plan:Record<string,string>,ids:number[]){
 const q=new URLSearchParams()
 for(const key of ['area','category','budget'])if(plan[key])q.set(key,plan[key])
 if(ids.length)q.set('compare',ids.join(','))
 return '/'+(q.size?'?'+q:'')
}
function ist(now:number){return new Date(now+330*60000)}
export function today(now=Date.now()){return ist(now).toISOString().slice(0,10).replaceAll('-','')}
function minutes(raw:string){const [h,m]=raw.split(':').map(Number);return h*60+m}
function label(time:string){
 const [h,m]=time.split(':')
 return (Number(h)%12||12)+':'+m+(Number(h)>=12?' pm':' am')
}
export function hours(v:Venue,now=Date.now()){
 const week=v.weekly_hours
 if(!week||week.length!==7)return 'Hours unknown'
 const clock=ist(now),day=clock.getUTCDay(),time=clock.getUTCHours()*60+clock.getUTCMinutes()
 for(const [start,end] of week[(day+6)%7]){
  if(minutes(end)<minutes(start)&&time<minutes(end))return 'Open until '+label(end)
 }
 const shifts=week[day]
 for(const [start,end] of shifts){
  if(minutes(start)===minutes(end))return 'Hours unknown'
  if(time>=minutes(start)&&(time<minutes(end)||minutes(end)<minutes(start)))return 'Open until '+label(end)
 }
 const next=shifts.map(([s])=>s).filter(s=>minutes(s)>time).sort()[0]
 return next?'Closed · Opens '+label(next):'Closed'
}
export type Report={reported_at:string,seating:string,conversation:string|null,outdoor_quieter:boolean|null,spend:number|null}
export function bucket(ms:number){
 const d=ist(ms),h=d.getUTCHours()
 return ([0,6].includes(d.getUTCDay())?'Weekend':'Weekday')+' '+(h<6?'night':h<12?'morning':h<17?'afternoon':'evening')
}
export function summary(reports:Report[],now=Date.now()){
 const same=reports.filter(r=>bucket(Date.parse(r.reported_at))===bucket(now))
 const recent=same.filter(r=>now-Date.parse(r.reported_at)<7200000)
 const rows=recent.length?recent:same
 if(!rows.length)return 'No report yet'
 const values=(key:'seating'|'conversation')=>new Set(rows.map(r=>r[key]).filter(Boolean))
 const levels=values('seating'),voices=values('conversation')
 const age=Math.max(0,Math.floor((now-Date.parse(rows[0].reported_at))/60000))
 const when=recent.length?'Reported '+age+' min ago':rows.length>=3?'Typical ('+rows.length+' reports)':'Past reports ('+rows.length+')'
 return when+' · '+(levels.size===1?[...levels][0]:'Seating unknown')+(voices.size?' · '+(voices.size===1?[...voices][0]:'Conversation unknown'):'')
}
