import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {gateway} from './gateway.mjs'

const {DATABASE_URL,RENDER_EXTERNAL_HOSTNAME,PORT}=process.env
if(!DATABASE_URL || !RENDER_EXTERNAL_HOSTNAME || !PORT) throw Error('Missing host configuration')
const token=randomBytes(32).toString('hex')
const handle=gateway(RENDER_EXTERNAL_HOSTNAME,token,undefined,console.error,{
 trustProxy:process.env.VIBELENS_TRUST_PROXY==='1',logLatency:console.log
})
const child=spawn('./vibelens-api',[],{
 env:{...Object.fromEntries(['VL_MAIL_MODE','VL_SITE_ORIGIN','VL_SMTP_HOST','VL_SMTP_USER','VL_SMTP_PASSWORD','VL_SMTP_FROM'].map(k=>[k,process.env[k]])),DATABASE_URL,VIBELENS_HOSTED:'1',VIBELENS_PROXY_TOKEN:token},
 stdio:['ignore','inherit','inherit']
})
child.once('error',()=>{console.error('API launch failed');process.exit(1)})
child.once('exit',()=>{console.error('API stopped. Check database settings and migrations.');process.exit(1)})
process.once('SIGTERM',()=>child.kill())
createServer(handle).listen(Number(PORT),'0.0.0.0')
