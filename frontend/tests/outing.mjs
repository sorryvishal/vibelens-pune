import assert from 'node:assert/strict'
import {visibleReports,amount,initialPlan,planURL,hours,scheduledNow,bucket,summary} from '../src/outing.ts'
const plan={area:'FC Road',category:'cafe',budget:'300'}
assert.deepEqual(initialPlan(planURL(plan,[6,4]).slice(1)),{plan,ids:[6,4]})
assert.deepEqual(initialPlan('?compare=-1,1,1,x,5,7&budget=NaN').ids,[1,5])
assert.equal(initialPlan('?budget=NaN').plan.budget,'')
for(const raw of ['1.2','-2','3e4','2147483648'])assert.equal(amount(raw),false)
const stamp=t=>Date.parse('2026-12-21T'+t+':00+05:30')
const v={hours_checked_at:new Date(stamp('00:00')).toISOString(),weekly_hours:Array.from({length:7},()=>[['08:00','12:00'],['16:00','23:00']])}
assert.equal(hours({},stamp('10:00')),'Hours unknown')
assert.match(hours(v,stamp('08:00')),/^Open/)
assert.match(hours(v,stamp('12:00')),/^Closed/)
assert.match(hours(v,stamp('16:00')),/^Open/)
assert.equal(hours(v,stamp('23:00')),'Closed')
v.weekly_hours[0]=[['22:00','02:00']]
assert.equal(hours(v,stamp('01:00')),'Open until 2:00 am')
assert.equal(bucket(stamp('17:00')),'Weekday evening')
const report={seating:'Empty',reported_at:new Date(stamp('17:10')).toISOString()}
assert.equal(summary([report],stamp('16:30')),'No report yet')
assert.match(summary([report],stamp('17:50')),/40 min ago/)
assert.match(summary([report],stamp('17:50')),/Conversation unknown/)
const newer={...report,reported_at:new Date(stamp('17:48')).toISOString()}
assert.match(summary([{...report,conversation:'Easy'},newer],stamp('17:50')),/Reported 2–40 min ago · Empty · Easy/)
assert.match(summary([{...report,conversation:'Easy'},{...newer,conversation:'Difficult'}],stamp('17:50')),/Conversation unknown/)
assert.match(summary([{...report,conversation:'Easy'},newer],stamp('19:10')),/Conversation unknown/)
assert.deepEqual(visibleReports([report],stamp('17:10')+30*86400000),[])
assert.deepEqual(visibleReports([report],stamp('17:10')+30*86400000-1),[report])
assert.deepEqual(visibleReports([report,{...report,reported_at:'invalid'}],stamp('17:09')),[])
assert.match(summary([report,{...report,seating:'Packed'}],stamp('17:50')),/unknown/)
assert.match(summary([report],stamp('20:00')),/Past reports/)
console.log('Plan links, validation, opening boundaries, split shifts, overnight and conflicting reports passed')

const old={...v,hours_checked_at:'2020-01-01'}
assert.equal(hours(old,stamp('10:00')),'Scheduled until 12:00 pm')
assert.equal(scheduledNow(old,stamp('10:00')),true)
for(const checked of [undefined,'bad','2080-01-01']){
 assert.equal(hours({...v,hours_checked_at:checked},stamp('10:00')),'Hours unknown')
}
const repeated=[0,1,2].map(i=>({...report,reported_at:new Date(stamp('17:10')-i*60000).toISOString()}))
assert.match(summary(repeated,stamp('17:50')+7*86400000),/3 across 1 day/)
assert.equal(summary([report],stamp('17:05')),'No report yet')
console.log('Schedule freshness, future reports and single-day evidence passed')

import {readFileSync} from 'node:fs'
import {listings,checked,refreshListing,matchesPublishedHours} from '../src/venues.ts'
const sql=readFileSync(new URL('../../backend/seeds/pune.sql',import.meta.url),'utf8')
assert.equal(listings.length,12)
for(const l of listings){
 const weekly=l.hours.map(pair=>[pair])
 assert.equal(weekly.length,7)
 assert(sql.includes("('"+l.source+"','"+JSON.stringify(weekly)+"'::jsonb"),l.name)
 assert.equal(l.items.length,2)
 assert(l.items.every(([item,cost])=>item&&cost>0))
 assert([l.menu,l.hoursSource].every(u=>new URL(u).protocol==='https:'))
}
const schedule=name=>({weekly_hours:listings.find(l=>l.name===name).hours.map(pair=>[pair]),hours_checked_at:checked})
const at=t=>Date.parse('2026-12-'+t+':00+05:30')
assert.equal(hours(schedule('Theobroma'),at('27T08:59')),'Outside regular hours')
assert.equal(hours(schedule('Theobroma'),at('27T09:00')),'Scheduled until 11:00 pm')
assert.equal(hours(schedule('Third Wave Coffee'),at('27T02:59')),'Scheduled until 3:00 am')
assert.equal(scheduledNow(schedule('Third Wave Coffee'),at('27T03:00')),false)
assert.equal(scheduledNow(schedule('TRYST Café & Diner'),at('27T22:45')),true)
assert.equal(scheduledNow(schedule('TRYST Café & Diner'),at('28T22:45')),false)
const previous={...listings.at(-1),weekly_hours:Array(7).fill([['10:30','22:30']]),hours_checked_at:'2026-12-21T15:30:00+05:30',last_checked_at:'2026-12-20T15:40:09+05:30',avg_spend_inr:500}
assert.equal(refreshListing(previous).avg_spend_inr,800)
assert.equal(refreshListing(previous).weekly_hours[0][0][1],'23:00')
const manual={...previous,avg_spend_inr:700,weekly_hours:[]}
assert.deepEqual(refreshListing(manual),manual)
console.log('All 12 menu and schedule records, overnight and weekend hours, safe refresh passed')

const fc=listings.find(l=>l.name==='Wadeshwar')
const wadeshwar={...schedule(fc.name),name:fc.name,source:fc.source}
assert.equal(new URL(fc.hoursSource).hostname,'wadeshwar.com')
assert.equal(fc.hoursReviewed,'2026-12-30')
assert.equal(fc.menuReviewed,undefined)
assert.equal(scheduledNow(wadeshwar,at('30T06:59')),false)
assert.equal(hours(wadeshwar,at('30T07:00')),'Scheduled until 11:00 pm')
assert(scheduledNow(wadeshwar,at('30T07:30')))
assert.equal(scheduledNow(wadeshwar,at('30T23:00')),false)
assert(matchesPublishedHours(wadeshwar,fc))
for(const edit of [{name:'Another branch'},{hours_checked_at:'2026-12-29'},{weekly_hours:Array(7).fill([['08:00','23:00']])}]){
 const changed={...wadeshwar,...edit}
 assert.equal(matchesPublishedHours(changed,fc),false)
 assert.deepEqual(refreshListing(changed),changed)
}
console.log('Operator schedule boundaries and manual schedule attribution passed')
