'use strict'
// The legacy actions keep their stable IDs for saved heroes. A chosen loadout
// filters them by the underlying spell, including higher slots and reactions.
const SpellCombat=(()=>{
 const native={
  quick:'fire-bolt',signature:'fireball',iceRay:'ray-of-frost',shock:'shocking-grasp',bell:'toll-the-dead',vine:'thorn-whip',
  handsFire:'burning-hands',rays:'scorching-ray',wounds:'inflict-wounds',falseLife:'false-life',
  heroism:'heroism',zephyr:'zephyr-strike',shatter:'shatter',lightning:'lightning-bolt',blight:'blight',cone:'cone-of-cold',
  bless:'bless',faith:'shield-of-faith',guiding:'guiding-bolt',word:'healing-word',hold:'hold-person',mist:'misty-step',
  haste:'haste',invisible:'greater-invisibility',disintegrate:'disintegrate',kill:'power-word-kill',entangle:'entangle',
  heal:'heal',spirit:'spiritual-weapon',guardians:'spirit-guardians',whisperPsi:'dissonant-whispers',lancePsi:'mind-spike',
  mindSpike:'mind-spike',mindStorm:'raulothim-s-psychic-lance',fireball:'fireball',thunder:'thunderwave',mark:'hunter-s-mark',
  armor:'mage-armor',missiles:'magic-missile',cure:'cure-wounds',aid:'cure-wounds',thunderSmite:'thunderous-smite',
  wrathSmite:'wrathful-smite',brandingSmite:'branding-smite',shield:'shield',counter:'counterspell',hex:'hex',
  bolt:'fire-bolt',flame:'sacred-flame',mock:'vicious-mockery',sunburst:'sunburst',summon:'summon-elemental',wolves:'conjure-animals'
 }
 const mapped=new Set(Object.values(native))
 const attacks={
  'fire-bolt':[10,120,'огонь'],'eldritch-blast':[10,120,'силовой'],'produce-flame':[8,30,'огонь'],
  'chill-touch':[8,120,'некротический'],'primal-savagery':[10,5,'кислота'],'ray-of-frost':[8,60,'холод'],
  'thorn-whip':[6,30,'колющий'],'shocking-grasp':[8,5,'электричество']
 }
 // Save ability, number of dice at base rank (0 scales by tier), die, damage,
 // range, scaling per extra slot, half damage, area radius or cone length.
 const saves={
  'acid-splash':[1,0,6,'кислота',60,0,false,5],'poison-spray':[2,0,12,'яд',10],
  'frostbite':[2,0,6,'холод',60],'mind-sliver':[3,0,6,'психический',60],
  'sapping-sting':[2,0,4,'некротический',30],'word-of-radiance':[2,0,6,'излучение',5,0,false,5],
  'thunderclap':[2,0,6,'звук',5,0,false,5],'sword-burst':[1,0,6,'силовой',5,0,false,5],
  'infestation':[2,0,6,'яд',30],'lightning-lure':[0,0,8,'электричество',15],
  'dissonant-whispers':[4,3,6,'психический',60,1,true],'arms-of-hadar':[0,2,6,'некротический',10,1,true,10],
  'frost-fingers':[2,2,8,'холод',15,1,true,-15],'catapult':[1,3,8,'дробящий',60,1],
  'magnify-gravity':[2,2,8,'силовой',60,1,true,10],'mind-spike':[4,3,8,'психический',60,1,true],
  'tasha-s-mind-whip':[3,3,6,'психический',90,0,true],'snilloc-s-snowball-swarm':[1,3,6,'холод',90,1,true,5],
  'aganazzar-s-scorcher':[1,3,8,'огонь',30,1,true,-30],'rime-s-binding-ice':[2,3,8,'холод',30,1,true,-30],
  'erupting-earth':[1,3,12,'дробящий',120,1,true,10],'tidal-wave':[1,4,8,'дробящий',120,0,true,10],
  'pulse-wave':[2,6,6,'силовой',30,1,true,-30],'thunder-step':[2,3,10,'звук',10,1,true,10],
  'raulothim-s-psychic-lance':[3,7,6,'психический',120,1,true],'vitriolic-sphere':[1,10,4,'кислота',150,2,true,20],
  'synaptic-static':[3,8,6,'психический',120,0,true,20],'negative-energy-flood':[2,5,12,'некротический',60,0,true],
  'destructive-wave':[2,10,6,'звук',30,0,true,30],'flame-strike':[1,8,6,'излучение',60,1,true,10],
  'circle-of-death':[2,8,6,'некротический',150,2,true,60],'harm':[2,14,6,'некротический',60,0,true],
  'otiluke-s-freezing-sphere':[2,10,6,'холод',120,1,true,60],'finger-of-death':[2,7,8,'некротический',60,0,true],
  'fire-storm':[1,7,10,'огонь',150,0,true,10],'sunburst':[2,12,6,'излучение',150,0,true,60],
  'abi-dalzim-s-horrid-wilting':[2,12,8,'некротический',150,0,true,15],'psychic-scream':[3,14,6,'психический',90,0,true,90]
 }
 const controls={
  'command':[4,'Недееспособность',60,1],'charm-person':[4,'Очарование',30,600],
  'charm-monster':[4,'Очарование',30,600],'cause-fear':[4,'Страх',60,10,true],
  'fear':[4,'Изгнан страхом',30,10,true],'hold-monster':[4,'Паралич',90,10,true],
  'tasha-s-hideous-laughter':[4,'Недееспособность',30,10,true],
  'blindness-deafness':[2,'Ослепление',30,10,true],'bane':[5,'Порча',30,10],
  'web':[1,'Опутан',60,10,true],'faerie-fire':[1,'Сияющая пыль',60,10],
  'banishment':[5,'Изгнание',60,10],'hypnotic-pattern':[4,'Недееспособность',120,10],
  'slow':[4,'Медлительность',120,10,true],
  'dispel-evil-and-good':[5,'Изгнание',5,10],'dominate-person':[4,'Очарование',60,10,true],
  'dominate-monster':[4,'Очарование',60,10,true],'dominate-beast':[4,'Очарование',60,10,true],
  'earthbind':[0,'Обездвижен',300,10],'suggestion':[4,'Очарование',30,10],
  'mass-suggestion':[4,'Очарование',60,10]
 }
 const buffs={
  'blade-ward':[2,'Сопротивление физическому урону оружия'],'resistance':[10,'+1к4 к следующему спасброску'],
  'guidance':[10,'+1к4 к следующей проверке Атлетики'],'blur':[10,'Помеха атакам против вас'],
  'mirror-image':[10,'Три защитных двойника'],'protection-from-evil-and-good':[100,'Защита от нежити и элементалей'],
  'foresight':[4800,'Преимущество на атаки и спасброски, помеха атакам врага'],
  'shield-of-faith':[100,'+2 КД'],'longstrider':[600,'+10 фт скорости'],
  'darkness':[100,'Сумрак и помеха атакам'],'invisibility':[600,'Невидимость до атаки или заклинания'],
  'greater-invisibility':[10,'Преимущество на атаку'],'fly':[100,'Скорость 60 фт'],
  'stoneskin':[600,'Сопротивление физическому урону'],'invulnerability':[100,'Иммунитет к урону'],
  'intellect-fortress':[600,'Защита разума и сопротивление психическому урону'],
  'death-ward':[4800,'Пережить смертельный удар с 1 ОЗ'],'fire-shield':[100,'Сопротивление холоду и ответный огонь'],
  'expeditious-retreat':[100,'Рывок бонусным действием'],
  'armor-of-agathys':[600,'5 временных ОЗ за круг и ответ холодом'],'true-strike':[2,'Преимущество на первую атаку следующего хода']
 }
 const other=new Set(('sleep ray-of-sickness chromatic-orb witch-bolt vampiric-touch melf-s-acid-arrow hellish-rebuke absorb-elements feeblemind power-word-stun power-word-heal mass-healing-word mass-cure-wounds mass-heal dimension-door misty-step far-step heal misty-step summon-beast summon-fey summon-undead summon-celestial summon-elemental summon-aberration summon-construct summon-fiend summon-shadowspawn summon-draconic-spirit conjure-animals').split(' '))
 const supported=a=>!!a&&(mapped.has(a.key)||!!attacks[a.key]||!!saves[a.key]||!!controls[a.key]||!!buffs[a.key]||other.has(a.key))
 function load(hero,mods){
  if(!hero.spellBook)return null
  const {spells,r}=Grimoire.resolve(hero,mods,hero.spellBook)
  const keys=new Set(spells.map(a=>a.key))
  const allows=id=>!Object.hasOwn(native,id)||keys.has(native[id])
  return {spells,keys,allows,r}
 }
 function quick(hero,mods){
  const book=load(hero,mods)
  if(!book)return
  const spell=book.spells.find(a=>a.rank===0&&['eldritch-blast','fire-bolt','produce-flame','chill-touch','ray-of-frost'].includes(a.key))
  if(!spell)return {name:'Нет дальнего заговора',reach:0,unavailable:true}
  const [die,reach,kind]=attacks[spell.key],l=hero.level||1
  const mod=mods[book.r.casting],beams=spell.key==='eldritch-blast'?Levels.tier(l):1
  const bonus=hero.job===11&&spell.key==='eldritch-blast'&&l>=2||hero.job===10&&!hero.sub&&l>=6&&kind==='огонь'||hero.job===2&&hero.sub===4&&l>=10
  return {name:spell.title,kind,die,reach,normal:reach,beams,dice:beams>1?1:Levels.tier(l),damage:bonus?mod:0,disadvantage:false,quickKey:spell.key}
 }

 function attach(c){
  const {s,enemy,j,k,l,p,m,tier,power,dc,turn,book,on,menu,roll,dice,log,feet,melee,
   enemySave,hurt,heal,temp,burst,inflict,has,afflicted,effect,expire,focus,spellAttack,
   spells,companion,allyAlive,respond,rank,takeSlot,teleport,moveEnemy}=c
  s.spellList=book.spells
  on('after',({hit,w})=>{if(hit.hit&&w.quickKey==='ray-of-frost')inflict('Замедление')})
  const builtIn=new Set(['ray-of-frost','shocking-grasp','toll-the-dead','thorn-whip','shield','counterspell'])
  if(j===3)builtIn.add('sacred-flame')
  if(j===5)builtIn.add('vicious-mockery')
  if([0,9].includes(j)&&k===2)builtIn.add('fire-bolt')
  for(const a of book.spells){
   const {key,title:name,rank:n}=a
   if(c.registered?.has(key)||builtIn.has(key))continue
   const id='book'+a.id,cost=a.time==='bonus_action'?'bonus':'action'
   const cast=(desc,run,range=0,ok=()=>true)=>{
    const info=r=>typeof desc==='function'?desc(r):desc
    if(n)return spells(id,name,n,info,run,ok,range,cost,!!a.focus)
    menu(add=>add(id,name,info(0),cost,s.form&&l<18?'Верните обычный облик':ok(),()=>{
     turn.cantrip=true;turn.hidden=false
     if(a.focus)focus(name)
     run(0)
    },null,range,0))
   }
   const magicReaction=()=>rank()&&(!turn.bonusSpell||c.state.enemyTurn)&&(!s.form||l>=18)&&!has('Отражение')
   const spendSlot=()=>{const r=takeSlot();return book.r.pact?book.r.circle:r}
   if(attacks[key]){
    const [die,range,kind]=attacks[key],multi=key==='eldritch-blast'
    const bonus=multi&&j===11&&l>=2||j===10&&!k&&l>=6&&kind==='огонь'||j===2&&k===4&&l>=10?power:0
    cast((multi?tier+' × 1':tier)+'к'+die+' · '+kind,()=>{
     for(let i=0;i<(multi?tier:1)&&s.enemyHP;i++)spellAttack(name,multi?1:tier,die,bonus,range>5,kind)
    },range)
   }else if(saves[key]||['sacred-flame','vicious-mockery'].includes(key)){
    const [stat,nDice,die,kind,range,scale=0,half=false,area=0]=saves[key]||(key==='sacred-flame'?[1,0,8,'излучение',60]:[4,0,4,'психический',60])
    const count=r=>(nDice||tier)+(r-n)*scale
    const bonus=key==='finger-of-death'?30:key==='sacred-flame'&&j===11&&k===4&&l>=6?m[5]:0
    const onFail=()=>{
     if(['frostbite','vicious-mockery'].includes(key))turn.mock=s.unit
     if(['sapping-sting','tidal-wave','destructive-wave'].includes(key))inflict('Сбит с ног')
     if(['arms-of-hadar','tasha-s-mind-whip'].includes(key))inflict('Без реакции')
     if(key==='lightning-lure')moveEnemy(2,false)
     if(key==='rime-s-binding-ice')inflict('Обездвижен',10)
     if(key==='magnify-gravity')inflict('Замедление')
     if(key==='psychic-scream')inflict('Ошеломление',100,3)
     if(key==='sunburst')inflict('Ослепление',10,2)
     if(key==='raulothim-s-psychic-lance')inflict('Недееспособность')
     if(key==='mind-sliver')inflict('Заноза',2)
    }
    if(key==='mind-sliver')on('enemySave',test=>{
     if(afflicted('Заноза')){test.bonus-=roll(4);delete c.ailments['Заноза']}
    })
    cast(r=>count(r)+'к'+die+(bonus?' + '+bonus:'')+' · '+kind+' · '+Realm.stats[stat]+(half?' вдвое':''),r=>{
     burst(name,stat,count(r),die,bonus,half,kind,dc,{radius:Math.max(0,area),length:Math.max(0,-area),line:key==='aganazzar-s-scorcher',
      push:key==='pulse-wave'?3:0,flee:key==='dissonant-whispers',onFail})
     if(key==='thunder-step'&&!s.result)teleport(90)
    },range)
   }else if(controls[key]){
    const [stat,condition,range,rounds,repeat]=controls[key]
    const attempt=()=>{
     if(enemySave(stat))return
     const apply=label=>inflict(label,rounds,repeat?stat:-1,dc,a.focus?name:'')
     apply(condition)
    }
    cast(Realm.stats[stat]+' · '+condition,r=>{
     attempt()
     if(r>n||['bane','slow','mass-suggestion','fear','hypnotic-pattern','web','faerie-fire'].includes(key))c.secondary(()=>{if(feet()<=range)attempt()},20)
    },range)
    if(key==='bane'){
     on('enemySave',v=>{if(afflicted(condition))v.bonus-=roll(4)})
     on('target',v=>{if(afflicted(condition))v.w.bonus-=roll(4)})
    }
    if(key==='faerie-fire')on('swing',w=>{if(afflicted(condition))w.advantage=true})
    if(key==='slow')on('swing',w=>{if(afflicted(condition))w.bonus+=2})
   }else if(buffs[key])buff(c,a,cast)
   else if(key==='mage-armor')cast('Базовый КД 13 + ЛОВ',()=>{s.ac=13+m[1]},0,()=>s.ac<13+m[1]||'Текущий КД не ниже')
   else if(key==='hex'){
    cast('+1к6 некротического урона к попаданиям',()=>{c.mark(name)},90)
    on('hit',({add})=>{if(has(name))add(1,6,0,'некротический')})
   }else if(['thunderous-smite','wrathful-smite','branding-smite'].includes(key)){
    let damage=0
    cast('Следующее попадание оружием наносит дополнительный урон',r=>damage=key==='branding-smite'?r:key==='thunderous-smite'?2:1)
    on('hit',({w,add})=>{
     if(!w.weapon||!has(name)||!damage||w.ranged&&key!=='branding-smite')return
     add(damage,6,0,key==='branding-smite'?'излучение':key==='thunderous-smite'?'звук':'психический');damage=0
     if(key==='thunderous-smite'&&!enemySave(0)){moveEnemy(2);inflict('Сбит с ног')}
     if(key==='wrathful-smite'&&!enemySave(4))inflict('Страх',10,-1,dc,name)
    })
   }else if(key==='sleep'){
    cast(r=>(3+2*r)+'к8 против текущих ОЗ · радиус 20 фт',r=>{
     let budget=dice(3+2*r,8)
     const sleep=()=>{if(!enemy.undead&&s.enemyHP<=budget){budget-=s.enemyHP;inflict('Сон',10)}}
     const first=c.inRadius(20)&&s.other.enemyHP<s.enemyHP
     if(first)c.secondary(sleep,20)
     sleep()
     if(!first)c.secondary(sleep,20)
     log(name+' · осталось '+budget+' ОЗ')
    },90)
    on('hurt',({dealt})=>{if(dealt)delete c.ailments['Сон']})
   }else if(['ray-of-sickness','chromatic-orb','witch-bolt','vampiric-touch','melf-s-acid-arrow'].includes(key)){
    const [base,die,kind,range]={
     'ray-of-sickness':[2,8,'яд',60],'chromatic-orb':[3,8,'кислота',90],'witch-bolt':[1,12,'электричество',30],
     'vampiric-touch':[3,6,'некротический',5],'melf-s-acid-arrow':[4,4,'кислота',90]
    }[key]
    const hit=r=>{
     const before=s.enemyHP,res=spellAttack(name,base+r-n,die,0,range>5,kind)
     if(key==='vampiric-touch')heal(Math.floor((before-s.enemyHP)/2),name)
     if(res?.hit&&key==='ray-of-sickness'&&!enemySave(2))inflict('Отравление')
     if(key==='witch-bolt'){if(!res?.hit)expire(name);else c.mark(name)}
     if(key==='melf-s-acid-arrow'){
      if(res?.hit)inflict('Кислота',1)
      else hurt(Math.floor(dice(base+r-n,die)/2),name,kind)
     }
    }
    cast(r=>(base+r-n)+'к'+die+' · '+kind,hit,range)
    if(key==='melf-s-acid-arrow')on('enemyEnd',()=>{if(afflicted('Кислота'))hurt(dice(2,4),name,kind)})
    if(a.focus)menu(add=>{if(has(name))add(id+'again',name+' · продолжить','Без ячейки','action',true,()=>key==='witch-bolt'?hurt(roll(12),name,kind):hit(n),null,range,0)})
   }else if(key==='hellish-rebuke'){
    respond(id,name,'Огнём в ответ на урон в пределах 60 фт. Расходует ячейку.','damaged',()=>magicReaction()&&feet()<=60&&s.hp>0,
     ()=>burst(name,1,spendSlot()+1,10,0,true,'огонь'))
   }else if(key==='absorb-elements'){
    let element,level
    respond(id,name,'Сопротивление стихии и урон в ближнем бою за ячейку.','incoming',v=>magicReaction()&&['кислота','огонь','холод','звук','электричество'].includes(v.kind),
     v=>{level=spendSlot();element=v.kind;v.resist=true;effect(name,2)})
    on('hit',({w,add})=>{if(!w.ranged&&has(name)&&element){add(level,6,0,element);element=null}})
   }else if(key==='feeblemind')cast('4к6 психического урона · ИНТ или потеря магии',()=>{
    hurt(dice(4,6),name,'психический');if(!enemySave(3))inflict('Нет магии',100)
   },150)
   else if(key==='power-word-stun')cast('Ошеломление при 150 ОЗ и меньше',()=>inflict('Ошеломление',100,2),60,()=>s.enemyHP<=150||'Более 150 ОЗ')
   else if(['power-word-heal','mass-heal','mass-cure-wounds','mass-healing-word'].includes(key)){
    cast('Восстановление ОЗ',r=>{
     const amount=key==='mass-heal'?700:key==='power-word-heal'?s.max:power+dice(r-n+(n===3?1:3),n===3?4:8)
     const lost=s.max-s.hp
     heal(amount,name)
     if(allyAlive()&&key!=='power-word-heal')heal(key==='mass-heal'?Math.max(0,amount-lost):amount,name,s.ally)
    })
   }else if(key==='dimension-door'||key==='far-step')cast('Выберите клетку для телепортации',()=>teleport(key==='far-step'?60:500))
   else if(other.has(key)&&(key.startsWith('summon-')||key==='conjure-animals')){
    cast('Спутник для поединка · команда бонусным действием',r=>companion(name,10*r,8,p+power,r+3,11+r),0,()=>!allyAlive()||'Уже есть спутник')
    on('expire',v=>{if(v.key===name&&s.ally?.name===name)s.ally=null})
   }
  }
 }

 function buff(c,a,cast){
  const {key,title:name}=a,[rounds,info]=buffs[key]
  const {s,enemy,turn,on,roll,dice,has,expire,effect,melee,hurt}=c
  const when=(event,fn)=>on(event,v=>{if(has(name))fn(v)})
  let images=0,retaliate=0,speed=0,round=0
  cast(info,r=>{
   effect(name,rounds);round=s.round
   if(key==='mirror-image')images=3
   if(key==='armor-of-agathys'){retaliate=5*r;c.temp(retaliate)}
   if(key==='fly'||key==='longstrider'){
    speed=key==='fly'?Math.max(0,60-s.speed):10
    s.speed+=speed;s.left+=speed
   }
   if(key==='expeditious-retreat')s.left+=s.speed
   if(key==='guidance')c.state.guidance=name
  },0,()=>!has(name)||'Уже действует')
  if(key==='fly'||key==='longstrider')on('expire',v=>{
   if(v.key===name){s.speed-=speed;s.left=Math.max(0,s.left-speed);speed=0}
  })
  if(key==='expeditious-retreat')c.menu(add=>{
   if(has(name))add('fastDash','Рывок · '+name,'+'+s.speed+' фт','bonus',true,()=>s.left+=s.speed)
  })
  if(key==='resistance')when('save',v=>{v.bonus+=roll(4);expire(name)})
  if(key==='true-strike')when('swing',w=>{if(round<s.round){w.advantage=true;expire(name)}})
  if(key==='invisibility'){
   when('castTrick',()=>expire(name))
   when('swing',()=>expire(name))
   when('cast',v=>{if(v.label!==name)expire(name)})
  }
  if(key==='intellect-fortress'||key==='foresight')when('save',v=>{if(key==='foresight'||v.i>=3)v.adv=true})
  if(key==='foresight')when('swing',w=>w.advantage=true)
  if(key==='darkness')when('swing',w=>w.disadvantage=true)
  if(key==='death-ward')when('fatal',()=>{if(!s.hp){s.hp=1;expire(name)}})
  when('target',v=>{
   if(v.ally)return
   if(['blur','darkness','foresight'].includes(key)||key==='protection-from-evil-and-good'&&(enemy.undead||enemy.elemental))v.w.disadvantage=true
   if(key==='mirror-image'&&images&&roll(20)>=[0,11,8,6][images]){
    v.cancel=true
    if(roll(20)+v.w.bonus>=10+c.m[1])images--
    c.log('Двойников осталось · '+images)
    if(!images)expire(name)
   }
  })
  when('incoming',v=>{
   if(key==='blade-ward'&&v.physical&&!v.spell||key==='stoneskin'&&v.physical||key==='fire-shield'&&v.kind==='холод'||key==='intellect-fortress'&&v.kind==='психический')v.resist=true
   if(key==='invulnerability')v.immune=true
   if(melee()&&!v.spell&&key==='armor-of-agathys'&&s.temp)hurt(retaliate,name,'холод')
   if(melee()&&!v.spell&&key==='fire-shield')hurt(dice(2,8),name,'огонь')
  })
  if(key==='armor-of-agathys')when('damaged',()=>{if(!s.temp)expire(name)})
 }
 return {load,attach,quick,native,supported}
})()
