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
let expiry:ReturnType<typeof setTimeout>|undefined
export function forgetReturn(){
 clearTimeout(expiry)
 try{sessionStorage.removeItem(resumeKey)}catch{/* Storage can be disabled. */}
}
export function rememberView(saved:boolean,query:string,plan:string){
 try{
  const hash=location.hash==='#explore'?'#explore':'#home'
  const path=location.pathname
  if(!/^\/(plan\/[a-f0-9]{32})?$/.test(path))return
  sessionStorage.setItem(resumeKey,JSON.stringify({saved,query,plan,path,hash,until:Date.now()+1800000}))
  clearTimeout(expiry)
  expiry=setTimeout(forgetReturn,1800000)
 }catch{/* The requesting tab can still complete login in place. */}
}
export function readLink(){
 const match=location.hash.match(/^#(verify|reset)=(.*)$/)
 if(!match)return null
 history.replaceState(null,'',location.pathname+location.search)
 const action=match[1]
 let proof=/^[a-f0-9]{64}$/.test(match[2])?match[2]:''
 return {
  action,
  tokenFor:(operation:string)=>operation===action?proof:undefined,
  discard:()=>{proof=''}
 }
}
export type EmailLink=ReturnType<typeof readLink>
export let emailLink=readLink()
function restoreView(){
 try{
  const v=JSON.parse(sessionStorage.getItem(resumeKey)||'null')
  if(!v)return
  const remaining=v.until-Date.now()
  if(!Number.isFinite(remaining)||remaining<=0||remaining>1800000)return forgetReturn()
  if(!emailLink){expiry=setTimeout(forgetReturn,remaining);return}
  forgetReturn()
  if(typeof v.query!=='string'||typeof v.plan!=='string'||typeof v.path!=='string'||
     !/^\/(plan\/[a-f0-9]{32})?$/.test(v.path)||!/^\/(\?[^#]*)?$/.test(v.plan))return
  const hash=v.hash==='#explore'?'#explore':'#home'
  history.replaceState(null,'',v.path==='/'?v.plan+hash:v.path)
  return {saved:v.saved===true,query:v.query,search:v.plan.slice(1)}
 }catch{forgetReturn()}
}
export let resumeView=restoreView()
// Initial state has been transferred to App. Do not keep a second module-level copy.
export function releaseStartupData(){
 emailLink=null
 resumeView=undefined
}
