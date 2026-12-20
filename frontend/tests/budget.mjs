import assert from 'node:assert/strict'
import {estimate,rupees} from '../src/budget.ts'
for (const [spend, fare, total, status] of [
 [260,40,300,'fits'],[260,41,301,'over'],[260,null,null,'unknown'],[260,0,260,'fits'],
 [320,null,null,'over'],[null,10,null,'unknown'],[0,0,0,'fits']
]) assert.deepEqual(estimate(spend,fare,300),{total,status})
assert.equal(rupees(''),null)
assert.equal(rupees('0'),0)
for (const bad of ['-1','1.2','1e3','2147483648']) assert.throws(()=>rupees(bad))
console.log('Budget checks passed')
