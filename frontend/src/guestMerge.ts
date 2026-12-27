export type Snapshot={
 saved:number[], fares:Record<number,string>,
 plan:{area:string,category:string,budget:string}, ids:number[]
}
export type Choices=Record<string,'device'|'account'>

export function mergeGuest(device:Snapshot,account:Snapshot,choices:Choices){
 const conflicts:string[]=[]
 const fares={...account.fares}
 for(const [id,cost] of Object.entries(device.fares)){
  if(cost==='')continue
  if(fares[+id]!==undefined&&fares[+id]!==cost){
   if(!choices[id])conflicts.push(id)
   if(choices[id]!=='device')continue
  }
  fares[+id]=cost
 }
 const hasPlan=(s:Snapshot)=>s.ids.length>0||Object.values(s.plan).some(Boolean)
 const differs=device.plan.area!==account.plan.area||device.plan.category!==account.plan.category||
  device.plan.budget!==account.plan.budget||device.ids.join()!==account.ids.join()
 if(hasPlan(account)&&hasPlan(device)&&differs&&!choices.plan)conflicts.push('plan')
 const source=hasPlan(device)&&(!hasPlan(account)||choices.plan==='device')?device:account
 return {conflicts,snapshot:{saved:[...new Set([...account.saved,...device.saved])],fares,plan:source.plan,ids:source.ids}}
}
