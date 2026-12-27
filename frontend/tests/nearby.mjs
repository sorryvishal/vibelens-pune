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

import {proximity} from '../src/distance.ts'
const cinemas=[...seed.split('WITH cinemas')[1].matchAll(/^\('([^']+)'/gm)].map(m=>m[1])
assert.equal(cinemas.length,3)
const sample=locate(pins['Cafe Goodluck'],30)
for(const name of cinemas){
 assert.equal(locate(pins[name],30).distances[name],0)
 assert.equal(proximity(sample.distances[name],30+(sample.pinError[name]||0),2),name==='City Pride R Deccan'?'inside':'outside')
 assert.equal(proximity(sample.distances[name],30,5),'inside')
}
assert.equal(proximity(sample.distances['Unmapped cinema'],30,10),'unknown')
assert(sample.pinError['City Pride R Deccan']>50)
for(const d of Object.values(sample.distances))assert.equal(proximity(d,4500,2),'coarse')
assert.equal(proximity(1.99,30,2),'boundary')
assert.equal(proximity(2.01,30,2),'boundary')
assert.equal(proximity(1.97,30,2),'inside')
assert.equal(proximity(2.04,30,2),'outside')
assert.equal(proximity(undefined,undefined,0),'inside')
console.log('Three cinema pins, missing pins, uncertainty and radius boundaries passed')
