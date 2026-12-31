'use strict'
const Yard=(()=>{
 function board(arena=false){
  const tiles=new Map()
  const posts=[[2,0,12],[-3,-2,10],[4,-3,15],[-4,3,13],[3,3,16]]
  for(let r=-5;r<=5;r++)for(let col=-7;col<=7;col++){
   const q=col-Math.floor(r/2),id=q+','+r
   const ac=!arena&&posts.find(([x,y])=>x===col&&y===r)?.[2]
   tiles.set(id,{q,r,id,x:Math.sqrt(3)*(q+r/2),y:r*1.5,seed:1000+col*41+r*13,
    wall:Math.abs(r)===5||Math.abs(col)===7||!!ac,ac,relic:-1})
  }
  return tiles
 }
 // The practice yard lends weapons. Each hero can switch between two attacks.
 function effects(h,l){
  const j=h.job,k=h.sub??0,out=[]
  const move=Talents.move(h)
  if(move)out.push('Приём арены · '+move.label+'. '+move.note)
  if(j===0&&k===3&&l>=7)out.push('Королевский посланник · компетентность в Убеждении')
  if(j===2&&k===12&&l>=6)out.push('Проявленный разум · заговоры без помехи по соседней цели')
  if(j===4&&k===6&&l>=3)out.push('Когти · в ярости дополнительная атака когтями вблизи')
  if(j===9&&k===8&&l>=3)out.push('Психический клинок · 1к6 на дистанции до 60 фт')
  if(j===9&&k===3&&l>=3)out.push('Мастер интриг · набор маскировки, инструменты фальсификатора и два дополнительных языка')
  if(j===0&&l>=2)out.push('Всплеск действий · дополнительное действие '+(l>=17?'дважды за бой':'один раз за бой'))
  if(j===0&&k===0&&l>=3)out.push('Критический удар оружием на '+(l>=15?18:19)+'–20')
  if(j===0&&k===0&&l>=18)out.push('Уцелевший · восстановление ОЗ при половине здоровья и ниже')
  if(j===0&&k===1&&l>=3)out.push('Манёвр · усиленная атака добавляет кость превосходства')
  if(j===1&&l>=2)out.push('Боевой стиль · +2 к попаданию из лука')
  if(j===1&&l>=3&&k===0)out.push('Убийца колоссов · +1к8 за ход по раненому противнику')
  if(j===1&&k===2&&l>=3)out.push('Засада · ускорение и дополнительная атака в первом раунде')
  if(j===2&&k===0&&l>=2)out.push('Магический барьер · поглощает урон в начале боя')
  if(j===3&&k===9)out.push('Кузня · усиленная броня')
  if(j===3&&l>=8&&Talents.at(j,k,8)==='Божественный удар')out.push('Божественный удар · +'+(l>=14?2:1)+'к8 один раз за ход')
  if(j===4)out.push('Ярость · +'+(l>=16?4:l>=9?3:2)+' к урону вблизи и сопротивление физическому урону')
  if(j===5&&l>=2)out.push('Мастер на все руки · половина мастерства к инициативе')
  if(j===6&&l>=2)out.push('Дикий облик · временный запас ОЗ и атака зверя')
  if(j===7&&l>=2)out.push('Ци · '+l+' очк. за бой, доступен шквал ударов')
  if(j===8&&l>=2)out.push('Божественная кара · расход ячейки при попадании вблизи')
  if(j===9)out.push('Скрытая атака · +'+Math.ceil(l/2)+'к6 с преимуществом раз за ход')
  if(j===9&&l>=2)out.push('Хитрое действие · рывок или отход бонусным действием')
  if(j===9&&l>=5)out.push('Невероятное уклонение · вдвое меньше урона от одной атаки за раунд')
  if(j===10&&l>=3)out.push('Ускоренное заклинание · 2 единицы чародейства')
  if(j===11&&l>=2)out.push('Мучительный взрыв · модификатор Харизмы к урону каждого луча')
  if(j===12&&l>=2)out.push('Инфузия · улучшенная фокусировка +'+(l>=10?2:1))
  return out
 }
 function weapon(hero,mods,feet,mode){
  const [str,dex,,int,wis,cha]=mods
  const finesse=Math.max(str,dex),hex=hero.job===11&&hero.sub===5
  const ranged=mode?mode==='ranged':(hero.job===1&&feet>5)||[2,6,10,11,12].includes(hero.job)
  const melee=[
   ['Длинный меч',8,str],['Короткий меч',6,finesse],['Посох',8,str],['Булава',6,str],
   ['Секира',12,str],['Рапира',8,finesse],['Скимитар',6,finesse],['Посох',8,finesse],
   ['Длинный меч',8,str],['Рапира',8,finesse],['Кинжал',4,finesse],['Кинжал',4,hex?cha:finesse],['Кинжал',4,finesse]
  ]
  const distance=[
   ['Ручной топор',6,str,20,60],['Длинный лук',8,dex,150,600],['Огненный снаряд',10,int,120],
   ['Метательное копьё',6,str,30,120],['Метательное копьё',6,str,30,120],['Кинжал',4,finesse,20,60],
   ['Сотворение пламени',8,wis,30],['Дротик',4,finesse,20,60],['Метательное копьё',6,str,30,120],
   ['Короткий лук',6,dex,80,320],['Огненный снаряд',10,cha,120],['Мистический заряд',10,cha,120],
   ['Огненный снаряд',10,int,120]
  ]
  if(hero.job===9&&hero.sub===8&&hero.level>=3)distance[9]=['Психический клинок',6,finesse,60]
  const [name,die,mod,normal=5,reach=normal]=(ranged?distance:melee)[hero.job]
  const small=[7,8,9,10].includes(hero.race)
  const spell=ranged&&[2,6,10,11,12].includes(hero.job)
  const l=hero.level||1,j=hero.job,k=hero.sub??0,tier=Levels.tier(l)
  const champion=j===0&&k===0
  let bonus=Levels.prof(l)+mod,damage=spell?0:mod
  if(j===1&&ranged&&l>=2)bonus+=2
  if(j===12&&l>=2&&spell)bonus+=l>=10?2:1
  if(spell&&j===11&&l>=2)damage+=cha
  if(spell&&j===10&&k===0&&l>=6)damage+=cha
  if(spell&&j===2&&k===4&&l>=10)damage+=int
  if(spell&&j===12&&k===0&&l>=5)damage+=Math.max(1,int)
  if(!ranged&&j===0&&champion&&l>=10||!ranged&&j===8&&l>=2)damage+=2
  if(!ranged&&j===8&&k===8&&l>=7)damage+=Math.max(1,cha)
  return {name,die:j===7&&!ranged?Math.max(die,2+2*tier):die,normal,reach,ranged,spell,bonus,damage,
   critAt:champion&&l>=3?(l>=15?18:19):20,
   dice:spell&&j!==11?tier:1,beams:spell&&j===11?tier:1,
   brutal:j===4&&!ranged?Number(l>=9)+Number(l>=13)+Number(l>=17):0,
   savage:hero.race===3&&!ranged,lucky:[7,8].includes(hero.race),
   disadvantage:ranged&&feet>normal||(small&&(ranged?hero.job===1:hero.job===4))}
 }
 function attack(w,ac,roll=n=>1+Math.floor(Math.random()*n),disadvantage=false){
  const rolls=[roll(20)]
  const lower=!!(w.disadvantage||disadvantage),higher=!!w.advantage
  if(lower!==higher)rolls.push(roll(20))
  if(w.lucky&&rolls.includes(1))rolls[rolls.indexOf(1)]=roll(20)
  const d20=higher?Math.max(...rolls):Math.min(...rolls),total=d20+w.bonus,crit=d20>=(w.critAt??20)
  const hit=crit||(d20!==1&&total>=ac)
  const count=(w.dice||1)*(crit?2:1)+(crit?Number(!!w.savage)+(w.brutal||0):0)
  const dice=Array.from({length:hit?count:0},()=>roll(w.die))
  if(hit)for(const sides of w.extra||[])for(let i=0;i<(crit?2:1);i++)dice.push(roll(sides))
  return {rolls,d20,total,hit,crit,dice,damage:hit?Math.max(0,dice.reduce((a,b)=>a+b,w.damage)):0}
 }
 function outcome(w,ac,a){
  const term=n=>n<0?' − '+Math.abs(n):' + '+n
  const title=a.crit?'Крит!':a.hit?'Попадание':'Промах'
  const hit='d20 ('+a.rolls.join('/')+')'+term(w.bonus)+' = '+a.total+' против КД '+ac
  const damage=a.hit?' · Урон '+a.damage+' ('+a.dice.join(' + ')+(w.damage?term(w.damage):'')+(a.halved?' затем ÷ 2':a.doubled?' затем × 2':'')+')':''
  return title+' · '+hit+damage
 }
 // Sparring uses a separate courtyard. It never changes the hero's saved expedition.
 function duel(hero,sheet,board,archer=false,roll=n=>1+Math.floor(Math.random()*n)){
  const foe=archer?'Лучник':'Страж'
  const level=sheet.level||1,enemy=Levels.opponent(level,archer),sub=hero.sub??0
  const prof=sheet.proficiency||2
  const s={archer,foe,level,attacks:sheet.attacks,reward:enemy.reward,extra:0,round:1,speed:sheet.speed,left:sheet.speed,used:false,dodge:false,spent:false,
   hp:sheet.hp,max:sheet.hp,ac:sheet.ac,enemyHP:enemy.hp,enemyAC:enemy.ac,
   pos:board.get('-3,0'),enemy:board.get('3,0'),log:[],result:'',reacted:false}
  s.enemyMax=s.enemyHP
  const feet=()=>HexField.distance(s.pos,s.enemy)*5
  const write=text=>{
   s.log.unshift('Раунд '+s.round+' · '+text)
   if(s.log.length>60)s.log.pop()
   s.last=text
  }
  const job=hero.job,war=job===3&&hero.sub===6
  let bonusUsed=false,swung=false,lastMode,restored=false,curse=false
  let pool=level*5,rages=level>=20?Infinity:level>=17?6:level>=12?5:level>=6?4:level>=3?3:2,rage=0,wounds=0,prayers=Math.max(1,sheet.mods[4])
  const slots=[...sheet.magic.slots]
  const rageDmg=level>=16?4:level>=9?3:2
  const surgeMax=level>=17?2:1,kiDie=2+2*Levels.tier(level)
  const is=(j,k,n)=>job===j&&sub===k&&level>=n
  const ambush=is(1,2,3)
  let surge=surgeMax,surged=false,ki=level,sorcery=level,sneak=false,uncanny=false,rider=false
  let ward=is(2,0,2)?Math.max(0,level*2+sheet.mods[3]):0,beast=0,shapes=2
  let reckless=false,adv=false,smite=false,technique=false,special=level>=15?6:level>=7?5:4
  let planar=false,hexMarked=false,spellUsed=false,quickened=false,lastCantrip=false,spirit=3,temp=0,oath=false,light=level+1
  const superiorityDie=level>=18?12:level>=10?10:8
  let claw=false,stun=false,stunned=false,seeThrough=false
  if(ambush)s.left+=10
  const move=Talents.move(hero)
  let spentMove=false,nextEdge=false,bonusDice=[],touch=0,guard=0,precision=0,maximum=false,missed=false,vulnerable=false
  function arenaMove(offer){
   if(!move||spentMove)return
   const {type,value,cost,label,note}=move
   const ready={
    distract:type!=='distract'||feet()<=value,swing:feet()===5,touch:feet()===5,
    extraTurn:s.round===1&&s.used,heal:s.hp<s.max,recover:slots[0]<sheet.magic.slots[0],retry:missed,
    vulnerable:feet()<=30,shot:feet()<=120
   }
   const apply=()=>{
    spentMove=true
    const params={cha:Math.max(1,sheet.mods[5]),spores:4*level,death:5+level*2,level,bear:5+level,half:type==='step'?5*Math.floor(s.speed/10):Math.floor(s.max/2)}
    const amount=()=>Array.isArray(value)?Array.from({length:value[0]},()=>roll(value[1])).reduce((a,b)=>a+b,0):params[value]??value
    write(label+' · '+note)
    switch(type){
     case 'extraTurn':s.used=false;bonusUsed=false;sneak=false;s.left=s.speed;swung=false;break
     case 'swing':strike(equipment('melee'));break
     case 'retry':strike(equipment('ranged'));break
     case 'shot':{
      const ability=[1,1,3,4,2,5,4,4,5,1,5,5,3][job]
      strike({name:label,bonus:prof+sheet.mods[ability],damage:0,ranged:true,die:value[1],dice:value[0]})
      break
     }
     case 'strike':bonusDice=Array(value[0]).fill(value[1]);break
     case 'guard':guard=amount();break
     case 'precision':precision=amount();break
     case 'edge':nextEdge=true;break
     case 'step':s.disengaged=true;s.left+=amount();break
     case 'speed':s.left+=amount();break
     case 'slip':s.disengaged=true;break
     case 'song':s.ac+=Math.max(1,sheet.mods[3]);s.speed+=10;s.left+=10;break
     case 'recover':slots[0]++;break
     case 'heal':heal(amount(),label);break
     case 'temp':temp=Math.max(temp,amount());break
     case 'vulnerable':vulnerable=true;break
     case 'touch':touch=amount();break
     case 'maximise':maximum=true;break
     case 'dodge':
     case 'distract':s.dodge=true;break
    }
   }
   offer('path',label,'Приём арены · раз за поединок. '+note,ready[type]??true,apply,cost==='free'?'free':cost==='bonus')
  }
  function equipment(mode){
   const w=weapon(hero,sheet.mods,feet(),mode)
   if(is(4,6,3)&&rage&&!w.ranged){w.name='Когти';w.die=6;w.disadvantage=false}
   if(rage&&!w.ranged)w.damage+=rageDmg
   if(curse){w.damage+=prof;w.critAt=19}
   if(beast&&mode==='melee')Object.assign(w,{name:'Когти',die:8,damage:Math.max(2,sheet.mods[0]),bonus:prof+Math.max(2,sheet.mods[0])})
   if(reckless&&!w.ranged||adv||nextEdge||oath||stunned||is(9,1,3)&&s.round===1&&first)w.advantage=true
   return w
  }
  const dis=w=>w.disadvantage||w.ranged&&feet()===5&&!stunned&&!(is(2,12,6)&&w.spell)
  function strike(w){
   const extra=w.extra??=[]
   const canSneak=job===9&&!sneak&&!dis(w)&&(w.advantage||is(9,4,3)&&feet()===5)
   if(canSneak)extra.push(...Array(Math.ceil(level/2)).fill(6))
   if(!rider){
    if(is(1,0,3)&&s.enemyHP<s.enemyMax)extra.push(8)
    if(is(1,3,3)&&planar)extra.push(...(level>=11?[8,8]:[8]))
    if(is(1,5,3))extra.push(level>=11?6:4)
    if(is(1,6,3))extra.push(level>=11?8:6)
    if(job===3&&level>=8&&Talents.at(job,sub,8)==='Божественный удар')extra.push(...(level>=14?[8,8]:[8]))
    if(is(4,5,3)&&rage){extra.push(6);w.damage+=Math.floor(level/2)}
    if(is(4,8,6)&&rage)extra.push(...(level>=14?[6,6]:[6]))
    if(is(11,7,1))w.damage+=prof
   }
   if(hexMarked&&job===1)extra.push(6)
   if(technique)extra.push(superiorityDie)
   if(job===8&&!w.ranged&&level>=11)extra.push(8)
   const rank=smite&&!w.ranged?slots.findLastIndex(n=>n>0):-1
   if(rank>=0)extra.push(...Array(Math.min(5,rank+2)).fill(8))
   if(is(12,1,5)&&w.spell)extra.push(8)
   if(is(6,6,6)&&w.spell)extra.push(8)
   if(is(12,3,3)&&!w.ranged&&!rider)extra.push(6)
   if(!w.ranged&&touch)w.damage+=touch
   if(precision){w.bonus+=precision;precision=0}
   if(nextEdge){w.advantage=true;nextEdge=false}
   if(bonusDice.length)extra.push(...bonusDice)
   const maxRoll=maximum&&w.spell
   const a=attack(w,s.enemyAC,maxRoll?n=>n===20?roll(n):n:roll,dis(w))
   if(maxRoll)maximum=false
   missed=w.ranged&&!a.hit
   if(a.hit){
    bonusDice=[]
    if(!w.ranged)touch=0
    if(vulnerable){a.damage*=2;a.doubled=true;vulnerable=false}
    if(canSneak)sneak=true
    if(rank>=0){slots[rank]--;smite=false}
    if(technique){special--;technique=false}
    rider=true
   }
   s.enemyHP=Math.max(0,s.enemyHP-a.damage)
   write(w.name+' · '+outcome(w,s.enemyAC,a))
   if(stun&&ki>0&&a.hit&&!w.ranged&&s.enemyHP){
    ki--;stun=false
    const dc=8+prof+sheet.mods[4],save=roll(20)+1+Math.floor((level-1)/5)
    stunned=save<dc?s.round:0
    write('Ошеломление · спасбросок '+save+' против '+dc+' · '+(stunned?'враг пропустит ход':'враг устоял'))
   }
   if(!s.enemyHP)s.result='Победа'
  }
  function shoot(mode){
   const w=equipment(mode)
   if(!canShoot(mode))return
   if(s.used){
    if(ambush&&s.round===1&&s.extra===1)w.extra=[8]
    s.extra--
   }else if(!w.spell)s.extra=sheet.attacks-1+Number(ambush&&s.round===1)
   if(is(4,6,3)&&rage&&!w.ranged&&!claw){s.extra++;claw=true}
   s.used=true;swung=true;lastMode=w.spell?null:mode
   lastCantrip=w.spell;spellUsed||=w.spell
   for(let i=0;i<w.beams&&!s.result;i++)strike({...w})
  }
  function canShoot(mode){
   const w=equipment(mode)
   return !s.result&&feet()<=w.reach&&(!s.used||s.extra>0&&!w.spell)&&!(beast&&w.spell)
  }
  function heal(n,name){
   const amount=Math.min(n,s.max-s.hp)
   s.hp+=amount
   write(name+' · восстановлено '+amount+' ОЗ')
  }
  // A sparring session starts fully rested. Bonus actions are separate from the main action.
  function abilities(){
   const list=[]
   if(s.result)return list
   const offer=(id,label,desc,can,run,bonus=false)=>{
    list.push({id,label,desc,available:can&&(bonus==='free'||!(bonus?bonusUsed:s.used)),bonus,run})
   }
   arenaMove(offer)
   if(job===5)offer('mock','Злая насмешка','Спасбросок Мудрости. При провале урон '+Levels.tier(level)+'к4 и помеха на следующую атаку.',feet()<=60,()=>{
    const dc=8+prof+sheet.mods[5],save=roll(20)+Math.floor(level/5)
    const damage=save<dc?Array.from({length:Levels.tier(level)},()=>roll(4)).reduce((a,b)=>a+b):0
    s.enemyHP=Math.max(0,s.enemyHP-damage)
    if(damage)s.dodge=true
    write('Злая насмешка · спасбросок '+save+' против '+dc+' · урон '+damage)
    if(!s.enemyHP)s.result='Победа'
   })
   if(is(4,1,3)&&rage)offer('eagle','Тотем орла','Рывок в ярости бонусным действием.',true,()=>{
    s.left+=s.speed;write('Тотем орла · +'+s.speed+' фт')
   },true)
   if(job===7&&level>=5&&ki&&!stun)offer('stun','Ошеломляющий удар','Следующее попадание вблизи расходует 1 ци. Противник проходит спасбросок Телосложения.',true,()=>{
    stun=true;write('Подготовлен ошеломляющий удар')
   },'free')
   if(is(9,3,9)&&!seeThrough)offer('assess','Проницательный манипулятор','Оценить тактику и параметры соперника.',true,()=>{
    seeThrough=true;write('Атака +'+enemy.bonus+' · урон '+enemy.dice+'к6 + '+enemy.damage+' · КД '+enemy.ac)
   },'free')
   if(job===0&&!restored)offer('wind','Второе дыхание','Восстановить 1к10 + '+level+' ОЗ один раз за бой.',s.hp<s.max,()=>{
    restored=true;heal(roll(10)+level,'Второе дыхание')
   },true)
   if(job===4&&!rage&&rages)offer('rage','Ярость · '+(Number.isFinite(rages)?rages:'∞'),'+'+rageDmg+' к урону секирой, получаемый физический урон снижается вдвое. Атакуйте или получайте урон каждый раунд.',true,()=>{
    rage=10;rages--;write('Ярость · +'+rageDmg+' к урону секирой')
   },true)
   if(job===8&&pool)offer('hands','Наложение рук · '+pool,'Восстановить до '+pool+' ОЗ.',s.hp<s.max,()=>{
    const n=Math.min(pool,s.max-s.hp)
    pool-=n;heal(n,'Наложение рук')
   })
   if(job===7||job===1){
    const monk=job===7
    offer('second',monk?'Безоружный удар':'Второй клинок','После ближней атаки ударьте ещё раз с расстояния 5 фт.',lastMode==='melee'&&feet()===5,()=>{
     const w=equipment('melee')
     if(monk){w.name='Безоружный удар';w.die=kiDie;w.savage=false}
     else w.damage=Math.min(0,w.damage)
     strike(w)
    },true)
   }
   if(war&&prayers)offer('war','Боевой священник · '+prayers,'После атаки оружием повторить её по той же цели.',swung&&feet()<=equipment(lastMode).reach,()=>{
    prayers--;strike(equipment(lastMode))
   },true)
   if(job===11&&hero.sub===5&&!curse)offer('curse','Проклятие клинка','Цель в 30 фт. +'+prof+' к урону, критический удар на 19–20.',feet()<=30,()=>{
    curse=true;write('Проклятие · критический удар на 19–20')
   },true)
   const rank=slots.findLastIndex(n=>n>0)+1
   const cast=(id,label,desc,can,run)=>offer(id,label+' · круг '+rank,desc,can&&!beast&&!quickened,()=>{
    slots[rank-1]--;spellUsed=true;run()
   })
   if(rank&&[1,3,5,6,8,12].includes(job)){
    const mod=sheet.mods[job===5||job===8?5:job===12?3:4]+Number(is(3,0,1))*(rank+2)
    cast('cure','Лечение ран','Восстановить '+rank+'к8 '+Realm.signed(mod)+' ОЗ. Расходует ячейку.',s.hp<s.max,()=>{
     const n=Array.from({length:rank},()=>roll(8)).reduce((a,b)=>a+b,mod)
     heal(Math.max(0,n),'Лечение ран')
    })
   }
   if(rank&&([2,10].includes(job)||(job===0||job===9)&&sub===2||is(3,8,1))){
    const count=rank+2
    cast('missiles','Волшебная стрела',count+' снарядов по 1к4 + 1. Попадают автоматически. Расходует ячейку.',feet()<=120,()=>{
     const n=roll(4)+1
     s.enemyHP=Math.max(0,s.enemyHP-n*count)
     write('Волшебная стрела · '+count+' × '+n+' = '+count*n+' урона')
     if(!s.enemyHP)s.result='Победа'
    })
   }
   if(job===0&&level>=2&&surge&&!surged)offer('surge','Всплеск действий · '+surge,'После основного действия получите ещё одно. Один раз за ход.',s.used&&!s.extra,()=>{
    surge--;surged=true;s.used=false;write('Всплеск действий · доступно ещё одно действие')
   },'free')
   if(is(0,1,3)&&special&&!technique)offer('maneuver','Манёвр · '+special,'Следующее попадание добавит 1к'+superiorityDie+' урона.',true,()=>{
    technique=true;write('Подготовлен манёвр')
   },'free')
   if(is(0,6,3)&&!adv&&spirit)offer('spirit','Боевой дух · '+spirit,'Преимущество до конца хода и временные ОЗ.',true,()=>{
    spirit--;adv=true;temp=Math.max(temp,level>=15?15:level>=10?10:5);write('Боевой дух · преимущество и '+temp+' временных ОЗ')
   },true)
   if(is(1,3,3))offer('planar','Планарная атака','Усилить следующую атаку в этом ходу.',feet()<=30&&!rider,()=>{
    planar=true;write('Планарная атака подготовлена')
   },true)
   if(job===1&&level>=2&&rank&&!hexMarked)offer('mark','Метка охотника','+1к6 к урону оружием. Расходует ячейку.',true,()=>{
    hexMarked=true;slots[slots.findIndex(n=>n>0)]--;write('Метка охотника · +1к6')
   },true)
   if(job===4&&level>=2&&!swung&&!reckless)offer('reckless','Безрассудная атака','До конца хода вы бьёте вблизи с преимуществом, враг тоже получает преимущество.',true,()=>{
    reckless=true;write('Безрассудная атака · обоюдное преимущество')
   },'free')
   if(is(4,0,3)&&rage&&s.round>1)offer('frenzy','Неистовство','Дополнительный удар секирой по соседу.',feet()===5,()=>strike(equipment('melee')),true)
   if(job===6&&level>=2&&!beast&&(shapes||level===20))offer('shape','Дикий облик','Арена · защита зверя, удар когтями. В облике нельзя колдовать.',true,()=>{
    if(level!==20)shapes--
    beast=level*(sub===1?5:3)
    write('Дикий облик · защита '+beast+' ОЗ')
   },sub===1)
   if(job===7&&level>=2&&ki){
    offer('flurry','Шквал ударов · '+ki+' ци','После действия Атака нанесите два удара за 1 ци.',!!lastMode&&feet()===5,()=>{
     ki--
     for(let i=0;i<2&&!s.result;i++)strike({...equipment('melee'),name:'Шквал',die:kiDie,savage:false})
    },true)
    offer('defense','Терпеливая защита','Уклонение за 1 ци.',true,()=>{
     ki--;s.dodge=true;write('Терпеливая защита · враг атакует с помехой')
    },true)
   }
   if(is(7,0,6)&&!restored)offer('whole','Целостность тела','Восстановить '+level*3+' ОЗ.',s.hp<s.max,()=>{
    restored=true;heal(level*3,'Целостность тела')
   })
   if(job===8&&rank&&!smite)offer('smite','Божественная кара','Следующее попадание вблизи расходует ячейку и добавляет до 5к8 урона.',true,()=>{
    smite=true;write('Кара подготовлена')
   },'free')
   if(is(8,2,3)&&!adv&&!oath)offer('vow','Обет вражды','Преимущество против соперника в 10 фт до конца боя.',feet()<=10,()=>{
    oath=true;write('Обет вражды · преимущество против цели')
   },true)
   if(job===9&&level>=2){
    for(const [id,label] of [['sprint','Рывок'],['slip','Отход']])offer(id,'Хитрое действие · '+label,'Сохраните действие для атаки.',true,()=>{
     if(id==='sprint')s.left+=s.speed
     else s.disengaged=true
     write('Хитрое действие · '+label)
    },true)
   }
   if(job===9&&level>=3&&!swung&&s.left===s.speed)offer('aim','Точный прицел','Преимущество на атаку, но нельзя двигаться в этот ход.',true,()=>{
    s.left=0;adv=true;write('Точный прицел · преимущество')
   },true)
   if(job===10&&level>=3&&sorcery>=2)offer('quick','Ускоренное заклинание','Огненный снаряд за 2 единицы чародейства.',!spellUsed||lastCantrip,()=>{
    sorcery-=2;quickened=true;strike(equipment('ranged'))
   },true)
   if(is(11,4,1)&&light)offer('light','Исцеляющий свет · '+light,'Восстановить 1к6 ОЗ.',s.hp<s.max,()=>{
    light--;heal(roll(6),'Исцеляющий свет')
   },true)
   if(is(12,1,3))offer('cannon','Магическая пушка','Дальнобойная атака силой.',true,()=>{
    strike({name:'Пушка',ranged:true,die:8,dice:level>=9?3:2,bonus:prof+sheet.mods[3],damage:0})
   },true)
   if(is(2,6,6)||is(12,2,3)||is(1,1,3)||is(1,7,3)||is(6,6,2)){
    const name=job===2?'Скелет-лучник':job===12?'Стальной защитник':job===6?'Дух огня':sub===7?'Дракончик':'Зверь'
    offer('pet',name,'Приказать спутнику атаковать. В поединке действует вместе с героем.',true,()=>{
     strike({name,die:job===12?8:6,bonus:prof+sheet.mods[job===12||job===2?3:4],damage:prof})
    },true)
   }
   return list
  }
  function enemyHit(reaction=false){
   const bow=archer&&!reaction&&feet()>5
   const w={name:bow?'Лук':archer?'Кинжал':'Меч',die:archer&&!bow?4:6,dice:enemy.dice,bonus:enemy.bonus,damage:enemy.damage,advantage:reckless&&!(job===9&&level>=18)}
   const targetAC=s.ac+guard
   guard=0
   const a=attack(w,targetAC,roll,s.dodge)
   if(rage){a.damage=Math.floor(a.damage/2);a.halved=true}
   let prevented=0
   if(job===9&&level>=5&&!uncanny&&a.hit){uncanny=true;prevented=Math.ceil(a.damage/2);a.damage-=prevented}
   for(const k of ['ward','temp','beast']){
    if(!a.damage)break
    const n=Math.min(a.damage,k==='ward'?ward:k==='temp'?temp:beast)
    if(k==='ward')ward-=n
    if(k==='temp')temp-=n
    if(k==='beast')beast-=n
    a.damage-=n;prevented+=n
   }
   wounds+=a.damage
   s.hp=Math.max(0,s.hp-a.damage)
   let extra=rage&&a.hit?' · Сопротивление':''
   if(prevented)extra+=' · Защита поглотила '+prevented
   if(!s.hp&&hero.race===3&&!s.spent){
    s.hp=1;s.spent=true;extra+=' · Стойкость полуорка'
   }
   if(!s.hp)s.result='Поражение'
   write((reaction?'Ответный удар':foe)+' · '+w.name+' · '+outcome(w,targetAC,a)+extra)
  }
  function walk(t){
   if(s.result||!t||t===s.enemy||!s.pos.edges.includes(t)||t.wall||s.left<5)return false
   if(!stunned&&feet()===5&&HexField.distance(t,s.enemy)>1&&!s.reacted&&!s.disengaged){
    s.reacted=true
    enemyHit(true)
    if(s.result)return false
   }
   s.pos=t;s.left-=5
   return true
  }
  function tactic(type){
   const ability=abilities().find(a=>a.id===type)
   if(ability?.available){
    if(ability.bonus===true)bonusUsed=true
    else if(!ability.bonus)s.used=true
    ability.run()
    return
   }
   if(s.used||s.result)return
   if(type==='dash'){s.left+=s.speed;write('Рывок · доступно '+s.left+' фт')}
   else if(type==='dodge'){s.dodge=true;write('Уклонение · противник атакует с помехой')}
   else if(type==='leave'){s.disengaged=true;write('Отход · можно отступить без ответного удара')}
   else return
   s.used=true
  }
  function reply(){
   s.reacted=false
   if(stunned){write(foe+' пропускает ход');return}
   const path=HexField.route(s.enemy,s.pos)
   if(!archer&&path.length>1){
    const steps=Math.min(6,path.length-1)
    s.enemy=path[steps-1]
    write(foe+' проходит '+steps*5+' фт')
   }
   if(archer||feet()<=5)enemyHit()
   else write(foe+' приближается · до вас '+feet()+' фт')
  }
  const initBonus=ambush?sheet.mods[4]:is(9,4,3)?sheet.mods[5]:is(2,9,2)||is(2,10,2)?sheet.mods[3]:job===5&&level>=2?Math.floor(prof/2):is(8,7,7)?prof:0
  const advantage=job===4&&level>=7||is(3,13,1)
  const initiative=Math.max(roll(20),advantage?roll(20):0)+sheet.mods[1]+initBonus,other=roll(20)+(archer?2:1)
  const first=initiative>=other
  write('Инициатива '+initiative+' против '+other+' · '+(first?'вы начинаете':'начинает '+foe))
  if(!first)reply()
  function end(){
   if(s.result)return
   if(stunned&&s.round>stunned)stunned=false
   if(rage)rage=(swung||wounds||level>=15)?rage-1:0
   wounds=0;swung=false;lastMode=null;bonusUsed=false
   if(first)reply()
   if(!s.result){
    s.round++
    if(!first)reply()
   }
   missed=claw=false
   s.used=false;s.left=s.speed;s.dodge=false;s.disengaged=false;s.extra=0
   reckless=adv=surged=uncanny=rider=sneak=spellUsed=quickened=lastCantrip=planar=false
   if(is(0,0,18)&&s.hp>0&&s.hp<=s.max/2)heal(Math.max(1,5+sheet.mods[2]),'Уцелевший')
  }
  function resources(){
   const text=[]
   if(slots.length)text.push('Ячейки · '+slots.join(' / '))
   if(guard)text.push('Защита · +'+guard+' КД')
   if(ward)text.push('Барьер · '+ward)
   if(temp)text.push('Временные ОЗ · '+temp)
   if(beast)text.push('Облик · '+beast+' ОЗ')
   if(job===7&&level>=2)text.push('Ци · '+ki)
   if(job===10&&level>=2)text.push('Чародейство · '+sorcery)
   if(rage)text.push('Ярость · '+rage)
   return text.join('   ')
  }
  return Object.assign(s,{resources,feet,equipment,dis,shoot,canShoot,walk,end,tactic,abilities})
 }
 // Paint once in world coordinates. The hex overlay and pieces stay sharp at any zoom.
 function terrain(){
  const canvas=document.createElement('canvas'),k=64
  canvas.width=28*k;canvas.height=20*k
  const c=canvas.getContext('2d')
  c.scale(k,k);c.translate(14,10)
  let seed=321
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  const sage=['#58693f','#718348','#94a958','#afad66']
  rect(-12,-8,24,16,'#403d3b')
  const sand=c.createRadialGradient(0,0,2,0,0,13)
  sand.addColorStop(0,'#e2c58b');sand.addColorStop(.62,'#c4a26d');sand.addColorStop(1,'#847457')
  rect(-11.55,-6.85,23.95,13.7,sand)
  for(let i=0;i<6300;i++){
   const x=rand()*24-11.55,y=rand()*13.7-6.85
   const border=Math.min(11.9-Math.abs(x-.4),6.8-Math.abs(y))
   if(border<rand()**3*1.3)rect(x,y,.06+rand()*.15,.04+rand()*.14,sage[i%4])
   else rect(x,y,.02+rand()*.1,.02+rand()*.04,i%2?'#fff3b62e':'#553f3128')
  }
  for(const r of [2.7,2.82,5.85]){
   c.strokeStyle='#fff1bd59';c.lineWidth=.04;c.beginPath();c.arc(0,0,r,0,7);c.stroke()
  }
  for(const side of [-1,1]){
   for(let i=0;i<23;i++)for(let j=0;j<4;j++){
    const y=side*(5.65+j*.35)
    rect(i-11.5+j%2*.5,y,.96,.32,['#948673','#ac9c84','#827764'][Math.floor(rand()*3)])
   }
  }
  function wall(length){
   rect(-length/2,-.9,length,1.85,'#39343a')
   rect(-length/2,.94,length,.48,'#281d234d')
   for(let j=0;j<4;j++)for(let i=0;i<length;i++){
    const x=i-length/2+j%2*.47,y=j*.42-.85
    rect(x,y,.95,.38,['#686773','#777579','#858382','#706e70'][Math.floor(rand()*4)])
    rect(x,y,.95,.055,'#bcb1a0')
   }
   for(let x=-length/2;x<length/2;x+=1.5){
    rect(x,-.59,.91,.96,'#32313a');rect(x,-.68,.9,.8,'#aba59b');rect(x+.07,-.6,.76,.65,'#817e79')
   }
  }
  for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);c.translate(0,i%2?-12:-7.7);wall(i%2?17:26);c.restore()}
  for(const side of [-1,1]){
   c.save();if(side===1)c.rotate(Math.PI)
   rect(-1.9,-8.65,3.8,2.1,'#292633')
   for(let i=0;i<10;i++)rect(-1.74+i*.35,-8.4,.32,1.7,i%2?'#875235':'#77442b')
   for(const y of [-8.2,-7.1])rect(-1.8,y,3.6,.14,'#39353a')
   rect(-.05,-8.55,.1,1.9,'#221d22')
   for(const x of [-7,-3,3,7]){
    rect(x-.58,-7.93,1.16,2.17,'#4c313055')
    rect(x-.48,-7.96,.96,2,'#842934')
    rect(x-.34,-7.96,.68,1.86,'#b73b41')
    rect(x-.68,-7.94,1.36,.11,'#ebbc6a')
    c.save();c.translate(x,-6.91);c.rotate(.785);rect(-.22,-.22,.44,.44,'#ffd77c');c.restore()
   }
   c.restore()
  }
  return canvas
 }
 function dummy(c){
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  function disk(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
  disk(.09,.27,.59,'#33212855')
  box(-.46,.39,.92,.21,'#49291c');box(-.12,-.82,.24,1.34,'#613a24')
  box(-.78,-.48,1.56,.25,'#49281b');box(-.74,-.45,1.48,.11,'#bf854d')
  disk(0,-.8,.34,'#513320');disk(0,-.83,.28,'#edba5e')
  box(-.18,-.89,.07,.08,'#472a21');box(.11,-.89,.07,.08,'#472a21')
  box(-.27,-.65,.54,.13,'#ad2e29')
  for(const [r,col] of [[.5,'#4e281f'],[.44,'#f4ca73'],[.36,'#ac3125'],[.26,'#fff0bd'],[.14,'#bc3520']])disk(0,-.09,r,col)
 }
 return {board,weapon,attack,terrain,dummy,duel,outcome,effects}
})()
