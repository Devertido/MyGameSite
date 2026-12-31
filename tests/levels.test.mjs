import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const code=['talents','levels','heroes','yard','hex-field'].map(name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')).join('\n')
const {Levels:L,Talents:T,Realm:R,Yard:Y,HexField:F}=vm.runInNewContext(code+'\n;({Levels,Talents,Realm,Yard,HexField})')
const id='hero:12345678-1234-1234-1234-123456789012'
const other='hero:12345678-1234-1234-1234-123456789013'
const base=(job,sub=0)=>({...R.preset(job),method:'standard',sub})
const at=(job,n,sub=0,profile={})=>L.build(base(job,sub),id,L.xp[n-1],profile)
const board=Y.board(true)
for(const t of board.values())t.edges=[...board.values()].filter(v=>F.distance(t,v)===1)
function fight(h,die=n=>n===20?11:2){
 return Y.duel(h,R.sheet(h),board,true,die)
}
test('all 20 thresholds and proficiency tiers, including excess XP',()=>{
 for(const [i,x] of L.xp.entries()){
  assert.equal(L.levelOf(x),i+1)
  if(i)assert.equal(L.levelOf(x-1),i)
  assert.equal(L.prof(i+1),[2,3,4,5,6][Math.floor(i/4)])
 }
 assert.equal(L.levelOf(1000000),20)
 assert.equal(L.levelOf(354999),19)
 assert.equal(L.levelOf(355000),20)
})
test('hero victory records remain independent, deduplicated and reversible after a sync',()=>{
 const key=L.prefix(id,'win')+id.slice(5),key2=L.prefix(id,'win')+other.slice(5)
 const remote={[key]:{value:50}}
 const profile={...remote,...remote,[key2]:{value:50}}
 assert.equal(L.build(base(0),id,200,profile).level,2)
 assert.equal(L.build(base(0),other,200,profile).level,1)
 assert.equal(L.build(base(0),id,190,profile).level,1)
 assert.equal(L.build(base(0),id,190,profile).progress.wins,2)
 assert.equal(L.build(base(0),id,200,{...profile,[key]:{value:null}}).level,1)
 assert(!L.valid(key,355000))
 assert(!L.valid(key+'x',50))
 assert.deepEqual(Object.keys(L.remove(id,profile)),[key,key2])
})
test('boost schedules, cap, constitution retroactivity and fall below a threshold',()=>{
 const key=L.prefix(id,'asi')+4,profile={[key]:{value:[2,2]}}
 assert(L.valid(key,[0,5]))
 assert(!L.valid(key,[1,6]))
 assert(!L.valid(key,[1]))
 assert(!L.valid(key,[1.2,1]))
 assert.equal(L.increases(0).length,7)
 assert.equal(L.increases(9).length,6)
 assert.equal(L.increases(3).length,5)
 const h=at(0,4,0,profile)
 assert.equal(R.sheet(h).hp-R.sheet(at(0,4)).hp,4)
 assert.equal(R.sheet(at(0,3,0,profile)).hp,R.sheet(at(0,3)).hp)
 const boosts=Object.fromEntries(L.increases(4).map((n,i)=>[L.prefix(id,'asi')+n,{value:i<2?[0,0]:[2,2]}]))
 const barbarian=R.sheet(at(4,20,0,boosts))
 assert.equal(barbarian.values[0],24)
 assert.equal(barbarian.values[2],24)
 assert.equal(barbarian.hp,12+19*7+20*7)
 assert.equal(R.sheet(at(7,20)).speed,60)
})
test('118 paths with level-specific features, legal stats and actions on all 20 levels',()=>{
 let count=0
 for(const [job,cls] of R.classes.entries()){
  assert.equal(cls.paths.length,T.rows[job].length)
  assert.equal(cls.level,T.gates[job][0])
  for(const sub of cls.paths.keys()){
   assert.equal(T.rows[job][sub].length,T.gates[job].length)
   for(let n=1;n<=20;n++){
    const h=at(job,n,sub),stats=R.sheet(h),events=L.events(h,n)
    assert(!events.items.join().includes('undefined'))
    if(T.gates[job].includes(n))assert(events.path?.trim().length>0)
    if(n<cls.level)assert(!events.path)
    assert(stats.hp>0&&stats.ac>0&&stats.speed>0&&stats.saves.every(Number.isFinite))
    const d=fight(h)
    assert(d.enemyHP>0&&d.reward>0)
    for(const a of d.abilities())assert(!a.desc.includes('undefined'))
    d.shoot('ranged')
    d.end()
    assert(Number.isFinite(d.hp)&&Number.isFinite(d.enemyHP))
    count++
   }
  }
 }
 assert.equal(count,2360)
})
test('multiple attacks and action surge limited per turn',()=>{
 const d=fight(at(0,20))
 for(let i=0;i<4;i++){assert(d.canShoot('ranged'));d.shoot('ranged')}
 assert(!d.canShoot('ranged'))
 d.tactic('surge')
 assert(d.canShoot('ranged'))
 for(let i=0;i<4;i++)d.shoot('ranged')
 d.tactic('surge')
 assert(!d.canShoot('ranged'))
 d.end()
 assert(d.canShoot('ranged'))
 assert.equal(R.sheet(at(5,6,1)).attacks,2)
 assert.equal(R.sheet(at(5,6,0)).attacks,1)
 assert.equal(R.sheet(at(0,11)).attacks,3)
})
test('subclass gates, critical range, cantrips, beams, slots and extra healing',()=>{
 const champ=fight(at(0,3)),fighter=fight(at(0,2))
 assert.equal(champ.equipment('melee').critAt,19)
 assert.equal(fighter.equipment('melee').critAt,20)
 assert.equal(fight(at(0,15)).equipment('ranged').critAt,18)
 assert.equal(fight(at(2,17)).equipment('ranged').dice,4)
 assert.equal(fight(at(11,11)).equipment('ranged').beams,3)
 assert.equal(fight(at(2,4)).equipment('ranged').dice,1)
 assert.equal(R.sheet(at(8,20)).magic.circle,5)
 assert.equal(R.sheet(at(2,20)).magic.circle,9)
 assert.equal(R.sheet(at(0,20,2)).magic.circle,4)
 assert.equal(R.sheet(at(11,20)).magic.slots[0],4)
 assert.equal(R.sheet(at(12,1)).magic.circle,1)
 assert(fight(at(0,3,1)).abilities().some(a=>a.id==='maneuver'))
 assert(!fight(at(0,2,1)).abilities().some(a=>a.id==='maneuver'))
 champ.hp=1
 champ.tactic('wind')
 assert.equal(champ.hp,6)
})

test('all arena moves have a label, turn cost, trigger level, finite results and one use',()=>{
 const seen=new Set()
 for(const [job,cls] of R.classes.entries())for(const sub of cls.paths.keys()){
  const move=T.move(at(job,20,sub))
  if(!move)continue
  const h=at(job,move.n,sub)
  assert(move.label&&move.note&&!move.note.includes('undefined'),cls.name+' '+sub)
  assert(!T.move({...h,level:move.n-1}))
  const d=fight(h)
  d.hp=Math.max(1,d.max-5)
  if(move.type==='recover'){
   d.tactic('cure')
   d.end()
  }
  if(move.type==='extraTurn')d.shoot('ranged')
  if(move.type==='retry'){
   d.enemyAC=100;d.shoot('ranged')
  }
  if(['swing','distract','touch'].includes(move.type))d.pos=d.enemy.edges[0]
  const a=d.abilities().find(a=>a.id==='path')
  assert(a?.available,cls.name+' · '+sub+' '+move.label)
  d.tactic('path')
  assert(!d.abilities().some(a=>a.id==='path'))
  if(!d.result)d.shoot(d.feet()===5?'melee':'ranged')
  d.end()
  assert([d.hp,d.enemyHP,d.ac,d.speed,d.left].every(Number.isFinite))
  seen.add(job+':'+sub)
 }
 assert(seen.size>70)
})
test('tactics are finite and playable across levels and specializations',()=>{
 for(const [job,cls] of R.classes.entries())for(const sub of cls.paths.keys()){
  for(const n of [1,5,11,17,20]){
   const hero=at(job,n,sub)
   const d=fight(hero)
   d.hp=Math.ceil(d.hp/2)
   for(let i=0;i<6&&!d.result;i++){
    for(const a of d.abilities())if(a.available&&!d.result)d.tactic(a.id)
    if(!d.result)d.shoot('ranged')
    if(!d.result)d.end()
    assert([d.hp,d.enemyHP,d.ac,d.speed,d.left].every(Number.isFinite),cls.name+' '+sub+' '+n)
   }
  }
 }
})

test('habit promotion uses the individual XP baseline for each hero',()=>{
 const key=L.prefix(id,'win')+id.slice(5)
 const profile={[id]:{value:{name:'Один'}},[other]:{value:{name:'Два'}},[key]:{value:50}}
 assert.equal(L.promoted(profile,240,250)[0].join('/'),'Один/2')
 assert.equal(L.promoted(profile,290,300)[0].join('/'),'Два/2')
 assert.equal(L.promoted(profile,300,300).length,0)
 assert.equal(L.promoted(profile,250,240).length,0)
 assert.equal(L.promoted(profile,355000,355010).length,0)
})
