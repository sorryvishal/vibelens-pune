import type {Snapshot} from './guestMerge'
export type Profile={signedIn:boolean,mail:boolean,email:string,session:number,revision:number,
 sessions:{id:number,expires:string}[],snapshot:Snapshot|null}
export function googleAvailable(){return false} // No OAuth client or verified linking flow yet.
export async function account<T=Profile>(action:string,body:object={}):Promise<T>{
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),15000)
 try{
  const res=await fetch('/api/account/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',
   signal:controller.signal,headers:{'Content-Type':'application/json','X-VL-Action':'account'},body:JSON.stringify(body)})
  const data=await res.json()
  if(!res.ok)throw new AccountError(data.error||'Account request failed.')
  return data
 }catch(e){
  if(e instanceof AccountError)throw e
  throw new Error('Cannot confirm the result. Check your connection and reload your account.')
 }finally{clearTimeout(timer)}
}
class AccountError extends Error {}
const resumeKey='vl:account-return'
export function rememberView(saved:boolean,query:string,plan:string){
 try{
  sessionStorage.setItem(resumeKey,JSON.stringify({saved,query,plan,path:location.pathname,hash:location.hash,until:Date.now()+1800000}))
 }catch{/* The requesting tab can still complete login in place. */}
}
export function readLink(){
 const match=location.hash.match(/^#(verify|reset)=(.*)$/)
 if(match)history.replaceState(null,'',location.pathname+location.search)
 return match
}
export const emailLink=readLink()
function restoreView(){
 if(!emailLink)return
 try{
  const v=JSON.parse(sessionStorage.getItem(resumeKey)||'null')
  sessionStorage.removeItem(resumeKey)
  if(!v||!(v.until>Date.now())||typeof v.query!=='string'||typeof v.plan!=='string'||
     !/^\/(plan\/[a-f0-9]{32})?$/.test(v.path)||!/^\/(\?[^#]*)?$/.test(v.plan))return
  const hash=v.hash==='#explore'?'#explore':'#home'
  history.replaceState(null,'',v.path==='/'?v.plan+hash:v.path)
  return {saved:v.saved===true,query:v.query,search:v.plan.slice(1)}
 }catch{return}
}
export const resumeView=restoreView()
