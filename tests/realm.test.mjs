import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')
const {Realm:R,HexField:F,Yard:Y}=vm.runInNewContext(source('yard')+'\n'+source('heroes')+'\n'+source('hex-field')+'\n;({Realm,HexField,Yard})')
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
