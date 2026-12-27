import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mergeGuest} from '../src/guestMerge.ts'
const device={saved:[1,2],fares:{1:'0',2:'',3:'50'},plan:{area:'Deccan',category:'',budget:'300'},ids:[2,1]}
const account={saved:[1,3],fares:{1:'10',2:'90'},plan:{area:'',category:'food',budget:'100'},ids:[]}
test('merge requires choices for fare and plan collisions without mutating originals',()=>{
 const before=structuredClone({device,account})
 assert.deepEqual(mergeGuest(device,account,{}).conflicts,['1','plan'])
 const {snapshot,conflicts}=mergeGuest(device,account,{1:'device',plan:'account'})
 assert.deepEqual(conflicts,[])
 assert.deepEqual(snapshot,{saved:[1,3,2],fares:{1:'0',2:'90',3:'50'},plan:account.plan,ids:[]})
 assert.deepEqual({device,account},before)
})
test('empty plan and missing fare cannot erase guest work',()=>{
 assert.deepEqual(mergeGuest(device,{saved:[],fares:{},plan:{area:'',category:'',budget:''},ids:[]},{}).snapshot,{...device,fares:{1:'0',3:'50'}})
 assert.deepEqual(mergeGuest(device,device,{}).conflicts,[])
})
