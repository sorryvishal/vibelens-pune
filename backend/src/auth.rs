mod mail;
use argon2::{Argon2,PasswordHash,PasswordHasher,PasswordVerifier,password_hash::SaltString};
use axum::{Extension,Json,extract::{Path,State},http::{HeaderMap,StatusCode as S},response::{Response,IntoResponse}};
use cookie::{Cookie,SameSite,time::Duration};
use rand::{rngs::OsRng,RngCore};
use serde::Deserialize;
use serde_json::{Value,json};
use sha2::{Digest,Sha256};
use sqlx::PgPool;
use std::collections::BTreeMap;

#[derive(Clone)]
pub struct Config {pub enabled:bool,mail:mail::Mail,dummy:String}
impl Config {
 pub fn new(enabled:bool,isolated:bool)->Self{
 Self{enabled,mail:mail::Mail::configure(isolated),dummy:hash(&random()).expect("Password hashing unavailable")}
 }
}
struct Failure(S,&'static str);
impl IntoResponse for Failure{
 fn into_response(self)->Response{(self.0,Json(json!({"error":self.1}))).into_response()}
}
impl From<sqlx::Error> for Failure{fn from(_:sqlx::Error)->Self{Failure(S::SERVICE_UNAVAILABLE,"Account service unavailable.")}}
type Result<T>=std::result::Result<T,Failure>;
const BAD:Failure=Failure(S::BAD_REQUEST,"Check the information and try again.");
const LINK:Failure=Failure(S::BAD_REQUEST,"This link expired, was used or is invalid. Request a new link.");
const ACCESS:Failure=Failure(S::UNAUTHORIZED,"Please sign in again.");
const BUSY:Failure=Failure(S::SERVICE_UNAVAILABLE,"Email unavailable. Try later or continue as a guest.");
fn random()->String{let mut b=[0;32];OsRng.fill_bytes(&mut b);b.iter().map(|v|format!("{v:02x}")).collect()}
fn digest(v:&str)->Vec<u8>{Sha256::digest(v).to_vec()}
fn hash(password:&str)->Option<String>{Argon2::default().hash_password(password.as_bytes(),&SaltString::generate(&mut OsRng)).ok().map(|p|p.to_string())}
async fn password(value:String,existing:Option<String>)->Result<String>{
 static SLOTS:tokio::sync::Semaphore=tokio::sync::Semaphore::const_new(3);
 let slot=SLOTS.try_acquire().map_err(|_|Failure(S::TOO_MANY_REQUESTS,"Please try again shortly."))?;
 if value.len()>512{return Err(BAD)}
 tokio::task::spawn_blocking(move||{
 let _slot=slot;
 if let Some(old)=existing {
 let ok=PasswordHash::new(&old).is_ok_and(|p|Argon2::default().verify_password(value.as_bytes(),&p).is_ok());
 if !ok{return Err(Failure(S::UNAUTHORIZED,"Incorrect email or password."))}
 return Ok(old)
 }
 if value.chars().count()<12||value.trim().is_empty(){return Err(Failure(S::BAD_REQUEST,"Use at least 12 characters."))}
 hash(&value).ok_or(BAD)
 }).await.map_err(|_|BAD)?
}
async fn limit(pool:&PgPool,key:String,max:i32)->Result<()>{
 let hits:i32=sqlx::query_scalar("INSERT INTO auth_rate_limits AS r VALUES($1,1,now()+interval '10 minutes')
 ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN r.expires_at<=now() THEN 1 ELSE r.hits+1 END,
 expires_at=CASE WHEN r.expires_at<=now() THEN excluded.expires_at ELSE r.expires_at END RETURNING hits")
 .bind(digest(&key)).fetch_one(pool).await?;
 if hits>max{return Err(Failure(S::TOO_MANY_REQUESTS,"Too many attempts. Try again in 10 minutes."))}
 Ok(())
}
fn reply(data:Value,session:Option<String>)->Response{
 let mut r=Json(data).into_response();
 if let Some(key)=session{
 let ttl=if key.is_empty(){0}else{7};
 let c=Cookie::build(("__Host-vl",key)).path("/").http_only(true).secure(true).same_site(SameSite::Lax).max_age(Duration::days(ttl)).build();
 r.headers_mut().insert("set-cookie",c.to_string().parse().unwrap());
 }
 r
}
#[derive(Deserialize,Default)]
#[serde(default,deny_unknown_fields)]
pub struct Input{
 email:String,password:String,current:String,token:String,revision:i64,session:i64,snapshot:Option<Snapshot>
}
#[derive(Deserialize,serde::Serialize)]
#[serde(deny_unknown_fields)]
struct Snapshot{saved:Vec<i64>,fares:BTreeMap<String,String>,plan:Plan,ids:Vec<i64>}
#[derive(Deserialize,serde::Serialize)]
#[serde(deny_unknown_fields)]
struct Plan{area:String,category:String,budget:String}
fn valid_number(v:&str)->bool{v.bytes().all(|x|x.is_ascii_digit())&&v.parse::<i32>().is_ok()}
impl Snapshot{
 fn valid(&self)->bool{
 self.saved.len()<=100 && self.ids.len()<=2 && self.fares.len()<=100 &&
 self.ids.iter().chain(&self.saved).all(|i|*i>0&&*i<=9007199254740991) &&
 self.fares.iter().all(|(k,v)|valid_number(k)&&!k.starts_with('0')&&valid_number(v)) &&
 self.plan.area.chars().count()<=80 && matches!(self.plan.category.as_str(),""|"cafe"|"food"|"movie"|"hangout") &&
 (self.plan.budget.is_empty()||valid_number(&self.plan.budget))
 }
}
pub async fn handle(State(pool):State<PgPool>,Extension(cfg):Extension<Config>,Path(action):Path<String>,h:HeaderMap,Json(b):Json<Input>)->Response{
 dispatch(pool,cfg,action,h,b).await.unwrap_or_else(IntoResponse::into_response)
}
async fn dispatch(pool:PgPool,cfg:Config,action:String,h:HeaderMap,b:Input)->Result<Response>{
 let a=action.as_str();
 let email=b.email.trim().to_lowercase();
 let client=h.get("x-vl-client").and_then(|v|v.to_str().ok()).unwrap_or("local");
 if !cfg.enabled{return Err(Failure(S::SERVICE_UNAVAILABLE,"Accounts are not enabled on this database. Continue as a guest."))}
 if a=="capture"{
 // Only reachable directly by the isolated test runner with service authentication.
 return Ok(reply(json!({"message":cfg.mail.take(&email).ok_or(BAD)?}),None))
 }
 limit(&pool,format!("client:{client}"),90).await?;
 if matches!(a,"register"|"resend"|"forgot"|"login"){
 if email.len()>254||email.parse::<lettre::Address>().is_err(){return Err(BAD)}
 let group=if a=="resend"{"register"}else{a};
 limit(&pool,format!("{group}:{email}"),if a=="login"{8}else{4}).await?;
 }
 if matches!(a,"register"|"resend"|"forgot"){
 if !cfg.mail.ready(){return Err(BUSY)}
 let reset=a=="forgot";
 let kind=if reset{"reset"}else{"verify"};
 let token=random();
 let mut tx=pool.begin().await?;
 if a=="register"{
 sqlx::query("INSERT INTO users(email,password_hash) VALUES ($1,'') ON CONFLICT DO NOTHING").bind(&email).execute(&mut *tx).await?;
 }
 let id:Option<i64>=sqlx::query_scalar("SELECT id FROM users WHERE email=$1 AND verified=$2 FOR UPDATE").bind(&email).bind(reset).fetch_optional(&mut *tx).await?;
 if let Some(uid)=id{
 sqlx::query("INSERT INTO account_tokens VALUES($1,$2,$3,now()+interval '30 minutes') ON CONFLICT(user_id,purpose) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at")
 .bind(digest(&token)).bind(uid).bind(kind).execute(&mut *tx).await?;
 }
 tx.commit().await?;
 if id.is_some(){cfg.mail.send(email,format!("Open this link within 30 minutes to {kind} your VibeLens account. Ignore it if you did not request this.\n{}/#{kind}={token}",cfg.mail.origin))}
 return Ok(reply(json!({"message":"If the address is eligible, check your inbox for a link. It expires in 30 minutes."}),None))
 }
 if matches!(a,"verify"|"reset"){
 if a=="reset"&&!cfg.mail.ready(){return Err(BUSY)}
 if b.token.len()!=64{return Err(LINK)}
 let key=digest(&b.token);
 let uid:i64=sqlx::query_scalar("SELECT user_id FROM account_tokens WHERE digest=$1 AND purpose=$2 AND expires_at>now()").bind(&key).bind(a).fetch_optional(&pool).await?.ok_or(LINK)?;
 let new=password(b.password,None).await?;
 let mut tx=pool.begin().await?;
 let address:String=sqlx::query_scalar("SELECT email FROM users WHERE id=$1 FOR UPDATE").bind(uid).fetch_optional(&mut *tx).await?.ok_or(LINK)?;
 if sqlx::query("DELETE FROM account_tokens WHERE digest=$1 AND user_id=$2 AND expires_at>clock_timestamp()").bind(key).bind(uid).execute(&mut *tx).await?.rows_affected()!=1{return Err(LINK)}
 sqlx::query("UPDATE users SET password_hash=$1,verified=true WHERE id=$2").bind(new).bind(uid).execute(&mut *tx).await?;
 sqlx::query("DELETE FROM sessions WHERE user_id=$1").bind(uid).execute(&mut *tx).await?;
 tx.commit().await?;
 if a=="reset"{cfg.mail.send(address,"Your VibeLens password was reset. All sessions were signed out.".into())}
 return Ok(reply(json!({"ok":true}),None))
 }
 let session=digest(h.get("x-vl-session").and_then(|s|s.to_str().ok()).unwrap_or(""));
 if a=="login"{
 let old:Option<String>=sqlx::query_scalar("SELECT password_hash FROM users WHERE email=$1 AND verified").bind(&email).fetch_optional(&pool).await?;
 let hash=password(b.password,Some(old.unwrap_or(cfg.dummy))).await?;
 let mut tx=pool.begin().await?;
 let uid:i64=sqlx::query_scalar("SELECT id FROM users WHERE email=$1 AND password_hash=$2 AND verified FOR UPDATE").bind(email).bind(hash).fetch_optional(&mut *tx).await?.ok_or(ACCESS)?;
 let key=random();
 sqlx::query("DELETE FROM sessions WHERE digest=$1").bind(session).execute(&mut *tx).await?;
 sqlx::query("INSERT INTO sessions(user_id,digest) VALUES($1,$2)").bind(uid).bind(digest(&key)).execute(&mut *tx).await?;
 tx.commit().await?;
 return Ok(reply(json!({"ok":true}),Some(key)))
 }
 if a=="logout"{
 sqlx::query("DELETE FROM sessions WHERE digest=$1").bind(session).execute(&pool).await?;
 return Ok(reply(json!({"ok":true}),Some(String::new())))
 }
 let mut tx=pool.begin().await?;
 let Some((uid,email,old,sid))=sqlx::query_as::<_,(i64,String,String,i64)>("SELECT u.id,u.email,u.password_hash,s.id FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.digest=$1 AND s.expires_at>now() FOR UPDATE OF u,s")
 .bind(session).fetch_optional(&mut *tx).await? else{
 if a=="me"{return Ok(reply(json!({"signedIn":false,"mail":cfg.mail.ready(),"google":false}),None))}
 return Err(ACCESS)
 };
 if a=="export"&&b.session!=sid{return Err(ACCESS)}
 if a=="me"||a=="export"{
 let snapshot:Option<(Value,i64)>=sqlx::query_as("SELECT snapshot,revision FROM account_data WHERE user_id=$1").bind(uid).fetch_optional(&mut *tx).await?;
 let sessions:Value=sqlx::query_scalar("SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'expires',expires_at) ORDER BY id),'[]') FROM sessions WHERE user_id=$1 AND expires_at>now()").bind(uid).fetch_one(&mut *tx).await?;
 return Ok(reply(json!({"signedIn":true,"email":email,"session":sid,"sessions":sessions,"revision":snapshot.as_ref().map_or(0,|v|v.1),"snapshot":snapshot.map(|v|v.0)}),None))
 }
 if b.session!=sid{return Err(ACCESS)}
 match a{
 "sync"=>{
 let data=b.snapshot.filter(Snapshot::valid).ok_or(BAD)?;
 let current:Option<i64>=sqlx::query_scalar("SELECT revision FROM account_data WHERE user_id=$1").bind(uid).fetch_optional(&mut *tx).await?;
 if b.revision!=current.unwrap_or(0){return Err(Failure(S::CONFLICT,"Saved data changed. Reload the account and review again."))}
 sqlx::query("INSERT INTO account_data(user_id,snapshot) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET revision=account_data.revision+1,snapshot=excluded.snapshot").bind(uid).bind(json!(data)).execute(&mut *tx).await?;
 }
 "revoke"=>{sqlx::query("DELETE FROM sessions WHERE user_id=$1 AND id<>$2").bind(uid).bind(sid).execute(&mut *tx).await?;}
 "change"|"delete"=>{
 password(b.current,Some(old)).await?;
 if a=="delete"{sqlx::query("DELETE FROM users WHERE id=$1").bind(uid).execute(&mut *tx).await?;}
 else{
 let new=password(b.password,None).await?;
 sqlx::query("UPDATE users SET password_hash=$1 WHERE id=$2").bind(new).bind(uid).execute(&mut *tx).await?;
 sqlx::query("DELETE FROM sessions WHERE user_id=$1").bind(uid).execute(&mut *tx).await?;
 sqlx::query("DELETE FROM account_tokens WHERE user_id=$1").bind(uid).execute(&mut *tx).await?;
 }
 tx.commit().await?;
 return Ok(reply(json!({"ok":true}),Some(String::new())))
 }
 _=>return Err(BAD)
 }
 tx.commit().await?;
 Ok(reply(json!({"ok":true}),None))
}
