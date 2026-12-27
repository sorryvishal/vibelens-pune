use lettre::{Message,SmtpTransport,Transport,message::Mailbox,transport::smtp::authentication::Credentials};
use std::{env,sync::{Arc,Mutex},time::Duration};
use tokio::sync::mpsc;

trait MailTransport: Send+Sync {
 fn send(&self,to:String,body:String)->bool;
}
struct Smtp {client:SmtpTransport,from:Mailbox}
impl MailTransport for Smtp {
 fn send(&self,to:String,body:String)->bool {
 let Ok(address)=to.parse() else{return false};
 let Ok(msg)=Message::builder().from(self.from.clone()).to(address).subject("VibeLens account security").body(body) else{return false};
 self.client.send(&msg).is_ok()
 }
}
#[derive(Clone,Default)]
struct Capture(Arc<Mutex<Vec<(String,String)>>>);
impl MailTransport for Capture{
 fn send(&self,to:String,body:String)->bool{
 let mut items=self.0.lock().unwrap();
 if items.len()>=100{items.remove(0);}
 items.push((to,body));true
 }
}

#[derive(Clone,Default)]
pub(super) struct Mail{
 pub origin:String,
 capture:Option<Capture>,
 queue:Option<mpsc::Sender<(String,String)>>
}
impl Mail{
 pub fn configure(isolated:bool)->Self{
 let mode=env::var("VL_MAIL_MODE").unwrap_or_default();
 if isolated && mode=="capture" {
 return Self{capture:Some(Capture::default()),origin:"http://127.0.0.1:4193".into(),queue:None}
 }
 if mode!="smtp" || isolated{return Self::default()}
 Self::smtp().unwrap_or_else(||{eprintln!("Account email configuration unavailable");Self::default()})
 }
 fn smtp()->Option<Self>{
 let origin=env::var("VL_SITE_ORIGIN").ok()?;
 let host=origin.strip_prefix("https://")?;
 if host.is_empty()||!host.bytes().all(|x|x.is_ascii_alphanumeric()||b".-".contains(&x)){return None}
 let user=env::var("VL_SMTP_USER").ok()?;
 let password=env::var("VL_SMTP_PASSWORD").ok()?;
 let relay=env::var("VL_SMTP_HOST").ok()?;
 if user.trim().is_empty()||password.is_empty()||relay.trim().is_empty(){return None}
 let smtp=Smtp{client:SmtpTransport::relay(&relay).ok()?
 .credentials(Credentials::new(user,password))
 .timeout(Some(Duration::from_secs(10))).build(),from:env::var("VL_SMTP_FROM").ok()?.parse().ok()?};
 let (tx,mut rx)=mpsc::channel::<(String,String)>(64);
 std::thread::spawn(move||while let Some((to,body))=rx.blocking_recv(){
 if !smtp.send(to,body){eprintln!("Account mail delivery failed")}
 });
 Some(Self{origin,capture:None,queue:Some(tx)})
 }
 pub fn ready(&self)->bool{self.capture.is_some()||self.queue.as_ref().is_some_and(|q|!q.is_closed()&&q.capacity()>0)}
 pub fn send(&self,to:String,body:String){
 if let Some(c)=&self.capture{c.send(to,body);}
 else if !self.queue.as_ref().is_some_and(|q|q.try_send((to,body)).is_ok()){eprintln!("Account mail queue unavailable")}
 }
 pub fn take(&self,email:&str)->Option<String>{
 let mut items=self.capture.as_ref()?.0.lock().ok()?;
 let index=items.iter().rposition(|(to,_)|to==email)?;
 Some(items.remove(index).1)
 }
}
