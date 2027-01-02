import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
const files=['talents','levels','heroes','spell-data','grimoire','spell-combat','yard','duel','class-combat','path-combat','hex-field']
const lib=files.map(f=>read(f+'.js')).join('\n')
const {G,C,R,L,Y,F}=vm.runInNewContext(lib+'\n;({G:Grimoire,C:SpellCombat,R:Realm,L:Levels,Y:Yard,F:HexField})')
const board=Y.board(true)
for(const t of board.values())t.edges=[...board.values()].filter(v=>F.distance(t,v)===1)
const make=(job,sub=0,level=20)=>({...R.preset(job),sub,level,method:'standard'})
const fight=(h,b)=>Y.duel({...h,spellBook:b},R.sheet(h),board,2,n=>n===20?16:1,false,null,0,{second:true})

const id='hero:12345678-1234-1234-1234-123456789012'
const spell=key=>G.byKey.get(key)
const rules=h=>G.rules(h,R.sheet(h).mods)
const key=n=>G.bookKey(id,n)
const add=(h,b,part,name)=>assert.ok(G.add(rules(h),b,part,spell(name)),name)
test('every indexed 2014 spell can be selected, with stable IDs, links and source metadata',()=>{
 assert.equal(G.all.length,524)
 assert.equal(G.byID.size,524)
 assert.equal(G.byKey.size,524)
 assert.equal(G.all.filter(a=>a.sources.includes(102)).length,361)
 const seen=new Set()
 for(let j=0;j<R.classes.length;j++)for(let k=0;k<R.classes[j].paths.length;k++){
  const h=make(j,k),r=rules(h)
  for(const a of G.all){
   const part=G.parts.find(t=>r.allows(a,t))
   if(part&&G.add(r,G.empty(),part,a))seen.add(a.id)
  }
 }
 const agent={...make(2),bg:4,name:'Тень'}
 R.fill(agent)
 assert.equal(R.valid(agent),true)
 const b=G.empty()
 add(agent,b,'tricks','encode-thoughts');seen.add(b.tricks[0])
 for(const a of G.all){
  assert.match(a.link,/^[0-9]+-[a-z0-9-]+$/)
  assert.ok(a.title&&a.en&&G.times[a.time]&&G.schools[a.school]&&a.sources.length)
  assert.ok(seen.has(a.id),a.key)
 }
})
test('loadout storage validates both untrusted imports and deletion, preserves lower-level history',()=>{
 const first=G.fill(rules(make(2,0,1))),high=G.fill(rules(make(2)))
 assert.equal(G.valid(key(20),high),true)
 for(const invalid of [{},[],{...first,known:[1e9]},{...first,tricks:first.known},{...first,ready:[...first.ready,...first.ready]}, {...first,payload:1}]){
  assert.equal(G.valid(key(1),invalid),false)
 }
 assert.equal(G.valid(key(21),first),false)
 const profile={[key(1)]:{value:first},[key(20)]:{value:high}}
 const lower=G.snapshot(id,3,{[key(20)]:profile[key(20)]})
 assert.equal(lower.level,20)
 assert.equal(G.fit(rules(make(2,0,3)),lower.book).known.some(n=>G.byID.get(n).rank>2),false)
 assert.equal(G.snapshot(id,19,profile).book,first)
 assert.equal(G.snapshot(id,20,profile).book,high)
 assert.equal(G.snapshot(id.replace(/2$/,'3'),20,profile),null)
 for(const [f,v] of Object.entries(L.remove(id,profile))){
  assert.ok(G.valid(f,v));assert.equal(v,null);profile[f]={value:v}
 }
 assert.equal(G.snapshot(id,20,profile),null)
})
test('every caster can fill a valid loadout at each of the 20 levels',()=>{
 for(let j=0;j<R.classes.length;j++)for(let k=0;k<R.classes[j].paths.length;k++){
  let old=G.empty()
  for(let l=1;l<=20;l++){
   const h=make(j,k,l),r=rules(h)
   if(!r.circle){assert.equal(G.slotsLeft(r,old),0);continue}
   const b=G.fill(r,old)
   assert.equal(G.slotsLeft(r,b),0,[j,k,l].join('/'))
   assert.ok(G.valid(key(l),b))
   assert.deepEqual(G.fit(r,b),b)
   for(const part of G.parts)for(const v of old[part])assert.ok(b[part].includes(v)||r.fixed.includes(v))
   old=b
  }
 }
})
test('wizard learns two per level, prepares only from the book, cannot cast unprepared spells',()=>{
 const novice=make(2,0,1),h=make(2,0,5),b=G.empty()
 assert.equal(rules(novice).caps.known,6)
 assert.equal(rules(h).caps.known,14)
 assert.equal(G.add(rules(novice),b,'known',spell('fireball')),false)
 assert.equal(G.add(rules(h),b,'ready',spell('fireball')),false)
 add(h,b,'known','fireball')
 add(h,b,'known','shield')
 assert.ok(fight(h,b).reactions.some(a=>a.id==='shield'))
 const duel=fight(h,b)
 const slots=duel.slots[2]
 duel.tactic('fireball')
 assert.equal(duel.slots[2],slots-1)
 G.omit(b,'ready',spell('fireball').id)
 G.omit(b,'known',spell('shield').id)
 const next=fight(h,b)
 assert.ok(b.known.includes(spell('fireball').id))
 assert.equal(next.reactions.some(a=>a.id==='shield'),false)
 assert.equal(next.abilities().some(a=>a.spell!=null),false)
 assert.equal(next.canShoot('ranged'),false)
 assert.equal(next.equipment('ranged').unavailable,true)
})
test('automatic domain spells, pact arcana, school limits and unlock thresholds',()=>{
 const cleric=rules(make(3,0,1))
 assert.ok(cleric.fixed.includes(spell('bless').id))
 assert.equal(cleric.allows(spell('bless'),'ready'),false)
 assert.equal(rules(make(8,0,1)).circle,0)
 assert.equal(rules(make(8,0,2)).circle,1)
 const warrior=make(0,2,3),limited=G.empty()
 add(warrior,limited,'known','sleep')
 assert.equal(G.add(rules(warrior),limited,'known',spell('disguise-self')),false)
 add(warrior,limited,'known','shield')
 const pact=make(11,0,20),b=G.empty()
 assert.equal(rules(pact).caps.arcana,4)
 add(pact,b,'arcana','circle-of-death')
 assert.equal(G.add(rules(pact),b,'arcana',spell('true-seeing')),false)
 const d=fight(pact,b)
 const spellID='book'+spell('circle-of-death').id
 const count=d.slots[0]
 d.tactic(spellID)
 assert.equal(d.slots[0],count)
 assert.equal(d.abilities().find(a=>a.id===spellID)?.available??false,false)
})
test('an alternate cantrip replaces the shortcut, uses no slots and can hit in a duel',()=>{
 const h=make(11,0,5),b=G.empty()
 add(h,b,'tricks','chill-touch')
 const d=fight(h,b)
 assert.equal(d.equipment('ranged').name,spell('chill-touch').title)
 assert.equal(d.equipment('ranged').beams,1)
 assert.equal(d.equipment('ranged').dice,2)
 const count=d.slots[0],hp=d.enemyHP
 d.shoot('ranged')
 assert.ok(d.enemyHP<hp)
 assert.equal(d.slots[0],count)
 assert.ok(d.used)
})
test('every automated spell exposes a real action or reaction, including subclass options',()=>{
 const seen=new Set()
 for(let j=0;j<R.classes.length;j++)for(let k=0;k<R.classes[j].paths.length;k++){
  const h=make(j,k),r=rules(h)
  if(!r.circle)continue
  for(const a of G.all){
   if(!C.supported(a)||seen.has(a.id))continue
   const part=G.parts.find(t=>r.allows(a,t)),b=G.empty()
   if(part)G.add(r,b,part,a)
   else if(!r.fixed.includes(a.id))continue
   const d=fight(h,b)
   const entry=[...d.abilities(),...d.reactions].find(x=>x.id==='book'+a.id||C.native[x.id]===a.key)
   assert.ok(entry,a.key)
   if(entry.available)d.tactic(entry.id)
   d.end()
   assert.ok(Number.isFinite(d.hp)&&Number.isFinite(d.enemyHP),a.key)
   seen.add(a.id)
  }
 }
 assert.equal(seen.size,G.all.filter(C.supported).length)
})
