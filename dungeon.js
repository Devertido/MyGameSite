'use strict'
// A run stores only the board, never a copy of the habit list or profile.
const Crypt=(()=>{
 const races=[
  ['Человек','+1 к атаке, ещё одно зелье'],
  ['Эльф','+1 к защите, ещё один шаг'],
  ['Дварф','+6 здоровья, +2 к лечению'],
  ['Полуорк','+2 к урону в ближнем бою']
 ]
 // name, primary stat, base hp, armor, die, range, talent, description
 const jobs=[
  ['Воин',0,24,15,8,1,'Вихрь','Удар по всем соседним врагам с преимуществом и +4 к урону.'],
  ['Следопыт',1,18,13,6,5,'Двойной выстрел','Две атаки подряд. Если цель пала, вторая стрела летит в другого врага.'],
  ['Маг',2,15,12,8,4,'Огненная сфера','Гарантированный урон 2к6 по цели и половина урона соседним врагам.'],
  ['Жрец',3,21,14,6,3,'Свет зари','Атака с преимуществом и восстановление 1к8 + 3 здоровья.']
 ]
 // name, hp, armor, hit bonus, damage die, range
 const kinds=[['Скелет',6,10,2,4,1],['Зомби',9,9,3,6,1],['Костяной лучник',6,11,3,4,4],['Страж склепа',19,13,4,8,1]]
 const relics=[['Руна клинка','+1 к урону до конца похода'],['Сердце гор','+4 к максимуму здоровья и лечение на 4'],['Эликсир','Полное лечение и ещё одно зелье']]
 const layouts=[
  [[3,2],[7,2],[3,6],[7,6]],
  [[3,3],[5,2],[5,6],[7,5]],
  [[2,2],[4,3],[6,5],[8,6],[4,5],[6,3]],
  [[2,6],[4,2],[4,4],[6,4],[6,6],[8,2]],
  [[3,2],[3,6],[7,2],[7,6],[5,3],[5,5]]
 ]
 const spawns=[[8,4],[7,3],[8,5],[5,1],[9,7],[5,7],[9,1]]
 const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))
 const at=(a,b)=>a.x===b.x&&a.y===b.y
 const die=n=>1+Math.floor(Math.random()*n)
 const signed=n=>n>=0?'+'+n:String(n)
 const walls=s=>layouts[(s.room-1)%layouts.length]
 const valid=p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=1&&p.y>=1&&p.x<=9&&p.y<=7
 const blocked=(s,p)=>!valid(p)||walls(s).some(([x,y])=>p.x===x&&p.y===y)
 const living=s=>s.foes.filter(f=>f.hp>0)
 function sheet(s,level,scores){
  const [str,dex,int,wis,cha,con]=scores.map(v=>Math.floor((v-10)/2))
  const job=jobs[s.job],primary=[str,dex,int,wis][s.job]
  const tier=Math.floor(Math.sqrt(level-1)),prof=Math.min(6,2+Math.floor((level-1)/4))
  return {level,job,max:job[2]+tier*3+con*3+s.heart*4+(s.race===2?6:0),
   armor:job[3]+Math.min(dex,3)+(s.race===1?1:0),steps:s.race===1?4:3,
   hit:prof+primary+Number(s.race===0),range:job[5],die:job[4],
   power:primary+Math.floor(tier/2)+s.blade+(s.race===3&&job[5]===1?2:0),
   healing:wis+(s.race===2?2:0),rest:4+cha+con,magic:int}
 }
 function populate(s,hero){
  const n=s.room,boss=n%5===0
  const count=n<=2?n:Math.min(7,2+Math.floor((n-2)/2)+Math.min(2,Math.floor(hero.level/6)))
  const heat=Math.floor((n-1)/3)
  s.x=2;s.y=4;s.used=0;s.cool=0;s.turn=1
  s.foes=spawns.slice(0,count).map(([x,y],i)=>{
   const type=boss&&!i?3:n>=3&&i===2?2:(n===1?0:(i+n)%2)
   const max=kinds[type][1]+heat*(type===3?3:1)
   return {x:n===1?6:x,y,type,max,hp:max}
  })
  s.phase='fight'
 }
 function start(race,job,level,scores){
  const s={race,job,room:1,blade:0,heart:0,hurt:0,potions:race===0?3:2,kills:0}
  populate(s,sheet(s,level,scores))
  return s
 }
 function read(raw){
  try{
   const s=JSON.parse(raw)
   const positive=n=>Number.isSafeInteger(n)&&n>=0&&n<1000000
   if(!s||!['fight','won','lost'].includes(s.phase)||!['room','job','race','blade','heart','hurt','potions','kills','used','cool','turn'].every(k=>positive(s[k]))||!jobs[s.job]||!races[s.race]||!s.room||blocked(s,s)||!Array.isArray(s.foes)||!s.foes.length||s.foes.length>7)return null
   if(!s.foes.every(f=>positive(f.type)&&kinds[f.type]&&positive(f.hp)&&positive(f.max)&&f.max>0&&f.hp<=f.max&&!blocked(s,f)))return null
   if((s.phase==='won')!==(!living(s).length))return null
   return s
  }catch{return null}
 }
 function clear(s,a,b){
  const steps=dist(a,b)
  for(let i=1;i<steps;i++){
   const p={x:Math.round(a.x+(b.x-a.x)*i/steps),y:Math.round(a.y+(b.y-a.y)*i/steps)}
   if(blocked(s,p))return false
  }
  return true
 }
 const canHit=(s,a,b,r)=>dist(a,b)<=r&&clear(s,a,b)
 // Breadth-first paths over eight neighboring tiles. No diagonal squeeze through pillars.
 function paths(s,unit,limit){
  const queue=[{x:unit.x,y:unit.y,path:[]}],seen=new Set([unit.y*11+unit.x])
  for(const node of queue){
   if(node.path.length>=limit)continue
   for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
    const p={x:node.x+dx,y:node.y+dy},k=p.y*11+p.x
    if(seen.has(k)||blocked(s,p)||at(p,s)||living(s).some(f=>at(f,p)))continue
    if(dx&&dy&&blocked(s,{x:p.x,y:node.y})&&blocked(s,{x:node.x,y:p.y}))continue
    seen.add(k);queue.push({...p,path:node.path.concat(p)})
   }
  }
  return queue
 }
 function approach(s,unit,target,range){
  return paths(s,unit,64).find(p=>canHit(s,p,target,range))?.path
 }
 const danger=s=>s.turn%3===0?living(s).find(f=>f.type===3):null
 function action(s,h,mode,target){
  const events=[],log=[]
  const done=()=>({events,log})
  const fail=msg=>({error:msg})
  if(s.phase!=='fight')return fail('Бой окончен.')
  const heal=n=>{const points=Math.min(n,s.hurt);s.hurt-=points;events.push({heal:points,to:{x:s.x,y:s.y},label:'+'+points,color:'#8bffb8'})}
  const step=(unit,path)=>{
   if(!path.length)return
   events.push({actor:s.foes.indexOf(unit),path:[{x:unit.x,y:unit.y},...path]})
   Object.assign(unit,path.at(-1))
  }
  const enemies=()=>living(s).filter(f=>canHit(s,s,f,h.range)).sort((a,b)=>dist(s,a)-dist(s,b)||a.hp-b.hp)
  if(mode==='walk'){
   const path=paths(s,s,h.steps-s.used).find(p=>at(p,target))?.path
   if(!path?.length)return fail('Выберите подсвеченную клетку или завершите ход защитой.')
   step(s,path);s.used+=path.length
   return done()
  }
  let guard=0
  if(mode==='potion'){
   if(!s.potions||!s.hurt)return fail('Зелье сейчас не нужно или запас исчерпан.')
   s.potions--;const before=s.hurt;heal(8+die(6)+h.healing)
   log.push('Зелье вернуло '+(before-s.hurt)+' ОЗ. Осталось действие.')
   return done()
  }
  if(mode==='guard'){guard=5;log.push('Защита • +5 к КД до следующего хода.')}
  else{
   const special=mode==='special'
   if(special&&s.cool)return fail('Умение восстанавливается.')
   const foe=target||enemies()[0]||living(s).sort((a,b)=>dist(a,s)-dist(b,s))[0]
   if(!foe||foe.hp<=0)return fail('Выберите живого противника.')
   if(!canHit(s,s,foe,h.range)){
    const path=approach(s,s,foe,h.range)
    if(!path||s.used===h.steps)return fail('Цель вне досягаемости. Выберите другого врага или защиту.')
    const walk=path.slice(0,h.steps-s.used)
    step(s,walk);s.used+=walk.length
    if(walk.length<path.length){
     log.push('Вы приблизились. Можно атаковать другую цель или нажать «Защита».')
     return done()
    }
   }
   const strike=(f,damage,roll,color)=>{
    const lost=Math.min(f.hp,damage)
    f.hp-=lost
    if(!f.hp)s.kills++
    log.push('Вы → '+kinds[f.type][0]+' • '+roll+(lost?' • −'+lost+' ОЗ':' • промах')+(!f.hp?' • повержен':''))
    events.push({victim:s.foes.indexOf(f),loss:lost,from:{x:s.x,y:s.y},to:{x:f.x,y:f.y},label:lost?'−'+lost:'Мимо',color})
   }
   const hit=(f,adv=false,bonus=0)=>{
    const first=die(20),second=adv?die(20):0,r=Math.max(first,second),crit=r===20,ac=kinds[f.type][2]
    const success=crit||(r!==1&&r+h.hit>=ac)
    strike(f,success?die(h.die)+(crit?die(h.die):0)+h.power+bonus:0,(adv?'макс('+first+', '+second+')':r)+signed(h.hit)+' против КД '+ac+(crit?' • крит!':''),crit?'#fff582':'#ffda99')
   }
   if(!special)hit(foe)
   else{
    s.cool=3
    if(s.job===0)enemies().forEach(f=>hit(f,true,4))
    if(s.job===1){hit(foe);const next=foe.hp?foe:enemies()[0];if(next)hit(next)}
    if(s.job===2){
     const fire=die(6)+die(6)+h.power
     living(s).filter(f=>dist(f,foe)<=1).forEach(f=>strike(f,f===foe?fire:Math.floor(fire/2),'огонь','#ffc064'))
    }
    if(s.job===3){hit(foe,true);heal(die(8)+3+h.healing)}
   }
   if(!living(s).length){s.phase='won';return done()}
  }
  for(const f of living(s)){
   const [name,,,attack,dmg,range]=kinds[f.type]
   if(f===danger(s)){
    if(dist(f,s)<=2&&clear(s,f,s)){
     const loss=guard?0:6+Math.floor(s.room/5)
     s.hurt+=loss
     log.push(guard?'Щит остановил удар Стража.':'Землетрясение • −'+loss+' ОЗ')
     events.push({victim:-1,loss,from:{x:f.x,y:f.y},to:{x:s.x,y:s.y},label:loss?'−'+loss:'Блок',color:'#ffa277'})
     if(s.hurt>=h.max){s.phase='lost';break}
    }else log.push('Вы вне зоны удара Стража.')
    continue
   }
   if(!canHit(s,f,s,range)){
    const path=approach(s,f,s,range)
    if(path)step(f,path.slice(0,f.type===1?1:2))
    continue
   }
   const r=die(20),ac=h.armor+guard
   const loss=r===20||r!==1&&r+attack>=ac?die(dmg)+(r===20?die(dmg):0)+Math.floor(s.room/6):0
   s.hurt+=loss
   log.push(name+' атакует • '+r+signed(attack)+' против КД '+ac+(loss?' • −'+loss+' ОЗ':' • мимо'))
   events.push({victim:-1,loss,from:{x:f.x,y:f.y},to:{x:s.x,y:s.y},label:loss?'−'+loss:'Блок',color:loss?'#ff9b9c':'#abdeff'})
   if(s.hurt>=h.max){s.phase='lost';break}
  }
  s.cool=Math.max(0,s.cool-1);s.used=0;s.turn++
  return done()
 }
 function advance(s,h,id){
  if(s.phase!=='won'||!relics[id])return
  if(id===0)s.blade++
  if(id===1)s.heart++
  if(id===2){s.hurt=0;s.potions++}
  s.hurt=Math.max(0,s.hurt-h.rest)
  s.room++
  populate(s,h)
 }
 return {danger,blocked,approach,races,jobs,kinds,relics,start,read,sheet,walls,paths,action,advance,living,at,canHit,signed,dist}
})()
