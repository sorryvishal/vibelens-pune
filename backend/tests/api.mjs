import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

// Only this randomly named disposable database receives fixtures or fault injection.
const db = 'vibelens_test_' + randomUUID().replaceAll('-', '')
function sql(statement, admin = false) {
  return execFileSync('psql.exe', [
    '-X', '-w', '-h', '127.0.0.1', '-p', '5432', '-Atq', '-v', 'ON_ERROR_STOP=1',
    '-U', 'vl_admin', '-d', admin ? 'postgres' : db
  ], {input: statement, encoding: 'utf8'}).trim()
}

let server, origin, checks = 0
async function start(mode='capture') {
  server = spawn(process.argv[2], [], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    env: {...process.env, VIBELENS_HOSTED:'0', VL_MAIL_MODE:mode, VIBELENS_DB: db, VIBELENS_PORT: '0'}
  })
  const lines = createInterface({input: server.stdout})
  const timer = setTimeout(() => server.kill(), 15000)
  try {
    for await (const line of lines) {
      const match = line.match(/^VibeLens ready at (http:\/\/127\.0\.0\.1:\d+)$/)
      if (match) { origin = match[1]; return }
    }
    throw Error('Test server failed to start')
  } finally { clearTimeout(timer) }
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return
  const exited = once(server, 'exit')
  server.kill()
  await exited
}
async function request(path, expected = 200, body) {
  const options = body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
  }
  const response = await fetch(origin + '/api/' + path, {...options, headers:{...options.headers,Authorization:'Bearer '+process.env.VIBELENS_PROXY_TOKEN}, signal: AbortSignal.timeout(8000)})
  const text = await response.text()
  assert.equal(response.status, expected, path + ' ' + text)
  checks++
  assert.match(response.headers.get('content-type'), /^application\/json/)
  const data = JSON.parse(text)
  if (expected >= 400) assert.ok(data.error)
  return data
}

sql('CREATE DATABASE ' + db + ' OWNER vibelens', true)
try {
  await start()
  assert.equal(sql('SELECT count(*) FROM _sqlx_migrations WHERE success'), '7')
  for(const [headers,status] of [[{},401],[{Authorization:'Bearer wrong'},401],
    [{Authorization:'Bearer '+process.env.VIBELENS_PROXY_TOKEN,Origin:'null'},403]]){
    const blocked=await fetch(origin+'/api/venues',{headers})
    assert.equal(blocked.status,status)
    assert.equal(blocked.headers.get('cache-control'),'no-store')
    checks++
  }
  assert.deepEqual(await request('health'), {status:'ok'})
  assert.deepEqual(await request('venues'), [])
  const stress=process.argv.includes('--stress')
  if(process.argv.includes('--auth')){
    const {suite}=await import('./auth.mjs')
    await suite(origin,sql,request)
    await stop()
    await start('disabled')
    const caps=await request('account/me',200,{})
    assert.equal(caps.mail,false)
    assert.equal(caps.google,false)
    for(const action of ['register','resend','forgot']){
      const result=await request('account/'+action,503,{email:'disabled@example.org'})
      assert.match(result.error,/unavailable/)
    }
    assert.equal(sql('SELECT count(*) FROM users'),'0')
    assert.deepEqual(await request('venues'),[])
    console.log('Disabled mail rejects requests without creating users. Guest reads still work.')
  } else if (stress || process.argv.includes('--web')) {
    const {readFileSync} = await import('node:fs')
    sql(readFileSync('seeds/pune.sql','utf8'))
    sql(readFileSync('seeds/pune.sql','utf8'))
    assert.equal((await request('venues')).length,15)
    const {VIBELENS_DB_PASSWORD, PGPASSFILE, ...env} = process.env
    execFileSync(process.execPath,[stress?'../deploy/stress.mjs':'tests/browser.mjs'], {
      cwd:'../frontend',env:{...env,VL_TEST_API:origin},stdio:'inherit',timeout:175000
    })
    assert.equal(sql('SELECT count(*) FROM observations'),stress?'0':'1')
    console.log(stress?'Isolated load test passed':'Website and database integration passed')
  } else {
  sql(`INSERT INTO venues(name, area, category, avg_spend_inr, source, last_checked_at)
       VALUES ('Boundary','Deccan','cafe',300,'fixture',now()),
              ('Unknown','Deccan','cafe',NULL,'fixture',now()),
              ('Over','Deccan','cafe',301,'fixture',now()),
              ('Other','Deccan','food',250,'fixture',now()),
              ('Elsewhere','Kothrud','cafe',0,'fixture',now())`)
  const found = await request('venues?area=Deccan&category=cafe&max_budget=300')
  assert.deepEqual(found.map(v => v.avg_spend_inr), [300, null])
  assert.deepEqual((await request('venues?max_budget=0')).map(v => v.id), [5,2])
  assert.deepEqual((await request('venues/1')).observations, [])
  const check='venues/1/checkins'
  await request(check,422,{seating:'Empty',consent:false})
  await request(check,422,{seating:'Empty',consent:true,nickname:'Unnecessary'})
  assert.deepEqual(await request(check),[])
  sql("INSERT INTO public_checkins(venue_id,seating,reported_at) VALUES (1,'Empty',now()-interval '30 days'),(1,'Empty',now()+interval '1 day')")
  assert.deepEqual(await request(check),[])
  await request(check,200,{seating:'Packed',conversation:'Lively',consent:true})
  const visible=await request(check)
  assert.equal(visible.length,1)
  assert.equal(visible[0].seating,'Packed')
  assert.deepEqual(Object.keys(visible[0]).sort(),['conversation','outdoor_quieter','reported_at','seating','spend'])
  const {code}=await request('rooms',200,{title:'Friends'})
  const group='rooms/'+code
  const member={key:'a'.repeat(32),nickname:'One',budget:350,area:'',category:'cafe',vibe:''}
  await request(group+'/members',200,member)
  await request(group+'/members',200,{...member,vote:1})
  for(const invalid of [{vote:2},{vote:4},{vote:1,budget:299},{vote:1,area:'Kothrud'}]){
    await request(group+'/members',422,{...member,...invalid})
  }
  await request(group+'/members',422,{...member,key:'b'.repeat(32),budget:500,category:'',vote:4})
  const room=await request(group)
  assert.equal(room.members.length,1)
  assert.equal(room.members[0].vote,1)
  assert.ok(!JSON.stringify(room).includes(member.key))
  sql("UPDATE plan_rooms SET expires_at=now()-interval '1 hour'")
  await request(group,404)
  await request(group+'/members',404,member)
  for (const q of ['max_budget=-1','category=bad','area=','fare=20','day=Sat']) {
    await request('venues?' + q, 400)
  }
  await request('venues/999',404)
  await request('venues/invalid',400)
  const post = 'venues/1/observations'
  for(const body of [{},{note:'   '},{actual_spend_inr:null,note:null}])await request(post,422,body)
  const visit = {crowd_level:5}
  await request('venues/999/observations',404,visit)
  for (const invalid of [
    {crowd_level:0}, {crowd_level:6}, {note:'क'.repeat(281)}, {actual_spend_inr:-1},
    {observed_at:'2026-01-01T21:00:00+05:30'}, {observed_at:'tomorrow'}, {observed_at:'2999-01-01T00:00:00Z'},
    {noise_level:'quiet'}, {wifi_usable:true}, {fare:0}, {created_at:'2026-01-01'}
  ]) await request(post,422,{...visit,...invalid})
  assert.equal(sql('SELECT count(*) FROM observations'), '0')
  const before=Date.now()
  const saved = await request(post,201,{...visit,note:'क'.repeat(280)})
  assert.equal(saved.crowd_level,5)
  assert.equal(saved.note.length,280)
  assert.equal(saved.actual_spend_inr,null)
  assert.equal(saved.observed_at,saved.created_at)
  assert.ok(Date.parse(saved.observed_at)>=before-1000 && Date.parse(saved.observed_at)<=Date.now()+1000)
  const unrated=await request(post,201,{actual_spend_inr:0})
  assert.equal(unrated.crowd_level,null)
  await stop()
  await start()
  const detail = await request('venues/1')
  assert.equal(detail.source,'fixture')
  assert.ok(detail.last_checked_at)
  assert.deepEqual(detail.observations.map(o=>o.actual_spend_inr),[0,null])
  assert.deepEqual((await request('venues/2')).observations,[])
  for (let n=0; n<21; n++) {
    await request(post,201,{...visit,note:String(n)})
  }
  const recent = (await request('venues/1')).observations
  assert.equal(recent.length,20)
  assert.equal(recent[0].note,'20')
  assert.equal(sql('SELECT count(*) FROM _sqlx_migrations'), '7')
  sql('ALTER DATABASE ' + db + ' ALLOW_CONNECTIONS false',true)
  sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='" + db + "'",true)
  assert.deepEqual(await request('health',503),{error:'Database unavailable'})
  sql('ALTER DATABASE ' + db + ' ALLOW_CONNECTIONS true',true)
  assert.deepEqual(await request('health'),{status:'ok'})
  console.log(checks+' HTTP checks passed, including restart, outage and recovery')
  }
} finally {
  await stop()
  sql('DROP DATABASE ' + db + ' WITH (FORCE)', true)
}
