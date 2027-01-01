import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const code=['talents','levels','heroes','yard','duel','class-combat','path-combat','settlement','hex-field'].map(name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')).join('\n')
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

test('combat menus are stable, unique and enforce costs across every path and tier',()=>{
 let checked=0
 for(const [job,cls] of R.classes.entries())for(const [sub,path] of cls.paths.entries()){
  for(const n of new Set([1,...T.gates[job],20])){
   const h=at(job,n,sub),label=path+' · '+n
   const start=()=>{
    const d=Y.duel(h,R.sheet(h),board,n%4,v=>v===20?12:2,true)
    d.hp=Math.max(1,d.hp-3)
    d.pos=d.enemy.edges[0]
    return d
   }
   const d=start(),items=d.abilities()
   const keys=new Set()
   for(const a of items){
    assert(!keys.has(a.id),label+' duplicate '+a.id)
    keys.add(a.id)
    assert(a.label&&a.desc&&!/undefined|NaN/.test(a.label+a.desc+a.reason),label+' '+a.id+' '+a.desc+' '+a.reason)
    assert(['action','bonus','free','attack'].includes(a.cost),label+' '+a.id)
    const duel=start(),prior=duel.resources()
    duel.tactic(a.id)
    if(!a.available){
     assert.equal(duel.resources(),prior,label+' '+a.id)
     assert(!duel.bonus&&!duel.used)
    }else{
     if(a.cost==='bonus')assert(duel.bonus,label+' '+a.id)
     if(a.cost==='action')assert(duel.used,label+' '+a.id)
     if(a.resource&&a.remaining!==Infinity)assert.notEqual(duel.resources(),prior,label+' '+a.id)
     if(!duel.result)duel.end()
     assert(Number.isFinite(duel.enemyHP+duel.hp+duel.ac+duel.left),label+' '+a.id)
     checked++
    }
   }
   for(const r of [...d.notes,...d.reactions])assert(r.label,label+' unnamed feature')
   assert.equal(new Set(d.reactions.map(a=>a.id)).size,d.reactions.length,label+' duplicate reaction')
  }
 }
 assert(checked>1000)
})
test('paladin oath order and channel charges match the saved subclass id',()=>{
 assert.equal(T.at(8,3,7),'Аура ненависти')
 assert.equal(T.at(8,8,7),'Аура стража')
 const d=fight(at(8,3,2))
 d.tactic('vow')
 assert(!d.bonus)
 d.pos=d.enemy.edges[0]
 d.tactic('vow')
 assert(d.bonus&&d.status().some(t=>t.startsWith('Обет вражды')))
 assert(!d.abilities().find(x=>x.id==='vow').available)
})
test('paladin smite consumes the selected slot only on a melee hit',()=>{
 let nat=12
 const d=fight(at(8,5,1),n=>n===20?nat:1)
 d.pos=d.enemy.edges[0]
 const before=d.slots[1]
 d.tactic('smite1')
 nat=1;d.shoot('melee')
 assert.equal(d.slots[1],before)
 nat=20;d.shoot('melee')
 assert.equal(d.slots[1],before-1)
})
test('monk flurry and stun use ki once, prevent enemy turn and require melee',()=>{
 let nat=12
 const sequence=[15,1,19,1]
 const d=fight(at(7,6),n=>n===20?sequence.shift()??nat:1)
 d.pos=d.enemy.edges[0]
 d.tactic('stun')
 d.shoot('melee')
 assert(d.status().join().includes('Ошеломление'))
 d.shoot('melee');d.tactic('flurry')
 assert(d.bonus&&d.resources().includes('Ци · 4'))
 const hp=d.hp;d.end()
 assert.equal(hp,d.hp)
})
test('counterspell consumes a reaction and a slot and can be turned off',()=>{
 const h=at(2,5,2)
 for(const enabled of [true,false]){
  const d=Y.duel(h,R.sheet(h),board,2,n=>n===20?10:1)
  if(!enabled)d.tactic('reaction:counter')
  const before=d.slots[2]
  d.end()
  assert.equal(d.slots[2],before-Number(enabled))
  assert(!d.reaction)
 }
})
test('forced critical, replacement die and concentration save',()=>{
 const w={die:6,damage:0,bonus:3,fixed:12,autoCrit:true,advantage:true}
 assert.equal(Y.attack(w,15,()=>3).damage,6)
 assert.equal(Y.attack(w,16,()=>3).damage,0)
 const d=fight(at(1,5),n=>n===20?12:2)
 d.tactic('mark')
 assert.equal(d.concentration,'Метка охотника')
 d.end()
 assert(d.log.some(x=>x.includes('Концентрация')))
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

test('every specialization survives six enemy profiles, a party, reactions and multiple rounds',()=>{
 for(const [job,cls] of R.classes.entries())for(const [sub,path] of cls.paths.entries()){
  for(let type=0;type<6;type++){
   const h=at(job,20,sub)
   let seed=31+job*97+sub*13+type
   const roll=n=>{seed=seed*16807%2147483647;return seed%n+1}
   const d=Y.duel(h,R.sheet(h),board,type,roll,type%2===0)
   d.pos=d.enemy.edges[0]
   for(let i=0;i<8&&!d.result;i++){
    const opts=d.abilities().filter(a=>a.available)
    if(opts.length)d.tactic(opts[roll(opts.length)-1].id)
    if(d.turn.teleport)d.jump(d.pos.edges.find(e=>!e.wall&&e!==d.enemy))
    if(!d.result&&i%3===0)d.shoot(d.feet()>5?'ranged':'melee')
    d.end()
    const label=path+' '+type+' r'+d.round
    assert(d.slots.every(n=>n>=0),label)
    assert(d.hp>=0&&d.hp<=d.max&&d.enemyHP>=0&&d.enemyHP<=d.enemyMax,label)
    assert(!/NaN|undefined/.test([d.log,d.status(),d.resources()].join()),label)
    assert(!d.abilities().some(a=>typeof a.reason!=='string'),label)
   }
  }
 }
})
test('a spell cast with pact magic always consumes a slot of the pact circle',()=>{
 const d=fight(at(11,9,1))
 assert.equal(d.abilities().find(a=>a.id==='fireball').spell,5)
 d.tactic('fireball')
 assert.equal(d.slots[0],1)
 assert.equal(d.slots.length,1)
 assert(d.used)
})
test('regaining a reaction and tracking one concentration spell across turns',()=>{
 const d=fight(at(8,7,1))
 d.tactic('faith')
 assert(d.bonus)
 assert.equal(d.concentration,'Щит веры')
 assert(!d.abilities().find(a=>a.id==='bless').available)
 d.end()
 d.tactic('bless')
 assert.equal(d.concentration,'Благословение')
 assert(!d.status().join().includes('Щит веры'))
})
test('a failed concentration save removes restrained condition before the next attack',()=>{
 const h=at(6,5,0)
 const q=[19,2,1,19,19,1,1]
 const d=Y.duel(h,R.sheet(h),board,1,n=>n===20?q.shift()??1:3)
 d.tactic('entangle')
 assert(d.status().join().includes('Опутан'))
 d.end()
 assert.equal(d.concentration,'')
 assert(!d.status().join().includes('Опутан'))
})
test('necromancer spells trigger Evasion but not twice on a successful save',()=>{
 const h=at(9,8,0)
 const d=Y.duel(h,R.sheet(h),board,2,n=>n===20?18:2)
 d.end()
 const hp=d.hp
 d.end()
 assert.equal(d.hp,hp)
 assert(d.log.some(x=>x.includes('Увёртливость')))
})
test('creature-specific powers validate the enemy before spending a channel',()=>{
 const h=at(3,8,3)
 for(const type of [0,4]){
  const d=Y.duel(h,R.sheet(h),board,type,n=>1)
  const before=d.resources()
  d.tactic('p2')
  if(type===4){
   assert(d.status().join().includes('Очарование'))
   assert.notEqual(d.resources(),before)
  }else assert.equal(d.resources(),before)
 }
})
test('druid shape has independent hit points and permits healing in moon form',()=>{
 const d=fight(at(6,6,1))
 d.tactic('shape2')
 assert.equal(d.form,34)
 d.end()
 assert(d.form<34&&d.hp===d.max)
 const hp=d.form
 d.tactic('p2')
 assert(d.form>hp&&d.form<=34)
 d.end()
 d.tactic('revert')
 assert.equal(d.form,0)
 assert.equal(d.formMax,0)
})
test('shadow step requires dim light and a legal unoccupied hex',()=>{
 const h=at(7,8,1)
 const d=Y.duel(h,R.sheet(h),board,3,n=>n===20?10:1)
 const start=d.pos
 d.tactic('p6')
 assert.equal(d.turn.teleport,60)
 assert(!d.jump(d.enemy))
 assert.equal(d.pos,start)
 assert(d.jump(d.enemy.edges[0]))
 assert(!d.jump(start))
 assert.equal(d.left,d.speed)
 assert(!d.reacted)
})
test('ranged attacks consume one projectile on a miss, including the last shot of a volley',()=>{
 const ranger=at(1,5)
 const stock={count:1,spend(){this.count--;return true}}
 const d=Y.duel(ranger,R.sheet(ranger),board,0,()=>1,false,null,0,null,stock)
 assert.equal(d.ammo,1)
 d.shoot('melee')
 assert.equal(d.ammo,1)
 d.shoot('ranged')
 assert.equal(d.enemyHP,d.enemyMax)
 assert.equal(d.ammo,0)
 assert.equal(d.extra,1)
 assert(!d.canShoot('ranged'))
 d.shoot('ranged')
 assert.equal(d.extra,1)
 d.pos=d.enemy.edges[0]
 assert(d.canShoot('melee'))
 d.shoot('melee')
 assert.equal(d.extra,0)
 assert.equal(d.ammo,0)
 const blocked=Y.duel(ranger,R.sheet(ranger),board,0,()=>1,false,null,0,null,{count:1,spend(){throw Error()}})
 blocked.shoot('ranged')
 assert(!blocked.used)
 assert.equal(blocked.enemyHP,blocked.enemyMax)
 assert.match(blocked.last,/отменён/)
})
test('loadouts distinguish bows, thrown weapons, psychic blades and magic',()=>{
 assert.equal(fight(at(0,1)).ammo,10)
 assert.equal(fight(at(0,3,4)).equipment('ranged').ammo.name,'Стрелы')
 assert.equal(fight(at(9,1)).ammo,20)
 for(const hero of [at(9,3,8),at(2,1),at(6,1),at(11,11),at(12,1)]){
  const d=fight(hero)
  assert(!d.equipment('ranged').ammo)
  assert(d.canShoot('ranged'))
  d.shoot('ranged')
  assert.equal(d.ammo,0)
  assert(d.used)
 }
})
test('cantrips respect range, use no slots and change enemy movement and reactions',()=>{
 const hero=at(2,1),d=Y.duel(hero,R.sheet(hero),board,0,n=>n===20?12:1)
 const slots=d.slots.join()
 d.tactic('shock')
 assert(!d.used)
 d.tactic('iceRay')
 assert(d.used)
 assert.equal(d.slots.join(),slots)
 d.end()
 assert.equal(d.feet(),10)
 d.pos=d.enemy.edges[0]
 d.tactic('shock')
 assert(!d.risk())
 assert.equal(d.slots.join(),slots)
 const mage=fight(at(2,5))
 assert.equal(mage.abilities().find(a=>a.id==='iceRay').spell,0)
 mage.tactic('rays-3')
 assert.equal(mage.slots[2],1)
 assert(mage.used)
})
test('common manoeuvres respect the bonus action, range and once-per-fight limits',()=>{
 const d=fight(at(0,5))
 d.tactic('meleeFeint')
 assert(!d.bonus)
 d.tactic('study')
 assert(d.status().some(x=>x.includes('Слабый спасбросок')))
 d.tactic('brace')
 assert(!d.status().some(x=>x.includes('Защитная стойка')))
 d.end()
 d.tactic('brace')
 assert(d.status().some(x=>x.includes('Защитная стойка')))
 d.end()
 d.pos=d.enemy.edges[0]
 d.tactic('brace')
 assert(!d.bonus)
 d.tactic('meleeFeint')
 assert(d.equipment('melee').advantage)
 d.shoot('melee')
 assert(!d.equipment('melee').advantage)
})
