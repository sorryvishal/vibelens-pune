import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {gateway} from './gateway.mjs'

const {PILOT_PASSWORD,DATABASE_URL,RENDER_EXTERNAL_HOSTNAME,PORT}=process.env
if(!DATABASE_URL || !RENDER_EXTERNAL_HOSTNAME || !PORT) throw Error('Missing host configuration')
const token=randomBytes(32).toString('hex')
const handle=gateway(RENDER_EXTERNAL_HOSTNAME,PILOT_PASSWORD,token)
const child=spawn('./vibelens-api',[],{
 env:{DATABASE_URL,VIBELENS_HOSTED:'1',VIBELENS_PROXY_TOKEN:token},
 stdio:['ignore','inherit','inherit']
})
child.once('error',()=>{console.error('API launch failed');process.exit(1)})
child.once('exit',()=>{console.error('API stopped. Check database settings and migrations.');process.exit(1)})
process.once('SIGTERM',()=>child.kill())
createServer(handle).listen(Number(PORT),'0.0.0.0')
