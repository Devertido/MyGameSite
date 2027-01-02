import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const code=['talents','levels','heroes','yard','duel','class-combat','path-combat','settlement','combat-effects','hex-field'].map(name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')).join('\n')
const {Levels:L,Talents:T,Realm:R,Yard:Y,HexField:F,CombatFX:FX}=vm.runInNewContext(code+'\n;({Levels,Talents,Realm,Yard,HexField,CombatFX})')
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
test('151 paths with level-specific features, legal stats and actions on all 20 levels',()=>{
 let count=0
 for(const [job,cls] of R.classes.entries()){
  assert.equal(cls.paths.length,T.rows[job].length)
  assert.equal(cls.level,T.gates[job][0])
  for(const sub of cls.paths.keys()){
   const gates=T.levels(job,sub)
   assert.equal(T.rows[job][sub].length,gates.length)
   for(let n=1;n<=20;n++){
    const h=at(job,n,sub),stats=R.sheet(h),events=L.events(h,n)
    assert(!events.items.join().includes('undefined'))
    if(gates.includes(n))assert(events.path?.trim().length>0)
    if(n<gates[0])assert(!events.path)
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
 assert.equal(count,3020)
})
test('catalog keeps old ids and an explicit unlock schedule for all additions',()=>{
 const oldCounts=[10,8,13,14,9,8,7,10,9,9,8,9,4]
 const fresh=R.search('',true)
 assert.equal(fresh.length,33)
 assert.equal(new Set(fresh.map(a=>T.extra[a.job][a.sub].id)).size,33)
 assert.equal(R.search('  пСИОн  ТелеПат ')[0].sub,3)
 assert.equal(R.search('артИФИсЕР Картограф')[0].job,12)
 assert.equal(R.search('чемпион',true).length,0)
 assert.equal(R.search('Знаменосец')[0].sub,3)
 assert.equal(R.search('КЛЯТВА месть')[0].sub,2)
 for(const a of R.catalog){
  assert.equal(a.added,a.sub>=(oldCounts[a.job]??0))
  assert.equal(a.name,R.classes[a.job].paths[a.sub])
  if(!a.added)continue
  const {job,sub,level}=a
  if(level>1)assert(!L.events(at(job,level-1,sub),level-1).path,a.name)
  assert(L.events(at(job,level,sub),level).path,a.name)
  const d=fight(at(job,level,sub))
  const labels=[...d.notes,...d.reactions,...d.abilities()].map(a=>a.label)
  assert(labels.some(label=>label.startsWith(T.at(job,sub,level))),a.name)
 }
})
test('blood rites cannot kill their owner or be paid twice and claws work before branding',()=>{
 const d=fight(at(13,20,1))
 d.hp=10
 d.tactic('rite')
 assert.equal(d.hp,10)
 assert(!d.bonus)
 d.hp=d.max
 d.tactic('rite')
 assert.equal(d.hp,d.max-2)
 assert(d.bonus)
 d.end()
 assert(!d.abilities().find(a=>a.id==='rite').available)
 d.tactic('p3')
 const w=d.equipment('melee')
 assert.equal(w.name,'Когти')
 assert(Number.isFinite(w.bonus))
 assert.equal(R.sheet(at(13,5)).attacks,2)
 assert.equal(R.sheet(at(13,3,3)).magic.circle,1)
 assert.equal(R.sheet(at(13,19,3)).magic.circle,4)
})
test('delayed subclasses, psionic energy, cartographer movement and companion',()=>{
 for(const [job,sub] of [[6,7],[10,8],[11,9]]){
  assert(!fight(at(job,2,sub)).abilities().some(a=>a.id==='p3'))
  assert(fight(at(job,3,sub)).abilities().some(a=>a.id==='p3'))
 }
 const psi=fight(at(14,3,1))
 psi.tactic('p3')
 assert.equal(psi.turn.teleport,30)
 assert(psi.bonus)
 assert.match(psi.resources(),/Псионика · к6 · 3/)
 assert.equal(R.sheet(at(14,20)).magic.circle,9)
 assert.equal(Y.ammunition(at(14,3)),null)
 const map=fight(at(12,5,4))
 assert.equal(map.attacks,1)
 map.tactic('p3')
 assert.equal(map.turn.teleport,10)
 assert.equal(map.left,15)
 map.tactic('p3')
 assert.equal(map.left,15)
 assert.equal(fight(at(12,3,5)).ally.name,'Оживлённый страж')
 assert.equal(fight(at(0,3,10)).equipment('ranged').name,'Пистолет')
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
  for(const n of new Set([1,...T.levels(job,sub),20])){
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
 const d=Y.duel(ranger,R.sheet(ranger),board,0,()=>1,false,null,0,{ammoStore:stock})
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
 const blocked=Y.duel(ranger,R.sheet(ranger),board,0,()=>1,false,null,0,{ammoStore:{count:1,spend(){throw Error()}}})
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

function observedFight(hero,type=0,d20=13){
 const events=[],initiative=[20,1]
 const roll=n=>initiative.shift()??(n===20?d20:2)
 const d=Y.duel(hero,R.sheet(hero),board,type,roll,false,null,0,{
  onEnemyStep:(s,to)=>events.push({step:to}),
  onEffect:(s,e)=>events.push({...e,hp:s.hp,enemyHP:s.enemyHP,enemy:s.enemy})
 })
 return {d,events}
}
test('arrow, thrown weapon and miss captions follow the original attack rolls',()=>{
 const {d,events}=observedFight(at(1,1),0,20)
 const stock=d.ammo
 d.shoot('melee')
 assert.equal(events.length,0)
 d.shoot('ranged')
 assert.equal(events.length,1)
 const hit=events[0]
 assert.equal(hit.source,'hero')
 assert.equal(hit.target,'foe')
 assert.equal(hit.enemyHP,d.enemyMax)
 assert.equal(d.enemyHP,Math.max(0,hit.enemyHP-hit.amount))
 assert.equal(d.ammo,stock-1)
 assert.equal(FX.plan(hit,6).style,'arrow')
 assert.equal(FX.caption(hit).text,'Крит! −'+hit.amount)
 for(const [job,kind] of [[0,'axe'],[3,'javelin'],[5,'dagger'],[7,'dart']]){
  const {d,events}=observedFight(at(job,1),0,1)
  d.shoot('ranged')
  assert.equal(events.length,1)
  assert.equal(FX.plan(events[0],6).style,kind)
  assert.equal(FX.caption(events[0]).text,'Промах')
  assert.equal(d.enemyHP,d.enemyMax)
 }
})
test('guard closes distance before striking, including blocked and lethal hits',()=>{
 for(const ward of [0,100]){
  const {d,events}=observedFight(at(1,1),0,20)
  d.hp=1
  d.ward=ward
  d.end()
  const hit=events.pop()
  assert.equal(events.length,5)
  assert.equal(events.at(-1).step,hit.enemy)
  assert.equal(hit.source,'foe')
  assert.equal(hit.target,'hero')
  assert.equal(hit.hp,1)
  assert.equal(FX.plan(hit,1).style,'slash')
  if(ward){
   assert.equal(d.hp,1)
   assert.equal(FX.caption(hit).text,'Блок')
  }else{
   assert.equal(d.result,'Поражение')
   assert(hit.amount>0)
   assert(d.log.some(line=>line.includes('Урон '+hit.amount+' ')))
  }
 }
})
test('each ray carries actual damage after immunity and the correct pre-impact health',()=>{
 for(const type of [0,5]){
  const {d,events}=observedFight(at(2,5),type)
  d.tactic('rays-3')
  assert.equal(events.length,4)
  let hp=d.enemyMax
  for(const hit of events){
   assert.equal(FX.plan(hit,6).style,'spell')
   assert.equal(hit.kind,'огонь')
   assert.equal(hit.enemyHP,hp)
   assert.equal(hit.amount,type===5?0:4)
   hp-=hit.amount
  }
  assert.equal(d.enemyHP,hp)
 }
})
test('enemy bow and frost magic, healing and instant aura have distinct feedback',()=>{
 for(const [type,style] of [[1,'arrow'],[2,'spell']]){
  const {d,events}=observedFight(at(1,1),type)
  d.end()
  const hit=events[0]
  assert.equal(FX.plan(hit,6).style,style)
  assert.equal(hit.target,'hero')
  if(type===2)assert.equal(hit.kind,'холод')
 }
 const {d,events}=observedFight(at(1,1))
 d.hp=d.max-2
 assert(d.drink(()=>true))
 assert.equal(FX.plan(events[0],0).style,'aura')
 assert.equal(FX.caption(events[0]).text,'+2')
 assert.equal(FX.caption({amount:null}),null)
})

test('magic missile launches a simultaneous volley with a single total',()=>{
 const {d,events}=observedFight(at(2,5))
 d.tactic('missiles-2')
 assert.equal(events.length,1)
 const [hit]=events
 assert.equal(hit.shots,4)
 assert.equal(hit.amount,4*3)
 assert.equal(hit.kind,'силовой')
 assert.equal(FX.caption(hit).text,'−12')
})
test('an opportunity attack targets the departure hex before the hero steps away',()=>{
 const h=at(1,1)
 const impacts=[]
 const rolls=[20,1]
 const d=Y.duel(h,R.sheet(h),board,0,()=>rolls.shift()??1,false,null,0,{
  onEffect:(s,e)=>impacts.push({pos:s.pos,source:e.source})
 })
 d.end()
 const start=d.pos,away=start.edges.find(tile=>tile&&!tile.wall&&F.distance(tile,d.enemy)===2)
 assert(d.walk(away))
 assert.equal(d.pos,away)
 assert.equal(impacts.length,2)
 assert.equal(impacts[1].pos,start)
 assert.equal(impacts[1].source,'foe')
})

test('simultaneous hits stay legible at screen edges in reduced motion',()=>{
 const points=[]
 const c={save(){},restore(){},measureText(){return {width:40}},strokeText(){},fillText(t,x,y){points.push({x,y})}}
 const hits=Array.from({length:4},(_,i)=>({time:0,target:'foe',text:'−'+(i+1)}))
 FX.labels(c,hits,()=>[2,90],46,320,220,300,true)
 assert.equal(points.length,4)
 for(const point of points){
  assert(point.x>=25&&point.y>=14&&point.y<=206)
  assert(points.every(b=>b===point||Math.abs(b.y-point.y)>=21))
 }
})
