import assert from 'node:assert/strict'
import {locate,pins,km} from '../src/nearby.ts'
import {readFileSync} from 'node:fs'
const seed=readFileSync(new URL('../../backend/seeds/pune.sql',import.meta.url),'utf8')
const names=Array.from(seed.matchAll(/\('([^']+)', '(?:cafe|food)'/g),m=>m[1])
assert.equal(names.length,12)
for(const name of names){
 const result=locate(pins[name],30)
 assert.equal(result.inRange,true)
 assert.equal(result.distances[name],0)
 assert.ok(Object.values(result.distances).every(Number.isFinite))
}
assert.equal(locate(pins['Cafe Goodluck'],30).city,'Pune')
assert.equal(locate([19.076,72.8777],50).inRange,false)
assert.equal(locate([0,0],50).city,'')
assert.ok(km([0,0],[0,1])>111 && km([0,0],[0,1])<112)
console.log('All 12 pins, distance, Pune, out-of-range and unknown city passed')
