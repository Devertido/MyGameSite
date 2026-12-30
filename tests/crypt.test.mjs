import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const math=Object.create(Math)
const C=vm.runInNewContext(readFileSync(new URL('../dungeon.js',import.meta.url),'utf8')+'; Crypt',{Math:math})
const base=Array(6).fill(10)
const make=(job=0,race=0)=>C.start(race,job,1,base)
const hero=s=>C.sheet(s,1,base)
const next=(s,level=1,id=0)=>{
 s.phase='won'
 C.advance(s,C.sheet(s,level,base),id)
}
test('A lone enemy, then two. Scaling starts only after room 2',()=>{
 for(const level of [1,6,12,50]){
  const s=make()
  assert.equal(s.foes.length,1)
  next(s,level)
  assert.equal(s.foes.length,2)
  next(s,level)
  assert.equal(s.foes.length,level===1?2:level===6?3:4)
  for(let i=3;i<=40;i++){
   assert.equal(s.foes[0].type===3,i%5===0)
   assert(s.foes.length<=7)
   for(const f of s.foes){
    assert(!C.blocked(s,f))
    assert(C.approach(s,s,f,1))
   }
   assert(C.read(JSON.stringify(s)))
   next(s,level)
  }
 }
})
test('All builds can act immediately. Critical hits clear the first room and loot carries over',()=>{
 math.random=()=>.999
 for(let race=0;race<4;race++)for(let job=0;job<4;job++){
  const s=make(job,race)
  const h=hero(s)
  assert(C.approach(s,s,s.foes[0],h.range).length<=h.steps)
  C.action(s,h,'special')
  assert.equal(s.phase,'won')
  assert.equal(s.kills,1)
  assert(C.read(JSON.stringify(s)))
  C.advance(s,h,0)
  assert.equal(s.room,2)
  assert.equal(hero(s).power,h.power+1)
  C.advance(s,h,0)
  assert.equal(s.room,2)
 }
})
test('Pillars block shots, steps are limited and walking does not consume a turn',()=>{
 const s=make()
 assert.equal(C.canHit(s,{x:1,y:2},{x:5,y:2},6),false)
 assert(C.action(s,hero(s),'walk',{x:3,y:2}).error)
 C.action(s,hero(s),'walk',{x:5,y:4})
 assert.equal(s.used,3)
 assert.equal(s.turn,1)
 assert(C.action(s,hero(s),'walk',{x:4,y:4}).error)
 assert.equal(s.used,3)
})
test('Natural one misses, a potion is free, cooldown is two more turns',()=>{
 math.random=()=>0
 const s=make(),h=hero(s)
 s.hurt=5
 C.action(s,h,'potion')
 assert.equal(s.hurt,0)
 assert.equal(s.turn,1)
 C.action(s,h,'special')
 assert.equal(s.foes[0].hp,6)
 assert.equal(s.cool,2)
 assert(C.action(s,h,'special').error)
 for(let i=0;i<2;i++)C.action(s,h,'guard')
 assert.equal(s.cool,0)
})
test('Guardian telegraphs its area, guard stops it and defeat survives reload',()=>{
 const s=make()
 for(let i=0;i<4;i++)next(s)
 s.foes=[s.foes[0]]
 s.foes[0].x=4
 s.turn=3
 assert(C.danger(s))
 C.action(s,hero(s),'guard')
 assert.equal(s.hurt,0)
 s.hurt=hero(s).max-1;s.turn=6
 math.random=()=>0
 C.action(s,hero(s),'hit')
 assert.equal(C.read(JSON.stringify(s)).phase,'lost')
})
test('Progress improves the sheet without changing the board or persisting habit data',()=>{
 const s=make()
 const snap=JSON.stringify(s)
 const a=hero(s),b=C.sheet(s,10,Array(6).fill(14))
 for(const k of ['hit','max','power','armor','rest','healing'])assert(b[k]>a[k])
 assert.equal(JSON.stringify(s),snap)
 assert.equal(C.read('bad'),null)
 assert.equal(C.read(JSON.stringify({...s,job:88})),null)
})
