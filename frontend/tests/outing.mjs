import assert from 'node:assert/strict'
import {amount,initialPlan,planURL,hours,bucket,summary} from '../src/outing.ts'
const plan={area:'FC Road',category:'cafe',budget:'300'}
assert.deepEqual(initialPlan(planURL(plan,[6,4]).slice(1)),{plan,ids:[6,4]})
assert.deepEqual(initialPlan('?compare=-1,1,1,x,5,7&budget=NaN').ids,[1,5])
assert.equal(initialPlan('?budget=NaN').plan.budget,'')
for(const raw of ['1.2','-2','3e4','2147483648'])assert.equal(amount(raw),false)
const stamp=t=>Date.parse('2026-12-21T'+t+':00+05:30')
const v={weekly_hours:Array.from({length:7},()=>[['08:00','12:00'],['16:00','23:00']])}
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
assert.match(summary([report,{...report,seating:'Packed'}],stamp('17:50')),/unknown/)
assert.match(summary([report],stamp('20:00')),/Past reports/)
console.log('Plan links, validation, opening boundaries, split shifts, overnight and conflicting reports passed')
