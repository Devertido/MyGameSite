import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')
const {Realm:R,HexField:F}=vm.runInNewContext(source('heroes')+'\n'+source('hex-field')+'\n;({Realm,HexField})')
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
 for(const area of F.maps){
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
