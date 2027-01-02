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
  if(j===2&&k===0&&l>=2)out.push('Магический барьер · возникает после защитного заклинания')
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
 // One physical ranged loadout per class. A pack starts with two bundles.
 const bundles={
  arrows:{name:'Стрелы',empty:'Нет стрел',size:10,projectile:'arrow'},
  axes:{name:'Метательные топоры',empty:'Нет топоров',size:5,projectile:'axe'},
  javelins:{name:'Метательные копья',empty:'Нет копий',size:5,projectile:'javelin'},
  daggers:{name:'Метательные кинжалы',empty:'Нет кинжалов',size:5,projectile:'dagger'},
  bullets:{name:'Пули',empty:'Нет пуль',size:10,projectile:'dart'},
  darts:{name:'Дротики',empty:'Нет дротиков',size:5,projectile:'dart'}
 }
 const archer=hero=>hero.job===0&&hero.sub===4&&hero.level>=3
 function ammunition(hero){
  if(archer(hero)||hero.job===13)return bundles.arrows
  if(hero.job===0&&hero.sub===10&&hero.level>=3)return bundles.bullets
  if(hero.job===9&&hero.sub===8&&hero.level>=3)return null
  return bundles[({0:'axes',1:'arrows',3:'javelins',4:'javelins',5:'daggers',7:'darts',8:'javelins',9:'arrows'})[hero.job]]||null
 }
 function weapon(hero,mods,feet,mode){
  const [str,dex,,int,wis,cha]=mods
  const finesse=Math.max(str,dex),hex=hero.job===11&&hero.sub===5
  const ranged=mode?mode==='ranged':([1,13].includes(hero.job)&&feet>5)||[2,6,10,11,12,14].includes(hero.job)
  const melee=[
   ['Длинный меч',8,str],['Короткий меч',6,finesse],['Посох',8,str],['Булава',6,str],
   ['Секира',12,str],['Рапира',8,finesse],['Скимитар',6,finesse],['Посох',8,finesse],
   ['Длинный меч',8,str],['Рапира',8,finesse],['Кинжал',4,finesse],['Кинжал',4,hex?cha:finesse],['Кинжал',4,finesse],
   ['Рапира',8,finesse],['Посох',6,str]
  ]
  const distance=[
   ['Ручной топор',6,str,20,60],['Длинный лук',8,dex,150,600],['Огненный снаряд',10,int,120],
   ['Метательное копьё',6,str,30,120],['Метательное копьё',6,str,30,120],['Кинжал',4,finesse,20,60],
   ['Сотворение пламени',8,wis,30],['Дротик',4,finesse,20,60],['Метательное копьё',6,str,30,120],
   ['Короткий лук',6,dex,80,320],['Огненный снаряд',10,cha,120],['Мистический заряд',10,cha,120],
   ['Огненный снаряд',10,int,120],['Длинный лук',8,dex,150,600],['Импульс разума',8,int,90]
  ]
  if(hero.job===0&&hero.sub===10&&hero.level>=3)distance[0]=['Пистолет',10,dex,60,240]
  if(archer(hero))distance[0]=distance[1]
  if(hero.job===9&&hero.sub===8&&hero.level>=3)distance[9]=['Психический клинок',6,finesse,60]
  const [name,die,mod,normal=5,reach=normal]=(ranged?distance:melee)[hero.job]
  const small=[7,8,9,10].includes(hero.race)
  const spell=ranged&&[2,6,10,11,12,14].includes(hero.job)
  const l=hero.level||1,j=hero.job,k=hero.sub??0,tier=Levels.tier(l)
  const champion=j===0&&k===0
  let bonus=Levels.prof(l)+mod,damage=spell?0:mod
  if((j===1||j===13)&&ranged&&l>=2)bonus+=2
  if(j===12&&l>=2&&spell)bonus+=l>=10?2:1
  if(spell&&j===11&&l>=2)damage+=cha
  if(spell&&j===10&&k===0&&l>=6)damage+=cha
  if(spell&&j===2&&k===4&&l>=10)damage+=int
  if(spell&&j===12&&k===0&&l>=5)damage+=Math.max(1,int)
  if(!ranged&&j===0&&champion&&l>=10||!ranged&&j===8&&l>=2)damage+=2
  if(!ranged&&j===8&&k===3&&l>=7)damage+=Math.max(1,cha)
  const ammo=ranged?ammunition(hero):null
  return {name,die:j===7&&!ranged?Math.max(die,2+2*tier):die,normal,reach,ranged,spell,bonus,damage,
   ammo,projectile:ammo?.projectile||(ranged&&!spell?'dagger':undefined),
   critAt:champion&&l>=3?(l>=15?18:19):20,
   dice:spell&&j!==11?tier:1,beams:spell&&j===11?tier:1,
   brutal:j===4&&!ranged?Number(l>=9)+Number(l>=13)+Number(l>=17):0,
   savage:hero.race===3&&!ranged,lucky:[7,8].includes(hero.race),
   disadvantage:ranged&&feet>normal||(small&&(ranged?hero.job===1||hero.job===13||archer(hero):hero.job===4)),
   ...(spell&&hero.spellBook?SpellCombat.quick(hero,mods):{})}
 }
 function attack(w,ac,roll=n=>1+Math.floor(Math.random()*n),disadvantage=false){
  const rolls=[w.fixed??roll(20)]
  const lower=!w.ignoreDis&&!!(w.disadvantage||disadvantage),higher=!!w.advantage
  if(w.fixed==null&&lower!==higher)rolls.push(roll(20))
  if(w.fixed==null&&w.lucky&&rolls.includes(1))rolls[rolls.indexOf(1)]=roll(20)
  const d20=Math.max(w.floor||1,higher?Math.max(...rolls):Math.min(...rolls)),total=d20+w.bonus
  const natural=d20>=(w.critAt??20),hit=!!w.forceHit||natural||(d20!==1&&total>=ac),crit=natural||!!(hit&&w.autoCrit)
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
 function duel(...args){return Duel.start(...args)}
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
 return {board,weapon,ammunition,attack,terrain,dummy,duel,outcome,effects}
})()
