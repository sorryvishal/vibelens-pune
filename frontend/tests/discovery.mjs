import {test} from 'node:test'
import assert from 'node:assert/strict'
import {matchesPlace,planGroup,puneDay,validatedPlans} from '../src/discovery.ts'

test('search combines locality, category and cuisine with accents and punctuation',()=>{
 const cafe={name:'TRYST Café & Diner',area:'FC Road',category:'cafe'}
 const search=q=>matchesPlace(cafe,'Café','Continental · Indo-Chinese',q)
 for(const q of ['cafes fc','CAFE','Chinese Diner','fc ROAD indo-chinese','  '])assert.ok(search(q))
 assert.equal(search('desserts deccan'),false)
 assert.equal(search('kothrud'),false)
 const movie={...cafe,category:'movie',name:'City Pride'}
 for(const q of ['movies','cinema','theater','theatres'])assert.ok(matchesPlace(movie,'Theatre','',q))
})
test('browser plans discard invalid records, duplicates and extra data',()=>{
 const p={id:5,date:'2028-02-29'}
 assert.deepEqual(validatedPlans(null),[])
 assert.deepEqual(validatedPlans([null,{},false,p,p,{...p,id:-1},{...p,date:'2027-02-29'},
  {...p,date:'2028-02-30'},{...p,date:'yesterday'},{...p,date:'',extra:'omit'}]),[p,{id:5,date:''}])
})
test('upcoming becomes past at Pune midnight regardless of the device time zone',()=>{
 const prev=puneDay(Date.parse('2026-12-31T18:29:59Z'))
 const next=puneDay(Date.parse('2026-12-31T18:30:00Z'))
 assert.equal(prev,'2026-12-31')
 assert.equal(next,'2027-01-01')
 assert.equal(planGroup(prev,prev),'Upcoming')
 assert.equal(planGroup(prev,next),'Past')
 assert.equal(planGroup('',next),'Drafts')
})
