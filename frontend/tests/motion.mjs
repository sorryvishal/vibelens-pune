import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spring,pose,path} from '../src/motion/spring.ts'

test('pointer angles clamp even outside a transformed card',()=>{
 assert.deepEqual(pose(.5,.5),{pitch:0,yaw:0,x:50,y:50})
 assert.deepEqual(pose(-1,-1),{pitch:8,yaw:-12,x:0,y:0})
 assert.deepEqual(pose(2,2),{pitch:-8,yaw:12,x:100,y:100})
})
test('interactive springs overshoot mildly and settle exactly',()=>{
 for(const p of [[180,20,.55],[400,28,.25],[320,20,.42],[400,18,.46]]){
  const values=spring(...p).slice(7,-1).split(',').map(Number)
  assert.equal(values[0],0)
  assert.equal(values.at(-1),1)
  assert(Math.max(...values)>1 && Math.max(...values)<1.25)
 }
})
test('each particle fades and publication confetti falls back to button height',()=>{
 for(const publish of [true,false]){
  const count=publish?24:9
  const paths=Array.from({length:count},(_,i)=>path(i,publish))
  assert.equal(new Set(paths.map(p=>p[7].transform)).size,count)
  for(const frames of paths){
   assert.equal(frames[0].opacity,1)
   assert.equal(frames.at(-1).opacity,0)
   assert(!frames.some(f=>/NaN|Infinity/.test(f.transform)))
   if(publish){
    assert.match(frames[7].transform,/,\s*-/)
    assert.match(frames.at(-1).transform,/,0px\)/)
   }
  }
 }
})
