// Unit mass, underdamped step response, sampled once into CSS linear().
export function spring(stiffness:number,damping:number,seconds:number){
 const decay=damping/2
 const frequency=Math.sqrt(stiffness-decay**2)
 const samples=Array.from({length:41},(_,i)=>{
  if(i===40)return 1
  const t=i*seconds/40
  return +(1-Math.exp(-decay*t)*(Math.cos(frequency*t)+decay*Math.sin(frequency*t)/frequency)).toFixed(4)
 })
 return 'linear('+samples.join(',')+')'
}
export function pose(x:number,y:number){
 const clamp=(n:number)=>Math.min(1,Math.max(0,n))
 return {pitch:8-16*clamp(y),yaw:24*clamp(x)-12,x:clamp(x)*100,y:clamp(y)*100}
}
export function path(i:number,confetti:boolean){
 const angle=confetti ? -Math.PI*(.15+.7*i/23) : i*2*Math.PI/9
 const speed=confetti?80+i*31%61:17+i*7%13
 return Array.from({length:15},(_,step)=>{
  const t=step/14
  const x=speed*Math.cos(angle)*t
  const y=speed*Math.sin(angle)*t*(confetti?2.5*(1-t):1)
  return {transform:'translate('+x+'px,'+y+'px) rotate('+((i%2?1:-1)*t*360)+'deg) scale('+(1-t*.45)+')',opacity:Math.min(1,4*(1-t))}
 })
}
