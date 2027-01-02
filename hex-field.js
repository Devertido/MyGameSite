'use strict'
const HexField=(()=>{
 const radius=9,root3=Math.sqrt(3),dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]]
 const key=(q,r)=>q+','+r
 const tiles=new Map()
 const stones=[[-4,0],[4,0],[0,-5],[0,5],[-3,3],[3,-3],[-1,-2],[1,2],[-5,4],[5,-4],[-6,3],[6,-3],[2,-6],[-2,6],[-7,5],[7,-5],[-3,-3],[3,3],[5,2],[-5,-2]]
 const portals=[[-6,1],[5,1],[1,-6]]
 for(let r=-radius;r<=radius;r++)for(let q=-radius;q<=radius;q++){
  const ring=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
  if(ring>radius)continue
  const id=key(q,r),seed=(q+12)*967+(r+9)*313
  const relic=portals.findIndex(([x,y])=>x===q&&y===r)
  const wall=stones.some(([x,y])=>x===q&&y===r)
  const gate=q===0&&r===-9
  tiles.set(id,{id,q,r,ring,x:root3*(q+r/2),y:r*1.5,wall,seed,relic,gate,torch:!wall&&!gate&&relic<0&&(ring===9&&seed%3===0||ring===3&&seed%4===0)})
 }
 const start=tiles.get('0,0')
 start.mosaic=7.2
 const distance=(a,b)=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r))
 function neighbours(board,t){
  return dirs.map(([q,r])=>board.get(key(t.q+q,t.r+r))).filter(Boolean)
 }
 // Round the interpolated cube coordinates while keeping q+r+s=0.
 function clear(board,a,b){
  const n=distance(a,b)
  for(let i=1;i<n;i++){
   const x=a.q+(b.q-a.q)*i/n,y=a.r+(b.r-a.r)*i/n,z=-x-y
   let q=Math.round(x),r=Math.round(y),s=Math.round(z)
   const dx=Math.abs(q-x),dy=Math.abs(r-y),dz=Math.abs(s-z)
   if(dx>dy&&dx>dz)q=-r-s
   else if(dy>dz)r=-q-s
   const t=board.get(key(q,r))
   if(!t||t.wall&&!t.water)return false
  }
  return true
 }
 function dungeon(deep){
  const board=new Map(),rows=deep?2:1
  function put(x,y,wall=false){
   const q=x-Math.floor(y/2),id=key(q,y)
   if(!board.has(id))board.set(id,{id,q,r:y,x:root3*(q+y/2),y:1.5*y,wall,
    seed:(q+80)*967+(y+80)*313,relic:-1})
   return board.get(id)
  }
  // Offset columns let galleries run horizontally and vertically on a hex grid.
  for(let j=-rows;j<=rows;j++)for(let i=-2;i<=2;i++){
   const x=i*13,y=j*12,k=(i+2)+(j+rows)*5
   const radius=4+Number(k%3===1||(!j&&!i))
   const center=put(x,y)
   if(k%2===0||!i&&!j)center.mosaic=radius*1.9
   for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
    const d=Math.max(Math.abs(u-Math.floor(v/2)),Math.abs(u+Math.ceil(v/2)),Math.abs(v))
    if(deep?d>radius:Math.abs(v)+Math.abs(u)>radius*2-2)continue
    if(Math.abs(u)===2&&Math.abs(v)===2&&(k%2||!i&&!j))continue
    put(x+u,y+v)
   }
   for(const side of [-1,1])put(x+side*3,y-side).torch=true
   if(i===-2&&j===-rows)center.relic=0
   if(i===2&&j===rows)center.relic=1
   if(i===(deep?2:-2)&&j===(deep?-rows:rows))center.relic=2
   if(i===0&&j===-rows)center.gate=true
   if(i<2&&(!deep||j%2===0||k%3!==1)){
    for(let d=1;d<13;d++){
     put(x+d,y)
     if(!deep&&k%2)put(x+d,y+1)
    }
   }
   if(j<rows&&(deep||i===0||(k+j)%3!==0)){
    for(let d=1;d<12;d++)put(x,y+d)
   }
  }
  for(const tile of [...board.values()])for(const [a,b] of dirs){
   const y=tile.r+b
   put(tile.q+a+Math.floor(y/2),y,true)
  }
  return board
 }
 function scene(name,board,tint){
  const all=[...board.values()]
  for(const t of all){
   t.edges=neighbours(board,t)
   t.light=0;t.lamps=[]
  }
  for(const lamp of all.filter(t=>t.torch))for(const t of all){
   const d=distance(lamp,t)
   if(d<5&&clear(board,lamp,t)){
    t.light=Math.max(t.light,1-d/5)
    t.lamps.push(lamp)
   }
  }
  return {name,board,tint,mosaics:all.filter(t=>t.mosaic),start:board.get('0,0'),count:all.filter(t=>!t.wall).length,
   width:Math.max(...all.map(t=>Math.abs(t.x)))+1.5,height:Math.max(...all.map(t=>Math.abs(t.y)))+2}
 }
 const maps=[scene('Храм кристаллов',tiles,0),scene('Янтарные своды',dungeon(false),1),scene('Ледяные катакомбы',dungeon(true),2),scene('Двор замка',Yard.board(),3)]
 // Columns are offset by half a hex on odd rows. Each pair marks a walkable
 // stretch of the painting, from north to south (rows -8 to +8).
 function landscape(name,tint,art,startCol,lanes,gems,foes){
  const board=new Map()
  for(let r=-8;r<=8;r++)for(let col=-12;col<=12;col++){
   const row=lanes[r+8],q=col-Math.floor(r/2),id=key(q,r)
   const wall=!row.some((left,i)=>i%2===0&&col>=left&&col<=row[i+1])
   const x=root3*(q+r/2),y=r*1.5
   const water=wall&&art==='bridge'&&Math.abs(x)<7.4
   const relic=gems.findIndex(([a,b])=>a===col&&b===r)
   board.set(id,{id,q,r,x,y,wall,water,relic,daylight:true,seed:(q+80)*967+(r+80)*313})
  }
  const area=scene(name,board,tint)
  // Pixel (768,496) is the centre of the playing field on both 1536x1024 images.
  return {...area,art,width:768/36,height:528/36,start:board.get(key(startCol,0)),
   homes:foes.map(([col,r,type])=>[col-Math.floor(r/2),r,type])}
 }
 const outdoors=[
  landscape('Солнечная поляна',5,'forest',0,[
   [],[-4,1],[-6,6],[-8,5],[-9,6],[-11,9],[-10,10],[-12,11],[-11,11],
   [-11,10],[-10,10],[-9,9],[-7,9],[-6,9],[-6,8],[-3,6],[]
  ],[[-6,-5],[9,-1],[-4,5]],[[3,-1,4],[-6,1,1],[0,5,3],[4,-5,4],[-8,-2,0],[8,4,2]]),
  landscape('Каменный мост',6,'bridge',-5,[
   [],[-8,-5,5,8],[-9,-5,5,9],[-10,-5,4,9],[-10,-5,4,10],[-11,-6,4,10],
   [-11,-7,7,11],[-12,11],[-11,11],[-12,11],[-11,-7,7,11],[-11,-6,5,10],
   [-10,-5,5,10],[-10,-6,5,9],[-10,-5,6,9],[-9,-6,6,7],[]
  ],[[-7,-6],[8,-5],[7,6]],[[0,0,0],[-8,3,4],[-6,-4,3],[6,0,1],[7,-3,0],[8,4,4]])
 ]
 const town=landscape('Тихая Пристань',7,'town',-1,[
  [],[],[],[],[-4,2],[-6,2],[-7,3],[-12,8],[-11,8],
  [-8,5],[-7,4],[-9,3],[-5,-3,0,1],[],[],[],[]
 ],[],[])
 town.town=true
 const atlas=new Map([...maps,...outdoors,town].map(a=>[a.tint,a]))
 const runIndex=4,runName='Блуждающие залы'
 // The seed is the save file for the layout. Use only this PRNG for generation.
 function generate(runSeed){
  let state=runSeed
  function roll(limit){
   state=(state+0x6d2b79f5)>>>0
   let n=Math.imul(state^(state>>>15),state|1)
   n^=n+Math.imul(n^(n>>>7),n|61)
   return Math.floor(((n^(n>>>14))>>>0)*limit/4294967296)
  }
  const board=new Map(),centers=[],frontier=[],rooms=9+roll(6),stride=12
  function put(q,r,wall=false){
   const id=key(q,r)
   if(!board.has(id))board.set(id,{q,r,id,x:root3*(q+r/2),y:1.5*r,wall,relic:-1,seed:(q+80)*967+(r+80)*313})
   return board.get(id)
  }
  function connect(a,b){
   const dq=(b.q-a.q)/stride,dr=(b.r-a.r)/stride
   for(let i=1;i<stride;i++)put(a.q+i*dq,a.r+i*dr)
  }
  // Attach every room to an existing room before adding optional shortcuts.
  function chamber(q,r,parent){
   const center=put(q,r),radius=parent?3+roll(3):4
   if(centers.length%2===0)center.mosaic=radius*1.9
   centers.push(center)
   const axis=roll(3)
   for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
    const d=Math.max(Math.abs(a),Math.abs(b),Math.abs(a+b))
    if(d>radius||d===radius&&Math.abs([a,b,a+b][axis])===radius)continue
    put(q+a,r+b)
   }
   if(parent)connect(parent,center)
   for(const [a,b] of dirs){
    const x=q+a*stride,y=r+b*stride,other=board.get(key(x,y))
    if(other){
     if(other!==parent&&roll(4)===0)connect(other,center)
    }else if(Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))<=stride*2){
     frontier.push([x,y,center])
    }
   }
   const [a,b]=dirs[roll(3)]
   for(const sign of [-1,1])put(q+sign*a*(radius-1),r+sign*b*(radius-1)).torch=true
  }
  chamber(0,0)
  while(centers.length<rooms){
   const [q,r,parent]=frontier.splice(roll(frontier.length),1)[0]
   if(!board.has(key(q,r)))chamber(q,r,parent)
  }
  for(const tile of [...board.values()])for(const [a,b] of dirs)put(tile.q+a,tile.r+b,true)
  const area=scene(runName,board,runIndex)
  const homes=centers.map(({q,r})=>{
   const i=roll(6),[a,b]=dirs[i],[x,y]=dirs[(i+1)%6]
   return [q+a+x,r+b+y,roll(6)]
  })
  const candidates=centers.slice(1)
  let exit,far=0
  for(const center of candidates){
   const steps=route(area.start,center).length
   if(steps>far){exit=center;far=steps}
  }
  exit.gate=true
  candidates.splice(candidates.indexOf(exit),1)
  for(let i=0;i<3;i++)candidates.splice(roll(candidates.length),1)[0].relic=i
  return {...area,rooms,runSeed,exit,homes}
 }
 // Home cells are stable across devices. The castle yard is reserved for practice.
 function homes(area){
  if(area.homes)return area.homes
  if(area.tint===3)return []
  if(area.tint===0)return [[2,-1,3],[-5,1,0],[4,1,1],[0,-6,2],[1,5,4],[-3,6,3]]
  const rows=area.tint===1?1:2
  const types=rows===1?[0,1,4,0,5,3,1,4,0,2,5,3,4,1,2]:[3,2,3,4,1,3,0,2,3,4,1,3,3,2,0,3,2,4,3,0,2,1,3,4,2]
  const cells=[]
  for(let y=-rows;y<=rows;y++)for(let x=-2;x<=2;x++){
   const r=12*y-1
   cells.push([13*x+(x<0?-1:1)-Math.floor(r/2),r,types[cells.length]])
  }
  return cells
 }
 function spawn(area,origin,won=()=>false){
  const roster=new Map()
  for(const [q,r,type] of homes(area)){
   // Reserved UUIDv8 namespace. A normal sparring win uses a random UUIDv4.
   const suffix=[area.tint,q+100,r+100].map(v=>String(v).padStart(4,'0')).join('')
   const winId=area.tint===runIndex
    ?'7269746d-6d61-8001-a000-'+area.runSeed.toString(16).padStart(8,'0')+[q+100,r+100].map(v=>v.toString(16).padStart(2,'0')).join('')
    :'7269746d-6d61-8000-a000-'+suffix
   if(won(winId))continue
   const home=area.board.get(key(q,r))
   // A saved game from before encounters can already be standing on this hex.
   const tile=[home,...home.edges].find(t=>t!==origin&&!t.wall&&!t.torch&&!t.gate&&t.relic<0&&!roster.has(t))
   if(tile)roster.set(tile,{tile,type,winId})
  }
  return roster
 }
 function sees(board,origin,t,dark,torch=false){
  const d=distance(origin,t)
  return d<=Math.max(12,dark)&&(t.daylight||d<=(torch==='lantern'?10:torch?8:5)||d<=dark||t.light>0)&&clear(board,origin,t)
 }
 function sight(board,origin,dark,torch=false){
  const lit=new Set()
  if(dark===true)dark=12
  const limit=Math.max(12,dark)
  for(let q=-limit;q<=limit;q++)for(let r=-limit;r<=limit;r++){
   const t=board.get(key(origin.q+q,origin.r+r))
   if(!t)continue
   if(sees(board,origin,t,dark,torch))lit.add(t)
  }
  return lit
 }
 function route(from,to,known,blocked){
  if(!from||!to||to.wall)return []
  const queue=[from],via=new Map([[from,null]])
  for(const n of queue){
   if(n===to){
    const path=[]
    for(let t=n;t!==from;t=via.get(t))path.push(t)
    return path.reverse()
   }
   for(const t of n.edges){
    if(t===blocked||blocked?.has?.(t)||known&&!known.has(t))continue
    if(t&&!t.wall&&!via.has(t)){via.set(t,n);queue.push(t)}
   }
  }
  return []
 }
 const mapKey=(id,index)=>'ritm-map-'+id+(index?':'+index:'')
 const readMap=(id,index)=>{
  try{
   const saved=JSON.parse(localStorage.getItem(mapKey(id,index)))
   if(Array.isArray(saved))return saved
  }catch{}
  return []
 }
 const validSeed=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff
 const savedSeed=id=>readMap(id,runIndex)[3]
 const packKey=id=>'ritm-pack-'+id
 function readPack(id,hero){
  let data
  try{data=JSON.parse(localStorage.getItem(packKey(id)))}catch{}
  const potions=data?.potions,bundle=Yard.ammunition(hero)
  const claimed=Array.from({length:atlas.size+1},(_,i)=>Number(data?.claimed?.[i])&7)
  return {lit:data?.lit===true,potions:Number.isSafeInteger(potions)&&potions>=0?potions:2,
   ammoKind:bundle?.name,ammo:bundle?.name===data?.ammoKind&&Number.isSafeInteger(data?.ammo)&&data.ammo>=0?data.ammo:(bundle?.size??0)*2,
   town:Settlement.restore(data?.town),claimed,seed:validSeed(data?.seed)?data.seed:null}
 }
 function forget(id){
  localStorage.removeItem(packKey(id))
  for(const index of [...atlas.keys(),runIndex])localStorage.removeItem(mapKey(id,index))
  localStorage.removeItem('ritm-scene-'+id)
 }
 function view(canvas,info,won=()=>false,markers=()=>{},sounds){
  const c=canvas.getContext('2d'),avatar=document.createElement('canvas')
  let hero,store,place=start,seen=0,zoom=1,cx=0,cy=0,w=0,h=0,size=0,focus=true
  let path=[],begin=0,frame=0,drag=null,hover=null
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const sequence=[],labels=[]
  let finalMessage
  // Each event records its own starting state. The next event (or the live
  // duel at the end) supplies the health bars immediately after impact.
  function capture(fight){
   return {pos:fight.pos,enemy:fight.enemy,round:fight.round,unit:fight.unit,
    other:fight.seeOther()&&{enemy:fight.other.enemy,unit:fight.other.unit,enemyHP:fight.other.enemyHP},
    hp:fight.form||fight.hp,max:fight.form?fight.formMax:fight.max,enemyHP:fight.enemyHP}
  }
  function trackEnemy(fight,to,fromSeen,toSeen){
   if(!fromSeen&&!toSeen)return
   if(reduced.matches){sounds?.step(true);return}
   sequence.push({...capture(fight),from:fight.enemy,to,fromSeen,toSeen,duration:155})
  }
  function showNumber(fx,time){
   const caption=CombatFX.caption(fx)
   if(!caption)return
   labels.push({...caption,time})
   if(labels.length>6)labels.shift()
  }
  function effect(before,event,from,to){
   if(!w||!h)return
   const fx=CombatFX.plan({...event,from,to},distance(from,to))
   if(reduced.matches){
    sounds?.instant(fx)
    showNumber(fx,performance.now())
    if(!frame&&labels.length)frame=requestAnimationFrame(tick)
    return
   }
   sequence.push({...before,fx,duration:fx.duration})
  }
  function trackHit(fight,event){
   effect(capture(fight),event,event.source==='foe'?fight.enemy:fight.pos,event.target==='foe'?fight.enemy:fight.pos)
  }
  const moving=()=>!!(path.length||sequence.length)
  const between=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
  const screen=t=>[w/2+(t.x-cx)*size,h/2+(t.y-cy)*size]
  const clamp=(value,limit)=>Math.max(-limit,Math.min(value,limit))
  let preview=[],target,weapon,mods,terrain,heroHP
  const dummyMax=20,dummyHP=new Map()
  const health=t=>dummyHP.get(t)??dummyMax
  function healthBar(x,y,hp,max,friendly){
   const full=size>=21||friendly&&size>=16
   const width=full?Math.min(54,Math.max(34,size*1.46)):Math.max(11,size*1.34)
   const height=full?19:6
   x=Math.max(width/2+2,Math.min(w-width/2-2,x))
   const left=Math.round(x-width/2),top=Math.max(2,Math.round(y-height-2))
   c.save()
   c.fillStyle='#101723f5'
   c.fillRect(left,top,width,height)
   c.fillStyle='#55363b'
   c.fillRect(left+2,top+height-5,width-4,3)
   c.fillStyle=friendly?'#4df2b8':'#ff7363'
   c.fillRect(left+2,top+height-5,(width-4)*hp/max,3)
   if(full){
    c.fillStyle='#fff';c.font='bold 11px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText(hp+'/'+max,x,top+7.5)
   }
   c.restore()
  }
  let area=maps[1],vision=new Set(),explored=new Set(),player
  let pack,pendingLoot=0
  const snapshot=()=>readPack(player,hero)
  const ammunition={
   get count(){return pack.ammo},
   spend(){
    const next=snapshot()
    if(!next.ammo){pack=next;return false}
    next.ammo--
    storePack(next)
    return true
   }
  }
  function storePack(next){
   localStorage.setItem(packKey(player),JSON.stringify(next))
   pack=next
  }
  // Track rewards with their map and seed. Loading a map cannot award a second vial.
  function collect(){
   if(!seen||area.tint===3)return 0
   const i=area.tint
   if((!area.exit||area.runSeed===pack.seed)&&!(seen&~pack.claimed[i]))return 0
   const next=snapshot()
   if(area.exit&&next.seed!==area.runSeed){
    next.claimed[i]=0;next.seed=area.runSeed
   }
   const gained=crystalCount(seen&~next.claimed[i])
   next.claimed[i]|=seen
   next.potions+=gained
   Settlement.advance(next.town,'gems',gained)
   storePack(next)
   return gained
  }
  function trade(action,id){
   if(!hero||!area.town||duel||path.length)return
   const next=snapshot()
   const result=Settlement.transact(next,action,id,Yard.ammunition(hero))
   if(!result)return 'Предложение изменилось. Проверьте запас и цену.'
   try{storePack(next)}
   catch{return 'Не удалось сохранить покупку или задание. Изменения отменены.'}
   note()
   return result
  }
  function progress(id){
   const next=snapshot()
   if(Settlement.advance(next.town,id))storePack(next)
  }
  function supper(){
   const next=snapshot()
   if(!next.town.meal)return 0
   next.town.meal=false
   try{storePack(next);return 5}
   catch{return 0}
  }
  const lightSource=()=>pack.lit&&(pack.town.lantern?'lantern':true)
  function inventory(){
   return {lit:pack.lit,potions:pack.potions,town:pack.town,ammo:pack.ammo,bundle:Yard.ammunition(hero),crystals:area.tint===3||area.town?null:seen,
    reason:!pack.potions?'Зелья закончились':!duel?'Можно выпить в бою':duel.potionReason()}
  }
  function toggleTorch(){
   if(!hero||moving()||duel?.saving||duel?.result)return
   try{
    storePack({...snapshot(),lit:!pack.lit})
   }catch{return note('Не удалось сохранить инвентарь.')}
   reveal()
   if(selected&&!vision.has(selected.tile))selected=null
   if(duel&&preview.length)preview=[]
   const message=pack.town.lantern?(pack.lit?'Фонарь зажжён · свет до 50 фт.':'Фонарь погашен.'):(pack.lit?'Факел зажжён · свет до 40 фт.':'Факел погашен.')
   if(!duel)persist(message)
   else note(message)
   draw(performance.now())
  }
  function drink(){
   if(!hero||!duel||moving()||duel.saving)return
   try{
    const used=duel.drink(()=>{
     const next=snapshot()
     if(!next.potions)return false
     next.potions--;storePack(next)
     return true
    })
    if(used)cancel(duel.last)
    else note(duel.potionReason()||'Зелья закончились.')
   }catch{note('Не удалось сохранить инвентарь.')}
  }
  function reveal(){
   vision=area.tint===3?new Set(area.board.values()):sight(area.board,place,Realm.vision(hero),lightSource())
   for(const t of area.art?area.board.values():vision)explored.add(t)
  }
  function saveMap(){
   const data=[place.id,seen,[...explored].map(t=>t.id)]
   if(area.exit){
    if(savedSeed(player)!==area.runSeed)throw Error('Поход уже завершён или заменён')
    data.push(area.runSeed)
   }
   localStorage.setItem(store,JSON.stringify(data))
   return collect()
  }
  function persist(message){
   try{
    pendingLoot+=saveMap()
    const loot=pendingLoot
    if(!path.length&&pendingLoot){
     message='Найден кристалл · лечебное зелье +'+pendingLoot+'.'
     pendingLoot=0
    }
    note(message)
    return loot
   }catch{note('Не удалось сохранить карту.')}
  }
  let duel,sheet,returnTo,selected,paired=false,reinforce=false
  let roster=new Map(),exitPrompt=false
  const sprites=new Map()
  function sprite(type){
   if(!sprites.has(type)){
    const icon=document.createElement('canvas')
    drawFoe(icon,type);sprites.set(type,icon)
   }
   return sprites.get(type)
  }
  function paintToken(image,x,y,side){
   c.save()
   c.imageSmoothingEnabled=true
   c.imageSmoothingQuality='high'
   c.drawImage(image,x,y,side,side)
   c.restore()
  }
  function visibleFoes(){
   if(area.tint===3)return []
   return [...roster.values()].filter(e=>e!==duel?.encounter?.foe&&vision.has(e.tile))
  }
  function enemies(){
   if(duel||area.tint===3)return null
   return visibleFoes().map(e=>({...Duel.opponent(sheet.level,e.type),tile:e.tile,feet:distance(place,e.tile)*5}))
    .sort((a,b)=>a.feet-b.feet)
  }
  function reinforcement(foe){
   if(!reinforce)return null
   return foe.tile.edges.find(t=>t&&!t.wall&&t!==place&&!roster.has(t)&&vision.has(t)&&t!==area.exit)??null
  }
  function selectFoe(foe,loot=0){
   selected=foe;preview=[];target=null;hover=null
   const o=Duel.opponent(sheet.level,foe.type)
   note(o.name+(reinforcement(foe)?' × 2':reinforce?' · нет места для второго врага':'')+' · '+o.hp+' ОЗ · КД '+o.ac+' · '+distance(place,foe.tile)*5+' фт · +'+o.reward+' XP'+(loot?' · Зелье +'+loot:''))
   draw(performance.now())
  }
  function engage(foe){
   if(!foe||duel||path.length||!vision.has(foe.tile)||roster.get(foe.tile)!==foe)return
   if(won(foe.winId)){roster.delete(foe.tile);cancel('Этот противник уже побеждён.');return}
   const blocked=new Set(roster.keys())
   blocked.delete(foe.tile)
   const encounter={origin:place,tile:foe.tile,reinforcement:reinforcement(foe),winId:foe.winId,foe,blocked,get torch(){return lightSource()}}
   resetMotion()
   duel=Yard.duel(hero,sheet,area.board,foe.type,undefined,paired,encounter,supper(),combatView)
   focus=true;zoom=1;hover=null
   cancel()
  }
  function award(fight,fresh=true){
   if(!fight.encounter||fight!==duel||!fight.awarded||!roster.has(fight.encounter.tile))return
   roster.delete(fight.encounter.tile)
   // Save the victorious position only after the victory record is durable.
   try{
    if(fresh)progress('patrol')
    return saveMap()
   }catch{fight.log.unshift('Не удалось сохранить положение на карте.')}
  }
  function startFight(type=0,paired=false,second=false){
   if(!hero||moving()||area.tint!==3)return
   if(!duel)returnTo=maps.indexOf(area)
   area=scene('Поединок',Yard.board(true),3)
   resetMotion()
   duel=Yard.duel(hero,sheet,area.board,type,undefined,paired,null,supper(),{...combatView,second})
   place=duel.pos;zoom=1;focus=true;hover=null
   explored=new Set(area.board.values())
   cancel()
  }
  function stepOnMap(){
   if(place.relic>=0)seen|=1<<place.relic
   reveal()
  }
  function play(action){
   if(!duel||moving()||preview.length||duel.saving)return
   if(action==='exit'||action==='retry'){
    if(!duel.encounter){
     if(action==='exit')loadMap(returnTo)
     else startFight(duel.enemyType,duel.paired,duel.group)
    }else{
     const id=duel.encounter.winId,retry=action==='retry'&&duel.result==='Поражение'
     loadMap(area.tint)
     if(retry)engage([...roster.values()].find(e=>e.winId===id))
    }
    return
   }
   if(duel.result)return
   if(action==='end')duel.end()
   else if(action==='melee'||action==='ranged')duel.shoot(action)
   else duel.tactic(action)
   place=duel.pos
   if(duel.encounter)stepOnMap()
   focus=true
   cancel()
  }
  function newDungeon(){
   if(!hero||duel)return
   let seed=crypto.getRandomValues(new Uint32Array(1))[0]
   if(seed===savedSeed(player))seed=(seed+1)>>>0
   // Replace a run atomically. A storage error must not discard the previous map.
   try{
    localStorage.setItem(mapKey(player,runIndex),JSON.stringify(['0,0',0,[],seed]))
   }catch{return note('Не удалось сохранить новое подземелье. Проверьте свободное место.')}
   loadMap(runIndex)
  }
  const crystalCount=(bits=seen)=>bits.toString(2).split('1').length-1
  function finishRun(){
   const n=crystalCount()
   try{
    if(savedSeed(player)===area.runSeed){
     progress('escape')
     localStorage.removeItem(store)
    }
   }catch{return note('Не удалось завершить поход. Попробуйте ещё раз.')}
   loadMap(3)
   note('Вы вернулись во двор замка. Поход завершён · кристаллы '+n+' из 3.')
  }
  function guide(){
   if(!hero||duel||!area.exit||path.length)return
   selected=null;target=null;hover=null;focus=true;zoom=1
   exitPrompt=place===area.exit
   const way=route(place,area.exit,null,roster)
   preview=[]
   for(const step of way){
    if(!explored.has(step)||preview.length===6)break
    preview.push(step)
   }
   note(exitPrompt?'':preview.length?'До выхода '+way.length*5+' фт · подсвечен ближайший участок пути.':'Путь перекрыт. Осмотритесь вокруг.')
   draw(performance.now())
  }
  const combatView={onEnemyStep:trackEnemy,onEffect:trackHit,ammoStore:ammunition}
  function resetMotion(){
   sounds?.stop()
   cancelAnimationFrame(frame);frame=0
   sequence.length=labels.length=0;finalMessage=undefined
  }
  function loadMap(index){
   const [loc,n,known,seed]=readMap(player,index)
   if(index===runIndex&&!validSeed(seed))return loadMap(3)
   selected=duel=null;pendingLoot=0
   resetMotion()
   fingers.clear();drag=null
   target=null;preview=[]
   area=index===runIndex?generate(seed):atlas.get(index)
   place=area.start;seen=0;zoom=1;focus=true;path=[];hover=null
   store=mapKey(player,index)
   explored=new Set()
   try{
    const old=area.board.get(loc)
    if(old&&!old.wall)place=old
    if(Number.isInteger(n)&&n>=0&&n<=7)seen=n
    if(Array.isArray(known))for(const id of known)if(area.board.has(id))explored.add(area.board.get(id))
    localStorage.setItem('ritm-scene-'+player,String(index))
   }catch{}
   exitPrompt=place===area.exit
   roster=spawn(area,place,won)
   reveal();resize();persist()
  }
  const fit=()=>area.tint===3?Math.min(w/29.5,h/20):Math.min(w/(2*area.width),h/(2*area.height))
  // Frame the five training posts, including their health bars, on a narrow screen.
  const narrowYard=()=>area.tint===3&&w<=500&&w<h
  const baseSize=()=>area.town?Math.min(w/25,h/25):area.art?Math.max(21,Math.min(w/22,h/19)):narrowYard()?Math.max(21,w/16.25):Math.max(26,Math.min(w/13,h/13))
  function resize(){
   if(!hero||!canvas.clientWidth||!canvas.clientHeight)return
   if(drag){fingers.clear();drag=null}
   w=canvas.clientWidth;h=canvas.clientHeight
   // Retain 3x density on phones without allocating a 3x desktop map.
   const dpr=Math.min(devicePixelRatio||1,w*h<=480000?3:2)
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
   c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=false
   draw(performance.now())
  }
  function poly(points,fill,stroke,width=1){
   c.beginPath()
   points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
   c.closePath()
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  const corners=dirs.map((_,i)=>[Math.cos(i*Math.PI/3-Math.PI/2),Math.sin(i*Math.PI/3-Math.PI/2)])
  function hex(x,y,r,fill,stroke,width){
   poly(corners.map(([a,b])=>[x+a*r,y+b*r]),fill,stroke,width)
  }
  function glow(x,y,r,color){
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,color);g.addColorStop(1,'transparent')
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function crystal(x,y,u,lit){
   const top=[x,y-u],bottom=[x,y+u*.5],mid=[x,y-u*.12],left=[x-u*.41,y-u*.3],right=[x+u*.41,y-u*.3]
   glow(x,y,u*2,lit?'#62ffcd99':'#a16aff99')
   poly([top,left,mid],lit?'#c5ffef':'#e7d6ff')
   poly([top,mid,right],lit?'#61f2df':'#b899ff')
   poly([left,mid,bottom],lit?'#0db1aa':'#8463eb')
   poly([mid,right,bottom],lit?'#117c94':'#5639b3')
  }
  function stairs(){
   glow(0,-.28,2.25,'#ffb339bb')
   // Stone arch, sunlight and widening steps, all in local hex coordinates.
   for(const [r,fill] of [[.68,'#201d27'],[.61,'#e6af5a'],[.5,'#714432'],[.44,'#fff4b8']]){
    c.beginPath()
    c.arc(0,-.16,r,Math.PI,2*Math.PI)
    c.lineTo(r,.42);c.lineTo(-r,.42);c.closePath()
    c.fillStyle=fill;c.fill()
   }
   for(let j=0;j<4;j++){
    const w=.3+j*.117,y=.02+j*.16
    c.fillStyle='#52372b';c.fillRect(-w,y,w*2,.18)
    c.fillStyle=j===0?'#fffdf0':'#ffdc8c';c.fillRect(-w,y,w*2,.084)
   }
   poly([[-.13,-.88],[.13,-.88],[.08,-.61],[-.08,-.61]],'#fff4b5')
   poly([[-.24,-.25],[0,-.51],[.24,-.25],[.09,-.25],[.09,-.07],[-.09,-.07],[-.09,-.25]],'#8c5029')
  }
  let grid=true
  try{grid=localStorage.getItem('ritm-hex-grid')!=='off'}catch{}
  function outline(x,y,day,live=true){
   const line=Math.min(1.1,Math.max(.55,size/22))
   hex(x,y,size,null,day?'#121b25a6':'#081528ba',line)
   if(size>=15)hex(x,y+line,size,null,live?'#fff9d56b':'#b7c4d62b',line*.7)
  }
  let handTorch
  function draw(time=0){
   if(!hero||!w||!h)return
   size=Math.max(fit(),baseSize()*zoom)
   if(zoom===0)size=fit()
   const cue=sequence[0],fx=cue?.fx,step=fx?null:cue
   const phase=Math.max(0,Math.min(1,(time-begin)/(cue?.duration??125)))
   const t=!cue&&path.length?phase:0
   const position=cue?.pos||between(place,path[0]||place,t)
   const bars=(cue?.landed?sequence[1]:cue)||duel
   let foePosition
   if(fx){
    if(fx.seen)foePosition=cue.enemy
   }else if(step){
    // Change visibility at the hex boundary, without showing a hidden endpoint.
    if(phase<.5?step.fromSeen:step.toSeen)foePosition=between(step.from,step.to,phase)
   }else if(duel?.canSee())foePosition=duel.enemy
   const other=cue?cue.other:duel?.seeOther()?duel.other:null
   if(focus){
    cx=position.x;cy=position.y
    // A half-hex dead zone keeps both outside targets visible on the first step.
    const aim=foePosition||selected?.tile
    if(aim&&zoom===1){
     const third=other?.enemyHP?other.enemy:aim
     const left=Math.min(position.x,aim.x,third.x),right=Math.max(position.x,aim.x,third.x)
     const top=Math.min(position.y,aim.y,third.y),bottom=Math.max(position.y,aim.y,third.y)
     cx=(left+right)/2;cy=(top+bottom)/2
     size=Math.min(duel?Math.max(size,Math.min(w,h)/9):size,(w-20)/(right-left+2),(h-44)/(bottom-top+2.5))
    }else if(area.exit&&!duel&&zoom===1&&(preview.length||path.length)){
     // Keep the whole suggested leg in view, even around a corner on a phone.
     let left=cx,right=cx,top=cy,bottom=cy
     for(const tile of preview.length?preview:path){
      left=Math.min(left,tile.x);right=Math.max(right,tile.x)
      top=Math.min(top,tile.y);bottom=Math.max(bottom,tile.y)
     }
     cx=(left+right)/2;cy=(top+bottom)/2
     size=Math.min(size,w/(right-left+2.6),h/(bottom-top+3.8))
    }else if(narrowYard()&&zoom===1)cx-=clamp(cx-root3/2,root3/2)
   }
   if(!zoom){cx=0;cy=0}
   cx=clamp(cx,Math.max(0,area.width-w/(2*size)));cy=clamp(cy,Math.max(0,area.height-h/(2*size)))
   const [px,py]=screen(position)
   const u=Math.max(18,size*1.45)
   const motion=fx?CombatFX.pose(fx,time-begin,screen,u):null
   c.fillStyle='#090e20';c.fillRect(0,0,w,h)
   glow(w*.44,h*.44,Math.max(w,h)*.75,'#30537377')
   for(let i=0;i<140;i++){
    c.fillStyle=i%3?'#99c6fa44':'#9e79ff77';c.fillRect((i*593)%w,(i*i*373)%h,1.5,1.5)
   }
   const left=w/2-cx*size,top=h/2-cy*size
   if(area.town)markers(left,top,size,w,h)
   if(area.tint===3||area.art){
    if(!BattleArt.picture(c,area,left,top,size)&&area.tint===3){
     terrain??=Yard.terrain()
     c.drawImage(terrain,left-14*size,top-10*size,size*28,size*20)
    }
    for(const tile of explored){
     if(tile.wall&&!tile.ac)continue
     const [x,y]=screen(tile)
     if(x< -size||x>w+size||y< -size||y>h+size)continue
     const chosen=target===tile
     if(grid)outline(x,y,true)
     if(chosen||tile===hover||path.includes(tile))hex(x,y,size*.94,chosen?'#ef622f75':'#fff8bb55',chosen?'#fff0a0':'#a8ffeb',chosen?3:1.5)
     if(tile.ac){
      c.save();c.translate(x,y);c.scale(size,size);Yard.dummy(c);c.restore()
     }else if(tile.relic>=0){
      hex(x,y,size*.67,'#30234ec4','#e4d3ff',1.3)
      crystal(x,y,Math.max(7,size*.9),seen&(1<<tile.relic))
     }
    }
   }else{
   const visible=[],mapMode=size<10
   for(const tile of explored){
    const [x,y]=screen(tile)
    if(x< -2*size||x>w+size*2||y< -size*2||y>h+size*2)continue
    const live=vision.has(tile)
    visible.push([tile,x,y,live,live?tile.light:0])
   }
   const painted=!mapMode&&BattleArt.dungeon(c,area,left,top,size,visible,corners)
   const cold=area.tint===2,moss=!!area.exit
   // The gradient follows the animated pawn. Clip it to visible hexes to keep the fog intact.
   const reach=pack.town.lantern?10:8
   let firelight
   if(pack.lit&&!mapMode){
    firelight=c.createRadialGradient(px,py,0,px,py,size*root3*(reach+.6))
    firelight.addColorStop(0,'#ffe28f9b')
    firelight.addColorStop(.41,'#ffa53951')
    firelight.addColorStop(.67,'#f8873424')
    firelight.addColorStop(1,'#ff803000')
   }
   for(const [tile,x,y,live,warm] of visible){
    const d=distance(place,tile)
    if(mapMode){
     hex(x,y,size*1.05,tile.wall?'#111827':live?'#79b8b1':'#465575')
    }else if(!tile.wall){
     const shade=live?d>4?'#1013294a':'#10132910':'#101935bc'
     hex(x,y,size*1.004,painted?shade:live?'#44445a':'#242d40')
     if(live){
      c.save();c.clip()
      for(const lamp of tile.lamps){
       const [lx,ly]=screen(lamp)
       const fire=c.createRadialGradient(lx,ly,0,lx,ly,size*7.5)
       fire.addColorStop(0,'#ffbb57a6');fire.addColorStop(.42,'#ff823034');fire.addColorStop(1,'#ff663300')
       c.fillStyle=fire;c.fill()
      }
      if(firelight&&d<=reach){c.fillStyle=firelight;c.fill()}
      else if(d<4)glow(px,py,size*5.5,'#69eedb22')
      c.restore()
     }
     if(grid)outline(x,y,false,live)
    }
    if(path.includes(tile)||tile===hover&&!tile.wall)hex(x,y,size*.84,'#47d9bd35','#6be8d1',1.5)
    if(tile.relic>=0||tile.gate)hex(x,y,size*.77,'#151c35',tile.gate?'#ecba65':'#b594fd',1.8)
   }
   for(const [tile,x,y,live,warm] of visible){
    if(mapMode&&tile.relic<0&&!tile.gate)continue
    c.save();c.translate(x,y);c.scale(mapMode?Math.max(6,size):size,mapMode?Math.max(6,size):size)
    if(!live)c.globalAlpha=.62
    if(tile.wall&&area.tint){
     hex(0,.08,1,'#070d19')
     hex(0,-.08,.97,moss?'#193131':cold?'#29405a':'#352938')
     hex(0,-.27,.96,live?(moss?'#69978b':cold?'#547893':'#77605a'):'#354053',warm?'#f6ba71':'#8497ad',.037)
     hex(0,-.27,.78,moss?'#304f50':cold?'#324e67':'#48383c','#16192999',.04)
     c.fillStyle='#0b122455'
     c.fillRect(-.65,-.28,1.3,.055)
     c.fillRect(tile.seed%2?.25:-.25,-.85,.05,.57)
     c.fillRect(tile.seed%2?-.25:.25,-.25,.05,.57)
     if(firelight&&live&&distance(place,tile)<=reach)hex(0,-.27,.96,'#ff963428','#ffca7b',.045)
     if(moss&&live&&tile.seed%3){
      const x=tile.seed%2?-.37:.37
      for(let i=0;i<4;i++){
       const y=(tile.seed+i)%5*.085-.85
       hex(x-.14+i*.1,y,.145,'#4c7050')
       hex(x-.14+i*.1,y-.05,.105,i%2?'#93b969':'#668d4d')
      }
     }
    }else if(tile.wall){
     hex(0,.1,.84,'#0d1525')
     hex(0,.02,.72,'#464960','#766f82',.03)
     for(const a of [-.45,-.15,.15,.45]){
      c.fillStyle=a<0?'#34364e':'#282c41';c.fillRect(a-.13,-.87,.26,1.03)
     }
     hex(0,-.58,.78,'#1a2035')
     hex(0,-.76,.78,'#545b73','#797e98',.038)
     hex(0,-.76,.52,'#353f58','#9493ab',.025)
     if(tile.seed%3===0)hex(0,-.76,.19,'#79bdcc')
    }else if(tile.torch&&live){
     glow(0,-.38,1.7,'#ffbe5eda')
     hex(0,.08,.39,'#1c1826','#ba8254',.05)
     poly([[-.18,0],[-.3,-.38],[-.1,-.77],[0,-.47],[.23,-.97],[.32,-.33],[.13,0]],'#ffa338')
     poly([[-.1,0],[.09,-.53],[.15,0]],'#fff5ad')
    }else if(tile.relic>=0)crystal(0,0,.95,seen&(1<<tile.relic))
    else if(tile===area.exit)stairs()
    else if(tile.gate){
     const lit=seen===7
     glow(0,0,1.6,lit?'#ffdb6899':'#8665e199')
     for(let i=0;i<3;i++)hex(0,-.14*i,.72-i*.12,'#172038',lit?'#ffe698':'#9176c8',.06)
     if(lit)crystal(0,-.1,.58,true)
    }
    c.restore()
   }
   }
   for(const tile of preview.length?preview:path){
    const [x,y]=screen(tile)
    if(tile===area.exit){
     hex(x,y,size*.98,null,'#ffe794',2)
     continue
    }
    hex(x,y,size*.86,'#126e6a99','#b1ffed',1.6)
    hex(x,y,size*(tile===preview.at(-1)?.35:.13),'#fff9c4')
   }
   hex(px,py,size*.92,'#418c8a4d','#94f9d8',2)
   const head=py-u*.61-Math.sin(t*Math.PI)*size*.12+(motion?.hy||0)
   const bodyX=px+(motion?.hx||0)
   for(const [i,tile] of (duel?.echoes||[]).entries()){
    const [x,y]=screen(tile)
    c.save()
    hex(x,y,size*.91,'#6887ff42','#b2caff',2)
    c.globalAlpha=.62
    paintToken(avatar,x-u*.5,y-u*.61,u,u)
    c.restore()
    c.fillStyle='#dbeaff';c.textAlign='center';c.font='bold 12px Arial'
    c.fillText('Эхо '+(i+1),x,y-u*.64)
   }
   paintToken(avatar,bodyX-u*.5,head,u,u)
   if(pack.lit&&size>=10){
    if(!handTorch){handTorch=document.createElement('canvas');drawItem(handTorch,'torch')}
    const side=Math.round(Math.max(14,u*.56)),x=Math.round(bodyX+u*.24),y=Math.round(head+u*.08)
    glow(x+side*.54,y+side*.3,side*.94,'#ffae4099')
    c.drawImage(handTorch,x,y,side,side)
   }
   if(area.tint===3)for(const tile of explored){
    if(!tile.ac)continue
    const [x,y]=screen(tile)
    const hp=bars?.dummy===tile?bars.dummyHP:health(tile)
    if(x>=0&&x<=w&&y>=0&&y<h+size)healthBar(x,y-size*1.14,hp,dummyMax,false)
   }
   for(const foe of visibleFoes()){
    const [x,y]=screen(foe.tile)
    if(x<0||x>w||y<0||y>h)continue
    const chosen=foe===selected
    c.save()
    if(duel)c.globalAlpha=.53
    if(size<12){
     hex(x,y,Math.max(4,size*.8),'#ef5748','#ffcf95',1)
    }else{
     const unit=Duel.opponent(sheet.level,foe.type)
     if(chosen)glow(x,y,size*1.8,'#ffbf5177')
     hex(x,y,size*.91,chosen?'#c95828b0':'#ab26334f',chosen?'#ffdf85':'#ff7462',chosen?3:1.7)
     paintToken(sprite(foe.type),x-u*.5,y-u*.61,u,u)
     if(!duel)healthBar(x,y-u*.61,unit.hp,unit.hp,false)
    }
    c.restore()
   }
   // Diagonal neighbours have overlapping bars at small zoom. Place the
   // lower token's bar below the portrait only when another token is above.
   const fighters=other?.enemyHP?[position,foePosition,other.enemy].filter(Boolean):[]
   const barY=(x,top)=>{
    const conflict=fighters.some(tile=>{
     const [tx,ty]=screen(tile)
     return Math.abs(tx-x)<Math.min(54,size*1.46)&&ty<top&&ty+u*.5>top-22
    })
    return conflict?top+u+23:top
   }
   const healthFor=unit=>bars.unit===unit?bars.enemyHP:bars.other?.enemyHP
   if(other&&healthFor(other.unit)>0){
    const [x,y]=screen(other.enemy),top=y-u*.61
    hex(x,y,size*.89,'#bd732d44','#f6bd64',1.5)
    paintToken(sprite(duel.enemyType),x-u*.5,top,u,u)
    healthBar(x,barY(x,top),healthFor(other.unit),duel.enemyMax,false)
   }
   if(foePosition&&(cue||!duel.encounter||duel.result!=='Победа')){
    const [x,y]=screen(foePosition)
    const top=y-u*.61-(step?Math.sin(phase*Math.PI)*size*.12:0)
    if(step?.fromSeen){
     const [sx,sy]=screen(step.from)
     c.save();c.globalAlpha=(1-phase)*.5
     hex(sx,sy,size*.8,'#bf463c44','#ff9a72',1.5)
     c.restore()
    }
    hex(x,y,size*.92,'#b3182866','#ff614d',3)
    paintToken(sprite(duel.enemyType),x-u*.5+(motion?.ex||0),top+(motion?.ey||0),u,u)
    if(x>=0&&x<=w&&y>=0&&y<h+size)healthBar(x,barY(x,top),healthFor((cue||duel).unit),duel.enemyMax,false)
   }
   if(motion)CombatFX.paint(c,motion)
   if(px>=0&&px<=w&&py>=0&&py<h+size)healthBar(px,barY(px,py-u*.61),bars?bars.form||bars.hp:heroHP,bars?bars.formMax||bars.max:heroHP,true)
   if(labels.length){
    const anchor=item=>item.target==='foe'?screen(duel?.group?item.tile:foePosition||item.tile):
     item.target==='dummy'?screen(item.tile):[px,py]
    CombatFX.labels(c,labels,anchor,u,w,h,time,reduced.matches)
   }
  }
  function runHint(){
   if(place===area.exit)return exitPrompt?'Золотая лестница · выход завершит поход.':'Вы у лестницы. Нажмите «К выходу», чтобы вернуться во двор.'
   if(path.length)return 'В пути…'
   return 'До золотой лестницы '+route(place,area.exit,null,roster).length*5+' фт · кристаллы по желанию.'
  }
  function note(message){
   const cue=sequence[0]
   if(cue){
    const fx=cue.fx
    const hint=fx?(fx.source==='foe'?duel.foe+' · ':'')+(fx.name||'Атака'):duel.foe+' перемещается…'
    info(0,area,0,hint,cue.dummy?'Атаковать':'',duel,true,cue.dummy?weapon:null,cue)
    return
   }
   if(duel){
    const jump=duel.turn.teleport
    const cost=jump&&preview.length?distance(place,preview[0])*5:preview.length*5
    const action=preview.length?(jump?cost>jump?'Вне досягаемости':(duel.turn.placeEcho?'Эхо · ':'Прыжок · ')+cost+' фт':cost>duel.left?'Не хватает хода':'Идти · '+cost+' фт'):''
    info(0,area,0,message||(duel.canSee()||duel.result?duel.last:'Враг вне поля зрения. Подойдите ближе.'),action,duel,!!path.length)
    return
   }
   const n=crystalCount()
   const hint=message||(area.town?(path.length?'В пути…':'Нажмите на вывеску или выберите «Места».'):area.art?(seen===7?'Все кристаллы собраны. Выберите следующую локацию в «Картах».':
    area.art==='bridge'?'Перейдите реку по мосту и найдите три кристалла.':'Найдите три кристалла на поляне и у руин.'):
    area.exit?runHint():area.tint===3?'Выберите клетку или манекен с мишенью.':
    place.gate&&seen===7?'Врата зажглись. Путь пройден!':seen===7?'Вернитесь к золотым вратам на севере.':visibleFoes().length?'Нажмите на противника в красной рамке или выберите «Враги».':'Найдите три кристалла и северные врата.')
   info(n,area,explored.size,hint,selected?'Вступить в бой':target?(inRange()?(health(target)?'Атаковать':'Восстановить'):'Вне досягаемости'):preview.length?'Идти · '+preview.length*5+' фт':exitPrompt?'Выйти во двор':'',null,!!path.length,target?weapon:null)
  }
  function inRange(){return distance(place,target)*5<=weapon.reach}
  function cancel(message){
   exitPrompt=false
   selected=null;preview=[];target=null;weapon=null
   playback(message)
  }
  function playback(message){
   finalMessage=message
   note(message)
   if(sequence.length){
    // Keep high-level multi-ray casts responsive without losing a hit.
    const total=sequence.reduce((sum,cue)=>sum+cue.duration,0)
    if(total>2200)for(const cue of sequence){
     if(!cue.fx)continue
     const ratio=Math.max(.42,2200/total)
     cue.fx.impact*=ratio
     cue.fx.duration*=ratio
     cue.duration=cue.fx.duration
    }
    begin=performance.now()
    cancelAnimationFrame(frame)
    tick(begin)
   }else draw(performance.now())
  }
  function go(t,style){
   if(!hero||moving()||duel?.result)return
   if(duel?.seeOther()&&t===duel.other.enemy){
    preview=[];play('swapTarget');return
   }
   if(duel&&duel.canSee()&&duel.enemy===t)return cancel(duel.foe+' · КД '+duel.enemyAC+' · '+duel.enemyHP+' ОЗ · '+duel.feet()+' фт')
   selected=null;preview=[];target=null;hover=null
   if(!explored.has(t))return cancel(area.art||area.tint===3?'Выберите клетку внутри карты.':'Сначала подойдите ближе к краю тумана.')
   if(roster.has(t)&&t!==duel?.encounter?.tile&&vision.has(t)){
    if(duel)return cancel('Завершите текущий бой, чтобы выбрать другую цель.')
    return selectFoe(roster.get(t))
   }
   if(t.ac){
    target=t
    const feet=distance(place,t)*5
    weapon=Yard.weapon(hero,mods,feet,style)
    if(weapon.unavailable)return note(weapon.name+' · Смените оружие или выберите заговор в разделе «Развитие».')
    note('Манекен · '+health(t)+'/'+dummyMax+' ОЗ · КД '+t.ac+' · '+feet+' фт · '+weapon.name+(weapon.disadvantage?' · помеха':'')+(inRange()?' · '+Realm.signed(weapon.bonus)+' к атаке':' · Подойдите на '+weapon.reach+' фт'))
   }else{
    if(t.wall)return cancel(t.water?'Реку можно пересечь по мосту.':'Проход закрыт. Выберите другую клетку.')
    if(t===place)return !duel&&place===area.exit?guide():cancel()
    if(duel?.echoes?.includes(t))return cancel('Эхо · сменить позицию можно в разделе «Тактика».')
    if(duel?.turn.teleport){
     if(duel.encounter&&!vision.has(t))return cancel('Прыжок возможен только в видимую клетку.')
     preview=[t]
     note((duel.turn.placeEcho?'Эхо · ':'Прыжок · ')+distance(place,t)*5+' из '+duel.turn.teleport+' фт')
     draw(performance.now());return
    }
    const blocked=new Set(visibleFoes().map(e=>e.tile))
    if(duel)blocked.add(duel.enemy)
    if(duel?.seeOther())blocked.add(duel.other.enemy)
    for(const tile of duel?.echoes||[])blocked.add(tile)
    preview=route(place,t,explored,blocked)
    const warn=duel&&preview.some((step,i)=>duel.risk(preview[i-1]||place,step))
    note(preview.length?'Путь · '+preview.length+' × 5 = '+preview.length*5+' фт'+(warn?' · Риск ответного удара':''):'Сначала разведайте путь.')
   }
   draw(performance.now())
  }
  let reaction
  function confirm(){
   if(!hero||moving())return
   if(selected){engage(selected);return}
   if(duel?.turn.teleport&&preview.length){
    if(duel.jump(preview[0])){
     place=duel.pos
     if(duel.encounter)stepOnMap()
     focus=true;cancel()
    }else cancel('Выберите другую клетку для прыжка.')
    return
   }
   if(target){
    if(!inRange())return
    if(!health(target)){
     dummyHP.delete(target)
     go(target)
     return
    }
    const results=Array.from({length:weapon.beams},()=>Yard.attack(weapon,target.ac))
    const damage=results.reduce((sum,a)=>sum+a.damage,0)
    for(const hit of results){
     const hp=health(target)
     effect({pos:place,hp:heroHP,max:heroHP,dummy:target,dummyHP:hp},
      {...weapon,source:'hero',target:'dummy',amount:hit.damage,miss:!hit.hit,crit:hit.crit,
       kind:weapon.spell?(hero.job===11?'силовой':hero.job===14?'психический':'огонь'):''},place,target)
     dummyHP.set(target,Math.max(0,hp-hit.damage))
    }
    const result=results.length>1?'Лучи · '+results.map(a=>a.damage).join(' + ')+' = '+damage+' урона':Yard.outcome(weapon,target.ac,results[0])
    playback(result+' · '+health(target)+'/'+dummyMax+' ОЗ')
    return
   }
   if(!duel&&exitPrompt&&!preview.length&&place===area.exit)return finishRun()
   if(!preview.length||duel&&preview.length*5>duel.left)return
   exitPrompt=false
   reaction=''
   path=preview;preview=[]
   if(duel)startStep()
   else note('В пути…')
   focus=true;hover=null;begin=performance.now()
   cancelAnimationFrame(frame)
   if(reduced.matches)while(path.length)arrive()
   tick(begin)
  }
  // Resolve a reaction on the departure tile before animating the step.
  function startStep(){
   if(path.length){
    const before=duel.reacted
    if(!duel.walk(path[0]))path=[]
    if(!before&&duel.reacted)reaction=duel.last
    if(sequence.length)finalMessage=reaction
   }
   note(path.length?'В пути…':reaction||'До цели '+duel.feet()+' фт · осталось '+duel.left+' фт движения')
  }
  function arrive(){
   if(duel){
    place=path.shift()
    sounds?.step()
    if(duel.encounter)stepOnMap()
    startStep()
    return
   }
   const previous=place
   if(roster.has(path[0])){
    const foe=roster.get(path[0])
    path=[];selectFoe(foe);return
   }
   place=path.shift()
   sounds?.step()
   stepOnMap()
   exitPrompt=place===area.exit
   const near=!exitPrompt&&visibleFoes().find(e=>distance(place,e.tile)===1&&distance(previous,e.tile)>1)
   if(near||exitPrompt)path=[]
   if(!reduced.matches||!path.length){
    const loot=persist()
    if(near)selectFoe(near,loot)
   }
  }
  function tick(time){
   if(!hero)return
   while(labels.length&&time-labels[0].time>=900)labels.shift()
   const cue=sequence[0]
   if(cue){
    if(cue.fx&&!cue.started){
     cue.started=true
     sounds?.launch(cue.fx)
    }
    if(cue.fx&&!cue.landed&&time-begin>=cue.fx.impact){
     cue.landed=true
     sounds?.impact(cue.fx)
     showNumber(cue.fx,time)
    }
    if(time-begin>=cue.duration){
     if(!cue.fx)sounds?.step(true)
     sequence.shift();begin=time
     if(!sequence.length||cue.fx||sequence[0].fx)note(path.length?'В пути…':finalMessage)
    }
   }else if(time-begin>=125&&path.length){arrive();begin=time}
   draw(time)
   frame=moving()||labels.length?requestAnimationFrame(tick):0
  }
  function locate(e){
   const b=canvas.getBoundingClientRect()
   let best=size*size,node=null
   for(const tile of explored){
    const [x,y]=screen(tile),d=(x-e.clientX+b.left)**2+(y-e.clientY+b.top)**2
    if(d<best){best=d;node=tile}
   }
   return node
  }
  const fingers=new Map()
  function gesture(){
   const [a,b]=[...fingers.values()],rect=canvas.getBoundingClientRect()
   const x=(a.clientX+(b||a).clientX)/2-rect.left-w/2
   const y=(a.clientY+(b||a).clientY)/2-rect.top-h/2
   const span=b?Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)):1
   return {x,y,span,ax:cx+x/size,ay:cy+y/size,size}
  }
  function adjust(pixels){
   size=Math.min(baseSize()*2.5,Math.max(fit(),pixels))
   zoom=size/baseSize()
  }
  canvas.onpointerdown=e=>{
   if(!hero||e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   fingers.set(e.pointerId,e)
   drag={...gesture(),moved:fingers.size>1}
  }
  canvas.onpointermove=e=>{
   if(!hero)return
   if(!fingers.has(e.pointerId)){
    if(!drag&&e.pointerType==='mouse'){hover=locate(e);draw(performance.now())}
    return
   }
   fingers.set(e.pointerId,e)
   const g=gesture()
   if(Math.hypot(g.x-drag.x,g.y-drag.y)>6)drag.moved=true
   if(drag.moved){
    focus=false;hover=null
    adjust(drag.size*g.span/drag.span)
    cx=drag.ax-g.x/size;cy=drag.ay-g.y/size
    draw(performance.now())
   }
  }
  function release(e){
   if(!fingers.delete(e.pointerId))return
   if(!drag.moved&&e.type==='pointerup')go(locate(e))
   drag=fingers.size?{...gesture(),moved:true}:null
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release
  canvas.onwheel=e=>{
   if(!hero||e.ctrlKey)return
   e.preventDefault()
   adjust(size*Math.exp(-.001*e.deltaY));draw(performance.now())
  }
  canvas.onpointerleave=()=>{hover=null;draw(performance.now())}
  new ResizeObserver(resize).observe(canvas)
  if(typeof BattleArt!=='undefined')BattleArt.watch(()=>draw(performance.now()))
  return {
   confirm,cancel,startFight,play,enemies,award,guide,newDungeon,inventory,toggleTorch,drink,trade,
   get scene(){return area.tint},
   get grid(){return grid},
   set grid(enabled){
    grid=!!enabled
    try{localStorage.setItem('ritm-hex-grid',grid?'on':'off')}catch{}
    draw(performance.now())
   },
   savedRun(){
    const [,,known,seed]=readMap(player,runIndex)
    if(!validSeed(seed))return null
    const run=area.runSeed===seed?area:generate(seed)
    const percent=Array.isArray(known)?Math.min(100,Math.floor(100*known.length/run.board.size)):0
    return {percent,rooms:run.rooms,foes:spawn(run,run.start,won).size}
   },
   get reinforce(){return reinforce},
   set reinforce(value){reinforce=!!value},
   get paired(){return paired},
   set paired(value){paired=!!value},
   choose(tile){
    if(!duel&&!path.length&&roster.has(tile)&&vision.has(tile)){
     focus=true;zoom=1
     selectFoe(roster.get(tile))
    }
   },
   switchAttack(){if(target)go(target,weapon.ranged?'melee':'ranged')},
   open(id,h,modifiers){
    paired=false;reinforce=false;sheet=modifiers;mods=modifiers.mods;heroHP=modifiers.hp;dummyHP.clear()
    hero=h;player=id;pack=snapshot();drawPawn(avatar,h)
    let index=3
    try{
     const last=localStorage.getItem('ritm-scene-'+id)
     if(last!==null&&(atlas.has(Number(last))||Number(last)===runIndex))index=Number(last)
     else if(localStorage.getItem('ritm-map-'+id))index=0
    }catch{}
    loadMap(index)
   },
   upgrade(h,next){
    if(!hero)return
    hero=h;sheet=next;mods=next.mods;heroHP=next.hp
    if(!duel&&pack.ammoKind!==Yard.ammunition(hero)?.name)pack=snapshot()
    if(!duel){
     for(const [tile,foe] of roster)if(won(foe.winId))roster.delete(tile)
     if(selected&&!roster.has(selected.tile))cancel('Противник уже побеждён.')
     reveal()
     if(target)go(target,weapon.ranged?'ranged':'melee')
     else draw(performance.now())
    }
   },
   change:loadMap,
   close(){roster.clear();selected=duel=null;sheet=null;hero=null;pack=null;mods=null;preview=[];target=null;player=null;fingers.clear();resetMotion();path=[];drag=null;c.clearRect(0,0,w,h)},
   scale(d){if(!d)zoom=0;else adjust(size*(d>0?1.3:1/1.3));draw(performance.now())},
   center(){focus=true;zoom=1;draw(performance.now())},
   move(i){const [a,b]=dirs[i];go(area.board.get(key(place.q+a,place.r+b)))}
  }
 }
 return {generate,runIndex,runName,outdoors,town,homes,spawn,sees,distance,forget,view,route,tiles,start,maps,sight,clear}
})()
