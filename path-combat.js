'use strict'
// Subclass milestones use the same stable indices as the editor and the character sheet.
function PathCombat(c){
 const {s,enemy,hero,sheet,l,j,k,p,m,power,dc,tier,log,roll,dice,int,feet,melee,on,state,turn,pools,pool,spend,rank,takeSlot,
 respond,menu,passive,effect,has,expire,focus,inflict,afflicted,enemySave,hurt,burst,heal,temp,companion,assist,allyAlive,
 moveEnemy,teleport,equipment,strike,spellAttack,spells}=c
 const name=n=>Talents.at(j,k,n)||Realm.classes[j].paths[k]
 const action='action',bonus='bonus',free='free',partner='Нужен союзник или спутник'
 const ready=n=>l>=n
 const meleeDC=8+p+Math.max(m[0],m[1]),strDC=8+p+m[0],conDC=8+p+m[2]
 const one=(n,why,fn)=>{if(ready(n)){passive(name(n),why);fn?.()}}
 const limit=(n,max=1)=>{const id='path'+n;if(ready(n))pool(id,name(n),max);return [id]}
 const button=(n,desc,cost,fn,check=()=>true,pay,range,suffix='',label=name(n))=>{
  if(ready(n))menu(add=>add('p'+n+suffix,label,desc,cost,check(),fn,pay,range))
 }
 const response=(n,desc,event,check,fn,cost)=>{if(ready(n))respond('p'+n,name(n),desc,event,check,fn,cost)}
 const buff=(n,desc,cost,duration,pay)=>button(n,desc,cost,()=>effect(name(n),duration),()=>!has(name(n))||'Уже действует',pay)
 const hitOnce=(n,desc,fn,test=()=>true)=>one(n,desc,()=>on('hit',a=>{
  if(!turn['hit'+n]&&test(a)){turn['hit'+n]=true;fn(a)}
 }))
 const channel=['channel'],ki=['ki'],bard=['bard'],shape=['shape']
 const afterAttack=()=>turn.weapon&&!s.extra||'Сначала завершите действие Атака'
 const ally=()=>allyAlive()||partner
 const inRage=()=>has('Ярость')||'Только в ярости'
 const resist=(n,kind)=>one(n,'Сопротивление · '+kind,()=>on('incoming',a=>{if(a.kind===kind)a.resist=true}))
 const castMove=(n,dist,pay,cost=bonus)=>button(n,'Телепортироваться до '+dist+' фт. Выберите гекс.',cost,()=>teleport(dist),()=>true,pay)
 const once=(n,desc,fn,cost=action,range,check)=>button(n,desc,cost,fn,check,limit(n),range)
 const saveEffect=(i,key,duration=1,repeat=false,threshold=dc,src='')=>{
  if(!enemySave(i,threshold))inflict(key,duration,repeat?i:-1,threshold,src)
 }
 const redirect=(n,reduction)=>response(n,'Защитить союзника от урона','reduce',a=>a.ally,a=>{a.hit.damage=Math.max(0,a.hit.damage-reduction())})
 const control=(n,stat,key,range,pay,cost=action)=>button(n,'Спасбросок '+Realm.stats[stat]+' · '+key,cost,()=>saveEffect(stat,key,10,true),()=>true,pay,range)
 const extraRoll=(a,n)=>{if(a.hit.d20!==1&&a.hit.total+n>=s.enemyAC){a.hit=Yard.attack({...a.w,fixed:a.hit.d20,bonus:a.w.bonus+n},s.enemyAC,roll);a.w.bonus+=n}}
 const addAdvantage=(n,cond)=>{if(ready(n))on('equip',w=>{if(cond(w))w.advantage=true})}
 // Expansion paths use named keys. A planned specialization stays dormant
 // until its first milestone, including paths with a later 2024 unlock.
 const entry=Talents.extra[j][k]
 if(entry){
  if(l<entry.levels[0])return
  const id=entry.id
  const die=4+2*tier
  const healSelf=()=>s.hp<s.max||'ОЗ полны'
  const ward=(n,amount)=>response(n,'Уменьшить полученный урон','reduce',a=>!a.ally,a=>{a.hit.damage=Math.max(0,a.hit.damage-amount())})
  const counter=(n,cost)=>response(n,'Ответить на промах в ближнем бою','evaded',a=>!a.ally&&melee(),()=>strike(equipment('melee')),cost)
  const guard=(n,ac)=>on('target',a=>{if(!a.ally&&has(name(n)))a.ac+=ac})
  const oncePerTurn=(n,desc,d,cond)=>hitOnce(n,desc,a=>a.add(1,d),cond)
  if(id==='gunslinger'){
   const max=int(m[4])
   pool('grit','Выдержка',max)
   button(3,'Преимущество на следующий выстрел в этот ход',free,()=>{turn.trick=true},()=>!turn.trick||'Уже подготовлено',['grit'])
   on('swing',w=>{if(turn.trick&&w.ranged){w.advantage=true;turn.trick=false}})
   on('hit',a=>{if(a.hit.crit&&a.w.ranged)pools.grit=Math.min(max,pools.grit+1)})
   if(l>=7)on('initiative',a=>{a.bonus+=p})
   if(l>=10)on('equip',w=>{if(w.ranged){w.bonus++;if(l>=18)w.critAt=19}})
   if(l>=15)menu(add=>add('snap','Молниеносный выстрел','Потратить пулю на дополнительный выстрел',bonus,
    s.ammo>0||'Нет пуль',()=>strike(equipment('ranged')),['grit'],60))
  }
  if(id==='winter'){
   hitOnce(3,'Первое попадание оружием за ход добавляет кость урона и замедляет врага.',a=>{
    a.add(1,l>=11?8:4);inflict('Замедление')
   },a=>a.w.weapon)
   resist(7,'холод')
   if(l>=11)on('hit',a=>{if(a.hit.crit)inflict('Обездвижен')})
   if(l>=15)response(15,'Помеха на атаку замедленного врага','target',a=>!a.ally&&afflicted('Замедление'),a=>{a.w.disadvantage=true})
  }
  if(id==='hollow'){
   button(3,'+1 КД на 10 раундов. Враг в 10 фт совершает спасбросок МДР от страха.',bonus,()=>effect(name(3),10),()=>!has(name(3))||'Уже действует',limit(3,p))
   guard(3,1)
   on('enemyStart',()=>{if(has(name(3))&&feet()<=10&&!enemySave(4)){inflict('Страх');if(l>=11)inflict('Без реакции')}})
   if(l>=7){
    on('save',a=>{if(a.i===2)a.bonus+=int(power)})
    hitOnce(7,'При половине ОЗ и ниже попадание в облике лечит на 1к6.',()=>heal(roll(6),name(7)),()=>has(name(3))&&s.hp<=s.max/2)
   }
   if(l>=15)counter(15)
  }
  if(id==='bloodMagic'){
   response(2,'Потерять 1 ОЗ и прибавить 1к6 к промаху заклинанием','miss',a=>s.hp>1&&a.w.spell&&a.hit.d20!==1&&a.hit.total+6>=a.ac,
    a=>{s.hp--;extraRoll(a,roll(6))},limit(2,p)[0])
   if(l>=6)on('damaged',a=>{if(feet()<=60&&!turn.bond){turn.bond=true;hurt(Math.min(a.n,int(power)),name(6),'некротический')}})
   if(l>=10)on('save',a=>{if(a.name==='Концентрация')a.adv=true})
   if(l>=14)on('incoming',a=>{if(s.hp<=s.max/2&&a.physical)a.resist=true})
  }
  if(id==='bloodDomain'){
   oncePerTurn(1,'Попадание заклинанием наносит ещё 1к4 урона.',4,a=>a.w.spell)
   button(2,'Живая цель теряет движение и реакцию на раунд. Спасбросок ТЕЛ.',action,()=>{
    if(!enemySave(2)){inflict('Обездвижен');inflict('Без реакции');if(l>=6)moveEnemy(3,false)}
   },()=>!enemy.undead&&!enemy.elemental||'Только живая цель',channel,60)
   if(l>=17)on('enemyStart',()=>{if(feet()<=10&&!enemy.undead&&!enemy.elemental)hurt(roll(10),name(17),'некротический')})
  }
  if(id==='moonDomain'){
   response(1,'Свет луны даёт +2 КД против одной атаки','defend',a=>!a.hit.crit&&a.hit.total<a.ac+2,a=>{a.ac+=2},limit(1,int(power))[0])
   button(2,'Излучение 2к8 + уровень. ЛОВ вдвое. Следующая атака с преимуществом.',action,()=>{
    burst(name(2),1,2,8,l,true,'излучение');inflict('Лунный свет',2)
   },()=>true,channel,60)
   on('swing',w=>{if(afflicted('Лунный свет')){w.advantage=true;delete c.ailments['Лунный свет']}})
   if(l>=6)on('target',a=>{if(afflicted('Лунный свет'))a.w.disadvantage=true})
   if(l>=17)castMove(17,30,limit(17,p))
  }
  if(id==='tree'){
   one(3,'В начале ярости получите временные ОЗ по уровню.',()=>on('rage',()=>temp(l)))
   if(l>=6)response(6,'Притянуть цель и остановить её · СИЛ','enemyStart',()=>has('Ярость')&&feet()>5&&feet()<=30,()=>{
    if(!enemySave(0,strDC)){moveEnemy(5,false);inflict('Обездвижен')}
   })
   if(l>=10)on('equip',w=>{if(has('Ярость')&&!w.ranged)w.reach=15})
   button(14,'Выберите свободную клетку в 60 фт во время ярости',bonus,()=>teleport(60),inRage)
  }
  if(id==='wildHeart'){
   for(const [key,label,desc] of [['bear','Медведь','Стойкость к стихиям'],['eagle','Орёл','Рывок и отход'],['wolf','Волк','Преимущество союзнику']])
    button(3,desc+' во время ярости',free,()=>{
     state.spirit=key;effect(label,10)
     if(key==='eagle'){s.left+=s.speed;s.disengaged=true}
    },()=>!has('Ярость')?'Только в ярости':!state.spirit||'Дух уже выбран',null,0,key,name(3)+' · '+label)
   on('expire',a=>{if(a.key==='Ярость'){state.spirit=null;for(const n of ['Орёл','Волк','Медведь'])expire(n)}})
   on('incoming',a=>{if(state.spirit==='bear'&&!['психический','силовой','излучение','некротический'].includes(a.kind))a.resist=true})
   on('allyAttack',a=>{if(state.spirit==='wolf')a.advantage=true})
   if(l>=6)on('initiative',a=>{a.adv=true})
   if(l>=14)hitOnce(14,'В ярости повалить цель при провале СИЛ.',()=>saveEffect(0,'Сбит с ног',2,false,strDC),()=>has('Ярость')&&melee())
  }
  if(id==='juggernaut'){
   hitOnce(3,'В ярости оттолкнуть на 5 фт при провале СИЛ.',()=>{if(!enemySave(0,strDC))moveEnemy(l>=10?2:1)},a=>!a.w.ranged&&has('Ярость'))
   if(l>=6)on('hit',a=>{if(!a.w.ranged&&enemy.elemental)a.add(1,8)})
   if(l>=14)on('start',()=>{if(has('Ярость')){state.afraid=false;temp(p)}})
  }
  if(id==='dance'){
   one(3,'Защита без доспеха от Ловкости и Харизмы учтена в листе.')
   button(3,'Удар в танце и отступление на 10 фт без ответного удара',bonus,()=>{
    strike({name:'Па',die:l>=15?12:l>=10?10:l>=5?8:6,damage:m[1],bonus:p+m[1],weapon:true,kind:'дробящий'})
    s.left+=10;s.disengaged=true
   },()=>true,bard,5)
   if(l>=6)on('initiative',a=>{a.bonus+=roll(6)})
   if(l>=14)state.evasion=true
  }
  if(id==='moonBard'){
   button(3,'Прыжок на 30 фт и невидимость до следующего хода',bonus,()=>{
    teleport(30);effect('Невидимость')
    if(l>=6)temp(roll(8)+int(power))
    if(l>=14&&feet()<=30)burst(name(14),4,3,8,0,true,'излучение')
   },()=>true,bard)
  }
  if(id==='tragedy'){
   one(3,'При единице на атаке верните вдохновение.',()=>on('miss',a=>{if(a.hit.d20===1)pools.bard=Math.min(int(power),pools.bard+1)}))
   response(3,'Снизить спасбросок врага на кость вдохновения','enemySave',()=>true,a=>{a.bonus-=roll(l>=15?12:l>=10?10:l>=5?8:6)},'bard')
   buff(6,'Критические попадания на 18–20 в течение 10 раундов',bonus,10,limit(6))
   if(l>=6)on('equip',w=>{if(has(name(6)))w.critAt=18})
   if(l>=14)once(14,'На два раунда +2 КД и преимущество на атаки',()=>effect(name(14),2),bonus)
   if(l>=14)guard(14,2)
   addAdvantage(14,()=>has(name(14)))
  }
  if(id==='sea'){
   const reach=l>=6?10:5
   menu(add=>add('p3',name(3),'Волна холода в '+reach+' фт · ТЕЛ, при провале отталкивание на 15 фт. Поддержание ауры бесплатно.',bonus,true,()=>{
    if(!has(name(3)))effect(name(3),10)
    if(feet()<=reach&&!enemySave(2)){hurt(dice(int(power),6),name(3),'холод');if(!s.result)moveEnemy(3)}
   },has(name(3))?null:shape))
   if(l>=10)on('incoming',a=>{if(has(name(3))&&['холод','звук','электричество'].includes(a.kind))a.resist=true})
   if(l>=14)on('allyAttack',w=>{if(has(name(3)))w.damage+=int(power)})
  }
  if(id==='blighted'){
   button(2,'ЛОВ · опутать цель на 2 раунда, повторный спасбросок в конце хода',action,()=>saveEffect(1,'Опутан',2,true),()=>true,limit(2,p),60)
   if(l>=6)on('allyAttack',w=>{w.damage+=p})
   button(10,'Призвать саженец скверны',bonus,()=>companion('Саженец',5*l,8),()=>!allyAlive()||'Спутник уже здесь',shape)
   if(l>=14)on('start',()=>{if(afflicted('Опутан'))temp(p)})
  }
  if(id==='elements'){
   buff(3,'Досягаемость 15 фт и отталкивание при провале СИЛ',bonus,10,ki)
   on('equip',w=>{if(has(name(3))&&!w.ranged)w.reach=15})
   hitOnce(3,'Отбросить врага на 10 фт.',()=>{if(!enemySave(0))moveEnemy(2)},a=>has(name(3))&&!a.w.ranged)
   button(6,'Взрыв огня · ЛОВ вдвое',action,()=>burst(name(6),1,3,2+2*tier,0,true,'огонь'),()=>true,['ki',2],120)
   if(l>=11)on('start',()=>{if(has(name(3)))s.left+=15})
   if(l>=17)on('incoming',a=>{if(has(name(3))&&a.kind==='огонь')a.resist=true})
  }
  if(id==='mystic'){
   one(3,'В «Магии» доступны щит, луч, электрошок и волшебная стрела.')
   if(l>=6)on('cast',()=>{turn.arcPunch=true})
   button(6,'Безоружный удар после заклинания в этот ход',bonus,()=>{
    for(let i=0;i<(l>=11?2:1)&&!s.result;i++)strike({name:'Тайный удар',die:2+2*tier,damage:m[1],bonus:p+m[1],weapon:true,kind:'силовой'})
   },()=>turn.arcPunch||'Нужно заклинание с ячейкой',ki,5)
   if(l>=17)on('cast',()=>{pools.ki=Math.min(l,pools.ki+1)})
  }
  if(id==='cobalt'){
   counter(3)
   if(l>=6)on('flurry',()=>inflict('Без реакции'))
   if(l>=11)menu(add=>add('secondReaction','Ясный разум','Восстановить реакцию один раз за ход',free,
    s.reaction&&!turn.recovered||'Нужна потраченная реакция',()=>{s.reaction=false;turn.recovered=true},ki))
   if(l>=17)oncePerTurn(17,'+1к10 против противника без реакции.',10,()=>afflicted('Без реакции'))
  }
  if(id==='genies'){
   for(const [suffix,kind] of [['fire','огонь'],['wind','звук'],['water','холод'],['earth','дробящий']]){
    button(3,'2к6 + ХАР урона. СИЛ против отталкивания.',bonus,()=>{
     state.genie=kind;hurt(dice(l>=15?4:2,6)+int(power),name(3),kind)
     if(!s.result&&!enemySave(0))moveEnemy(2)
    },()=>true,channel,30,suffix,name(3)+' · '+kind)
   }
   if(l>=7)on('incoming',a=>{if(a.kind===state.genie||has(name(20))&&!a.physical)a.resist=true})
   buff(20,'Сопротивление магическому урону и +1к8 к атакам на 10 раундов',bonus,10,limit(20))
   if(l>=20)on('hit',a=>{if(has(name(20)))a.add(1,8)})
  }
  if(id==='openSea'){
   buff(3,'Дальние атаки против вас с помехой на 10 раундов',action,10,channel)
   on('target',a=>{if(has(name(3))&&a.w.ranged)a.w.disadvantage=true})
   button(3,'СИЛ · оттолкнуть противника на 10 фт',bonus,()=>{if(!enemySave(0))moveEnemy(2)},()=>true,channel,30,'tide','Прилив')
   if(l>=7)on('start',()=>{state.prone=false;s.disengaged=true})
   if(l>=15)response(15,'Ответить волной на сближение','approach',()=>true,()=>burst(name(15),0,2,8,0,true,'дробящий'))
   buff(20,'Атаки с преимуществом на 10 раундов',bonus,10,limit(20))
   addAdvantage(20,()=>has(name(20)))
  }
  if(id==='three'){
   one(3,'Скрытая атака вызывает страх при провале МДР.',()=>on('sneak',()=>saveEffect(4,'Страх')))
   if(l>=9)on('target',a=>{if(afflicted('Страх'))a.ac+=2})
   if(l>=13)on('start',()=>{if(s.enemyHP*2<=s.enemyMax)s.left+=15})
   if(l>=17)on('hit',a=>{if(a.sneak)a.add(2,6)})
  }
  if(id==='spellfire'){
   button(3,'Луч излучения · '+tier+'к8 + ХАР',action,()=>spellAttack(name(3),tier,8,int(power),true,'излучение'),()=>true,['sorcery'],90)
   if(l>=6)response(6,'Перехватить заклинание и получить единицы чародейства','enemySpell',a=>!a.cancel&&a.rank>0&&feet()<=60,
    a=>{a.cancel=true;pools.sorcery=Math.min(l,pools.sorcery+a.rank);temp(a.rank+power)},limit(6)[0])
   castMove(14,30,['sorcery'])
   if(l>=18)on('damageOut',a=>{if(a.kind==='излучение')a.n+=roll(8)})
  }
  if(id==='runechild'){
   pool('runes','Заряженные руны',1)
   on('sorcerySpent',a=>{pools.runes=Math.min(l,pools.runes+a.n)})
   response(1,'Потратить руну и уменьшить урон на 1к6','reduce',a=>!a.ally||l>=14,
    a=>{a.hit.damage=Math.max(0,a.hit.damage-roll(l>=14?8:6))},'runes')
   button(6,'Преимущество на спасброски до следующего хода',bonus,()=>effect(name(6)),()=>true,['runes'])
   if(l>=6)on('save',a=>{if(has(name(6)))a.adv=true})
   if(l>=18)on('cast',a=>heal(a.rank,name(18)))
  }
  if(id==='vestige'){
   button(3,'Зажечь искру на 10 раундов. Временные ОЗ и удар светом раз за ход.',bonus,()=>{
    effect(name(3),10);temp(l+int(power))
   },()=>!has(name(3))||'Искра горит',limit(3,p))
   oncePerTurn(3,'Искра добавляет кость к первому попаданию.',l>=10?8:6,()=>has(name(3)))
   if(l>=6)response(6,'Вспышка при попадании по вам','struck',a=>!a.ally&&has(name(3)),()=>hurt(roll(6)+int(power),name(6),'излучение'))
   if(l>=14)on('fatal',()=>{if(!s.hp&&has(name(3))&&!state.revived){state.revived=true;s.hp=1;expire(name(3))}})
  }
  if(id==='map'){
   const cost=Math.ceil(s.speed/10)*5
   button(3,'За '+cost+' фт движения прыгните на '+(l>=15?30:10)+' фт без ответной атаки',free,()=>{
    s.left-=cost;teleport(l>=15?30:10)
   },()=>turn.teleport?'Выберите клетку':s.left>=cost||'Недостаточно движения')
   button(5,'Отметить цель на один раунд. Преимущество на атаки по ней.',bonus,()=>inflict('На карте',1),()=>true,limit(5,p),90)
   addAdvantage(5,()=>afflicted('На карте'))
   if(l>=9)ward(9,()=>roll(6)+int(power))
  }
  if(id==='stitch'){
   companion('Оживлённый страж',5*l+int(power),l>=9?10:8)
   one(3,'Приказ спутнику требует бонусного действия. Его попадание лишает врага реакции.')
   on('allyAttack',w=>{if(l>=9)w.damage+=power})
   on('allyHit',a=>{if(a.hit.hit)inflict('Без реакции')})
   button(5,'Лечение спутника на 2к8 + ИНТ и 1к8 электричеством по соседнему врагу',action,()=>{
    heal(dice(2,8)+power,name(5),s.ally)
    if(melee())hurt(roll(8),name(5),'электричество')
   },()=>allyAlive()&&s.ally.hp<s.ally.max||'Нужен раненый спутник',limit(5,p))
   if(l>=15)response(15,'Перенести до половины урона на спутника','reduce',a=>!a.ally&&allyAlive(),
    a=>{const n=Math.min(s.ally.hp,Math.floor(a.hit.damage/2));s.ally.hp-=n;a.hit.damage-=n})
  }
  if(id==='ghost'){
   one(3,'Проклятие действует на нежить и стихии без платы кровью. Дополнительная кость против нежити.')
   on('hit',a=>{if(state.rite&&a.w.weapon&&(enemy.undead||l>=11&&afflicted('Клеймо')))a.add(1,2+2*tier,0,'излучение')})
   castMove(7,30,limit(7,p))
   button(15,'МДР · изгнать нежить на 2 раунда',bonus,()=>saveEffect(4,'Изгнание',2),()=>enemy.undead||'Только нежить',['blood'],30)
   if(l>=18)on('fatal',()=>{if(!s.hp&&state.rite){state.rite=false;expire('Обряд рассвета');s.hp=1}})
  }
  if(id==='lycan'){
   buff(3,'Когти, +1 КД, сопротивление физическому урону на 10 раундов',bonus,10,limit(3,l>=11?2:1))
   guard(3,1)
   on('incoming',a=>{if(has(name(3))&&a.physical)a.resist=true})
   on('equip',w=>{if(has(name(3))&&!w.ranged){w.name='Когти';w.die=l>=11?8:6;w.damage+=l>=18?3:l>=11?2:1;w.bonus+=Number(l>=7)+Number(l>=15&&afflicted('Клеймо'))}})
   if(l>=11)on('start',()=>{if(has(name(3))&&s.hp<=s.max/2)heal(1+int(m[2]),name(11))})
  }
  if(id==='mutant'){
   for(const [key,desc] of [['Зоркость','Бонус к попаданию и урону'],['Каменная кожа','Повышение КД']])
    button(3,desc+' на 10 раундов',bonus,()=>effect(key,10),()=>!has(key)||'Уже действует',['mixture'],0,key,name(3)+' · '+key)
   pool('mixture','Мутаген',l>=18?3:l>=11?2:1)
   on('equip',w=>{if(has('Зоркость')){w.bonus+=l>=11?2:1;w.damage+=l>=11?2:1}})
   on('target',a=>{if(!a.ally&&has('Каменная кожа'))a.ac+=2})
   if(l>=7)on('incoming',a=>{if(a.kind==='яд')a.immune=true})
   if(l>=15)on('start',()=>{if(has('Каменная кожа'))temp(p)})
  }
  if(id==='profane'){
   if(c.book)one(3,'Печать договора открыта в разделе «Магия». Остальные чары можно выбрать в книге.')
   else one(3,'Заклинание «Печать договора» и заговор «Мистический заряд» открыты в разделе «Магия».')
   spells('pactBolt','Печать договора',1,r=>(r+1)+'к8 некротического урона',r=>{
    spellAttack('Печать договора',r+1,8,l>=11&&afflicted('Клеймо')?power:0,true,'некротический')
   },()=>true,90)
   if(!c.book)menu(add=>add('pactRay','Мистический заряд',tier+'к10 силового урона',action,true,()=>{
    turn.cantrip=true;spellAttack('Мистический заряд',tier,10)
   },null,120,0))
   button(7,'После заговора атаковать оружием вблизи',bonus,()=>strike(equipment('melee')),()=>turn.cantrip||'Сначала заговор',null,5)
   if(l>=15)once(15,'Похитить 3к6 ОЗ и вернуть половину',()=>heal(Math.floor(hurt(dice(3,6),name(15),'некротический')/2)),action,5)
   if(l>=18)on('win',()=>heal(int(power)+l,name(18)))
  }
  if(id==='metamorph'){
   button(3,'Удары вблизи от Интеллекта, 1к10 урона и временные ОЗ',bonus,()=>{
    effect(name(3),10);temp(l+roll(die))
   },()=>!has(name(3))||'Уже действует',['psi'])
   on('equip',w=>{if(has(name(3))&&!w.ranged)Object.assign(w,{name:'Живой молот',die:10,damage:power,bonus:p+power,reach:l>=14?15:5})})
   if(l>=6)on('attackAction',a=>{if(has(name(3)))a.count++})
   button(6,'Восстановить ОЗ на кость энергии + ИНТ',bonus,()=>heal(roll(die)+int(power)),healSelf,['psi'])
   if(l>=10)guard(3,2)
  }
  if(id==='warp'){
   castMove(3,l>=14?60:30,['psi'])
   button(6,'СИЛ · вытолкнуть врага на 15 фт и нанести 2к8 силового урона',bonus,()=>{
    if(!enemySave(0)){moveEnemy(3);hurt(dice(2,8),name(6),'силовой')}
   },()=>true,['psi'],60)
   if(l>=10)response(10,'Помеха на атаку издалека','target',a=>!a.ally&&a.w.ranged,a=>{a.w.disadvantage=true},'psi')
  }
  if(id==='kinetic'){
   button(3,'СИЛ · при провале урон и отталкивание на 10 фт',bonus,()=>{
    if(!enemySave(0)){hurt(roll(l>=10?die:4)+int(power),name(3),'силовой');if(!s.result)moveEnemy(2)}
   },()=>true,null,60)
   if(l>=6)response(6,'Помеха на выстрел','target',a=>!a.ally&&a.w.ranged&&!a.w.spell,a=>{a.w.disadvantage=true})
   button(14,'СИЛ · 4к10 силового урона и обездвиживание',action,()=>{
    if(!enemySave(0)){hurt(dice(4,10),name(14),'силовой');inflict('Обездвижен')}
   },()=>true,['psi',2],60)
  }
  if(id==='telepath'){
   button(3,'МДР · психический урон и помеха на следующую атаку',bonus,()=>{
    if(!enemySave(4)){hurt(dice(l>=10?2:1,die),name(3),'психический');turn.mock=s.unit}
   },()=>true,['psi'],60)
   resist(6,'психический')
   control(14,4,'Ошеломление',60,['psi',2])
  }
  return
 }
 if(j===0){
  if(k===0){
   one(3,'Критическое попадание оружием на '+(l>=15?'18–20':'19–20')+'.')
   one(7,'Половина мастерства к инициативе с округлением вверх.')
   one(10,'Второй стиль · дуэлянт. +2 к урону мечом.')
   one(18,'В начале хода при половине ОЗ и ниже восстановление 5 + ТЕЛ.',()=>on('start',()=>{if(s.hp<=s.max/2)heal(5+m[2],name(18))}))
  }
  if(k===1&&l>=3){
   const d=l>=18?12:l>=10?10:8
   pool('super','Кости превосходства · к'+d,l>=15?6:l>=7?5:4)
   for(const [id,title,desc] of [['maneuver','Сбить с ног','СИЛ · цель падает'],['push','Толчок','СИЛ · оттолкнуть на 15 фт'],['fear','Угроза','МДР · испуг до конца следующего хода'],['feint','Отвлечение','Преимущество союзнику']]){
    if(id==='feint'&&l<7)continue
    menu(add=>add(id,title,'Попадание оружием · +1к'+d+'. '+desc,free,!state.maneuver&&pools.super>0||'Уже выбран манёвр или нет костей',()=>{state.maneuver=id}))
   }
   menu(add=>{
    const ready=!state.maneuver&&pools.super>0||'Уже выбран манёвр или нет костей'
    add('precision','Точная атака','При промахе добавить 1к'+d+' к броску атаки оружием.',free,ready,()=>state.maneuver='precision')
    add('distract','Провокация','МДР · помеха атакам против союзника и дополнительный урон при попадании.',free,ready,()=>state.maneuver='distract')
    add('sweep','Размашистая атака','Если тот же бросок попал бы по соседней цели, она получает 1к'+d+' урона.',free,
     ready===true?c.inRadius(5)&&c.secondary(melee)&&melee()||'Нужны два соседних врага вблизи':ready,()=>state.maneuver='sweep')
    if(state.maneuver)add('clearManeuver','Отменить манёвр','Кость остаётся у героя.',free,true,()=>state.maneuver=null)
    add('rally','Сплочение','Союзник получает 1к'+d+' + ХАР временных ОЗ.',bonus,ally(),()=>{
     s.ally.temp=Math.max(s.ally.temp,roll(d)+m[5]);log(s.ally.name+' · временные ОЗ '+s.ally.temp)
    },['super'])
   })
   on('miss',a=>{
    if(!a.w.weapon||state.maneuver!=='precision'||a.hit.d20===1||a.hit.total+d<a.ac||!spend('super'))return
    state.maneuver=null
    const n=roll(d);log('Точная атака · +'+n)
    if(a.hit.total+n>=a.ac)extraRoll(a,n)
    else{a.hit.total+=n;a.w.bonus+=n}
   })
   on('hit',({w,add})=>{
    if(w.weapon&&state.maneuver&&state.maneuver!=='precision'){
     if(state.maneuver==='sweep'&&(w.ranged||!c.inRadius(5)||!c.secondary(melee)))return
     if(!spend('super'))return
     const id=state.maneuver;state.maneuver=null
     if(id==='sweep'){c.secondary(()=>hurt(roll(d),'Размашистая атака',w.kind));return}
     add(1,d)
     if(id==='distract')saveEffect(4,'Вызов',2,false,meleeDC)
     else if(id==='feint')turn.help=true
     else if(!enemySave(id==='fear'?4:0,meleeDC)){
      if(id==='push')moveEnemy(3)
      else inflict(id==='fear'?'Страх':'Сбит с ног',2)
     }
    }
   })
   response(7,'Ответный выпад после промаха вблизи','evaded',a=>melee()&&!a.ally&&!a.w.ranged,()=>strike({...equipment('melee'),extra:[d]}),'super')
   if(l>=10)response(10,'Парирование · кость превосходства + ЛОВ','reduce',a=>!a.ally&&!a.w.ranged,a=>{a.hit.damage=Math.max(0,a.hit.damage-m[1]-roll(d))},'super')
  }
  if(k===2){
   button(7,'Атаковать оружием после заговора',bonus,()=>strike(equipment(melee()?'melee':'ranged')),()=>(turn.cantrip||l>=18&&turn.leveled)?c.readyWeapon():'Сначала примените магию')
   one(10,'Попадание оружием даёт помеху следующему спасброску от вашей магии.',()=>{
    on('hit',a=>{if(a.w.weapon)effect('Мистический удар',2)})
    on('enemySave',a=>{if(has('Мистический удар')){a.dis=true;expire('Мистический удар')}})
   })
   if(l>=15)on('surge',()=>teleport(30))
  }
  if(k===3){
   one(3,'Второе дыхание также лечит союзника на уровень воина.',()=>on('wind',()=>{if(allyAlive())heal(l,name(3),s.ally)}))
   one(7,'Удвоенный бонус мастерства к Убеждению.')
   one(10,'Всплеск действий позволяет спутнику ударить реакцией.',()=>on('surge',()=>{if(allyAlive())assist()}))
  }
  if(k===4&&l>=3){
   pool('arcane','Чародейские выстрелы',2)
   const shotDC=8+p+m[3],n=l>=18?4:2
   const shots=[
    ['arcane','Сковывающая стрела',n+'к6 ядом, скорость −10 фт, колючки при движении'],
    ['burstArrow','Взрывная стрела',n+'к6 силовым вокруг цели в 10 фт'],
    ['shadowArrow','Теневая стрела',n+'к6 психического урона. МДР · видимость 5 фт'],
    ['weakArrow','Ослабляющая стрела',n+'к6 некротического урона. ТЕЛ · вдвое меньше урона оружием'],
    ['banishArrow','Изгоняющая стрела','ХАР · изгнание до конца следующего хода цели'+(l>=18?', +2к6 силовым':'')],
    ['charmArrow','Чарующая стрела',n+'к6 психического урона. МДР · очарование союзником']
   ]
   const ready=()=>!turn.arcane&&!state.arrow&&!!pools.arcane||'Выстрел подготовлен, применён или нет зарядов'
   menu(add=>{
    for(const [id,label,desc] of shots)add(id,label,'При попадании из лука · '+desc,free,ready(),()=>{state.arrow=id})
    if(state.arrow)add('unload','Снять зачарование','Сохранить заряд',free,true,()=>{state.arrow=null})
    for(const line of [true,false]){
     const label=line?'Пронзающая стрела':'Ищущая стрела'
     const w=equipment('ranged')
     add(line?'pierce':'seek',label,'ЛОВ против '+shotDC+' · урон лука + '+n/2+'к6, половина при успехе'+(line?' · линия 30 фт':''),'attack',
      ready()===true?c.readyWeapon('ranged'):ready(),()=>{
       turn.arcane=true
       burst(label,1,n/2,6,roll(w.die)+w.damage,true,line?'колющий':'силовой',shotDC,line?{length:30,line:true}:null)
      },['arcane'],line?30:w.reach,null,w)
    }
    if(l>=7&&turn.curve&&c.otherAlive())add('curve','Изогнутый выстрел','Переброс промаха по другой цели в 60 фт. Та же стрела.',bonus,
     c.inRadius(60)||'Цели слишком далеко',()=>{
      const original=turn.curve;turn.curve=0
      const redirect=()=>strike({...equipment('ranged'),curved:true},true)
      if(original===s.unit)c.secondary(redirect)
      else redirect()
     })
   })
   on('after',a=>{
    if(!a.w.ranged)return
    if(!a.hit.hit&&!a.w.curved)turn.curve=s.unit
    if(!a.w.enchant||!s.enemyHP)return
    const id=a.w.enchant
    if(id==='arcane')inflict('Колючки',10)
    if(id==='shadowArrow')saveEffect(4,'Тени',1,false,shotDC)
    if(id==='weakArrow')saveEffect(2,'Ослаблен',1,false,shotDC)
    if(id==='banishArrow')saveEffect(5,'Изгнание',1,false,shotDC)
    if(id==='charmArrow'&&allyAlive())saveEffect(4,'Защита союзника',1,false,shotDC)
   })
   on('target',a=>{if(a.ally&&afflicted('Защита союзника'))a.cancel=true})
   on('reduce',a=>{if(!a.w.spell&&afflicted('Ослаблен'))a.hit.damage=Math.floor(a.hit.damage/2)})
   on('hit',a=>{
    if(!a.w.ranged||!state.arrow||turn.arcane||!spend('arcane'))return
    const id=a.w.enchant=state.arrow
    state.arrow=null;turn.arcane=true
    if(id==='burstArrow'){
     const damage=dice(n,6)
     a.add(0,0,damage,'силовой')
     c.secondary(()=>hurt(damage,'Взрывная стрела','силовой'),10)
    }else if(id==='banishArrow'){
     if(l>=18)a.add(2,6,0,'силовой')
    }else a.add(n,6,0,id==='arcane'?'яд':id==='weakArrow'?'некротический':'психический')
   })
  }
  if(k===5){
   one(3,'Метка защищает соседнего союзника от атак противника.',()=>{
    on('hit',a=>{if(!a.w.ranged)effect('Метка всадника',2)})
    on('target',a=>{if(a.ally&&melee()&&has('Метка всадника'))a.w.disadvantage=true})
   })
   if(l>=3){
    pool('retaliate','Ответ всадника',int(m[0]))
    on('struck',a=>{if(a.ally&&a.hit.damage&&has('Метка всадника'))state.avenger=s.unit})
    menu(add=>{
     if(state.avenger===s.unit)add('retaliate','Ответ всадника','Враг ранил союзника. Атака с преимуществом и дополнительным уроном.',bonus,true,()=>{
      const w=equipment('melee')
      strike({...w,advantage:true,damage:w.damage+Math.floor(l/2)})
      state.avenger=0
     },['retaliate'],5)
    })
    on('end',()=>state.avenger=0)
   }
   if(l>=7)pool('guard','Защитный манёвр',int(m[2]))
   response(7,'Против попадания · +1к8 КД и сопротивление при сохранении попадания','defend',()=>true,a=>{a.ac+=roll(8);if(a.hit.crit||a.hit.total>=a.ac)a.hit.damage=Math.floor(a.hit.damage/2)},'guard')
   if(l>=15)on('hit',a=>{if(turn.steps>=2&&!a.w.ranged)saveEffect(0,'Сбит с ног',1,false,strDC)})
  }
  if(k===6){
   button(3,'Преимущество атакам оружием в этом ходу и временные ОЗ',bonus,()=>{turn.adv=true;temp(l>=15?15:l>=10?10:5)},()=>true,limit(3,3))
   one(7,'Мудрость к Убеждению и владение спасбросками Мудрости.')
   button(15,'Обменять преимущество на дополнительную атаку',free,()=>{turn.adv=false;s.extra++},()=>turn.adv&&s.used&&s.extra>0||'Нужны Боевой дух и ещё одна атака')
   response(18,'При падении до 0 ОЗ получить последний ход','fatal',()=>!s.hp,()=>{s.hp=1;state.lastStand=true},limit(18)[0])
  }
  if(k===7){
   const placeEcho=()=>{turn.placeEcho=true;teleport(15)}
   button(3,'Выберите свободный гекс в пределах 15 фт.',bonus,placeEcho,()=>!turn.teleport||'Сначала укажите клетку')
   const echoes=()=>s.echoes||[]
   const nearby=()=>echoes().find(t=>HexField.distance(t,s.enemy)<=1)
   menu(add=>echoes().forEach((tile,i)=>{
    add('echoSwap'+i,'Поменяться с эхом №'+(i+1),'Телепортация за 15 фт движения.',bonus,s.left>=15||'Нужно 15 фт движения',()=>{
     s.left-=15;s.echoes[i]=s.pos;s.pos=tile
    })
   }))
   on('end',()=>{
    s.echoes=echoes().filter(tile=>HexField.distance(s.pos,tile)<=6)
    if(!s.echoes.length)expire('Эхо')
   })
   on('expire',a=>{if(a.key==='Эхо')s.echoes=[]})
   button(3,'Дополнительный удар от эха после действия Атака',free,()=>{turn.echo=true;strike(equipment('melee'))},()=>!!nearby()&&turn.weapon&&!turn.echo||'Нужно эхо рядом с врагом и действие Атака',limit(3,int(m[2])+(l>=18?1:0)),35,'a','Высвобождение эха')
   response(10,'Эхо принимает удар по союзнику','defend',a=>a.ally&&has('Эхо'),a=>{a.cancel=true;s.echoes.pop();if(!s.echoes.length)expire('Эхо');if(l>=15)temp(dice(2,6)+m[2])})
  }
  if(k===8&&l>=3){
   const d=l>=17?12:l>=11?10:l>=5?8:6
   pool('psi','Псионика',p*2)
   hitOnce(3,'Псионический удар при попадании в 30 фт.',a=>{if(spend('psi')){a.add(1,d,int(m[3]),'силовой');if(l>=7)saveEffect(0,'Сбит с ног',1,false,8+p+m[3])}},a=>a.w.weapon&&feet()<=30)
   response(3,'Защитное поле · уменьшить урон на кость и ИНТ','reduce',()=>true,a=>{a.hit.damage=Math.max(0,a.hit.damage-roll(d)-m[3])},'psi')
   button(7,'Пси-прыжок · удвоенная скорость на ход',bonus,()=>{s.left+=s.speed},()=>true,['psi'])
   if(l>=10){
    on('incoming',a=>{if(a.kind==='психический')a.resist=true})
    on('start',()=>{if(state.afraid&&spend('psi')){state.afraid=false;log(name(10))}})
   }
   buff(15,'Половинное укрытие · +2 КД на минуту',bonus,10,limit(15))
   if(l>=15)on('target',a=>{if(has(name(15)))a.ac+=2})
   control(18,0,'Опутан',60,limit(18))
  }
  if(k===9&&l>=3){
   buff(3,'Рост и +1 кость урона оружием за ход',bonus,10,limit(3,p))
   hitOnce(3,'Кость мощи растёт с уровнем.',a=>a.add(1,l>=18?10:l>=10?8:6),a=>a.w.weapon&&has(name(3)))
   pool('fireRune','Руна огня',l>=15?2:1)
   button(3,'После попадания +2к6 огнём, СИЛ против оков',free,()=>{state.rune=true},()=>!state.rune||'Уже подготовлена',['fireRune'],0,'fire','Руна огня')
   on('hit',a=>{if(a.w.weapon&&state.rune){state.rune=false;a.add(2,6,0,'огонь');saveEffect(0,'Огненные оковы',10,true,conDC)}})
   on('enemyStart',()=>{if(afflicted('Огненные оковы'))hurt(dice(2,6),'Оковы','огонь')})
   const charges=l>=15?2:1
   pool('iceRune','Руна льда',charges)
   button(3,'+2 к спасброскам и проверкам СИЛ и ТЕЛ на 10 минут',bonus,()=>effect('Руна льда',100),()=>!has('Руна льда')||'Уже активна',['iceRune'],null,'ice','Руна льда')
   on('save',a=>{if(has('Руна льда')&&[0,2].includes(a.i))a.bonus+=2})
   pool('stoneRune','Руна камня',charges)
   respond('stone','Руна камня','В конце хода цели в 30 фт · МДР против недееспособности.','enemyEnd',()=>feet()<=30&&!c.helpless(),()=>saveEffect(4,'Недееспособность',10,true,conDC),'stoneRune')
   if(l>=7){
    pool('hillRune','Руна холма',charges)
    button(7,'Сопротивление дробящему, рубящему и колющему урону',bonus,()=>effect('Руна холма',10),()=>!has('Руна холма')||'Уже активна',['hillRune'],null,'hill','Руна холма')
    on('incoming',a=>{if(a.kind==='яд'||has('Руна холма')&&a.physical)a.resist=true})
   }
   response(7,'Заставить перебросить попадание по союзнику','defend',a=>a.ally,a=>{a.hit=Yard.attack(a.w,a.ac,roll)})
  }
 }
 if(j===1&&l>=3){
  if(k===0){
   hitOnce(3,'Убийца колоссов · +1к8 раз за ход по раненой цели.',a=>a.add(1,8),a=>a.w.weapon&&s.enemyHP<s.enemyMax)
   one(7,'Защита от мультиатаки · +4 КД против повторной атаки.',()=>{
    on('struck',a=>{if(!a.ally)turn.multi=s.unit})
    on('target',a=>{if(turn.multi===s.unit&&!a.ally)a.ac+=4})
   })
   for(const [mode,title] of [['ranged','Залп'],['melee','Вихревая атака']]){
    const ranged=mode==='ranged'
    const attack=()=>{if(c.readyWeapon(mode)===true)strike(equipment(mode))}
    button(11,ranged?'Отдельный выстрел по каждому врагу в радиусе 10 фт. Один боеприпас за выстрел.':'Атака по каждому врагу в 5 фт от вас.',action,()=>{
     attack();c.secondary(attack,ranged?10:Infinity)
    },()=>c.readyWeapon(mode),null,ranged?undefined:5,mode,title)
   }
   response(15,'Вдвое уменьшить урон от попадания','reduce',a=>!a.ally,a=>{a.hit.damage=Math.floor(a.hit.damage/2)})
  }
  if(k===1||k===7){
   const dragon=k===7
   companion(dragon?'Дракончик':'Зверь земли',5+l*5,dragon?6:8,p+m[4],p+(dragon?0:2),p+(dragon?14:13))
   if(!dragon&&l>=11)on('allyAction',a=>a.count=2)
   if(dragon){
    hitOnce(3,'Спутник усиливает удар стихией.',a=>a.add(1,6),()=>allyAlive())
    once(11,'Дыхание · спасбросок ЛОВ, половина урона при успехе',()=>burst(name(11),1,l>=15?10:8,6,0,true,'огонь',dc,{length:30}),action,30,ally)
    response(15,'Связь · сопротивление урону от одного удара','reduce',allyAlive,a=>{a.hit.damage=Math.floor(a.hit.damage/2)})
   }
   if(l>=15&&!dragon)on('healing',a=>{if(a.target===s&&allyAlive())heal(dice(a.r,8)+power,name(15),s.ally)})
  }
  if(k===2){
   on('initiative',a=>{a.bonus+=m[4]})
   on('start',()=>{if(s.round===1)s.left+=10})
   on('attackAction',a=>{if(s.round===1)a.count++})
   on('swing',w=>{if(s.round===1&&s.used&&!s.extra&&w.weapon&&!turn.ambush){turn.ambush=true;w.extra.push(8)}})
   if(l>=11)on('miss',a=>{if(a.w.weapon&&!turn.retry){s.extra++;turn.retry=true;log('Ярость преследователя · дополнительная атака')}})
   response(15,'Помеха на входящую атаку','target',a=>!a.ally,a=>{a.w.disadvantage=true})
  }
  if(k===3){
   button(3,'Следующее попадание оружием · +'+(l>=11?2:1)+'к8 силовым',bonus,()=>{turn.planar=s.unit},()=>true,null,30)
   on('hit',a=>{if(turn.planar===s.unit&&a.w.weapon){turn.planar=false;a.w.kind='силовой';a.add(l>=11?2:1,8,0,'силовой')}})
   button(7,'Отойти через Эфирный план',bonus,()=>{s.disengaged=true;teleport(30)},()=>true,limit(7))
   button(11,'Телепорт перед атакой · до 10 фт',free,()=>{turn.shift=true;teleport(10)},()=>!turn.shift||'Уже переместились')
   response(15,'Сопротивление урону до конца хода врага','reduce',a=>!a.ally,a=>{a.hit.damage=Math.floor(a.hit.damage/2)})
  }
  if(k===4){
   button(3,'Отметить добычу. Первое попадание оружием за ход наносит ещё 1к6.',bonus,()=>effect('Добыча',600),()=>!has('Добыча')||'Цель отмечена',null,60)
   hitOnce(3,'Урон по добыче.',a=>a.add(1,6),a=>a.w.weapon&&has('Добыча'))
   if(l>=7)on('save',a=>{if(has('Добыча'))a.bonus+=roll(6)})
   response(11,'Прервать заклинание при провале спасброска МДР','enemySpell',()=>feet()<=60,a=>{a.cancel=!enemySave(4)},limit(11)[0])
   response(15,'Атака по добыче перед спасброском','save',()=>has('Добыча')&&c.readyWeapon()===true,a=>{if(strike(equipment(melee()?'melee':'ranged'))?.hit)a.bonus+=100})
  }
  if(k===5){
   hitOnce(3,'Психический урон раз за ход.',a=>a.add(1,l>=11?6:4,0,'психический'),a=>a.w.weapon)
   if(l>=7)on('save',a=>{if(['Страх','Очарование'].includes(a.name))a.adv=true})
   once(11,'Призвать фею',()=>companion('Фея',30,6,p+m[4],6,15,true))
   castMove(15,30,limit(15,int(m[4])))
  }
  if(k===6){
   const modes=['Урон','Сдвинуть врага','Сдвинуть героя']
   state.swarm=0
   for(const [i,title] of modes.entries())button(3,['Дополнительный колющий урон 1к'+(l>=11?8:6),'СИЛ · оттолкнуть до 15 фт'+(l>=11?' и сбить с ног':''),'Переместиться на 5 фт'+(l>=11?' и получить половинное укрытие':'')][i],
    free,()=>state.swarm=i,()=>state.swarm!==i||'Выбрано',null,0,'swarm'+i,'Рой · '+title)
   hitOnce(3,'После попадания рой применяет выбранный эффект.',a=>{
    if(!state.swarm)a.add(1,l>=11?8:6,0,'колющий')
    if(state.swarm===1&&!enemySave(0)){moveEnemy(3);if(l>=11)inflict('Сбит с ног')}
    if(state.swarm===2){teleport(5);if(l>=11)effect('Укрытие роя')}
   })
   on('target',a=>{if(!a.ally&&has('Укрытие роя'))a.ac+=2})
   on('save',a=>{if(a.i===1&&has('Укрытие роя'))a.bonus+=2})
   button(7,'Полёт роя · безопасный шаг на 10 фт',bonus,()=>teleport(10),()=>true,limit(7,p))
   response(15,'Сопротивление урону от попадания','reduce',a=>!a.ally,a=>{a.hit.damage=Math.floor(a.hit.damage/2)},limit(15,p)[0])
  }
 }
 if(j===2){
  if(k===0&&l>=2){
   const max=int(l*2+m[3])
   function ward(r){
    if(!state.ward){s.ward=max;state.ward=true}
    else s.ward=Math.min(max,s.ward+r*2)
    log('Магическая защита · '+s.ward)
   }
   on('shield',()=>ward(1));on('counter',()=>ward(3))
   spells('armor','Доспехи мага',1,()=>'+3 КД без брони. Активирует барьер.',r=>{ward(r);s.ac+=3;state.armor=true},()=>!state.armor||'Доспехи уже действуют')
   response(6,'Передать урон союзника барьеру','reduce',a=>a.ally&&s.ward>0,a=>{const n=Math.min(a.hit.damage,s.ward);a.hit.damage-=n;s.ward-=n})
   if(l>=14){on('incoming',a=>{if(a.spell)a.resist=true});on('save',a=>{if(a.magic)a.adv=true})}
  }
  if(k===1){
   castMove(6,30,limit(6),action)
   if(l>=6)spells('summon','Призыв элементаля',4,()=> 'Призвать стихийного союзника',r=>{
    companion('Элементаль',50+10*(r-4),10,p+m[3],4+r,11+r,true);if(l>=14)s.ally.temp=30
    pools.path6=1
   },()=>true,0,action,true)
   if(l>=10)on('save',a=>{if(s.concentration==='Призыв элементаля'&&a.name==='Концентрация')a.fixed=100})
  }
  if(k===2&&l>=2){
   // Select both the creature and the roll before rolling, once per turn.
   const portents=Array.from({length:l>=14?3:2},()=>roll(20))
   menu(add=>portents.forEach((v,i)=>{
    if(!v)return
    for(const [event,title,id] of [['swing','ваша атака','true'],['target','атака врага','false'],['save','ваш спасбросок','save'],['enemySave','спасбросок врага','enemySave'],['allyAttack','атака союзника','ally']]){
     if(event==='allyAttack'&&!allyAlive())continue
     add('portent'+i+id,'Предзнаменование · '+v+' · '+title,'Заменить следующий бросок d20 выбранного существа.',free,!turn.fate&&!state.fate||'Уже выбрано',()=>{
      state.fate={v,event,i,unit:s.unit}
     })
    }
   }))
   menu(add=>{if(state.fate)add('cancelFate','Отменить предзнаменование','Кость останется доступной.',free,true,()=>state.fate=null)})
   for(const event of ['swing','target','save','enemySave','allyAttack'])on(event,a=>{
    const fate=state.fate
    if(fate?.event!==event||(['target','enemySave'].includes(event)&&fate.unit!==s.unit))return
    const target=event==='target'?a.w:a
    target.fixed=fate.v;turn.fate=true;portents[fate.i]=null;state.fate=null
    log('Предзнаменование · '+fate.v)
   })
   if(l>=6){
    spells('mindSpike','Ментальный шип',2,r=>(r+1)+'к8 психического урона · МДР вдвое. Восстановить меньшую ячейку.',r=>{
     burst('Ментальный шип',4,r+1,8,0,true,'психический')
     for(let i=Math.min(5,r-2);i>=0;i--)if(s.slots[i]<sheet.magic.slots[i]){
      s.slots[i]++;log('Экспертное прорицание · восстановлен круг '+(i+1));break
     }
    },()=>true,60,action,true)
   }
  }
  if(k===3){
   control(2,4,'Недееспособность',5,limit(2))
   response(6,'Перенаправить удар при провале МДР, если есть вторая цель','target',a=>!a.ally&&allyAlive()&&feet()<=30,a=>{if(!enemySave(4)){a.ally=true;a.ac=s.ally.ac}})
  }
  if(k===4){
   one(2,'Огненный шар не задевает союзника в зоне действия.')
   button(6,'Заговор · спасбросок ТЕЛ, половина урона при успехе',action,()=>{
    turn.cantrip=true;burst('Обморожение',2,tier,6,l>=10?m[3]:0,true,'холод')
   },()=>true,null,60,'frost','Обморожение')
   one(10,'Усиленное воплощение · ИНТ к урону огненного снаряда и волшебной стрелы.')
   once(14,'Следующий огненный шар наносит максимальный урон (круг 3–5).',()=>{state.over=true},free)
  }
  if(k===5){
   button(2,'Создать иллюзорное укрытие для засады',action,()=>effect('Образ',10),()=>!has('Образ')||'Уже действует')
   button(14,'Превратить образ в настоящее укрытие · +2 КД и ЛОВ',bonus,()=>effect('Укрытие',10),()=>has('Образ')&&!has('Укрытие')||'Сначала создайте образ')
   on('target',a=>{if(has('Укрытие'))a.ac+=2})
   on('save',a=>{if(has('Укрытие')&&a.i===1)a.bonus+=2})
   on('swing',w=>{if(has('Образ')){w.advantage=true;expire('Образ')}})
   response(10,'Подменить себя иллюзией и избежать атаки','target',a=>!a.ally,a=>{a.cancel=true},limit(10)[0])
  }
  if(k===6){
   one(2,'Мрачная жатва · лечение за гибель живого врага от заклинания с ячейкой.',()=>on('kill',()=>{if(!enemy.undead&&turn.casting&&!turn.harvest){turn.harvest=true;heal((turn.necromancy?3:2)*turn.rank,name(2))}}))
   one(6,'Поднятый скелет наследует уровень и мастерство хозяина.',()=>companion('Скелет-лучник',13+l,6,4,2+p,13))
   resist(10,'некротический')
   once(14,'Подчинить нежить при провале ХАР',()=>{if(!enemySave(5))inflict('Очарование',10)},action,60,()=>enemy.undead||'Только нежить')
  }
  if(k===7){
   one(6,'Камень · владение спасбросками ТЕЛ.',()=>on('save',a=>{if(a.i===2)a.bonus+=p}))
   once(14,'Панацея · полное восстановление ОЗ',()=>heal(s.max,name(14)),action,0,()=>s.hp<s.max||'Полное здоровье')
  }
  if(k===8){
   button(2,'Добавить ИНТ к КД и концентрации, +10 фт скорости',bonus,()=>{effect('Песнь клинка',10);s.ac+=int(m[3]);s.left+=10;s.speed+=10},()=>!has('Песнь клинка')||'Песнь звучит',limit(2,p))
   on('expire',a=>{if(a.key==='Песнь клинка'){s.ac-=int(m[3]);s.speed-=10}})
   on('save',a=>{if(has('Песнь клинка')&&a.name==='Концентрация')a.bonus+=int(m[3])})
   if(l>=6)on('attackAction',()=>{turn.canReplace=true})
   response(10,'Потратить ячейку для снижения урона на 5 за круг','reduce',a=>!a.ally&&has('Песнь клинка')&&rank(),a=>{a.hit.damage=Math.max(0,a.hit.damage-5*takeSlot())})
   if(l>=14)on('equip',w=>{if(!w.ranged&&has('Песнь клинка'))w.damage+=int(m[3])})
  }
  if(k===9||k===10)one(2,'Интеллект к инициативе.',()=>on('initiative',a=>{a.bonus+=m[3]}))
  if(k===9){
   response(2,'+2 КД на удар, до конца следующего хода только заговоры','defend',a=>!a.ally&&!a.hit.crit&&a.hit.total<a.ac+2,a=>{a.ac+=2;effect('Отражение',2);if(l>=14)hurt(Math.floor(l/2),name(14))})
   if(l>=2)respond('deflectSave','Магическое отражение · спасбросок','+4 к проваленному спасброску. До конца следующего хода только заговоры.','failedSave',
    a=>a.total+4>=a.threshold,a=>{
     a.total+=4;effect('Отражение',2)
     if(l>=14&&feet()<=60){hurt(Math.floor(l/2),name(14),'силовой');c.secondary(()=>{if(feet()<=60)hurt(Math.floor(l/2),name(14),'силовой')})}
    })
   if(l>=6){pool('power','Всплеск',1);on('counter',()=>pools.power++);on('hit',a=>{if(a.w.spell&&spend('power'))a.add(0,0,Math.floor(l/2))})}
   if(l>=10){on('target',a=>{if(s.concentration&&!a.ally)a.ac+=2});on('save',a=>{if(s.concentration)a.bonus+=2})}
  }
  if(k===10){
   response(2,'Заставить противника повторить бросок атаки','defend',a=>!a.ally&&feet()<=30,a=>Object.assign(a.hit,Yard.attack(a.w,a.ac,roll)),limit(2,2)[0])
   control(6,2,'Недееспособность',60,limit(6,int(m[3])))
   response(14,'Превратить попадание в промах, получив истощение','defend',()=>feet()<=60,a=>{a.cancel=true;state.exhaustion=(state.exhaustion||0)+1
    if(state.exhaustion===2){s.speed=Math.floor(s.speed/10)*5;s.left=Math.min(s.left,s.speed)}
    if(state.exhaustion===4){s.max=Math.floor(s.max/2);s.hp=Math.min(s.max,s.hp)}
    if(state.exhaustion===5)s.speed=s.left=0},limit(14,5)[0])
  }
  if(k===11){
   button(2,'Удвоить вес цели · −10 фт скорости, концентрация',action,()=>{focus('Плотность');inflict('Замедление',10,-1,dc,'Плотность')},()=>!has('Плотность')||'Уже действует',null,30)
   one(6,'Заклинание отталкивает на 5 фт.',()=>on('after',a=>{if(a.w.spell&&a.hit.hit)moveEnemy(1)}))
   response(10,'Дополнительный урон оружия 1к10','hit',a=>a.w.weapon&&feet()<=60,a=>a.add(1,10),limit(10,int(m[3]))[0])
   once(14,'Сфера тяготения · СИЛ против 2к10 силовым каждый ход',()=>focus('Горизонт событий'))
   on('enemyStart',()=>{if(has('Горизонт событий')&&feet()<=30&&!enemySave(0)){hurt(dice(2,10),name(14));inflict('Обездвижен')}})
  }
  if(k===12){
   button(2,'Заменить огненный урон следующего огненного шара холодом',free,()=>{state.chill=true},()=>sheet.magic.circle>=3&&!state.chill||'Нужен третий круг или уже выбрано')
   once(10,'Свиток · волшебная стрела второго круга',()=>hurt(4*(roll(4)+1),'Свиток','силовой'),action,120)
   button(6,'Наложить следующий заговор через разум книги',free,()=>{turn.project=true},()=>!turn.project||'Уже готово',limit(6,p))
   on('equip',w=>{if(w.spell&&turn.project)w.projected=true})
   response(14,'Поглотить урон ценой утраты страниц книги','reduce',a=>!a.ally,a=>{a.hit.damage=0},limit(14)[0])
  }
 }
 if(j===3){
  if(k===0){
   button(2,'До '+5*l+' ОЗ, не выше половины максимума',action,()=>{
    let pool=l*5
    for(const a of [s,s.ally])if(a){const n=Math.min(pool,Math.max(0,Math.floor(a.max/2)-a.hp));heal(n,name(2),a);pool-=n}
   },()=>s.hp<s.max/2||!!s.ally&&s.ally.hp<s.ally.max/2||'ОЗ не ниже половины',channel)
   one(6,'При исцелении союзника восстановить 2 + круг ОЗ.')
   one(17,'Максимум на костях лечения.')
  }
  if(k===1){
   button(2,'Получить владение Атлетикой на 10 минут',action,()=>effect('Атлетика',100),()=>!has('Атлетика')||'Уже действует',channel)
   control(6,4,'Очарование',60,channel)
  }
  if(k===2){
   response(1,'Помеха на атаку с дистанции до 30 фт','target',a=>(l>=6||!a.ally)&&feet()<=30,a=>{a.w.disadvantage=true},limit(1,int(power))[0])
   button(2,'ТЕЛ · 2к10 + уровень излучением, половина при успехе',action,()=>burst(name(2),2,2,10,l,true,'излучение'),()=>true,channel,30)
   buff(17,'Свечение ослабляет защиту от огня и излучения',action,10,limit(17))
   on('enemySave',a=>{if(has(name(17))&&feet()<=30&&turn.radiant)a.dis=true})
  }
  if(k===3){
   button(2,'Очаровать зверя на минуту · МДР',action,()=>saveEffect(4,'Очарование',10),()=>enemy.beast||'Нужен зверь',channel,30)
   button(17,'Приказать очарованному зверю отступить',bonus,()=>moveEnemy(6),()=>enemy.beast&&afflicted('Очарование')||'Нужен очарованный зверь')
   response(6,'Сопротивление урону стихией','incoming',a=>['огонь','холод','электричество','кислота','звук'].includes(a.kind),a=>{a.resist=true})

  }
  if(k===4){
   response(1,'ЛОВ против 2к8 электричеством · до 5 фт','struck',a=>!a.ally&&melee(),()=>{
    hurt(Math.floor((turn.maxThunder?16:dice(2,8))/(enemySave(1)?2:1)),name(1),'электричество')
    turn.maxThunder=false
   },limit(1,int(m[4]))[0])
   button(2,'Максимум урона волны грома или ответной молнии в этот ход',free,()=>{turn.maxThunder=true},()=>!turn.maxThunder||'Уже подготовлено',channel)
   if(l>=6)on('hurt',a=>{if(a.kind==='электричество')moveEnemy(2)})
  }
  if(k===5){
   button(2,'Создать двойника рядом с врагом. Преимущество вблизи.',action,()=>focus('Двойник'),()=>true,channel,30)
   addAdvantage(2,()=>melee()&&has('Двойник'))
   button(6,'Исчезнуть до конца следующего хода или до атаки',action,()=>effect('Невидимость',2),()=>true,channel)
   on('after',()=>expire('Невидимость'))
  }
  if(k===6){
   pool('prayer','Боевой священник',int(m[4]))
   menu(add=>add('war',name(1),'Дополнительная атака оружием',bonus,afterAttack()===true?c.readyWeapon():afterAttack(),()=>strike(equipment(melee()?'melee':'ranged')),['prayer']))
   if(l>=2)on('miss',a=>{if(a.hit.d20!==1&&a.hit.total+10>=s.enemyAC&&spend('channel'))extraRoll(a,10)})
   response(6,'+10 к атаке спутника','allyAttack',()=>true,w=>{w.bonus+=10},'channel')
   if(l>=17)on('incoming',a=>{if(a.physical)a.resist=true})
  }
  if(k===7)button(2,'Следующий удар вблизи · +'+(5+2*l)+' некротического урона',free,()=>{state.touch=true},()=>pools.channel&&!state.touch||'Нет канала или уже подготовлено')
  on('hit',a=>{if(state.touch&&!a.w.ranged&&spend('channel')){state.touch=false;a.add(0,0,5+2*l,'некротический')}})
  if(k===8){
   one(1,'Домен даёт доступ к волшебной стреле.')
   button(2,'Прогнать элементаля · спасбросок МДР',action,()=>{
    if(!enemySave(4)){if(l>=5&&enemy.cr<=(l>=17?4:l>=14?3:l>=11?2:l>=8?1:.5))inflict('Подчинение');else inflict('Изгнан страхом',10)}
   },()=>enemy.elemental||'Нужен элементаль',channel,30)
   if(l>=6)on('healing',a=>{if(a.target===s&&state.afraid&&a.r>=2)state.afraid=false})
   if(l>=17)spells('sunburst','Солнечная вспышка',8,()=> '12к6 излучением, ТЕЛ',()=>burst('Солнечная вспышка',2,12,6,0,true,'излучение',dc,{radius:60}),()=>true,150)
  }
  if(k===9){one(1,'Усиление брони уже учтено в листе.');resist(6,'огонь');if(l>=17)on('incoming',a=>{if(a.physical)a.resist=true;if(a.kind==='огонь')a.immune=true})}
  if(k===10){
   button(2,'Уязвимость к следующему попаданию до конца следующего хода',action,()=>effect('Путь к могиле',2),()=>true,channel,30)
   const grave=a=>{
    if(a.hit.hit&&has('Путь к могиле')){a.w.grave=true;expire('Путь к могиле')}
   }
   on('hit',grave);on('allyDamage',grave)
   response(6,'Снять критический удар','defend',a=>a.hit.crit,a=>{a.hit.crit=false;a.hit.damage=a.hit.dice.slice(0,a.w.dice).reduce((x,y)=>x+y,a.w.damage)},limit(6,int(power))[0])
   if(l>=17)on('kill',()=>{if(!turn.keeper&&feet()<=60){turn.keeper=true;heal(1+Math.floor((l-1)/5),name(17))}})
  }
  if(k===11){
   on('healing',a=>{if(a.target!==s)assist()})
   if(l>=6){
    pool('law','Воплощение закона',int(m[4]))
    button(6,'Следующее Благословение, Удержание личности или Героизм за бонусное действие.',free,()=>turn.order=true,()=>!turn.order&&pools.law>0||'Уже подготовлено или нет зарядов')
   }
   control(2,4,'Очарование',30,channel)
   if(l>=17)on('allyAttack',w=>{if(turn.divine)w.extra=[8,8]})
  }
  if(k===12){
   buff(1,'Союзник и герой добавляют 1к4 к броску раз в ход',action,100,limit(1,p))
   for(const event of ['swing','allyAttack','save'])on(event,a=>{
    const key=event==='allyAttack'?'bondAlly':'bond'
    if(has(name(1))&&allyAlive()&&!turn[key]){a.bonus+=roll(4);turn[key]=true}
   })
   button(2,'Отход и лечение союзника на 2к6 + МДР',action,()=>{s.disengaged=true;heal(dice(2,6)+power,name(2),s.ally)},ally,channel)
   response(6,'Принять урон союзника на себя','defend',a=>a.ally&&has(name(1)),a=>{a.ally=false;if(l>=17)a.hit.damage=Math.floor(a.hit.damage/2)})
  }
  if(k===13){
   button(6,'Подняться на крыльях сумрака · полёт без затрат на рельеф',bonus,()=>effect('Крылья сумрака',10),()=>!has('Крылья сумрака')&&(state.dim||has(name(2)))||'Только в сумраке вне полёта',limit(6,p))
   on('initiative',a=>{a.adv=true})
   buff(2,'Конец хода · 1к6 + уровень временных ОЗ, 1 минута',action,10,channel)
   on('end',()=>{if(has(name(2))){temp(roll(6)+l);if(allyAlive())s.ally.temp=Math.max(s.ally.temp,roll(6)+l)}})
   if(l>=17)on('target',a=>{if(has(name(2)))a.ac+=2})
  }
 }
 if(j===4&&l>=3){
  if(k===0){
   button(3,'Атака в неистовстве со следующего хода ярости',bonus,()=>strike(equipment('melee')),()=>has('Ярость')&&state.frenzy<s.round||'Нужен второй ход ярости',null,5)
   on('rage',()=>{state.frenzy=s.round})
   button(10,'Испуг · спасбросок МДР',action,()=>saveEffect(4,'Страх',2,false,8+p+m[5]),()=>true,null,30)
   response(14,'Ответить на удар вблизи','struck',a=>!a.ally&&melee(),()=>strike(equipment('melee')))
  }
  if(k===1){
   state.totem=0
   for(const [i,title] of ['Орёл','Медведь','Волк'].entries()){
    const text=['Рывок бонусным действием и помеха ответным атакам.','Сопротивление любому урону, кроме психического.','Союзник атакует вблизи с преимуществом.'][i]
    button(3,'Выбор до первой ярости. '+text,free,()=>state.totem=i,()=>state.chosen?'Тотем закреплён':state.totem!==i||'Выбрано',null,0,'totem'+i,'Тотем · '+title)
   }
   on('rage',()=>state.chosen=true)
   button(3,'Тотем орла · рывок бонусным действием в ярости',bonus,()=>{s.left+=s.speed},()=>state.totem===0?inRage():'Требуется орёл')
   on('target',a=>{if(has('Ярость')&&(state.totem===0&&a.opportunity||l>=14&&state.totem===1&&a.ally&&melee()))a.w.disadvantage=true})
   on('incoming',a=>{if(has('Ярость')&&state.totem===1&&a.kind!=='психический')a.resist=true})
   on('allyAttack',w=>{if(state.totem===2&&melee()&&has('Ярость'))w.advantage=true})
   on('hit',a=>{if(!a.w.ranged&&has('Ярость'))turn.wolf=s.unit})
   button(14,'Волк · сбить с ног после попадания вблизи',bonus,()=>inflict('Сбит с ног'),()=>state.totem===2&&turn.wolf===s.unit||'Нужен удар с тотемом волка',null,5)
  }
  if(k===2){
   button(3,'Шипы доспеха · 1к4 + СИЛ',bonus,()=>strike({...equipment('melee'),name:'Шипы',die:4}),inRage,null,5)
   if(l>=6)on('swing',()=>{if(turn.reckless&&has('Ярость'))temp(int(m[2]))})
   button(10,'Рывок в ярости',bonus,()=>{s.left+=s.speed},inRage)
   if(l>=14)on('struck',a=>{if(!a.ally&&melee()&&has('Ярость'))hurt(3,name(14))})
  }
  if(k===3){
   on('hit',()=>{if(has('Ярость'))turn.ancestors=true})
   on('target',a=>{if(turn.ancestors&&a.ally)a.w.disadvantage=true})
   on('reduce',a=>{if(turn.ancestors&&a.ally)a.hit.damage=Math.floor(a.hit.damage/2)})
   response(6,'Щит духов защищает союзника в ярости','reduce',a=>a.ally&&has('Ярость'),a=>{
    const n=Math.min(dice(l>=14?4:l>=10?3:2,6),a.hit.damage);a.hit.damage-=n;if(l>=14)hurt(n,name(14))
   })
  }
  if(k===4){
   const lightning=()=>{if(feet()<=10)burst(name(3),1,l>=15?3:l>=10?2:1,6,0,true,'электричество',conDC)}
   on('rage',lightning);button(3,'Морская буря · ЛОВ, половина при успехе',bonus,lightning,inRage,null,10)
   resist(6,'электричество')
   if(l>=14)on('hit',()=>{if(has('Ярость')&&feet()<=10)saveEffect(0,'Сбит с ног',1,false,conDC)})
  }
  if(k===5){
   hitOnce(3,'Первый удар в ярости · +1к6 и половина уровня.',a=>a.add(1,6,Math.floor(l/2)),()=>has('Ярость'))
   if(l>=6)on('failedSave',a=>{if(has('Ярость')&&!state.fanatic){state.fanatic=true;a.total=roll(20)+a.bonus}})
   once(10,'Преимущество атакам спутника',()=>{turn.help=true},bonus,0,ally)
   if(l>=14){
    on('fatal',()=>{if(has('Ярость'))state.undying=!s.hp})
    on('expire',a=>{if(a.key==='Ярость'&&state.undying&&!s.hp)s.result='Поражение'})
   }
  }
  if(k===6){
   one(3,'В ярости · дополнительный удар когтями при атаке вблизи.')
   state.beast=0
   for(const [i,title] of ['Когти','Укус','Хвост'].entries())button(3,['Дополнительная атака когтями','1к8, исцеление на бонус мастерства при половине ОЗ и ниже','1к8, досягаемость 10 фт и реакция на удар'][i],
    free,()=>state.beast=i,()=>has('Ярость')?'Выберите до ярости':state.beast!==i||'Выбрано',null,0,'beast'+i,'Форма · '+title)
   on('equip',w=>{
    if(!has('Ярость')||w.ranged)return
    w.name=['Когти','Укус','Хвост'][state.beast];w.die=state.beast?8:6
    if(state.beast)w.kind='колющий'
    if(state.beast===2)w.reach=10
   })
   on('hit',a=>{
    if(a.w.name==='Укус'&&!turn.bite&&s.hp*2<=s.max&&!state.enemyTurn){turn.bite=true;heal(p,'Укус')}
   })
   respond('tail','Хвост','+1к8 КД против попадания в 10 фт','defend',a=>state.beast===2&&has('Ярость')&&feet()<=10&&!a.ally&&!a.hit.crit,a=>a.ac+=roll(8))
   on('swing',w=>{if(w.name==='Когти'&&s.used&&!turn.claws){turn.claws=true;s.extra++}})
   if(l>=10){
    pool('infection','Проклятие',p)
    on('hit',a=>{if(!a.w.ranged&&has('Ярость')&&spend('infection')&&!enemySave(4,conDC))a.add(2,12,0,'психический')})
   }
   if(l>=14){on('rage',()=>{if(allyAlive())temp(5)});on('allyAttack',w=>{if(has('Ярость'))w.extra=[6]})}
  }
  if(k===7){
   on('rage',()=>{
    const n=roll(8);state.surge=n;log('Всплеск магии · '+n)
    if(n===1){if(feet()<=30)burst(name(3),2,1,12,0,false,'некротический',conDC);temp(roll(12))}
    if(n===2)teleport(30)
    if(n===3)burst(name(3),1,1,6,0,false,'силовой',conDC)
    if(n===8&&feet()<=30&&!enemySave(2,conDC)){hurt(roll(6),name(3));inflict('Ослепление')}
   })
   on('target',a=>{if(has('Ярость')&&state.surge===6)a.ac++})
   on('struck',()=>{if(has('Ярость')&&state.surge===5)hurt(roll(6),name(3))})
   on('swing',w=>{if(has('Ярость')&&state.surge===4)w.kind='силовой';if(has('Поддержка магией'))w.bonus+=roll(3)})
   buff(6,'+1к3 к атакам',action,100,limit(6,p))
   response(10,'Новый всплеск при получении урона','damaged',()=>has('Ярость'),()=>c.fire('rage'))
  }
  if(k===8){
   on('equip',w=>{if(has('Ярость')){if(!w.ranged)w.reach=l>=14?15:10;else w.damage+=l>=16?4:l>=9?3:2}})
   if(l>=6)on('hit',a=>{if(has('Ярость')&&a.w.weapon)a.add(l>=14?2:1,6)})
   button(10,'Бросок на 30 фт при провале СИЛ',bonus,()=>{if(!enemySave(0,strDC))moveEnemy(6)},inRage,0,10)
  }
 }
 if(j===5&&l>=3){
  const d=l>=15?12:l>=10?10:l>=5?8:6
  if(k===0){
   response(3,'Вычесть кость вдохновения из атаки противника','defend',a=>!a.hit.crit&&feet()<=60,a=>{a.hit.total-=roll(d)},'bard')
   one(6,'Выбранные магические тайны · огненный шар и контрзаклинание.')
  }
  if(k===1){
   on('allyAttack',w=>{if(turn.valour)w.extra=[d]})
   button(3,'Усилить урон следующего удара спутника на 1к'+d,bonus,()=>{turn.valour=true},ally,bard)
   button(14,'Атака оружием после заклинания',bonus,()=>strike(equipment(melee()?'melee':'ranged')),()=>(turn.leveled||turn.cantrip)?c.readyWeapon():'Сначала примените магию')
  }
  if(k===2){
   button(3,'Временные ОЗ и движение без провокации',bonus,()=>{const n=l>=15?14:l>=10?11:l>=5?8:5;temp(n);if(allyAlive())s.ally.temp=Math.max(n,s.ally.temp);s.disengaged=true;s.left+=s.speed},()=>true,bard)
   button(6,'Приказ · МДР или цель падает',bonus,()=>saveEffect(4,'Сбит с ног'),()=>!enemy.undead||'Не действует на нежить',limit(6),60)
   buff(14,'При провале ХАР цель не может атаковать вас',bonus,10,limit(14))
   on('target',a=>{if(has(name(14))&&!a.ally&&!enemySave(5))a.cancel=true})
  }
  if(k===3){
   on('attackAction',()=>{s.left+=10})
   on('equip',w=>{if(!w.ranged)w.damage+=2})
   for(const [i,title] of ['Защитный','Режущий','Подвижный'].entries()){
    button(3,['Бонус к урону и КД','Урон также второму врагу в 5 фт от вас','Оттолкнуть цель на 5 фт + результат кости'][i],free,()=>turn.flourish=i+1,
     ()=>!turn.flourish&&!turn.flourished&&(pools.bard>0||l>=14)||'Раз за ход, нужна кость вдохновения',null,0,i?'blade'+i:'',title+' росчерк')
   }
   on('hit',a=>{
    if(!turn.flourish||!a.w.weapon||state.enemyTurn)return
    const n=roll(l>=14?6:d)
    if(l<14&&!spend('bard'))return
    a.add(0,0,n)
    if(turn.flourish===1)turn.ac=n
    if(turn.flourish===2)c.secondary(()=>{if(melee())hurt(n,'Режущий росчерк',a.w.kind)})
    if(turn.flourish===3)moveEnemy(1+Math.floor(n/5))
    turn.flourish=0;turn.flourished=true
   })
   on('target',a=>{if(!a.ally&&turn.ac)a.ac+=turn.ac})
  }
  if(k===4){
   hitOnce(3,'Психические клинки · усилить первое попадание оружием.',a=>{if(spend('bard'))a.add(l>=15?8:l>=10?5:l>=5?3:2,6,0,'психический')},a=>a.w.weapon&&pools.bard)
   response(6,'Снять тень поверженного гуманоида в пределах 30 фт','kill',()=>enemy.humanoid&&feet()<=30,()=>effect('Сохранённая тень',600),limit(6)[0])
   button(14,'МДР · очаровать гуманоида до нанесения ему урона.',action,()=>saveEffect(4,'Очарование',4800),()=>enemy.humanoid||'Цель должна понимать речь',limit(14),30)
  }
  if(k===5){
   button(3,'Снизить следующий спасбросок врага на кость вдохновения',bonus,()=>{state.words=roll(d);state.wordsTarget=s.unit},()=>!state.words||'Уже действует',bard,60)
   on('enemySave',a=>{if(state.words&&state.wordsTarget===s.unit){a.bonus-=state.words;state.words=0}})
   on('start',()=>state.words=0)
   if(l>=6)on('allyHit',a=>{if(!a.hit.hit&&a.w.inspired)state.inspire=true})
  }
  if(k===6){
   one(3,'Вдохновение усиливает урон спутника.',()=>on('allyAttack',w=>{if(w.inspired)w.extra=[d]}))
   once(6,'Оживить предмет для совместной атаки',()=>companion('Танцующий предмет',10+5*l,10,p+power,p,16))
  }
  if(k===7){
   button(3,'Получить историю духа на кости вдохновения',bonus,()=>{state.tale=roll(d);log('История духа · '+state.tale)},()=>true,bard)
   menu(add=>{if(state.tale)add('story','Рассказать историю № '+state.tale,'Применить эффект полученной истории',action,true,()=>{
    const t=state.tale;state.tale=0
    if(t===1)turn.adv=true
    if(t===2)spellAttack('Дуэлянт',2,d,power,false)
    if(t===3||t===6){temp(roll(d)+l);if(allyAlive())s.ally.temp=s.temp}
    if(t===4)teleport(30)
    if(t===5)burst('Мститель',0,1,d)
    if(t===7)burst('Беглец',0,2,d)
    if(t===8)effect('Невидимость',2)
    if(t===9)burst('Чудовище',4,3,d)
    if(t===10)burst('Дракон',1,4,d)
    if(t===11)heal(dice(2,d)+l)
    if(t===12)saveEffect(3,'Ошеломление',2)
   })})
  }
 }
 if(j===6&&l>=2){
  if(k===0){
   passive(name(2),'Восстановление ячеек требует короткого отдыха.')
   if(l>=10)on('incoming',a=>{if(a.kind==='яд')a.immune=true})
   one(14,'Зверь должен пройти спасбросок МДР перед атакой на вас.',()=>on('target',a=>{
    if(enemy.beast&&!a.ally&&!enemySave(4))a.cancel=true
   }))
  }
  if(k===1){
   button(2,'Потратить младшую ячейку, чтобы лечить зверя · 1к8 за круг',bonus,()=>{
    const r=takeSlot();s.form=Math.min(state.maxForm,s.form+dice(r,8))
   },()=>s.form>0&&rank()>0||'Нужен дикий облик и ячейка')
  }
  if(k===2){
   pool('dream','Бальзам',l)
   for(const n of [1,...(l>=4?[Math.floor(l/2)]:[])])button(2,'Восстановить '+n+'к6 ОЗ и дать '+n+' временных',bonus,()=>{heal(dice(n,6));temp(n)},()=>s.hp<s.max||'ОЗ полные',['dream',n],0,'dream'+n,name(2)+' · '+n+'к6')
   castMove(10,60,limit(10,int(m[4])))
  }
  if(k===3){
   once(2,'Медведь · 5 + уровень временных ОЗ группе',()=>{temp(5+l);if(allyAlive())s.ally.temp=Math.max(s.ally.temp,5+l);effect('Тотем',10)},bonus)
   if(l>=6)spells('wolves','Призыв животных',3,()=> 'Волк с дополнительными ОЗ',()=>companion('Волк',15,4,4,2,13,true),()=>true,0,action,true)
   if(l>=10)on('end',()=>{if(allyAlive()&&has('Тотем'))heal(Math.floor(l/2),name(10),s.ally)})
   on('save',a=>{if(a.i===0&&has('Тотем'))a.adv=true})
   button(2,'Единорог · исцеление ячейкой восстанавливает группе ОЗ, равные уровню друида.',bonus,()=>effect('Единорог',10),()=>true,['path2'],null,'unicorn','Тотем единорога')
   on('healing',()=>{if(has('Единорог')){heal(l,'Единорог');if(allyAlive())heal(l,'Единорог',s.ally)}})
   button(2,'Ястреб · за реакцию дать преимущество на атаку.',bonus,()=>effect('Ястреб',10),()=>true,['path2'],null,'hawk','Тотем ястреба')
   respond('hawk','Ястреб','Атака с преимуществом','swing',w=>has('Ястреб')&&!w.advantage,w=>w.advantage=true)
  }
  if(k===4){
   button(2,'Симбиоз · '+4*l+' временных ОЗ, урон спор и ударов',action,()=>{temp(4*l);effect('Симбиоз',100)},()=>true,shape)
   if(l>=6){
    pool('fungus',name(6),int(m[4]))
    respond('fungus',name(6),'Поднять павшего гуманоида или зверя в 10 фт. У зомби 1 ОЗ.','kill',
     ()=>!allyAlive()&&feet()<=10&&(enemy.humanoid||enemy.beast)&&c.otherAlive(),()=>companion('Зомби',1,6,3,1,8,true),'fungus')
   }
   button(10,'Облако вокруг цели. При начале хода в 5 фт от центра · ТЕЛ или урон спорами.',bonus,()=>{
    state.sporeTile=s.enemy;effect('Облако спор',10)
   },()=>has('Симбиоз')&&s.temp>0||'Требуется симбиоз',null,30)
   on('enemyStart',()=>{
    if(!s.temp||!has('Симбиоз'))expire('Облако спор')
    if(has('Облако спор')&&HexField.distance(s.enemy,state.sporeTile)<=1&&!enemySave(2))hurt(dice(2,l>=14?10:8),'Облако спор','некротический')
   })
   response(2,'Ореол спор · ТЕЛ против некротического урона','enemyStart',()=>feet()<=10&&!has('Облако спор'),()=>{
    if(!enemySave(2))hurt(dice(has('Симбиоз')&&s.temp?2:1,l>=14?10:l>=10?8:l>=6?6:4),'Ореол спор','некротический')
   })
   on('hit',a=>{if(has('Симбиоз')&&s.temp&&a.w.weapon&&!a.w.ranged)a.add(1,6,0,'некротический')})
   if(l>=14)on('defend',a=>{if(a.hit.crit){a.hit.crit=false;a.hit.damage=a.hit.dice.slice(0,a.w.dice).reduce((x,y)=>x+y,a.w.damage)}})
  }
  if(k===5){
   const star=()=>spellAttack('Лучник',l>=10?2:1,8,m[4],true,'излучение')
   const stars=['Лучник','Чаша','Дракон'],starDie=l>=10?2:1
   const shining=()=>has('Звёздная форма')
   menu(add=>{
    for(const [i,label] of stars.entries()){
     const desc=['Атака излучением сейчас и бонусным действием в дальнейшем.','Лечение ячейкой дополнительно восстанавливает '+starDie+'к8 + МДР ОЗ.','Минимум 10 на к20 при проверке концентрации.'][i]
     if(!shining())add(i?'star'+i:'p2',label,desc,bonus,!s.form||'Вернитесь в обычную форму',()=>{
      effect('Звёздная форма',100);state.star=i
      if(!i)star()
     },shape,i?null:60)
     else if(l>=10&&state.star!==i)add('starSwap'+i,'Сменить созвездие · '+label,desc,free,turn.changeStar&&!s.used&&!s.bonus&&!turn.moved||'В начале следующего хода',()=>{
      state.star=i;turn.changeStar=false
     })
    }
    if(shining()&&!state.star)add('ray','Выстрел созвездия','Дальняя атака излучением',bonus,true,star,null,60)
   })
   pool('starBolts','Звёздная карта',p)
   menu(add=>add('stellar','Направленный снаряд','Атака на 4к6 излучением без ячейки. Подсветить цель до следующего попадания.',action,!turn.bonusSpell&&(!s.form||l>=18)||'Магия недоступна',()=>{
    turn.leveled=true
    if(spellAttack('Направленный снаряд',4,6,0,true,'излучение')?.hit)inflict('Подсвечен',2)
   },['starBolts'],120,1))
   for(const e of ['swing','allyAttack'])on(e,w=>{if(afflicted('Подсвечен')){w.advantage=true;delete c.ailments['Подсвечен']}})
   on('start',()=>turn.changeStar=shining())
   on('healing',a=>{if(shining()&&state.star===1)heal(dice(starDie,8)+m[4],'Чаша',a.target.hp<a.target.max?a.target:s)})
   on('save',a=>{if(shining()&&state.star===2&&a.name==='Концентрация')a.floor=10})
   response(6,'Космическое знамение · уменьшить попадание на 1к6','defend',a=>!a.hit.crit,a=>{a.hit.total-=roll(6)},limit(6,p)[0])
   if(l>=14)on('incoming',a=>{if(shining()&&a.physical)a.resist=true})
  }
  if(k===6){
   button(2,'Призвать духа вместо превращения. ЛОВ · 2к6 огнём вблизи',action,()=>{companion('Дух огня',5+l*5,6,p+m[4],p,13);if(melee())burst('Огонь',1,2,6,0,false,'огонь')},()=>true,shape)
   if(l>=6){
    const linked=()=>allyAlive()&&s.ally.name==='Дух огня'
    on('hit',a=>{if(linked()&&a.w.kind==='огонь')a.add(1,8)})
    on('healing',a=>{if(linked())heal(roll(8),name(6),a.target)})
   }
   if(l>=10){
    pool('flames',name(10),p)
    on('kill',()=>{if(feet()<=30)state.flame=s.enemy})
    menu(add=>{
     if(!state.flame)return
     add('cauterize','Целительное пламя','Подойдите к месту гибели врага. Реакция · восстановить 2к10 + МДР ОЗ.',free,
      !s.reaction&&s.hp<s.max&&HexField.distance(s.pos,state.flame)<=1||'Нужны реакция, рана и близость к пламени',()=>{
       s.reaction=true;state.flame=null;heal(dice(2,10)+m[4],name(10))
      },['flames'])
    })
   }
   response(14,'Пожертвовать духом и вернуть половину здоровья','fatal',()=>!s.hp&&allyAlive(),()=>{s.hp=Math.floor(s.max/2);s.ally.hp=0},limit(14)[0])
  }
 }
 if(j===7&&l>=3){
  const die=tier*2+2
  if(k===0){
   state.palm=0
   for(const [i,title] of ['Лишить реакции','Сбить с ног','Оттолкнуть'].entries())button(3,['Без спасброска','ЛОВ против '+dc,'СИЛ против '+dc+' · 15 фт'][i]+' при попадании шквалом',free,()=>state.palm=i,()=>state.palm!==i||'Выбрано',null,0,'palm'+i,'Ладонь · '+title)
   on('after',a=>{
    if(!turn.flurry||!a.w.unarmed||!a.hit.hit)return
    if(!state.palm)inflict('Без реакции')
    else if(state.palm===1)saveEffect(1,'Сбит с ног')
    else if(!enemySave(0))moveEnemy(3)
   })
   once(6,'Восстановить '+l*3+' ОЗ',()=>heal(l*3,name(6)),action,null,()=>s.hp<s.max||'ОЗ полные')
   if(l>=11){state.sanctuary=true;on('target',a=>{if(state.sanctuary&&!enemySave(4))a.cancel=true});on('swing',()=>{state.sanctuary=false})}
   if(l>=17){
    on('hit',a=>{if(turn.quiver&&a.w.unarmed&&spend('ki',3)){turn.quiver=false;state.quiver=s.unit}})
    on('kill',()=>{if(state.quiver===s.unit)state.quiver=false})
    button(17,'Следующее безоружное попадание за 3 ци создаёт вибрации',free,()=>{turn.quiver=true},()=>pools.ki>=3&&!state.quiver&&!turn.quiver||'Нужно 3 ци или уже подготовлено')
    button(17,'ТЕЛ · 0 ОЗ при провале, иначе 10к10',action,()=>{state.quiver=false;hurt(enemySave(2)?dice(10,10):s.enemyHP,name(17))},()=>state.quiver===s.unit||'Сначала создайте вибрации на этой цели',null,0,'end','Остановить вибрации')
   }
  }
  if(k===1){
   button(3,'Тишина · блокирует словесную магию',action,()=>{focus('Тишина');inflict('Нет магии',10,-1,dc,'Тишина')},()=>true,['ki',2],120)
   button(6,'Телепорт в сумраке на 60 фт и преимущество вблизи',bonus,()=>{teleport(60);turn.shadow=true},()=>state.dim||'Только в сумраке')
   on('swing',w=>{if(turn.shadow&&!w.ranged){turn.shadow=false;w.advantage=true}})
   button(11,'Исчезнуть в сумраке до атаки',action,()=>effect('Невидимость',10),()=>state.dim||'Только в сумраке')
   on('after',()=>{if(k===1&&l<18)expire('Невидимость')})
   response(17,'Ударить цель после попадания спутника','allyHit',a=>a.hit.hit&&melee(),()=>strike(equipment('melee')))
  }
  if(k===2){
   button(3,'Кулак воздуха · СИЛ · 3к10 дробящего урона',action,()=>{if(!enemySave(0)){hurt(dice(3,10),name(3),'дробящий');moveEnemy(4)}},()=>true,['ki',2],30)
   button(6,'Дыхание дракона · ЛОВ, 3к6 огнём',action,()=>burst('Пламя',1,3,6,0,true,'огонь',dc,{length:15}),()=>true,['ki',2],15)
   button(11,'Огненный шар · ЛОВ, 8к6 огнём',action,()=>burst('Огненный шар',1,8,6,0,true,'огонь',dc,{radius:20}),()=>true,['ki',4],150)
   button(17,'Конус холода · ТЕЛ, 8к8',action,()=>burst('Конус',2,8,8,0,true,'холод',dc,{length:60}),()=>true,['ki',6],60)
  }
  if(k===3){
   on('kill',()=>{if(melee())temp(l+m[4])})
   button(6,'Страх до конца следующего хода при провале МДР',action,()=>saveEffect(4,'Страх',2),()=>true,null,30)
   if(l>=11)on('fatal',()=>{if(!s.hp&&spend('ki'))s.hp=1})
   if(l>=17)for(const n of [1,5,10])button(17,'По 2к10 за единицу ци · ТЕЛ, половина при успехе',action,()=>burst(name(17),2,n*2,10,0,true,'некротический'),()=>true,['ki',n],5,'death'+n,name(17)+' · '+n+' ци')
  }
  if(k===4){
   const sun=()=>strike({name:'Солнечный луч',die,damage:m[1],bonus:m[1]+p,ranged:true,kind:'излучение'})
   button(3,'Заменить атаку лучом излучения', 'attack',()=>{turn.ray=true;sun()},()=>true,null,30)
   button(3,'Два луча за 1 ци',bonus,()=>{sun();if(!s.result)sun()},()=>turn.ray||'Сначала атакуйте лучом',ki,30,'pair','Двойной луч')
   button(6,'Пылающие руки · 3к6 огнём',bonus,()=>burst(name(6),1,3,6,0,true,'огонь'),afterAttack,['ki',2],15)
   button(11,'ТЕЛ против 2к6 излучением',action,()=>burst(name(11),2,2,6,0,false,'излучение'),()=>true,null,150)
   response(17,'Ответить излучением на удар вблизи','struck',a=>!a.ally&&!a.w.ranged,()=>hurt(5+m[4],name(17)))
  }
  if(k===5){
   on('flurry',()=>{s.left+=10;s.disengaged=true})
   if(l>=11)on('swing',w=>{if(c.dis(w)&&spend('ki',2))w.ignoreDis=true})
   response(6,'За 1 ци перенаправить промах вблизи на другого врага в 5 фт от вас','evaded',
    a=>!a.ally&&!a.w.ranged&&melee()&&c.secondary(melee),
    a=>c.secondary(()=>hurt(dice(a.w.dice, a.w.die)+a.w.damage,name(6),a.w.kind)),'ki')
   if(l>=17)on('flurry',()=>{if(c.secondary(melee))c.secondary(()=>c.punch())})
  }
  if(k===6){
   button(3,'Дополнительно 1к4 при попадании дальнобойным оружием до конца хода.',bonus,()=>turn.kensei=true,()=>true,null,null,'bow','Выстрел кэнсэя')
   on('hit',a=>{if(turn.kensei&&a.w.ranged&&a.w.weapon&&!state.enemyTurn)a.add(1,4)})
   on('after',a=>{if(a.w.unarmed)turn.parry=2})
   on('target',a=>{if(turn.parry&&!a.ally)a.ac+=2})
   hitOnce(6,'Добавить кость боевых искусств за 1 ци.',a=>{if(spend('ki'))a.add(1,die)},a=>a.w.weapon&&!a.w.unarmed)
   button(11,'За 3 ци · +3 к атакам и урону оружием',bonus,()=>effect('Заточка',10),()=>!has('Заточка')||'Уже действует',['ki',3])
   on('equip',w=>{if(has('Заточка')){w.damage+=3;w.bonus+=3}})
   if(l>=17)on('miss',a=>{if(!turn.accuracy){turn.accuracy=true;a.hit=Yard.attack(a.w,s.enemyAC,roll,c.dis(a.w))}})
  }
  if(k===7){
   button(3,'Исцелить 1к'+die+' + МДР',action,()=>heal(roll(die)+m[4]),()=>s.hp<s.max||'ОЗ полные',ki)
   for(const amount of l>=11?[1,2]:[1])button(3,'Заменить '+amount+' удара на лечение · по 1к'+die+' + МДР за удар',bonus,()=>{
    turn.flurry=true
    for(let i=0;i<amount;i++)heal(roll(die)+m[4],'Рука исцеления')
    if(amount===1)c.punch()
    c.fire('flurry')
   },()=>afterAttack()===true&&s.hp<s.max||'Нужны рана и завершённая атака',ki,amount===1?5:0,'mercy'+amount,'Шквал · лечение ×'+amount)
   hitOnce(3,'Касание вреда · при безоружном попадании.',a=>{if(l>=11&&turn.flurry||spend('ki')){a.add(1,die,m[4],'некротический');if(l>=6)inflict('Отравление',2)}},a=>a.w.unarmed)
   button(17,'Поднять павшего спутника за 5 ци',action,()=>{s.ally.hp=Math.min(s.ally.max,dice(4,10)+m[4]);state.raised=true},()=>s.ally&&!s.ally.hp&&!state.raised||'Нет павшего спутника',['ki',5])
  }
  if(k===8){
   button(3,'Руки на 10 минут. ЛОВ против двух костей урона в 10 фт.',bonus,()=>{effect('Астральные руки',100);if(feet()<=10)burst(name(3),1,2,die,0,false)},()=>true,ki)
   on('swing',w=>{if(w.unarmed&&has('Астральные руки')){w.damage=m[4];w.bonus=p+m[4]}})
   hitOnce(11,'Усиление астрального удара.',a=>a.add(1,die),a=>a.w.unarmed&&has('Астральные руки'))
   button(17,'На 10 минут +2 КД и третья атака',bonus,()=>{effect('Астральные руки',100);effect('Пробуждение',100)},()=>true,['ki',5])
   on('target',a=>{if(has('Пробуждение'))a.ac+=2})
   on('attackAction',a=>{if(has('Пробуждение'))a.count++})
  }
  if(k===9){
   pool('breath','Дыхание',p)
   button(3,'Вместо атаки · ЛОВ, половина урона при успехе','attack',()=>{turn.breath=true;burst(name(3),1,l>=11?3:2,die,0,true,'огонь',dc,{length:20})},()=>!turn.breath||'Раз за ход',['breath'],30)
   buff(11,'Аура сопротивления холоду',bonus,10,limit(11))
   on('incoming',a=>{if(a.kind==='холод'&&has(name(11)))a.resist=true})
   if(l>=17)on('flurry',()=>{if(has(name(11))&&feet()<=10)burst(name(17),1,3,10,0,false)})
  }
 }
 if(j===8&&l>=3){
  const angel=n=>buff(20,n,action,10,limit(20))
  const undead=()=>enemy.undead||'Только против нежити'
  const stand=()=>on('fatal',()=>{if(!s.hp&&!state.stood){s.hp=1;state.stood=true;log(name(15))}})
  if(k===0){
   buff(3,'Добавить ХАР к попаданию мечом',action,10,channel)
   on('equip',w=>{if(has(name(3))&&!w.ranged)w.bonus+=int(m[5])})
   one(7,'Защита от очарования')
   one(15,'Нежить атакует с помехой',()=>on('target',a=>{if(enemy.undead&&!a.ally)a.w.disadvantage=true}))
   angel('10 излучением в начале хода цели в 30 фт')
   on('enemyStart',()=>{if(has(name(20))&&feet()<=30)hurt(10,name(20),'излучение')})
  }
  if(k===1){
   button(3,'Спасбросок СИЛ или ЛОВ против опутывания',action,()=>saveEffect(enemy.saves[0]>=enemy.saves[1]?0:1,'Опутан',10,true),()=>true,channel,10)
   one(7,'Сопротивление урону заклинаний',()=>{
    on('incoming',a=>{if(a.spell)a.resist=true})
    on('reduce',a=>{if(a.ally&&a.w.spell)a.hit.damage=Math.floor(a.hit.damage/2)})
   })
   one(15,'Остаться с 1 ОЗ один раз',stand)
   angel('В начале хода +10 ОЗ, помеха спасброскам от магии в 10 фт')
   on('start',()=>{if(has(name(20)))heal(10,name(20))})
   on('enemySave',a=>{if(has(name(20))&&feet()<=10)a.dis=true})
  }
  if(k===2){
   menu(add=>add('vow',name(3),'Преимущество по выбранной цели',bonus,!has(name(3))||'Уже действует',()=>effect(name(3),10),channel,10))
   on('swing',w=>{if(has(name(3)))w.advantage=true})
   one(7,'После провоцированной атаки можно пройти половину скорости')
   response(15,'Атаковать в ответ на атаку цели обета','attacked',()=>has(name(3))&&melee(),()=>strike(equipment('melee')))
   angel('Полёт 60 фт, аура страха в 30 фт')
   on('enemyStart',()=>{if(has(name(20))&&feet()<=30&&!state['tried'+s.unit]){state['tried'+s.unit]=true;saveEffect(4,'Страх',10)}})
   on('start',()=>{if(has(name(20)))s.left=60})
  }
  if(k===3){
   button(3,'Подчинить нежить с ПО ниже уровня · МДР',action,()=>saveEffect(4,'Подчинение',100),()=>enemy.cr<l&&undead()||'ПО слишком высок',channel,30)
   button(3,'Страх на минуту · МДР',action,()=>saveEffect(4,'Страх',10,true),()=>true,channel,30,'fear','Ужасный аспект')
   one(7,'ХАР к урону оружием ближнего боя, в том числе у нежити')
   if(l>=7)on('target',a=>{if(enemy.undead&&!a.w.ranged)a.w.damage+=int(m[5])})
   one(15,'Сопротивление немагическому физическому урону',()=>on('incoming',a=>{if(a.physical)a.resist=true}))
   angel('Помеха атакам по герою и удар тенью')
   on('target',a=>{if(has(name(20))&&!a.ally)a.w.disadvantage=true})
   button(20,'Удар тенью · 3к10 + ХАР',bonus,()=>spellAttack('Тень',3,10,m[5],false,'некротический'),()=>has(name(20))||'Нужен Ужасный владыка',null,30,'shadow','Удар тенью')
  }
  if(k===4){
   button(3,'Не дать цели отойти дальше 30 фт · МДР',bonus,()=>saveEffect(4,'Вызов',10),()=>true,channel,30)
   button(3,'Лечение ниже половины ОЗ',bonus,()=>{for(const t of [s,s.ally])if(t&&t.hp*2<=t.max)heal(roll(6)+m[5],'Переломить ход битвы',t)},()=>s.hp*2<=s.max||allyAlive()&&s.ally.hp*2<=s.ally.max||'Нет подходящей цели',channel,0,'heal','Переломить ход битвы')
   response(7,'Принять весь урон вместо союзника','reduce',a=>a.ally,a=>{a.ally=false})
   one(15,'Преимущество против паралича и ошеломления',()=>on('save',a=>{if(/Паралич|Ошелом/.test(a.name))a.adv=true}))
   angel('Сопротивление урону обычного оружия')
   on('incoming',a=>{if(a.physical&&has(name(20)))a.resist=true})
  }
  if(k===5){
   control(3,4,'Страх',30,channel)
   button(3,'+10 к следующему броску атаки',free,()=>{turn.guided=true},()=>!turn.guided||'Уже выбрано',channel,0,'guided','Направленный удар')
   on('swing',w=>{if(turn.guided){turn.guided=false;w.bonus+=10}})
   one(7,'Испуганный противник теряет движение и получает психический урон',()=>on('enemyStart',()=>{
    if(afflicted('Страх')&&feet()<=(l>=18?30:10)){inflict('Обездвижен');hurt(Math.floor(l/2),name(7),'психический')}
   }))
   one(15,'Ответный урон Харизмой',()=>on('struck',a=>{if(!a.ally)hurt(int(m[5]),name(15),'психический')}))
   angel('Сопротивление всему урону, ещё атака и крит на 19')
   on('incoming',a=>{if(has(name(20)))a.resist=true})
   on('attackAction',a=>{if(has(name(20)))a.count++})
   on('equip',w=>{if(has(name(20)))w.critAt=19})
  }
  if(k===6){
   response(3,'Отразить урон по союзнику · МДР вдвое','struck',a=>a.ally&&feet()<=30,a=>burst(name(3),4,0,1,a.hit.damage,true,'излучение'),'channel')
   response(7,'Принять урон за союзника','reduce',a=>a.ally,a=>{a.ally=false})
   one(15,'В конце хода ниже половины ОЗ лечит на 1к6 + половина уровня',()=>on('end',()=>{if(s.hp*2<sheet.hp)heal(roll(6)+Math.floor(l/2),name(15))}))
   one(20,'Сопротивление и ответ излучением, пока не нападаете',()=>{
    on('swing',()=>{state.aggressive=true})
    on('cast',()=>{state.aggressive=true})
    on('incoming',a=>{if(!state.aggressive)a.resist=true})
    on('damaged',a=>{if(!state.aggressive)hurt(Math.floor(a.n/2),name(20),'излучение')})
   })
  }
  if(k===7){
   buff(3,'Преимущество в атлетике',bonus,100,channel)
   button(3,'После кары · 2к8 + уровень временных ОЗ',bonus,()=>temp(dice(2,8)+l),()=>turn.smitten||'Сначала примените кару',channel,0,'inspire','Вдохновляющая кара')
   one(7,'Скорость уже увеличена на 10 фт')
   response(15,'+ХАР к КД от удара и контратака при промахе','defend',a=>!a.hit.crit&&a.hit.total<a.ac+int(m[5]),a=>{
    a.ac+=int(m[5]);if(melee())strike(equipment('melee'))
   },limit(15,int(m[5]))[0])
   buff(20,'Первый промах за ход становится попаданием',bonus,10,limit(20))
   on('miss',a=>{if(has(name(20))&&!turn.legend){turn.legend=true;a.hit=Yard.attack({...a.w,forceHit:true,fixed:a.hit.d20},a.ac,roll)}})
  }
  if(k===8){
   buff(3,'Преимущество в спасбросках ИНТ, МДР и ХАР',action,10,channel)
   on('save',a=>{if(has(name(3))&&a.i>=3)a.adv=true})
   one(7,'Мастерство к инициативе',()=>on('initiative',a=>{a.bonus+=p}))
   response(15,'После успешной защиты от заклинания · 2к8 + ХАР','saved',a=>a.magic,()=>hurt(dice(2,8)+m[5],name(15),'силовой'))
   buff(20,'Истинное зрение в радиусе 120 фт',bonus,10,limit(20))
   on('swing',w=>{if(has(name(20))&&afflicted('Невидимость цели'))w.ignoreDis=true})
  }
  if([0,1,8].includes(k))button(3,'МДР · заставить нежить отступить',action,()=>saveEffect(4,'Изгнан страхом',10),undead,channel,30,'turn','Изгнать нечестивцев')
 }

 if(j===9&&l>=3){
  const sneak=Math.ceil(l/2)
  if(k===0){
   button(3,'Бросок масла · дальнобойная атака, +5 при огненном уроне',bonus,()=>{
    const a=strike({name:'Масло',ranged:true,die:1,damage:-1,bonus:m[1]})
    if(a.hit)inflict('Масло',10)
   },()=>true,limit(3,2),20)
   one(9,'Преимущество при скрытности на половине скорости')
   one(13,'Сняты классовые ограничения предметов')
   one(17,'Ещё один ход в первом раунде',()=>on('end',()=>{if(s.round===1&&!state.extra){state.extra=true;turn.again=true}}))
  }
  if(k===1){
   one(3,'Преимущество по цели, которая ещё не ходила. Крит по застигнутой врасплох.',()=>on('swing',w=>{
    if(s.first&&s.round===1){w.advantage=true;if(enemy.surprised)w.autoCrit=true}
   }))
   one(17,'Удвоить урон по застигнутой врасплох цели · ТЕЛ',()=>on('damageOut',a=>{if(enemy.surprised&&!enemySave(2))a.n*=2}))
  }
  if(k===2){
   one(3,'Заклинания от Интеллекта')
   one(9,'Помеха на спасброски против заклинаний из укрытия',()=>on('enemySave',a=>{if(turn.hidden)a.dis=true}))
   button(13,'Отвлечь цель магической рукой · преимущество до конца хода',bonus,()=>{turn.adv=true},()=>true,null,5)
   response(17,'Украсть вражеский луч при провале спасброска ИНТ','enemySpell',()=>feet()<=60,a=>{
    if(!enemySave(3)){state.stolen=true;inflict('Нет магии',10);a.cancel=true}
   },limit(17)[0])
   button(17,'Украденное заклинание · '+tier+'к8',action,()=>spellAttack('Ледяной луч',tier,8,0,true,'холод'),()=>state.stolen||'Сначала похитьте заклинание',null,60,'ray','Ледяной луч')
  }
  if(k===3){
   button(3,'Помощь · преимущество на атаку союзника',bonus,()=>{turn.help=true},ally,null,30)
   button(9,'Сравнить ИНТ, МДР и ХАР с целью',free,()=>log([3,4,5].map(i=>Realm.stats[i]+' '+(enemy.saves[i]>m[i]?'выше':enemy.saves[i]<m[i]?'ниже':'равно')).join(' · ')),()=>true,limit(9))
   response(13,'Перевести атаку на прикрывающего союзника','target',a=>!a.ally&&allyAlive()&&a.w.ranged,a=>{a.ally=true;a.ac=s.ally.ac})
   one(17,'Мысли защищены от чтения')
  }
  if(k===4){
   one(3,'ХАР к инициативе, скрытая атака в дуэли и безопасный отход',()=>{
    on('initiative',a=>{a.bonus+=m[5]})
    on('swing',w=>{if(!w.ranged)s.disengaged=true})
   })
   button(9,'Убедительность против Проницательности · помеха по союзнику',action,()=>{if(roll(20)+p+m[5]>roll(20)+enemy.saves[4])inflict('Вызов',10)},()=>!enemy.undead||'Цель должна вас понимать',null,60)
   button(13,'Преимущество на следующую проверку атлетики или акробатики',bonus,()=>{turn.acrobat=true})
   on('miss',a=>{if(l>=17&&!state.duelist&&!a.w.ranged){state.duelist=true;a.hit=Yard.attack({...a.w,advantage:true},a.ac,roll);log(name(17))}})
  }
  if(k===5){
   button(3,'МДР против Обмана · разрешает скрытую атаку',bonus,()=>{
    if(roll(20)+m[4]+p>roll(20)+enemy.saves[5])effect(name(3),10)
    else log('Цель скрыла свои намерения')
   })
   one(9,'Наблюдательность при медленном движении')
   button(13,'Проверить иллюзии и магию',action,()=>log(enemy.caster?'Обнаружена магия':'Следов магии нет'),()=>true,limit(13,int(m[4])))
   one(17,'+3к6 при скрытой атаке по изученной цели',()=>on('hit',a=>{if(a.sneak&&has(name(3)))a.add(3,6)}))
  }
  if(k===6){
   response(3,'Отступить на половину скорости в конце вражеского хода','enemyEnd',melee,()=>moveEnemy(Math.floor(s.speed/10)))
   one(9,'Увеличение скорости на 10 фт')
   one(13,'Преимущество на инициативу, при попадании союзник атакует с преимуществом',()=>{
    on('initiative',a=>{a.adv=true});on('hit',()=>{if(s.round===1)turn.help=true})
   })
   button(17,'Ещё одна атака. Одна скрытая атака по этой цели.',bonus,()=>strike(equipment(turn.mode)),()=>afterAttack()===true?c.readyWeapon(turn.mode):afterAttack())
  }
  if(k===7){
   pool('wail','Стенания',p)
   one(3,'Скрытая атака за свой ход задевает второго врага в 30 фт от цели.'+(l>=17?' На 17 уровне урон получают обе цели.':''))
   if(l>=9){
    pool('souls','Жетоны усопших',l>=17?1:0)
    respond('token',name(9),'Получить жетон при гибели врага в 30 фт','kill',()=>feet()<=30&&pools.souls<p,()=>pools.souls++)
    on('save',a=>{if(a.i===2&&pools.souls)a.adv=true})
   }
   on('hit',a=>{
    if(!a.sneak||state.enemyTurn||!c.inRadius(30)&&l<17)return
    if(!spend('wail')&&!spend('souls'))return
    const damage=dice(Math.ceil(sneak/2),6)
    c.secondary(()=>hurt(damage,name(3),'некротический'),30)
    if(l>=17)hurt(damage,name(17),'некротический')
   })
   buff(13,'Помеха атакам по герою, полёт 10 фт',bonus,10,limit(13))
   on('target',a=>{if(has(name(13))&&!a.ally)a.w.disadvantage=true})

  }
  if(k===8){
   const d=4+tier*2
   pool('psi','Псионика',2*p)
   on('equip',w=>{w.name='Психический клинок';w.die=6;w.kind='психический'})
   button(3,'Второй психический клинок · 1к4',bonus,()=>strike({...equipment('ranged'),die:4,ranged:!melee()}),afterAttack,null,60)
   if(l>=9){
    on('miss',a=>{if(pools.psi&&a.hit.d20>1){extraRoll(a,roll(d));if(a.hit.hit)spend('psi')}})
    button(9,'Телепорт · 1к'+d+' × 10 фт',bonus,()=>teleport(roll(d)*10),()=>true,['psi'])
   }
   button(13,'Невидимость до атаки',action,()=>effect('Невидимость',600),()=>!has('Невидимость')||'Уже действует',limit(13))
   on('after',()=>{if(has('Невидимость'))expire('Невидимость')})
   button(17,'При следующей скрытой атаке · МДР против ошеломления',free,()=>{state.rend=true},()=>!state.rend||'Уже подготовлено',limit(17))
   on('sneak',()=>{if(state.rend){state.rend=false;saveEffect(4,'Ошеломление',10,true)}})
  }
 }
 if(j===10){
  const fly=(n,dist=60)=>button(n,'Скорость полёта '+dist+' фт до конца боя',bonus,()=>{s.left+=dist-s.speed;s.speed=dist;state.fly=true},()=>!state.fly||'Уже в воздухе')
  if(k===0){
   one(1,'+1 ОЗ за уровень и КД 13 + ЛОВ учтены в листе')
   one(6,'ХАР к огненному урону',()=>on('damageOut',a=>{if(a.kind==='огонь'&&a.label)a.n+=m[5]}))
   fly(14)
   button(18,'Аура страха · спасбросок МДР',action,()=>{focus(name(18));saveEffect(4,'Страх',10,false,dc,name(18))},()=>true,['sorcery',5],60)
  }
  if(k===1){
   pool('tide','Потоки хаоса',1)
   button(1,'Преимущество на следующую атаку в этот ход',free,()=>{turn.adv=true;turn.tide=true},()=>!turn.tide||'Уже действует',['tide'])
   on('swing',()=>{if(turn.tide){turn.adv=turn.tide=false}})
   on('cast',()=>{
    if(pools.tide&&roll(20)!==1)return
    pools.tide=1
    const apply=n=>{if(n===1)heal(dice(2,10),name(1));if(n===2)effect('Невидимость',10);if(n===3)teleport(30);if(n===4)temp(10)}
    const n=roll(4)
    if(l<14)apply(n)
    else state.chaos=[n,roll(4)]
   })
   menu(add=>state.chaos?.forEach((n,i)=>add('chaos'+i,name(14),'Выбрать эффект · '+['','Лечение','Невидимость','Перемещение','Временные ОЗ'][n],free,true,()=>{
    state.chaos=null
    if(n===1)heal(dice(2,10),name(1));if(n===2)effect('Невидимость',10);if(n===3)teleport(30);if(n===4)temp(10)
   })))
   response(6,'−1к4 к атаке врага за 2 единицы чародейства','defend',a=>!a.hit.crit&&pools.sorcery>=2,a=>{spend('sorcery',2);a.hit.total-=roll(4)})
   one(18,'За максимальную кость заклинания бросить её снова один раз',()=>on('hit',a=>{if(a.w.spell&&a.hit.dice.includes(a.w.die))a.hit.damage+=roll(a.w.die)}))
  }
  if(k===2){
   button(1,'После заклинания 1+ переместиться без провокации на 10 фт',bonus,()=>teleport(10),()=>turn.leveled||'Сначала примените заклинание')
   resist(6,'электричество');resist(6,'звук')
   if(l>=6)on('cast',a=>{if(a.label==='Волна грома'&&feet()<=10)hurt(Math.floor(l/2),name(6),'звук')})
   response(14,'Электрический урон и отталкивание на 20 фт · СИЛ','struck',a=>!a.w.ranged&&!a.ally,()=>{hurt(l,name(14),'электричество');if(!enemySave(0))moveEnemy(4)})
   if(l>=18){s.speed=s.left=60;on('incoming',a=>{if(['электричество','звук'].includes(a.kind))a.immune=true})}
  }
  if(k===3){
   pool('favored','Благосклонность',1)
   on('miss',a=>{if(a.hit.d20>1&&spend('favored'))extraRoll(a,dice(2,4))})
   on('failedSave',a=>{if(spend('favored'))a.total+=dice(2,4)})
   one(6,'Переброс низких костей исцеления за 1 ед. чародейства')
   fly(14,30)
   once(18,'Восстановить половину максимума ОЗ',()=>heal(Math.floor(s.max/2)),bonus,0,()=>s.hp*2<s.max||'Нужно меньше половины ОЗ')
  }
  if(k===4){
   on('fatal',a=>{if(!s.hp&&a.kind!=='излучение'&&!state.grave&&c.save(5,5+a.n,name(1))){state.grave=true;s.hp=1}})
   button(3,'Тьма за 2 ед. чародейства · видите сквозь неё',action,()=>{focus('Тьма',100);inflict('Ослепление',100,-1,dc,'Тьма')},()=>true,['sorcery',2],60,'dark','Тьма')
   button(6,'Вызвать гончую, помеха на спасброски цели рядом',bonus,()=>companion('Гончая',37+Math.floor(l/2),6,5,3,14,true),()=>!allyAlive()||'Место спутника занято',['sorcery',3],120)
   on('enemySave',a=>{if(allyAlive()&&s.ally.name==='Гончая'&&melee())a.dis=true})
   button(14,'Телепортация в сумраке',bonus,()=>teleport(120),()=>state.dim||'Нужен сумрак')
   buff(18,'Сопротивление урону, кроме силового и излучения',bonus,10,['sorcery',6])
   on('incoming',a=>{if(has(name(18))&&!['силовой','излучение'].includes(a.kind))a.resist=true})
  }
  if(k===5){
   button(1,'Телепатическая связь с напарником',bonus,()=>effect(name(1),10*l),ally)
   resist(6,'психический')
   button(6,'Псионическое заклинание · 3к6 психического урона, МДР',action,()=>burst('Диссонирующий шёпот',4,3,6,0,true,'психический'),()=>true,['sorcery'],60)
   button(14,'Полёт со скоростью ходьбы без провокации при отходе вверх',bonus,()=>{effect(name(14),100);s.disengaged=true},()=>true,['sorcery'])
   once(18,'Телепорт и 3к10 силового урона с притягиванием · СИЛ',()=>{if(feet()<=30&&!enemySave(0)){hurt(dice(3,10),name(18),'силовой');moveEnemy(5,false)}teleport(120)},action)
  }
  if(k===6){
   response(1,'Отменить помеху на вашу атаку','swing',w=>c.dis(w),w=>{w.ignoreDis=true},limit(1,p)[0])
   if(l>=6)for(let i=1;i<=5;i++)button(6,'Запас поглощения · '+i+'к8',action,()=>{state.law=i},()=>!state.law||'Барьер уже действует',['sorcery',i],0,''+i)
   on('incoming',a=>{if(state.law){a.n=Math.max(0,a.n-dice(state.law,8));state.law=0}})
   buff(14,'Атаки и спасброски не ниже 10 на к20',bonus,10,limit(14))
   on('swing',w=>{if(has(name(14)))w.floor=10})
   on('save',a=>{if(has(name(14)))a.floor=10})
   once(18,'Распределить 100 ОЗ между собой и союзником',()=>{const rest=100-(s.max-s.hp);heal(100);if(allyAlive()&&rest>0)heal(rest,name(18),s.ally)})
  }
  if(k===7){
   state.moon=0
   button(1,'Полная луна · бесплатный Щит один раз за бой',free,()=>{state.freeShield=true},()=>true,limit(1))
   if(l>=6)for(const [i,moon] of ['Полнолуние','Новолуние','Полумесяц'].entries())button(6,'Сменить лунную фазу',bonus,()=>{state.moon=i},()=>state.moon!==i||'Текущая фаза',['sorcery'],0,''+i,moon)
   one(14,'Новолуние даёт помеху атакам против вас в тени, полумесяц защищает от некротического урона',()=>{
    on('target',a=>{if(state.dim&&state.moon===1&&!a.ally)a.w.disadvantage=true})
    on('incoming',a=>{if(state.moon===2&&a.kind==='некротический')a.resist=true})
   })
   once(18,'Полнолуние лечит, новолуние наносит урон, полумесяц переносит',()=>{
    if(state.moon===0)heal(dice(3,8));if(state.moon===1)burst(name(18),2,3,10,0,true,'некротический');if(state.moon===2)teleport(60)
   },bonus)
  }
 }

 if(j===11){
  if(k===0){
   control(1,4,'Страх',10,limit(1))
   response(6,'Исчезнуть после урона и получить перемещение на 60 фт','damaged',()=>true,()=>{effect('Невидимость',2);state.misty=true},limit(6)[0])
   on('start',()=>{if(state.misty){state.misty=false;teleport(60)}})
   on('after',()=>{if(has('Невидимость'))expire('Невидимость')})
   one(10,'Иммунитет к очарованию')
   once(14,'МДР против чар, пока цель не получает урон',()=>{focus(name(14));saveEffect(4,'Очарование',10,false,dc,name(14))},action,60)
  }
  if(k===1){
   one(1,'За поверженного врага получить временные ОЗ',()=>on('kill',()=>temp(l+m[5])))
   if(l>=6)on('failedSave',a=>{if(!state.luck){a.total+=roll(10);state.luck=true;log(name(6))}})
   if(l>=10)for(const kind of ['рубящий','колющий','холод','огонь'])button(10,'Получить сопротивление до конца поединка',free,()=>{state.kind=kind},()=>!state.kind||'Вид урона выбран',null,0,kind,name(10)+' · '+kind)
   on('incoming',a=>{if(state.kind===a.kind)a.resist=true})
   button(14,'При попадании изгнать до конца следующего хода, 10к10 психического урона',free,()=>{state.hell=true},()=>!state.hell||'Подготовлено',limit(14))
   on('after',a=>{if(state.hell&&a.hit.hit&&s.enemyHP){inflict('Изгнание',2);state.hell=false;state.return=s.round+1;state.exiled=s.unit}})
   on('end',()=>{
    if(state.return!==s.round)return
    const bringBack=()=>{delete c.ailments['Изгнание'];hurt(dice(10,10),name(14),'психический')}
    if(state.exiled===s.unit)bringBack()
    else c.secondary(bringBack)
   })
  }
  if(k===2){
   one(1,'Телепатия в 30 фт')
   response(6,'Помеха врагу, при промахе следующая атака с преимуществом','target',a=>!a.ally,a=>{a.w.disadvantage=true;a.entropy=true},limit(6)[0])
   on('evaded',a=>{if(a.entropy)state.entropy=s.unit})
   on('swing',w=>{if(state.entropy===s.unit){state.entropy=false;w.advantage=true}})
   resist(10,'психический')
   if(l>=10)on('damaged',a=>{if(a.kind==='психический')hurt(a.n,name(10),a.kind)})
   button(14,'Очаровать недееспособного гуманоида',action,()=>inflict('Очарование',100),()=>enemy.humanoid&&c.helpless()||'Нужен недееспособный гуманоид',null,5)
  }
  if(k===3){
   if(enemy.undead){
    on('target',a=>{if(!a.ally&&!state.awake){if(enemySave(4))state.awake=true;else a.cancel=true}})
    on('swing',()=>{state.awake=true})
   }
   button(6,'Стабилизировать павшего союзника и восстановить себе 1к8 + ТЕЛ',action,()=>{heal(roll(8)+m[2]);s.ally.stable=true},()=>s.ally&&!s.ally.hp&&!s.ally.stable||'Нужен павший союзник',limit(6))
   one(10,'Нет потребности в дыхании')
   once(14,'Восстановить 1к8 + уровень',()=>heal(roll(8)+l),bonus,0,()=>s.hp<s.max||'ОЗ полны')
  }
  if(k===4){
   pool('light','Свет',l+1)
   for(let i=1;i<=int(m[5]);i++)button(1,'Восстановить '+i+'к6 ОЗ',bonus,()=>heal(dice(i,6)),()=>s.hp<s.max||'ОЗ полны',['light',i],0,''+i)
   button(1,'Восстановить 1к6 ОЗ союзнику',bonus,()=>heal(roll(6),name(1),s.ally),()=>allyAlive()&&s.ally.hp<s.ally.max||'Нет раненого союзника',['light'],0,'aid',name(1)+' · союзник')
   if(!c.book)button(1,'Заговор · '+tier+'к8 излучением, ЛОВ',action,()=>burst('Священное пламя',1,tier,8,l>=6?m[5]:0,false,'излучение'),()=>true,null,60,'cantrip','Священное пламя')
   resist(6,'излучение')
   if(l>=10){temp(l+m[5]);if(allyAlive())s.ally.temp=Math.floor(l/2)+m[5]}
   one(14,'Восстановить половину ОЗ при падении, излучение и ослепление в 30 фт',()=>on('fatal',()=>{
    if(s.hp||state.searing)return
    state.searing=true;s.hp=Math.floor(s.max/2)
    if(feet()<=30){hurt(dice(2,8)+m[5],name(14),'излучение');inflict('Ослепление',2)}
   }))
  }
  if(k===5){
   pool('curse','Проклятие',1)
   menu(add=>add('curse',name(1),'Крит на 19, +'+p+' к урону против цели',bonus,!has('Проклятие')||'Уже действует',()=>effect('Проклятие',10),['curse'],30))
   on('equip',w=>{if(has('Проклятие')){w.critAt=19;w.damage+=p}})
   on('kill',()=>{
    if(has('Проклятие')){
     if(l>=14&&c.secondary(()=>feet()<=30))state.transfer=true
     else heal(l+m[5],name(1))
    }
    if(l>=6&&enemy.humanoid&&c.otherAlive()&&!state.specter){
     state.specter=true
     companion('Спектр',22,6,4+int(m[5]),0,12,true)
     s.ally.temp=Math.floor(l/2)
    }
   })
   on('expire',a=>{if(a.key==='Проклятие')state.transfer=false})
   on('allyAttack',w=>{if(w.name==='Спектр')w.dice=3})
   response(10,'При попадании проклятой цели на 4–6 отменить удар','defend',a=>!a.ally&&has('Проклятие'),a=>{if(roll(6)>=4)a.cancel=true})
   one(14,'При гибели проклятого врага можно перенести проклятие вместо лечения.')
   if(l>=14)menu(add=>{
    if(state.transfer&&s.enemyHP)add('transfer','Перенос проклятия','Продолжить действие проклятия на второй цели вместо лечения.',free,true,()=>{
     state.transfer=false;c.mark('Проклятие')
    },null,30)
    if(state.transfer)add('collectCurse','Забрать жизненную силу','Отказаться от переноса и восстановить ОЗ.',free,true,()=>{
     state.transfer=false;expire('Проклятие');heal(l+m[5],name(1))
    })
   })
  }
  if(k===6){
   pool('tentacles','Щупальца',p)
   const tentacle=()=>{const a=spellAttack(name(1),l>=10?2:1,8,0,false,'холод');if(a?.hit)inflict('Замедление')}
   button(1,'Призвать щупальце, удар и замедление на 10 фт',bonus,()=>{effect(name(1),10);tentacle()},()=>!has(name(1))||'Уже призвано',['tentacles'],60)
   button(1,'Удар щупальцем и замедление',bonus,tentacle,()=>has(name(1))||'Сначала призовите щупальце',null,60,'hit','Удар щупальцем')
   resist(6,'холод')
   response(6,'Снизить урон на '+(l>=10?2:1)+'к8','reduce',()=>has(name(1))&&melee(),a=>{a.hit.damage=Math.max(0,a.hit.damage-dice(l>=10?2:1,8))})
   once(10,'Чёрные щупальца · ЛОВ, 3к6 и опутывание, 10 временных ОЗ',()=>{
    focus(name(10));temp(10);if(!enemySave(1)){hurt(dice(3,6),name(10));inflict('Опутан',10,0,dc,name(10))}
   },action,90)
   one(14,'Для погружения нужен водоём')
  }
  if(k===7){
   hitOnce(1,'Добавить мастерство к урону раз за ход',a=>a.add(0,1,p))
   resist(6,'дробящий')
   button(6,'Скорость полёта 30 фт',bonus,()=>{s.left+=Math.max(0,30-s.speed);s.speed=30;effect('Полёт',100)},()=>!has('Полёт')||'Уже летите',limit(6,p))
   one(10,'Ускоряет отдых внутри сосуда')
   once(14,'Желание · заклинание Исцеление шестого круга, 70 ОЗ',()=>heal(70),action,0,()=>s.hp<s.max||'ОЗ полны')
  }
  if(k===8){
   button(1,'1к10 + уровень временных ОЗ, страх при попадании',bonus,()=>{temp(roll(10)+l);effect(name(1),10)},()=>!has(name(1))||'Уже действует',limit(1,p))
   on('hit',a=>{
    if(has(name(1))&&!turn.fright){turn.fright=true;saveEffect(4,'Страх',2)}
    if(l>=6&&!turn.grave){turn.grave=true;a.w.kind='некротический';if(has(name(1)))a.add(1,a.w.die)}
   })
   resist(10,'некротический')
   response(10,'Остаться с 1 ОЗ и ударить в 30 фт','fatal',()=>!s.hp,()=>{s.hp=1;if(feet()<=30)hurt(dice(2,10)+l,name(10),'некротический')},limit(10)[0])
   once(14,'Сопротивление физическому урону, исцеление в устрашающем облике',()=>focus(name(14),600))
   on('incoming',a=>{if(a.physical&&has(name(14)))a.resist=true})
   on('hurt',a=>{if(!turn.drain&&a.kind==='некротический'&&has(name(1))&&has(name(14))){turn.drain=true;heal(Math.floor(a.dealt/2),name(14))}})
  }
 }
 if(j===12&&l>=3){
  if(k===0){
   pool('brew','Эликсиры',l>=15?3:l>=6?2:1)
   for(const [i,title] of ['Лечение','Стойкость','Смелость','Быстрота'].entries()){
    button(3,['2к4 + ИНТ ОЗ','+1 КД','+1к4 к атаке и спасброскам','+10 фт к скорости'][i],action,()=>{
     if(!i)heal(dice(2,4)+m[3]);else effect(title,10)
     if(i===1)s.ac++
     if(i===3){s.speed+=10;s.left+=10}
     if(l>=9)temp(dice(2,6)+m[3])
    },()=>i===0?s.hp<s.max||'ОЗ полны':!has(title)||'Уже действует',['brew'],0,''+i,'Эликсир · '+title)
   }
   on('expire',a=>{if(a.key==='Стойкость')s.ac--;if(a.key==='Быстрота')s.speed-=10})
   on('swing',a=>{if(has('Смелость'))a.bonus+=roll(4)})
   on('save',a=>{if(has('Смелость'))a.bonus+=roll(4)})
   one(5,'ИНТ к лечению и огненному снаряду')
   resist(15,'кислота');resist(15,'яд')
   once(15,'Заклинание Исцеление · 70 ОЗ',()=>heal(70),action,0,()=>s.hp<s.max||'ОЗ полны')
  }
  if(k===1){
   const count=()=>state.cannons?.length||0
   state.cannons=[]
   pool('cannon','Бесплатная пушка',1)
   for(const [i,title] of ['Баллиста','Огнемёт','Защитник'].entries())button(3,'Создать орудие. После первого требуется ячейка.',action,()=>{
    if(!spend('cannon'))takeSlot()
    state.cannons.push(i)
   },()=>count()>=(l>=15?2:1)?'Достигнут предел пушек':!!(pools.cannon||rank())||'Нет ячейки',null,0,''+i,title)
   button(3,'Активировать все созданные пушки',bonus,()=>{
    for(const i of state.cannons){
     if(s.result)break
     if(i===0&&spellAttack('Баллиста',l>=9?3:2,8)?.hit)moveEnemy(1)
     if(i===1){if(feet()<=15)burst('Огнемёт',1,l>=9?3:2,8,0,true,'огонь',dc,{length:15});else log('Огнемёт вне досягаемости')}
     if(i===2){temp(roll(8)+m[3]);if(allyAlive())s.ally.temp=Math.max(s.temp,s.ally.temp)}
    }
   },()=>!count()?'Сначала создайте пушку':state.cannons.every(i=>i===1)&&feet()>15?'Подойдите на 15 фт':true,null,0,'shoot','Залп орудий')
   if(l>=5)on('hit',a=>{if(a.w.name==='Огненный снаряд')a.add(1,8)})
   button(9,'Уничтожить одну пушку · 3к8 силового урона, ЛОВ',action,()=>{state.cannons.pop();burst(name(9),1,3,8,0,true,'силовой')},()=>!!count()||'Нет пушки',null,20)
   one(15,'Две пушки и укрытие на половину',()=>{
    on('target',a=>{if(count())a.ac+=2});on('save',a=>{if(count()&&a.i===1)a.bonus+=2})
   })
  }
  if(k===2){
   companion('Стальной защитник',2+int(m[3])+5*l,8,p+m[3],p,15+(l>=15?2:0))
   on('equip',w=>{if(!w.ranged){w.bonus=p+m[3];w.damage=m[3];w.die=8;w.name='Магический клинок'}})
   on('target',a=>{if(!a.ally&&melee()&&allyAlive()&&!turn.defender){
    turn.defender=true;a.w.disadvantage=true
    if(l>=15)hurt(roll(4)+m[3],name(15),'силовой')
   }})
   pool('fixDefender','Ремонт защитника',3)
   button(3,'Защитник восстанавливает 2к8 + мастерство вместо атаки.',bonus,()=>{
    turn.pet=true;heal(dice(2,8)+p,'Ремонт',s.ally)
   },()=>allyAlive()&&s.ally.hp<s.ally.max||'Нет повреждённого защитника',['fixDefender'],0,'repair','Ремонт защитника')
   if(l>=9){
    pool('jolt','Магический толчок',int(m[3]))
    const surge=()=>{if(!turn.jolt&&spend('jolt')){turn.jolt=true;const n=dice(l>=15?4:2,6);if(state.repair)heal(n,name(9));else hurt(n,name(9),'силовой')}}
    on('hit',a=>{if(a.w.weapon)surge()});on('allyHit',a=>{if(a.hit.hit)surge()})
    button(9,'Переключить эффект при попадании между уроном и лечением героя',free,()=>{state.repair=!state.repair;log(state.repair?'Выбрано исцеление':'Выбран урон')})
   }
  }
  if(k===3){
   on('equip',w=>{
    if(!w.ranged)Object.assign(w,{name:'Громовая перчатка',die:8,damage:m[3],bonus:p+m[3],kind:'звук'})
    if(w.ranged&&state.scout)Object.assign(w,{name:'Молниемёт',die:6,dice:1,spell:false,weapon:true,damage:m[3],bonus:p+m[3],kind:'электричество'})
   })
   on('hit',a=>{
    if(!a.w.ranged&&!state.scout)inflict('Вызов')
    if(a.w.name==='Молниемёт'){
     if(!turn.spark){turn.spark=true;a.add(1,6)}
     if(l>=15)inflict('Сияние')
    }
   })
   on('swing',w=>{if(afflicted('Сияние')){w.advantage=true;w.extra.push(6);delete c.ailments['Сияние']}})
   button(3,'До движения и атаки выбрать дальнобойную модель · +5 фт',free,()=>{s.speed+=5;s.left+=5;state.scout=true},()=>s.round===1&&!turn.moved&&!s.used&&!s.bonus&&!state.scout||'Только в начале поединка',null,0,'model','Модель · Лазутчик')
   button(3,'Временные ОЗ равны уровню',bonus,()=>temp(l),()=>!state.scout||'Нужна модель Страж',limit(3,p),0,'guard','Защитное поле')
   one(9,'Дополнительные инфузии доспеха',()=>{s.ac+=l>=10?2:1})
   response(15,'Притянуть на 25 фт и атаковать · СИЛ','enemyStart',()=>!state.scout&&feet()<=30&&!melee(),()=>{if(!enemySave(0)){moveEnemy(5,false);if(melee())strike(equipment('melee'))}},limit(15,int(m[3]))[0])
  }
 }
}
