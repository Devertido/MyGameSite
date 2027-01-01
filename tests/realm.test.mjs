import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')
const {Realm:R,HexField:F,Yard:Y,Levels:L,Duel}=vm.runInNewContext(source('talents')+'\n'+source('levels')+'\n'+source('yard')+'\n'+source('duel')+'\n'+source('class-combat')+'\n'+source('path-combat')+'\n'+source('heroes')+'\n'+source('settlement')+'\n'+source('hex-field')+'\n;({Realm,HexField,Yard,Levels,Duel})')
test('all starter combinations are legal and distinct',()=>{
 for(const job of R.classes.keys())for(const race of R.races.keys())for(const bg of R.backgrounds.keys()){
  const h={...R.preset(job,race),bg,name:'Искра'}
  R.fill(h)
  assert(R.valid(h))
  assert(!R.valid({...h,picks:[99,99]}))
  assert.equal(new Set([...h.picks,...R.fixed(h)]).size,h.picks.length+R.fixed(h).length)
  assert.equal([...h.base].sort((a,b)=>a-b).join(','),'8,10,12,13,14,15')
 }
 const scores=[12,11,20,15,14,18].map(value=>({value}))
 for(const race of R.races.keys())for(const job of R.classes.keys()){
  const saved={...R.preset(job,race),base:Array(6).fill(3)}
  assert.equal(R.sheet(saved,scores).values.join(','),'12,11,18,20,15,14')
 }
 const human=R.preset()
 const result=R.sheet(human,scores)
 assert.equal(result.values.join(','),'12,11,18,20,15,14')
 assert.equal(result.ac,19)
 assert.equal(result.speed,20)
 assert.equal(result.hp,14)
 scores[0].value=13
 assert.equal(R.sheet(human,scores).speed,30)
 assert.equal(R.sheet(R.preset(0,2),scores).hp,15)
 assert.equal(R.sheet(R.preset(1,1),scores).speed,35)
})
test('all walkable hexes reachable and columns blocked',()=>{
 assert.equal(F.tiles.size,271)
 for(const tile of F.tiles.values()){
  const path=F.route(F.start,tile)
  if(tile.wall||tile===F.start)assert.equal(path.length,0)
  else assert.equal(path.at(-1),tile)
 }
})

test('every chamber and objective can be reached through known cells',()=>{
 for(const area of F.maps.slice(0,3)){
  const {board,start,count}=area
  const reached=new Set([start])
  for(const t of reached)for(const n of t.edges)if(!n.wall)reached.add(n)
  assert.equal(reached.size,count)
  const goals=[...reached].filter(t=>t.relic>=0||t.gate)
  assert.equal(goals.length,4)
  const known=F.sight(board,start,false)
  for(const goal of goals){
   if(!known.has(goal))assert.equal(F.route(start,goal,known).length,0)
   const open=new Set(known)
   let from=start
   for(const step of F.route(start,goal)){
    assert(open.has(step))
    assert.equal(F.route(from,step,open).length,1)
    for(const tile of F.sight(board,step,false))open.add(tile)
    from=step
   }
   assert.equal(from,goal)
  }
  console.log(area.name,board.size,count)
 }
})
test('darkvision reaches distant unlit floor but never through pillars',()=>{
 const {board,start}=F.maps[0]
 const dark=F.sight(board,start,true)
 const halls=F.maps[1]
 assert(F.sight(halls.board,halls.start,true).size>F.sight(halls.board,halls.start,false).size)
 assert(dark.has(board.get('4,0')))
 assert(!dark.has(board.get('5,0')))
})

test('training targets block routes, never walk through a dummy',()=>{
 const yard=F.maps[3],targets=[...yard.board.values()].filter(t=>t.ac)
 assert.equal(targets.length,5)
 assert.equal(F.route(yard.start,yard.board.get('3,0')).length,4)
 for(const t of targets)assert.equal(F.route(yard.start,t).length,0)
})
test('level one attacks: AC equality, automatic results, critical dice and spell damage',()=>{
 const sword=Y.weapon({job:0,race:0},[3,2,1,4],5)
 const rolls=(...values)=>()=>values.shift()
 assert.equal(Y.attack(sword,15,rolls(10,6)).damage,9)
 assert.equal(Y.attack(sword,1,rolls(1)).hit,false)
 assert.equal(Y.attack(sword,30,rolls(20,6,8)).damage,17)
 assert.equal(Y.attack({...sword,savage:true},14,rolls(20,3,3,4)).damage,13)
 const bolt=Y.weapon({job:2,race:1},[3,2,1,4],40)
 assert.equal(Y.attack(bolt,15,rolls(9,7)).damage,7)
 assert.equal(Y.weapon({job:1},[3,2],30).die,8)
 assert.equal(Y.weapon({job:3},[3,2],5).die,6)
})

test('D&D scores apply bonuses once and do not use weekly tracker values',()=>{
 const stats=Array(6).fill({value:20})
 const expected=[[16,14,15,9,13,11],[15,15,14,8,13,10],[15,13,16,8,13,10],[17,13,15,8,12,10],[17,13,16,8,12,10],[15,15,14,9,12,10],[15,15,14,8,12,11],[15,15,14,8,12,11],[15,15,15,8,12,10],[15,14,14,10,12,10],[15,13,15,10,12,10],[17,13,14,8,12,11],[15,14,15,8,12,12],[15,13,14,9,12,12]]
 for(const race of R.races.keys()){
  const h={...R.preset(0,race),name:'Тест',method:'standard'}
  assert(R.valid(h))
  assert.deepEqual([...R.sheet(h,stats).values],expected[race])
  assert(!R.valid({...h,base:[15,15,14,13,12,10]}))
  delete h.method
  assert(R.valid(h))
  assert(R.sheet(h,stats).values.every(n=>n===20))
 }
})
test('point buy enforces budget, roll permits low modifiers, tracker saves still load',()=>{
 const h={...R.preset(),name:'Тест',method:'points',base:[15,15,15,8,8,8]}
 assert.equal(R.budget(h.base),0)
 assert(R.valid(h))
 assert(!R.valid({...h,base:[15,15,15,8,9,8]}))
 assert(!R.valid({...h,base:[16,8,8,8,8,8]}))
 assert(!R.valid({...h,method:'other'}))
 const dice=[0,0.99,0.6,0.2]
 const rolls=R.roll(()=>dice.shift()??0)
 assert.equal(rolls.length,6)
 assert.equal(rolls[0].join(','),'6,4,2,1')
 h.method='roll'
 h.base=rolls.map(([a,b,c])=>a+b+c)
 assert(R.valid(h))
 assert.equal(R.sheet(h).values.join(','),'13,4,4,4,4,4')
 assert.equal(R.sheet(h).hp,7)
})

test('every subclass can be saved and has both attack options for every race',()=>{
 assert.equal(R.classes.length,13)
 assert.equal(R.classes.reduce((n,c)=>n+c.paths.length,0),118)
 assert.equal(R.races.length,14)
 for(const [job,cls] of R.classes.entries())for(const sub of cls.paths.keys())for(const race of R.races.keys()){
  const h={...R.preset(job,race),method:'standard',name:'Лис',sub}
  assert(R.valid(h))
  assert.equal(R.pathName(h),cls.paths[sub])
  assert(R.pathInfo(h)&&!R.pathInfo(h).includes('undefined'))
  const sheet=R.sheet(h)
  assert(sheet.ac>0&&sheet.speed>0&&sheet.hp>0)
  for(const mode of ['melee','ranged']){
   const w=Y.weapon(h,sheet.mods,mode==='melee'?5:30,mode)
   assert.equal(w.ranged,mode==='ranged')
   assert(w.name&&w.reach>=(w.ranged?30:5)&&w.die>0&&Number.isInteger(w.bonus)&&Number.isInteger(w.damage))
  }
  assert(!R.valid({...h,sub:cls.paths.length}))
 }
})
function duel(job=0,sub=0,archer=false,roll=n=>n===20?10:2,race=0){
 const h={...R.preset(job,race),method:'standard',sub},board=Y.board(true)
 for(const t of board.values())t.edges=[...board.values()].filter(v=>F.distance(t,v)===1)
 return Y.duel(h,R.sheet(h),board,archer,roll)
}
test('initiative, ranged disadvantage and one action per round',()=>{
 const d=duel()
 assert.equal(d.round,1)
 assert.equal(d.feet(),30)
 d.shoot('melee')
 assert(!d.used)
 assert(d.dis(d.equipment('ranged')))
 d.shoot('ranged')
 assert.equal(d.enemyHP,6)
 assert.match(d.last,/10[/]10/)
 d.shoot('ranged')
 d.tactic('dash')
 assert.equal(d.left,30)
 assert.equal(d.enemyHP,6)
 d.end()
 assert.equal(d.feet(),5)
 assert(!d.used)
 assert.equal(d.round,2)
 assert(d.dis(d.equipment('ranged')))
 assert(!d.dis(d.equipment('melee')))
 d.shoot('melee')
 d.end()
 d.shoot('melee')
 assert.equal(d.result,'Победа')
 const round=d.round
 d.end()
 assert.equal(d.round,round)
 const seq=[1,20,20,5,5]
 const mage=duel(2,0,true,()=>seq.shift())
 assert.equal(mage.result,'Поражение')
 assert.equal(mage.hp,0)
 assert.equal(mage.round,1)
})
test('movement, dash, disengage, dodge and one opportunity attack',()=>{
 const d=duel()
 assert(!d.walk(d.enemy))
 const path=F.route(d.pos,d.enemy)
 for(const t of path.slice(0,-1))assert(d.walk(t))
 assert.equal(d.feet(),5)
 assert.equal(d.left,5)
 assert(!d.walk(d.enemy))
 assert(d.walk(path.at(-3)))
 assert(d.reacted)
 assert.match(d.last,/Ответный удар/)
 assert(!d.walk(path.at(-2)))
 d.tactic('dash')
 assert.equal(d.left,30)
 assert(d.walk(path.at(-2)))
 assert(d.walk(path.at(-3)))
 assert.equal(d.log.filter(line=>line.includes('Ответный удар')).length,1)
 d.end()
 assert.equal(d.left,30)
 d.tactic('leave')
 assert(d.walk(path.at(-4)))
 assert(!d.reacted)
 d.end()
 d.tactic('dodge')
 d.end()
 assert.match(d.last,/10[/]10/)
 assert(!d.dodge)
})
test('first-level class features respect action types and limited resources',()=>{
 const fighter=duel()
 fighter.hp=1
 fighter.shoot('ranged')
 fighter.tactic('wind')
 assert.equal(fighter.hp,4)
 fighter.end()
 fighter.tactic('wind')
 assert.equal(fighter.hp,4)
 const paladin=duel(8)
 paladin.hp=1
 paladin.tactic('hands')
 assert.equal(paladin.hp,6)
 assert(paladin.used)
 const wizard=duel(2)
 wizard.tactic('missiles')
 assert.equal(wizard.enemyHP,2)
 wizard.shoot('ranged')
 assert.equal(wizard.enemyHP,2)
 const monk=duel(7)
 monk.end()
 monk.tactic('second')
 assert.equal(monk.enemyHP,11)
 monk.shoot('melee')
 monk.tactic('second')
 assert.equal(monk.enemyHP,1)
 monk.tactic('second')
 assert.equal(monk.enemyHP,1)
 const barbarian=duel(4)
 barbarian.tactic('rage')
 barbarian.shoot('ranged')
 barbarian.end()
 assert.equal(barbarian.hp,barbarian.max-1)
 assert.equal(barbarian.equipment('melee').damage,5)
 const warlock=duel(11,5)
 warlock.tactic('curse')
 assert.equal(warlock.equipment('ranged').critAt,19)
 assert.equal(warlock.equipment('ranged').damage,2)
})

test('cleric domain, limited spells, halfling luck and forbidden paths',()=>{
 const cleric=duel(3,6)
 cleric.tactic('war')
 assert.equal(cleric.enemyHP,11)
 cleric.shoot('ranged')
 cleric.tactic('war')
 assert.equal(cleric.enemyHP,3)
 const halfling=Y.weapon({job:1,race:7},[1,3,0,1,1,1],25,'ranged')
 assert(halfling.disadvantage)
 const dice=[1,14,12,5]
 const hit=Y.attack(halfling,17,()=>dice.shift())
 assert(hit.hit)
 assert.equal(hit.d20,12)
 const d=duel()
 assert.equal(F.route(d.pos,d.enemy,null,d.enemy).length,0)
 const h={...R.preset(3,0),method:'standard',sub:0}
 assert.equal(R.sheet(h).ac,18)
 const sorcerer={...R.preset(10,0),method:'standard'}
 assert.equal(R.sheet(sorcerer).ac,15)
 assert.equal(R.sheet({...sorcerer,sub:1}).ac,12)
 const druid=duel(6)
 druid.hp=1
 druid.tactic('cure')
 assert.equal(druid.hp,6)
 assert(druid.used)
})

test('exploration has reachable enemies, a visible first encounter and unobstructed goals, the yard has none',()=>{
 const ids=new Set()
 for(const [index,area] of F.maps.entries()){
  const roster=F.spawn(area,area.start)
  assert.equal(roster.size,[6,15,25,0][index])
  if(index===3)continue
  const visible=F.sight(area.board,area.start,0)
  assert([...roster.keys()].some(t=>visible.has(t)))
  assert([...roster.keys()].some(t=>!visible.has(t)))
  for(const [t,foe] of roster){
   assert(!t.wall&&!t.gate&&!t.torch&&t.relic<0&&F.distance(area.start,t)>=2)
   assert(!ids.has(foe.winId))
   ids.add(foe.winId)
   assert(foe.type>=0&&foe.type<6)
   const others=new Set(roster.keys());others.delete(t)
   assert(F.route(area.start,t,null,others).length)
   assert.equal(F.route(area.start,t,null,roster).length,0)
  }
  for(const t of area.board.values())if(t.relic>=0||t.gate)assert(F.route(area.start,t,null,roster).length)
 }
 assert.equal(ids.size,46)
})
test('a hero saved on an old spawn cell gets a free hex and a stable victory id across devices',()=>{
 const id='hero:12345678-1234-1234-1234-123456789012'
 const h={...R.preset(0),method:'standard'}
 const area=F.maps[1]
 const base=F.spawn(area,area.start)
 const foe=[...base.values()][0]
 const other=F.spawn(area,foe.tile)
 assert(!other.has(foe.tile))
 assert([...other.values()].some(e=>e.winId===foe.winId))
 const key=L.prefix(id,'win')+foe.winId
 assert(L.valid(key,50))
 const data={[key]:{value:50}}
 const profile=L.build(h,id,0,data).progress
 assert.equal(profile.combat,50)
 assert.equal(profile.wins,1)
 const newcomer=F.spawn(area,area.start,win=>data[L.prefix(id,'win')+win]?.value)
 assert(!newcomer.has(foe.tile))
 assert.equal(newcomer.size,base.size-1)
 assert.equal(F.spawn(area,area.start).size,base.size)
 assert(!F.spawn(area,area.start,()=>true).size)
})
test('dungeon combat uses the actual hexes and cannot fire or teleport through stone',()=>{
 const area=F.maps[0],board=area.board
 const origin=area.start,tile=board.get('5,0')
 const h={...R.preset(2),method:'standard',level:6,sub:1}
 const blocked=new Set([board.get('1,0')])
 const d=Y.duel(h,R.sheet(h),board,1,n=>n===20?16:2,false,{origin,tile,blocked})
 assert.equal(d.pos,origin)
 assert.equal(d.enemy,tile)
 assert(!F.clear(board,origin,tile))
 assert(!d.canSee())
 assert(!d.canShoot('ranged'))
 const before=d.enemyHP,slots=d.slots.join()
 d.shoot('ranged');d.tactic('missiles')
 assert.equal(d.enemyHP,before)
 assert.equal(d.slots.join(),slots)
 assert(!d.used)
 assert(!d.walk(board.get('1,0')))
 d.turn.teleport=60
 assert(!d.jump(board.get('1,0')))
 assert(!d.jump(board.get('-5,0')))
 assert(d.jump(board.get('2,-1')))
 d.end()
 assert(!blocked.has(d.enemy)&&!d.enemy.wall)
})
test('a melee enemy goes around another occupied hex and the fight stays in its dungeon',()=>{
 const area=F.maps[1],board=area.board
 const origin=area.start,tile=board.get('2,0'),blocked=new Set([board.get('1,0')])
 const h={...R.preset(0),method:'standard',level:3,sub:0}
 const walk=[tile]
 const d=Y.duel(h,R.sheet(h),board,0,n=>n===20?10:1,false,{origin,tile,blocked},0,{onEnemyStep(fight,next){
  assert.equal(fight.enemy,walk.at(-1))
  assert.equal(F.distance(fight.enemy,next),1)
  assert(!blocked.has(next)&&!next.wall)
  walk.push(next)
 }})
 assert(d.canSee())
 d.end()
 assert.equal(d.feet(),5)
 assert(!blocked.has(d.enemy)&&!d.enemy.wall)
 assert.equal(board.get(d.enemy.id),d.enemy)
 assert.equal(walk.at(-1),d.enemy)
 assert(walk.length>=3)
 assert.equal(d.pos,origin)
})
test('opening enemy initiative, forced movement and retreat emit each traversed hex',()=>{
 const h={...R.preset(0),method:'standard'},sheet=R.sheet(h)
 const board=Y.board(true)
 for(const t of board.values())t.edges=[...board.values()].filter(b=>F.distance(t,b)===1)
 const steps=[]
 function track(fight,next,fromSeen,toSeen){
  assert.equal(fromSeen,!fight.encounter||F.distance(fight.pos,fight.enemy)<=5)
  assert.equal(toSeen,!fight.encounter||F.distance(fight.pos,next)<=5)
  assert.equal(F.distance(fight.enemy,next),1)
  assert(!next.wall&&next!==fight.pos)
  steps.push(next.id)
 }
 const rolls=[1,20,1,20,1]
 const fight=Y.duel(h,sheet,board,0,()=>rolls.shift()??1,false,null,0,{onEnemyStep:track})
 assert(!fight.first)
 assert.equal(steps.length,5)
 assert.equal(fight.feet(),5)
 fight.tactic('shove')
 assert.equal(steps.length,6)
 assert.equal(fight.feet(),10)
 steps.length=0
 const mage=Y.duel(h,sheet,board,2,()=>1,false,{origin:board.get('0,0'),tile:board.get('1,0'),blocked:new Set()},0,{onEnemyStep:track})
 mage.end()
 assert(steps.length>1)
 assert(!mage.canSee())
 assert.equal(steps.at(-1),mage.enemy.id)
})
test('generated halls have a reachable distant stair and three optional crystals, even with all enemies present',()=>{
 const ids=new Set(),layouts=new Set()
 const prefix=L.prefix('hero:12345678-1234-1234-1234-123456789012','win')
 for(let i=0;i<100;i++){
  const area=F.generate(i===99?0xffffffff:Math.imul(i,0x9e3779b1)>>>0)
  const cells=[...area.board.values()],foes=F.spawn(area,area.start)
  assert(area.rooms>=9&&area.rooms<=14)
  assert.equal(foes.size,area.rooms)
  assert.equal(cells.filter(t=>t.gate).length,1)
  assert.equal(cells.find(t=>t.gate),area.exit)
  assert.deepEqual(cells.filter(t=>t.relic>=0).map(t=>t.relic).sort(),[0,1,2])
  assert(F.route(area.start,area.exit,null,foes).length>=24)
  const reachable=new Set([area.start])
  for(const t of reachable)for(const n of t.edges)if(!n.wall&&!foes.has(n))reachable.add(n)
  assert.equal(reachable.size,area.count-foes.size)
  for(const t of cells)if(t.gate||t.relic>=0)assert(reachable.has(t)&&!t.torch)
  for(const [t,enemy] of foes){
   assert(t!==area.start&&!t.wall&&!t.torch&&t.relic<0&&!t.gate)
   assert(L.valid(prefix+enemy.winId,50))
   assert(!ids.has(enemy.winId))
   ids.add(enemy.winId)
  }
  layouts.add(cells.filter(t=>!t.wall).map(t=>t.id).sort().join(';'))
 }
 assert.equal(layouts.size,100)
})
test('a saved seed restores the layout, lighting, enemies and victory keys',()=>{
 const describe=area=>JSON.stringify([
  [...area.board.values()].map(t=>[t.id,t.wall,t.relic,t.torch,t.gate,t.light]),
  [...F.spawn(area,area.start).values()].map(e=>[e.tile.id,e.type,e.winId])
 ])
 const a=F.generate(173230),b=F.generate(173230)
 assert.equal(describe(a),describe(b))
 const win=F.spawn(a,a.start).values().next().value.winId
 assert.equal(F.spawn(b,b.start,id=>id===win).size,b.rooms-1)
 assert.equal(F.maps.length,4)
})
function testField(records){
 const localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)}
 return vm.runInNewContext(source('settlement')+'\n'+source('hex-field')+'\n;HexField',{
  Yard:Y,Realm:R,Duel,localStorage,performance,crypto:{getRandomValues:arr=>arr.fill(0)},
  matchMedia:()=>({matches:true}),cancelAnimationFrame(){},drawPawn(){},
  document:{createElement:()=>({})},ResizeObserver:class{observe(){}}
 })
}
test('guided movement needs confirmation, restores after a reload and exits only the active hero',()=>{
 const records=new Map(),field=testField(records)
 const hero={...R.preset(),method:'standard'},sheet=R.sheet(hero)
 let action
 const view=field.view({getContext:()=>({clearRect(){}})},(n,area,size,hint,next)=>{action=next})
 const open=id=>view.open(id,hero,sheet)
 open('B')
 view.newDungeon()
 const other=records.get('ritm-map-B:4')
 open('A')
 view.change(field.town.tint)
 view.trade('take','escape')
 view.newDungeon()
 const first=records.get('ritm-map-A:4')
 assert.equal(JSON.parse(first)[3],0)
 view.guide()
 assert.match(action,/^Идти/)
 assert.equal(records.get('ritm-map-A:4'),first)
 view.confirm()
 const moved=records.get('ritm-map-A:4')
 assert.notEqual(moved,first)
 view.close()
 open('A')
 assert.equal(view.scene,field.runIndex)
 assert.equal(records.get('ritm-map-A:4'),moved)
 view.change(3)
 assert(view.savedRun())
 view.change(field.runIndex)
 assert.equal(records.get('ritm-map-A:4'),moved)
 for(let i=0;i<80&&action!=='Выйти во двор';i++){
  if(action==='Вступить в бой')view.cancel()
  view.guide()
  assert.match(action,/^Идти/)
  view.confirm()
 }
 assert.equal(action,'Выйти во двор')
 view.cancel()
 assert(view.savedRun())
 view.guide()
 assert.equal(action,'Выйти во двор')
 view.confirm()
 assert.equal(view.scene,3)
 assert.equal(view.savedRun(),null)
 assert.equal(view.inventory().town.progress.escape,1)
 view.change(field.town.tint)
 view.trade('claim','escape')
 view.trade('claim','escape')
 assert.equal(view.inventory().town.silver,33)
 view.trade('take','escape')
 assert.equal(view.inventory().town.progress.escape,0)
 assert.equal(records.get('ritm-map-B:4'),other)
 field.forget('B')
 assert(!records.has('ritm-map-B:4'))
 records.set('ritm-scene-A','4')
 records.set('ritm-map-A:4','["0,0",0,[],-1]')
 open('A')
 assert.equal(view.scene,3)
})
test('a carried torch reaches 40 feet from the current hex, respects walls and never shortens darkvision',()=>{
 const board=new Map()
 for(let q=0;q<=10;q++)board.set(q+',0',{q,r:0,light:0})
 const cell=q=>board.get(q+',0')
 assert(!F.sight(board,cell(0),0).has(cell(6)))
 assert(F.sight(board,cell(0),0,true).has(cell(8)))
 assert(!F.sight(board,cell(0),0,true).has(cell(9)))
 assert(F.sight(board,cell(0),0,'lantern').has(cell(10)))
 assert(F.sight(board,cell(1),0,true).has(cell(9)))
 assert(F.sight(board,cell(0),12,true).has(cell(10)))
 cell(5).wall=true
 assert(!F.sight(board,cell(0),0,true).has(cell(6)))
 assert(!F.sight(board,cell(0),12,true).has(cell(6)))
 assert.equal(cell(8).light,0)
})
test('enemies use the same torch visibility in combat, including after extinguishing',()=>{
 const area=F.maps[1],tile=area.board.get('4,-7')
 const hero={...R.preset(1),method:'standard'}
 const encounter={origin:area.start,tile,blocked:new Set(),torch:false}
 const fight=Y.duel(hero,R.sheet(hero),area.board,1,n=>Math.ceil(n/2),false,encounter)
 assert(!fight.canSee())
 encounter.torch=true
 assert(fight.canSee()&&fight.canShoot('ranged'))
 encounter.torch=false
 assert(!fight.canSee()&&!fight.canShoot('ranged'))
})
test('a potion consumes both a dose and the action, only for an injured hero',()=>{
 const hero={...R.preset(0),method:'standard'}
 const b=Y.duel(hero,R.sheet(hero),F.maps[3].board,0,n=>Math.ceil(n/2))
 let stock=2
 const consume=()=>{stock--;return true}
 assert(!b.drink(consume))
 assert.equal(stock,2)
 b.hp=1
 assert(!b.drink(()=>false))
 assert(!b.used)
 assert(b.drink(consume))
 assert.equal(b.hp,7)
 assert.equal(stock,1)
 assert(b.used&&!b.canShoot('ranged'))
 assert(!b.drink(consume))
 assert.equal(stock,1)
 b.used=false
 b.hp=b.max-1
 assert(b.drink(consume))
 assert.equal(b.hp,b.max)
 assert.equal(stock,0)
})
test('a hero carries the same inventory across maps, independent of other heroes and reloads',()=>{
 const records=new Map(),field=testField(records)
 const hero={...R.preset(),method:'standard'}
 let fight
 const view=field.view({getContext:()=>({clearRect(){}})},(n,area,size,hint,next,b)=>{fight=b})
 const open=id=>view.open(id,hero,R.sheet(hero))
 open('A')
 assert.equal(view.inventory().potions,2)
 view.toggleTorch()
 view.change(0)
 assert(view.inventory().lit)
 for(const dir of [1,2,2,2,2,2]){
  view.move(dir)
  view.confirm()
 }
 assert.equal(view.inventory().potions,3)
 view.close()
 open('A')
 assert.equal(view.inventory().potions,3)
 assert(view.inventory().lit)
 view.change(3)
 view.startFight()
 fight.hp=1
 view.drink()
 assert(fight.hp>1&&fight.used)
 view.drink()
 assert.equal(view.inventory().potions,2)
 view.close()
 open('B')
 assert(!view.inventory().lit)
 assert.equal(view.inventory().potions,2)
 view.toggleTorch()
 open('A')
 view.change(0)
 assert.equal(view.inventory().potions,2)
 field.forget('A')
 assert(!records.has('ritm-pack-A'))
 assert(records.has('ritm-pack-B'))
})
test('painted outdoor maps have distinct, reachable spawns and three accessible crystals',()=>{
 const ids=new Set()
 for(const area of F.outdoors){
  const roster=F.spawn(area,area.start)
  assert.equal(roster.size,6)
  assert.equal(area.start.wall,false)
  assert.equal(area.start.daylight,true)
  const crystals=[]
  for(const t of area.board.values()){
   if(t.relic>=0){crystals.push(t.relic);assert(!t.wall&&!roster.has(t))}
   if(t.wall||t===area.start)continue
   assert(Math.abs(t.x*36)<768&&t.y*36+496>0&&t.y*36+496<1024)
   const blocked=new Set(roster.keys())
   blocked.delete(t)
   assert.equal(F.route(area.start,t,null,blocked).at(-1),t)
  }
  assert.deepEqual(crystals.sort(),[0,1,2])
  for(const foe of roster.values()){
   assert(!ids.has(foe.winId))
   ids.add(foe.winId)
  }
 }
})
test('walking between banks requires the bridge while water does not block vision',()=>{
 const bridge=F.outdoors.find(a=>a.art==='bridge')
 const from=bridge.board.get('-4,-4'),to=bridge.board.get('8,-4')
 const water=bridge.board.get('2,-4')
 assert(water.water&&water.wall)
 assert(F.clear(bridge.board,from,to))
 assert(!F.route(from,water).length)
 const path=F.route(from,to)
 assert(path.some(t=>Math.abs(t.x)<1&&Math.abs(t.r)<=1))
 assert(!path.some(t=>t.water))
 const crossing=new Set([...bridge.board.values()].filter(t=>Math.abs(t.r)<=1))
 assert(!F.route(from,to,null,crossing).length)
})
test('outdoor positions and grid preference survive switching maps and opening the game again',()=>{
 const records=new Map(),field=testField(records)
 const hero={...R.preset(),method:'standard'}
 const create=()=>field.view({getContext:()=>({clearRect(){}})},()=>{})
 const view=create()
 view.open('A',hero,R.sheet(hero))
 assert(view.grid)
 view.change(5);view.grid=false
 view.move(0);view.confirm()
 view.change(6)
 view.close()
 const resume=create()
 resume.open('A',hero,R.sheet(hero))
 assert(!resume.grid)
 assert.equal(resume.scene,6)
 resume.change(5)
 assert.equal(JSON.parse(records.get('ritm-map-A:5'))[0],'1,0')
 field.forget('A')
 assert(!records.has('ritm-map-A:5')&&!records.has('ritm-map-A:6'))
})
test('the peaceful village is connected, with a separate wallet and journal per hero',()=>{
 const records=new Map([['ritm-pack-A',JSON.stringify({potions:4,lit:true})]])
 const field=testField(records),town=field.town
 assert.equal(field.spawn(town,town.start).size,0)
 for(const cell of town.board.values()){
  if(cell.wall||cell===town.start)continue
  assert.equal(field.route(town.start,cell).at(-1),cell)
 }
 const hero={...R.preset(),method:'standard'}
 let fight
 const view=field.view({getContext:()=>({clearRect(){}})},(n,area,size,hint,next,b)=>{fight=b})
 const open=id=>view.open(id,hero,R.sheet(hero))
 const wallet=()=>view.inventory().town
 open('A')
 assert.equal(view.inventory().potions,4)
 assert(view.inventory().lit)
 assert.equal(view.trade('buy'),undefined)
 view.change(town.tint)
 assert.equal(view.inventory().crystals,null)
 assert.equal(wallet().silver,15)
 view.trade('lantern')
 assert(!wallet().lantern)
 view.trade('take','delivery')
 view.trade('deliver')
 assert.equal(wallet().progress.delivery,0)
 view.trade('pickup')
 view.close()
 open('B')
 assert.equal(wallet().progress.delivery,undefined)
 open('A')
 assert.equal(view.scene,town.tint)
 assert.equal(wallet().progress.delivery,1)
 view.trade('claim','delivery')
 assert.equal(wallet().silver,15)
 view.trade('deliver')
 view.trade('claim','delivery')
 view.trade('claim','delivery')
 view.trade('take','delivery')
 assert.equal(wallet().progress.delivery,-1)
 assert.equal(wallet().silver,23)
 view.trade('sell')
 assert.equal(view.inventory().potions,3)
 view.trade('lantern')
 view.trade('buy')
 assert(wallet().lantern)
 assert.equal(wallet().silver,1)
 assert.equal(view.inventory().potions,3)
 open('B')
 view.change(town.tint)
 view.trade('buy')
 assert.equal(view.inventory().potions,3)
 view.trade('meal')
 view.trade('meal')
 assert.equal(wallet().silver,5)
 view.change(3)
 assert(wallet().meal)
 view.startFight()
 assert(fight.log.some(line=>line.includes('Ужин в таверне')))
 assert(!wallet().meal)
 view.play('retry')
 assert(!fight.log.some(line=>line.includes('Ужин в таверне')))
 open('A')
 assert(wallet().lantern)
 assert.equal(wallet().silver,1)
 field.forget('A')
 assert(!records.has('ritm-map-A:'+town.tint))
})
test('quest counters advance only for new crystals and newly rewarded encounters',()=>{
 const records=new Map(),field=testField(records)
 const hero={...R.preset(),method:'standard'}
 let fight
 const view=field.view({getContext:()=>({clearRect(){}})},(n,area,size,hint,next,b)=>{fight=b})
 const log=()=>view.inventory().town.progress
 view.open('A',hero,R.sheet(hero))
 view.change(field.town.tint)
 for(const id of ['gems','patrol'])view.trade('take',id)
 view.change(0)
 for(const dir of [1,2,2,2,2,2]){
  view.move(dir)
  view.confirm()
 }
 assert.equal(log().gems,1)
 view.change(3)
 view.startFight()
 fight.awarded=true
 view.award(fight)
 assert.equal(log().patrol,0)
 view.play('exit')
 view.change(0)
 assert.equal(log().gems,1)
 for(const [i,expected] of [[0,0],[1,1],[2,2]]){
  view.change(field.outdoors[0].tint)
  view.choose(view.enemies()[0].tile)
  view.confirm()
  assert(fight.encounter)
  fight.awarded=true
  view.award(fight,i>0)
  view.award(fight,i>0)
  assert.equal(log().patrol,expected)
 }
})
test('ammunition survives reloads per hero, including an empty quiver and restocking in town',()=>{
 const records=new Map([['ritm-pack-A',JSON.stringify({potions:3,lit:true})]])
 const field=testField(records),h={...R.preset(1),method:'standard',level:5}
 const view=field.view({getContext:()=>({clearRect(){}})},()=>{})
 const open=id=>view.open(id,h,R.sheet(h))
 open('A')
 assert.equal(view.inventory().ammo,20)
 assert.equal(view.inventory().potions,3)
 view.startFight()
 view.play('ranged')
 assert.equal(view.inventory().ammo,19)
 view.close()
 open('B')
 assert.equal(view.inventory().ammo,20)
 open('A')
 assert.equal(view.inventory().ammo,19)
 const bag=JSON.parse(records.get('ritm-pack-A'))
 records.set('ritm-pack-A',JSON.stringify({...bag,ammo:0}))
 open('A')
 assert.equal(view.inventory().ammo,0)
 assert(!view.trade('restock'))
 view.change(field.town.tint)
 view.trade('restock')
 assert.equal(view.inventory().town.silver,12)
 view.close()
 open('A')
 assert.equal(view.inventory().ammo,10)
 assert(view.inventory().lit)
 assert.equal(view.inventory().potions,3)
})
