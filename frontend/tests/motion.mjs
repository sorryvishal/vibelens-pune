import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spring,pose,path} from '../src/motion/spring.ts'
import {popupPosition} from '../src/popup.ts'

test('floating menus prefer top center, flip and keep their pivot on the button',()=>{
 const bounds={left:0,top:0,right:900,bottom:680}
 const size={width:180,height:190}
 const middle=popupPosition({left:350,top:300,right:450,bottom:344},size,bounds,'menu')
 assert.equal(middle.side,'top')
 assert.equal(middle.left,310)
 assert.equal(middle.top+size.height,290)
 assert.equal(middle.originX,90)
 assert.equal(middle.originY,size.height)
 const edge=popupPosition({left:820,right:880,top:18,bottom:62},size,bounds,'menu')
 assert.equal(edge.side,'bottom')
 assert.equal(edge.top,72)
 assert.equal(edge.left+size.width,892)
 assert.equal(edge.left+edge.originX,850)
 assert.equal(edge.originY,0)
})

test('a constrained menu scrolls on the roomier side within the visible screen',()=>{
 const bounds={left:30,top:100,right:350,bottom:400}
 const pos=popupPosition({left:36,right:114,top:192,bottom:236},{width:188,height:500},bounds,'menu')
 assert.equal(pos.side,'bottom')
 assert.equal(pos.left,38)
 assert.equal(pos.top+pos.maxHeight,392)
 assert.equal(pos.left+pos.originX,75)
})

test('a card stays on the same side as its content loads, with a tall mobile fallback',()=>{
 const anchor={left:200,right:400,top:760,bottom:812}
 const bounds={left:0,top:0,right:1280,bottom:900}
 for(const height of [145,1400]){
  const pos=popupPosition(anchor,{width:490,height},bounds,'card')
  assert.equal(pos.side,'top')
  assert.equal(pos.left,55)
  assert.equal(pos.top+Math.min(pos.maxHeight,height),750)
 }
 const mobile=popupPosition(anchor,{width:358,height:1100},{...bounds,right:390,bottom:844},'card')
 assert.equal(mobile.side,'center')
 assert.equal(mobile.left,16)
 assert.equal(mobile.top,16)
 assert.equal(mobile.maxHeight,812)
})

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
