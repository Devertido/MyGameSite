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
  const [name,die,mod,normal=5,reach=normal]=(ranged?distance:melee)[hero.job]
  const small=[7,8,9,10].includes(hero.race)
  const spell=ranged&&[2,6,10,11,12].includes(hero.job)
  return {name,die,normal,reach,ranged,spell,bonus:2+mod,damage:spell?0:mod,
   savage:hero.race===3&&!ranged,lucky:[7,8].includes(hero.race),
   disadvantage:ranged&&feet>normal||(small&&(ranged?hero.job===1:hero.job===4))}
 }
 function attack(w,ac,roll=n=>1+Math.floor(Math.random()*n),disadvantage=false){
  const rolls=[roll(20)]
  if(w.disadvantage||disadvantage)rolls.push(roll(20))
  if(w.lucky&&rolls.includes(1))rolls[rolls.indexOf(1)]=roll(20)
  const d20=Math.min(...rolls),total=d20+w.bonus,crit=d20>=(w.critAt??20)
  const hit=crit||(d20!==1&&total>=ac)
  const dice=Array.from({length:hit?(crit?(w.savage?3:2):1):0},()=>roll(w.die))
  return {rolls,d20,total,hit,crit,dice,damage:hit?Math.max(0,dice.reduce((a,b)=>a+b,w.damage)):0}
 }
 function outcome(w,ac,a){
  const term=n=>n<0?' − '+Math.abs(n):' + '+n
  const title=a.crit?'Крит!':a.hit?'Попадание':'Промах'
  const hit='d20 ('+a.rolls.join('/')+')'+term(w.bonus)+' = '+a.total+' против КД '+ac
  const damage=a.hit?' · Урон '+a.damage+' ('+a.dice.join(' + ')+(w.damage?term(w.damage):'')+(a.halved?' затем ÷ 2':'')+')':''
  return title+' · '+hit+damage
 }
 // Sparring uses a separate courtyard. It never changes the hero's saved expedition.
 function duel(hero,sheet,board,archer=false,roll=n=>1+Math.floor(Math.random()*n)){
  const foe=archer?'Лучник':'Страж'
  const s={archer,foe,round:1,speed:sheet.speed,left:sheet.speed,used:false,dodge:false,spent:false,
   hp:sheet.hp,max:sheet.hp,ac:sheet.ac,enemyHP:archer?8:11,enemyAC:archer?12:13,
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
  let pool=5,slots=2,rages=2,rage=0,wounds=0,prayers=Math.max(1,sheet.mods[4])
  function equipment(mode){
   const w=weapon(hero,sheet.mods,feet(),mode)
   if(rage&&!w.ranged)w.damage+=2
   if(curse){w.damage+=2;w.critAt=19}
   return w
  }
  const dis=w=>w.disadvantage||w.ranged&&feet()===5
  function strike(w){
   const a=attack(w,s.enemyAC,roll,dis(w))
   s.enemyHP=Math.max(0,s.enemyHP-a.damage)
   write(w.name+' · '+outcome(w,s.enemyAC,a))
   if(!s.enemyHP)s.result='Победа'
  }
  function shoot(mode){
   const w=equipment(mode)
   if(s.used||s.result||feet()>w.reach)return
   s.used=true;swung=true;lastMode=mode
   strike(w)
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
    list.push({id,label,desc,available:can&&!(bonus?bonusUsed:s.used),bonus,run})
   }
   if(job===0&&!restored)offer('wind','Второе дыхание','Восстановить 1к10 + 1 ОЗ один раз за бой.',s.hp<s.max,()=>{
    restored=true;heal(roll(10)+1,'Второе дыхание')
   },true)
   if(job===4&&!rage&&rages)offer('rage','Ярость · '+rages,'+2 к урону секирой, получаемый физический урон снижается вдвое. Атакуйте или получайте урон каждый раунд.',true,()=>{
    rage=10;rages--;write('Ярость · +2 к урону секирой')
   },true)
   if(job===8&&pool)offer('hands','Наложение рук · '+pool,'Восстановить до '+pool+' ОЗ.',s.hp<s.max,()=>{
    const n=Math.min(pool,s.max-s.hp)
    pool-=n;heal(n,'Наложение рук')
   })
   if(job===7||job===1){
    const monk=job===7
    offer('second',monk?'Безоружный удар':'Второй клинок','После ближней атаки ударьте ещё раз с расстояния 5 фт.',lastMode==='melee'&&feet()===5,()=>{
     const w=equipment('melee')
     if(monk){w.name='Безоружный удар';w.die=4;w.savage=false}
     else w.damage=Math.min(0,w.damage)
     strike(w)
    },true)
   }
   if(war&&prayers)offer('war','Боевой священник · '+prayers,'После атаки оружием повторить её по той же цели.',swung&&feet()<=equipment(lastMode).reach,()=>{
    prayers--;strike(equipment(lastMode))
   },true)
   if(job===11&&hero.sub===5&&!curse)offer('curse','Проклятие клинка','Цель в 30 фт. +2 к урону, критический удар на 19–20.',feet()<=30,()=>{
    curse=true;write('Проклятие · критический удар на 19–20')
   },true)
   if([3,5,6,12].includes(job)&&slots){
    const mod=sheet.mods[job===5?5:job===12?3:4]+Number(job===3&&!(hero.sub??0))*3
    offer('cure','Лечение ран · '+slots,'Восстановить 1к8 '+Realm.signed(mod)+' ОЗ. Расходует ячейку заклинания.',s.hp<s.max,()=>{
     slots--;heal(Math.max(0,roll(8)+mod),'Лечение ран')
    })
   }
   if([2,10].includes(job)&&slots)offer('missiles','Волшебная стрела · '+slots,'Три снаряда по 1к4 + 1. Попадают автоматически в пределах 120 фт. Расходует ячейку.',feet()<=120,()=>{
    const n=roll(4)+1
    slots--;s.enemyHP=Math.max(0,s.enemyHP-n*3)
    write('Волшебная стрела · 3 × '+n+' = '+n*3+' урона')
    if(!s.enemyHP)s.result='Победа'
   })
   return list
  }
  function enemyHit(reaction=false){
   const bow=archer&&!reaction&&feet()>5
   const w={name:bow?'Лук':archer?'Кинжал':'Меч',die:archer&&!bow?4:6,bonus:4,damage:1}
   const a=attack(w,s.ac,roll,s.dodge)
   if(rage){a.damage=Math.floor(a.damage/2);a.halved=true}
   wounds+=a.damage
   s.hp=Math.max(0,s.hp-a.damage)
   let extra=rage&&a.hit?' · Сопротивление':''
   if(!s.hp&&hero.race===3&&!s.spent){
    s.hp=1;s.spent=true;extra+=' · Стойкость полуорка'
   }
   if(!s.hp)s.result='Поражение'
   write((reaction?'Ответный удар':foe)+' · '+w.name+' · '+outcome(w,s.ac,a)+extra)
  }
  function walk(t){
   if(s.result||t===s.enemy||!s.pos.edges.includes(t)||t.wall||s.left<5)return false
   if(feet()===5&&HexField.distance(t,s.enemy)>1&&!s.reacted&&!s.disengaged){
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
    if(ability.bonus)bonusUsed=true
    else s.used=true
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
   const path=HexField.route(s.enemy,s.pos)
   if(!archer&&path.length>1){
    const steps=Math.min(6,path.length-1)
    s.enemy=path[steps-1]
    write(foe+' проходит '+steps*5+' фт')
   }
   if(archer||feet()<=5)enemyHit()
   else write(foe+' приближается · до вас '+feet()+' фт')
  }
  const initiative=roll(20)+sheet.mods[1],other=roll(20)+(archer?2:1)
  const first=initiative>=other
  write('Инициатива '+initiative+' против '+other+' · '+(first?'вы начинаете':'начинает '+foe))
  if(!first)reply()
  function end(){
   if(s.result)return
   if(rage)rage=(swung||wounds)?rage-1:0
   wounds=0;swung=false;lastMode=null;bonusUsed=false
   if(first)reply()
   if(!s.result){
    s.round++
    if(!first)reply()
   }
   s.used=false;s.left=s.speed;s.dodge=false;s.disengaged=false
  }
  return Object.assign(s,{feet,equipment,dis,shoot,walk,end,tactic,abilities})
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
 return {board,weapon,attack,terrain,dummy,duel,outcome}
})()
