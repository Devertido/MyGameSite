'use strict'
function ClassCombat(c){
 const {s,enemy,sheet,l,j,k,p,m,power,dc,tier,is,log,roll,dice,d20,int,feet,melee,on,state,turn,pools,pool,spend,
 rank,takeSlot,respond,menu,passive,effect,has,expire,focus,inflict,afflicted,enemySave,hurt,burst,heal,temp,
 allyAlive,equipment,strike,spellAttack}=c
 const bonus='bonus',free='free',action='action',missing='Нужен раненый герой',close='Нужна атака оружием'
 const ally=()=>allyAlive()||'Нужен союзник'
 const injured=()=>s.hp<s.max||missing
 const attackDC=8+p+Math.max(m[0],m[1])
 const chosen=(...ids)=>ids.some(c.book?.allows||(()=>false))
 const spells=(id,label,n,desc,run,condition=()=>true,range=0,cost=action,concentration=false)=>{
  if(c.book){
   if(!c.book.allows(id))return
   ;(c.registered??=new Set()).add(SpellCombat.native[id]||id)
   if(j===11&&n>5){
    const key='mystic'+n
    pool(key,'Арканум '+n,1)
    menu(add=>add(id,label+' · Арканум '+n,desc(n)+(concentration?' · Концентрация':''),cost,
     turn.bonusSpell?'Было бонусное заклинание':condition(),()=>{
      turn.rank=n;turn.leveled=true
      if(concentration)focus(label)
      run(n);turn.hidden=false;c.fire('cast',{rank:n,label})
     },[key],range,n))
    return
   }
  }
  menu(add=>{
   const slots=sheet.magic.pact?Array.from({length:sheet.magic.circle},(_,i)=>i+1===sheet.magic.circle?s.slots[0]:0):s.slots
   const available=slots.map((count,i)=>i+1).filter(r=>r>=n&&slots[r-1])
   for(const r of available.length?available:[n]){
    const key=available[0]===r?id:id+'-'+r
    const quick=turn.meta==='quicken'&&cost===action
    const far=turn.meta==='distant'&&range>0
    const twin=turn.meta==='twin'&&(['wounds','guiding','blight','disintegrate','kill'].includes(id)||id==='hold'&&r===2)
    const order=turn.order&&['bless','hold','heroism'].includes(id)
    const price=twin?r:quick?2:far?1:0
    const castCost=quick||order?bonus:cost,distance=far?range===5?30:2*range:range
    const can=!slots[r-1]?'Нет ячеек':s.form&&l<18?'Сначала верните обычный облик':
     turn.bonusSpell||castCost===bonus&&turn.leveled?'Уже наложено заклинание уровня 1+':
     has('Отражение')?'Можно использовать только заговоры':
     twin&&!c.secondary(()=>feet()<=distance)?'Нужна вторая цель в пределах дальности':condition()
    const repeat=twin||is(3,7,17)&&id==='wounds'
    const descMeta=quick?' · Ускоренное':twin?' · Удвоенное':far?' · Далёкое':order?' · Воплощение Закона':''
    add(key,label+' · '+r+' круг',desc(r)+descMeta+(concentration?' · Концентрация':''),castCost,can,()=>{
     s.slots[sheet.magic.pact?0:r-1]--;turn.rank=r;turn.leveled=true
     if(castCost===bonus)turn.bonusSpell=true
     if(price)delete turn.meta
     if(order)turn.order=false
     if(concentration)focus(label)
     turn.casting=id;turn.twin=twin;turn.spellRange=distance
     turn.necromancy=['wounds','blight','falseLife'].includes(id)
     run(r)
     if(repeat&&id!=='hold')c.secondary(()=>{if(feet()<=distance)run(r)},twin?Infinity:5)
     turn.casting=null;turn.twin=false
     turn.hidden=false;c.fire('cast',{rank:r,label})
    },price?['sorcery',price]:order?['law']:null,distance,r)
   }
  })
 }
 c.spells=spells
 // Common manoeuvres are independent of class pools and spell slots.
 menu(add=>{
  add('meleeFeint','Финт','Раз за бой. Преимущество на следующую атаку оружием вблизи до конца хода.',bonus,
   !state.feinted||'Финт уже использован',()=>{
    state.feinted=turn.feint=true
    log('Финт · следующая атака вблизи с преимуществом')
   },null,5)
  add('brace','Защитная стойка','Раз за бой. +2 КД до начала вашего следующего хода.',bonus,
   !state.braced||'Стойка уже использована',()=>{
    state.braced=true;effect('Защитная стойка')
    log('Защитная стойка · +2 КД')
   })
  add('study','Изучить цель','Узнать слабый спасбросок и особенности противника до конца боя.',bonus,
   !state.study||'Противник уже изучен',()=>{
    const weak=enemy.saves.indexOf(Math.min(...enemy.saves))
    const extra=enemy.undead?' · Дробящий урон ×2, иммунитет к яду':enemy.elemental?' · Иммунитет к огню и яду':enemy.beast?' · Укус сбивает с ног':enemy.caster?' · Отступает для заклинания':s.archer?' · Вблизи использует кинжал':' · Сражается вблизи'
    state.study='Слабый спасбросок · '+['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'][weak]+' '+Realm.signed(enemy.saves[weak]+Math.floor((l-1)/5))+extra
    log(state.study)
   },null,60)
 })
 on('target',a=>{if(!a.ally&&has('Защитная стойка'))a.ac+=2})
 on('equip',w=>{if(turn.feint&&!w.ranged&&w.weapon)w.advantage=true})
 on('swing',w=>{if(turn.feint&&!w.ranged&&w.weapon){turn.feint=false;w.advantage=true}})
 // A shove replaces one weapon attack. Ties leave the defender in place.
 const skill=i=>sheet.checks?.find(a=>a.i===i)?.bonus
 menu(add=>{
  for(const prone of [true,false]){
   add(prone?'topple':'shove',prone?'Сбить с ног · толчок':'Оттолкнуть на 5 фт','Состязание Атлетики с СИЛ или ЛОВ противника','attack',
    !prone||!afflicted('Сбит с ног')||'Цель уже лежит',()=>{
     const adv=has('Ярость')||turn.acrobat||has('Несравненный атлет')||is(0,9,3)&&has(Talents.at(j,k,3))
     const check=(skill(0)??m[0]+(has('Атлетика')?p:j===5&&l>=2?Math.floor(p/2):0))+(has('Руна льда')?2:0)
     const natural=d20(adv,state.exhaustion>=1||state.afraid)
     let attack=Math.max(natural,j===9&&l>=11&&skill(0)!=null?10:1)+check
     if(state.guidance&&has(state.guidance)){attack+=roll(4);expire(state.guidance)}
     if(j===4&&l>=18)attack=Math.max(attack,sheet.values[0])
     const defense=roll(20)+Math.max(enemy.saves[0],enemy.saves[1])
     turn.acrobat=false
     if(attack<=defense&&is(5,0,14)&&spend('bard')){attack+=roll(l>=15?12:10);log('Несравненное мастерство')}
     log('Атлетика · '+attack+' против '+defense)
     if(c.helpless()||attack>defense){if(prone)inflict('Сбит с ног');else moveEnemy(1)}
     else log('Противник устоял')
    },null,5)
  }
 })
 const moveEnemy=c.moveEnemy
 // Prepared combat spells. Every cast uses the selected slot and the same focus rules.
 const slot=(...jobs)=>jobs.includes(j)&&sheet.magic.circle
 // Rank zero is a cantrip. It uses an action, never a slot.
 const cantrip=(id,name,desc,range,cast)=>c.book&&!c.book.allows(id)?null:menu(add=>add(id,name,desc,action,
  !s.form||l>=18||'Сначала верните обычный облик',()=>{
   turn.cantrip=true;cast();turn.hidden=false
  },null,range,0))
 const arcane=slot(2,10,12)||is(7,11,3)||is(0,2,3)||is(9,2,3)
 if(c.book?chosen('iceRay','shock'):arcane){
  cantrip('iceRay','Ледяной луч',tier+'к8 холодом, при попадании −10 фт скорости на ход.',60,()=>{
   if(spellAttack('Ледяной луч',tier,8,0,true,'холод')?.hit)inflict('Замедление')
  })
  cantrip('shock','Электрошок',tier+'к8 электричеством, при попадании цель теряет реакцию на ход.',5,()=>{
   if(spellAttack('Электрошок',tier,8,0,false,'электричество')?.hit)inflict('Без реакции')
  })
 }
 if(c.book?chosen('bell'):slot(2,3,11)){
  cantrip('bell','Погребальный звон',(is(3,7)?'Жнец · две соседние цели. ':'')+'МДР · '+tier+'к8 некротического урона, по раненой цели к12.',60,()=>{
   const toll=()=>{if(feet()<=60)burst('Погребальный звон',4,tier,s.enemyHP<s.enemyMax?12:8,0,false,'некротический')}
   toll()
   if(is(3,7))c.secondary(toll,5)
  })
 }
 if(c.book?chosen('vine'):slot(6,12)){
  cantrip('vine','Терновый кнут',tier+'к6 колющего урона и притягивание на 10 фт.',30,()=>{
   if(spellAttack('Терновый кнут',tier,6,0,false,'колющий')?.hit&&!s.result)moveEnemy(2,false)
  })
 }
 if(c.book?chosen('handsFire','rays'):slot(2,10)||is(0,2,3)||is(11,1)){
  spells('handsFire','Пылающие руки',1,r=>(r+2)+'к6 огнём · ЛОВ вдвое',r=>burst('Пылающие руки',1,r+2,6,0,true,'огонь',dc,{length:15}),()=>true,15)
  if(sheet.magic.circle>=2)spells('rays','Палящий луч',2,r=>'Лучи · '+(r+1)+' × 2к6 огнём, отдельный бросок атаки на каждый',r=>{
   for(let i=0;i<=r&&!s.result;i++)spellAttack('Палящий луч '+(i+1),2,6,0,true,'огонь')
  },()=>true,120)
 }
 if(c.book?chosen('wounds'):slot(3)||is(10,3)){
  spells('wounds','Нанесение ран',1,r=>(r+2)+'к10 некротического урона вблизи',r=>spellAttack('Нанесение ран',r+2,10,0,false,'некротический'),()=>true,5)
 }
 if(c.book?chosen('falseLife'):slot(2,10,12)){
  spells('falseLife','Псевдожизнь',1,r=>'1к4 + '+(5*r-1)+' временных ОЗ. Сохраняется больший запас.',r=>temp(roll(4)+5*r-1))
 }
 if(c.book?chosen('heroism'):slot(5,8)||is(3,11)){
  spells('heroism','Героизм',1,()=>'+'+int(power)+' временных ОЗ в начале каждого хода и защита от страха',()=>{
   state.afraid=false
  },()=>!has('Героизм')||'Героизм уже действует',0,action,true)
  on('start',()=>{if(has('Героизм'))temp(int(power))})
 }
 if(c.book?chosen('zephyr'):slot(1)){
  spells('zephyr','Удар зефира',1,()=> 'Без ответных ударов. Следующая атака оружием с преимуществом, при попадании +1к8 силовым. После атаки +30 фт движения на ход.',()=>{
   state.zephyr=true
  },()=>!has('Удар зефира')||'Уже действует',0,bonus,true)
  on('swing',w=>{if(has('Удар зефира')&&state.zephyr&&w.weapon){
   state.zephyr=false;w.advantage=w.zephyr=true;s.left+=30
  }})
  on('after',a=>{if(a.w.zephyr&&a.hit.hit)hurt(dice(a.hit.crit?2:1,8),'Удар зефира','силовой')})
 }
 if(c.book?chosen('shatter'):slot(2,5,10,11)&&sheet.magic.circle>=2){
  spells('shatter','Дребезги',2,r=>(r+1)+'к8 звуком · ТЕЛ вдвое · радиус 10 фт',r=>burst('Дребезги',2,r+1,8,0,true,'звук',dc,{radius:10}),()=>true,60)
 }
 if(c.book?chosen('lightning'):(slot(2,10)||is(0,2,3))&&sheet.magic.circle>=3){
  spells('lightning','Молния',3,r=>(r+5)+'к6 электричеством · ЛОВ вдвое',r=>burst('Молния',1,r+5,6,0,true,'электричество',dc,{line:true,length:100}),()=>true,100)
 }
 if(c.book?chosen('blight'):slot(2,6,10,11)&&sheet.magic.circle>=4){
  spells('blight','Усыхание',4,r=>(r+4)+'к8 некротического урона · ТЕЛ вдвое',r=>burst('Усыхание',2,r+4,8,0,true,'некротический'),()=>!enemy.undead||'Не действует на нежить',30)
 }
 if(c.book?chosen('cone'):slot(2,10)&&sheet.magic.circle>=5){
  spells('cone','Конус холода',5,r=>(r+3)+'к8 холодом · ТЕЛ вдвое',r=>burst('Конус холода',2,r+3,8,0,true,'холод',dc,{length:60}),()=>true,60)
 }
 const living=()=>enemy.humanoid||'Нужен живой гуманоид'
 if(c.book?chosen('bless','faith'):slot(3,8)||is(10,3)){
  spells('bless','Благословение',1,()=>'+1к4 к атакам и спасброскам, также у союзника',()=>{},()=>!has('Благословение')||'Уже действует',0,action,true)
  for(const event of ['swing','save','allyAttack'])on(event,a=>{if(has('Благословение'))a.bonus+=roll(4)})
  spells('faith','Щит веры',1,()=>'+2 КД',()=>{},()=>!has('Щит веры')||'Уже действует',0,bonus,true)
  on('target',a=>{if(has('Щит веры')&&!a.ally)a.ac+=2})
 }
 if(c.book?chosen('guiding'):slot(3)||is(11,4)||is(10,3)){
  spells('guiding','Направленный снаряд',1,r=>(r+3)+'к6 излучением, следующая атака с преимуществом',r=>{
   if(spellAttack('Направленный снаряд',r+3,6,0,true,'излучение')?.hit)inflict('Подсвечен',2)
  },()=>true,120)
  for(const e of ['swing','allyAttack'])on(e,w=>{if(afflicted('Подсвечен')){w.advantage=true;delete c.ailments['Подсвечен']}})
 }
 if(c.book?chosen('word'):slot(3,5,6)||is(10,3)){
  spells('word','Лечащее слово',1,r=>r+'к4 '+Realm.signed(power)+' ОЗ',r=>{
   heal((is(3,0,17)?4*r:dice(r,4))+power+(is(3,0)?2+r:0),'Лечащее слово')
   c.fire('healing',{r,target:s})
  },injured,0,bonus)
 }
 if(c.book?chosen('hold'):(slot(2,3,5,6,10,11)||is(9,2,3))&&sheet.magic.circle>=2){
  spells('hold','Удержание личности',2,r=>'МДР · паралич, спасбросок в конце хода'+(r>=3||is(2,3,10)?' · до двух целей':''),r=>{
   let held=false
   const attempt=()=>{
    if(feet()>turn.spellRange||enemySave(4))return
    held=true;inflict('Паралич',10,4,dc,'Удержание личности')
   }
   attempt()
   if(r>=3||is(2,3,10)||turn.twin)c.secondary(attempt,turn.twin||is(2,3,10)?Infinity:30)
   if(!held)expire('Удержание личности')
  },living,60,action,true)
 }
 if(c.book?chosen('mist'):slot(2,10)&&sheet.magic.circle>=2||is(8,2,5)||is(1,3,5)){
  spells('mist','Туманный шаг',2,()=> 'Телепорт до 30 фт, выберите клетку',()=>c.teleport(30),()=>!turn.teleport||'Сначала закончите перемещение',0,bonus)
 }
 if(c.book?chosen('haste'):slot(2,10,12)&&sheet.magic.circle>=3){
  spells('haste','Ускорение',3,()=> 'Скорость ×2, КД +2, преимущество ЛОВ и одна атака оружием в каждый ход',()=>{
   s.left+=s.speed
  },()=>!has('Ускорение')||'Уже действует',0,action,true)
  on('start',()=>{if(has('Ускорение'))s.left+=s.speed})
  on('save',a=>{if(has('Ускорение')&&a.i===1)a.adv=true})
  on('target',a=>{if(has('Ускорение')&&!a.ally)a.ac+=2})
  on('expire',a=>{if(a.key==='Ускорение'){state.lethargy=true;log('После ускорения вы пропускаете следующий ход')}})
  on('start',()=>{if(state.lethargy){state.lethargy=false;turn.still=true;s.bonus=s.used=true;s.left=0}})
  menu(add=>{
   if(has('Ускорение'))for(const mode of ['melee','ranged']){
    const w=equipment(mode)
    if(!w.spell)add('haste'+mode,'Ускорение · '+w.name,'Добавочная атака оружием',free,turn.haste?'Уже использовано':c.readyWeapon(mode),()=>{turn.haste=true;strike(w)},null,w.reach)
   }
  })
 }
 if(c.book?chosen('invisible'):slot(2,10)&&sheet.magic.circle>=4||is(9,2,19)){
  spells('invisible','Высшая невидимость',4,()=> 'Преимущество на атаки, помеха врагу',()=>{},()=>!has('Невидимость')||'Уже действует',0,action,true)
 }
 if(c.book?chosen('disintegrate'):slot(2,10)&&sheet.magic.circle>=6){
  spells('disintegrate','Распад',6,r=>(3*r-8)+'к6 + 40 силовым · ЛОВ, при успехе нет урона',r=>burst('Распад',1,3*r-8,6,40,false,'силовой'),()=>true,60)
 }
 if(c.book?chosen('kill'):slot(2,10,5)&&sheet.magic.circle>=9){
  spells('kill','Слово силы · смерть',9,()=> 'Мгновенная смерть цели с 100 ОЗ или менее',()=>hurt(s.enemyHP<=100?s.enemyHP:0,'Слово силы'),()=>true,60)
 }
 if(c.book?chosen('entangle'):slot(1,6)){
  spells('entangle','Опутывание',1,()=> 'СИЛ · опутать врагов в зоне до 20 фт, пока они не вырвутся',()=>{
   let caught=false
   const restrain=()=>{
    if(enemySave(0))return
    caught=true;inflict('Опутан',10,0,dc,'Опутывание')
   }
   restrain();c.secondary(restrain,15)
   if(!caught)expire('Опутывание')
  },()=>true,90,action,true)
 }
 if(c.book?chosen('heal'):slot(3,6)&&sheet.magic.circle>=6){
  spells('heal','Исцеление',6,r=>70+10*(r-6)+' ОЗ',r=>heal(70+10*(r-6)),injured)
 }
 if(c.book?chosen('spirit'):slot(3)&&sheet.magic.circle>=2){
  const weapon=()=>spellAttack('Духовное оружие',state.spiritDice,8,power,false,'силовой')
  spells('spirit','Духовное оружие',2,r=>Math.floor(r/2)+'к8 '+Realm.signed(power)+' силовым, атака бонусным действием',r=>{
   state.spiritDice=Math.floor(r/2);effect('Духовное оружие',10);weapon()
  },()=>!has('Духовное оружие')||'Оружие уже призвано',60,bonus)
  menu(add=>{if(has('Духовное оружие'))add('spiritHit','Духовное оружие','Повторная атака без расхода ячейки',bonus,true,weapon,null,60)})
 }
 if(c.book?chosen('guardians'):slot(3)&&sheet.magic.circle>=3){
  spells('guardians','Духовные стражи',3,r=>r+'к8 излучением в 15 фт · МДР вдвое',r=>{state.guardians=r},()=>!has('Духовные стражи')||'Уже действует',0,action,true)
  const guardians=()=>{if(has('Духовные стражи')&&feet()<=15&&s.enemyHP)burst('Духовные стражи',4,state.guardians,8,0,true,'излучение')}
  on('enemyStart',guardians);on('approach',guardians)
 }
 if(j===13){
  const die=2+2*tier,ghost=is(13,0,3)
  const uses=l>=17?4:l>=13?3:l>=6?2:1
  pool('blood','Проклятия',uses+Number(ghost))
  passive('Охотничье чутьё','Преимущество на инициативу против нежити.')
  on('initiative',a=>{if(enemy.undead)a.adv=true})
  const price=()=>{
   const loss=l===20?Math.min(roll(die),roll(die)):roll(die)
   s.hp-=loss;log('Плата кровью · −'+loss+' ОЗ')
  }
  const safe=()=>s.hp>die||'Нужно больше '+die+' ОЗ для безопасного обряда'
  if(l>=2&&!ghost)menu(add=>{
   const kinds=['огонь','холод','электричество',...(l>=14?['некротический','психический','звук']:[])]
   for(const [i,kind] of kinds.entries())add('chooseRite'+i,'Обряд · '+kind,'Тип урона Багрового обряда. Выбирается до активации.',free,
    state.rite?'Обряд уже действует':(state.riteKind||'огонь')!==kind||'Выбрано',()=>state.riteKind=kind)
  })
  menu(add=>{
   const immune=(enemy.undead||enemy.elemental)&&!ghost
   add('bloodBind','Проклятие оков','СИЛ · лишить движения и реакций на раунд.'+(immune?' Усиление стоит 1к'+die+' ОЗ.':''),bonus,!immune||safe(),()=>{
    if(immune)price()
    if(!enemySave(0)){inflict('Обездвижен');inflict('Без реакции')}
   },['blood'],30)
   if(l>=2)add('rite','Багровый обряд','Потеряйте 1к'+die+' ОЗ. До конца боя каждое попадание оружием наносит ещё 1к'+die+' урона.',bonus,
    state.rite?'Обряд уже действует':safe(),()=>{price();state.rite=true;effect(ghost?'Обряд рассвета':'Багровый обряд',100)})
   if(l>=6)add('brand','Клеймо возмездия','При получении урона враг теряет '+int(power)*(l>=13?2:1)+' ОЗ. Нужен удар с обрядом.',free,
    state.brand?'Клеймо нанесено':state.ritualHit===s.unit||'Сначала попадите оружием с обрядом',()=>{state.brand=true;inflict('Клеймо',100)},null,60)
  })
  on('hit',a=>{
   if(!state.rite||!a.w.weapon)return
   state.ritualHit=s.unit
   a.add(1,die,0,ghost?'излучение':state.riteKind||'огонь')
  })
  on('damaged',()=>{if(afflicted('Клеймо'))hurt(int(power)*(l>=13?2:1),'Клеймо','психический')})
  if(l>=10)passive('Закалённое тело','Бонус к физическим спасброскам и скорости учтён в листе.')
  if(l>=14)on('save',a=>{if(/Страх|ужаса|Очарование/.test(a.name))a.adv=true})
  if(l===20)passive('Мастер крови','При плате кровью берётся меньшая из двух костей.')
 }
 if(j===14){
  const die=4+2*tier
  pool('psi','Псионика · к'+die,2*p)
  menu(add=>add('focusPsi','Фокус мысли','Следующее попадание в этот ход наносит дополнительно 1к'+die+' + ИНТ урона.',bonus,
   !turn.psi||'Уже подготовлено',()=>{turn.psi=true},['psi']))
  on('hit',a=>{if(turn.psi){turn.psi=false;a.add(1,die,int(power),'психический')}})
  if(l>=2)respond('mindGuard','Ментальная защита','Снизить урон за кость псионики.','reduce',a=>!a.ally&&a.hit.damage>0,
   a=>{a.hit.damage=Math.max(0,a.hit.damage-roll(die)-(l>=13?int(power):0))},'psi')
  if(l>=7)on('save',a=>{if(a.name==='Концентрация')a.adv=true})
  if(l>=20)on('start',()=>{if(!pools.psi)pools.psi++})
  spells('whisperPsi','Диссонирующий шёпот',1,r=>(r+2)+'к6 психического урона · МДР вдвое. При провале отступление реакцией.',r=>burst('Шёпот',4,r+2,6,0,true,'психический',dc,{flee:true}),()=>true,60)
  if(sheet.magic.circle>=2)spells('lancePsi','Ментальный шип',2,r=>(r+1)+'к8 психического урона · МДР вдвое',r=>burst('Шип',4,r+1,8,0,true,'психический'),()=>true,60,action,true)
  if(sheet.magic.circle>=4)spells('mindStorm','Психическое копьё',4,r=>(r+3)+'к6 · ИНТ, при провале цель пропускает ход',r=>{
   const passed=enemySave(3)
   hurt(Math.floor(dice(r+3,6)/(passed?2:1)),'Копьё','психический')
   if(!passed&&!s.result)inflict('Недееспособность')
  },()=>true,120)
 }
 if(j===1){
  passive('Избранный враг','Нежить. С 20 уровня МДР к атаке по ней или урону раз за ход.')
  if(l>=20&&enemy.undead){
   on('miss',a=>{
    if(!turn.slayer&&a.hit.d20>1&&a.hit.total+m[4]>=a.ac){
     turn.slayer=true;a.w.bonus+=m[4];a.hit=Yard.attack({...a.w,fixed:a.hit.d20},a.ac,roll)
    }
   })
   on('hit',a=>{if(!turn.slayer){turn.slayer=true;a.add(0,1,Math.max(0,m[4]))}})
  }
 }
 if((j===1&&l>=14)||(j===9&&l>=2)){
  menu(add=>add('hide',j===9?'Хитрое действие · засада':'Исчезновение','Скрытность против внимания цели. Доступно в сумраке с расстояния 15 фт.',bonus,
   state.dim&&feet()>=15||'Нужен сумрак и дистанция от 15 фт',()=>{
    const advantage=j===9&&k===0&&l>=9&&s.left>=s.speed/2
    const total=Math.max(j===9&&l>=11&&skill(8)!=null?10:1,d20(advantage,false))+(skill(8)??m[1])
    turn.hidden=total>10+enemy.saves[4]
    log('Скрытность '+total+' · '+(turn.hidden?'вас не видно':'вас заметили'))
   }))
 }
 if(is(0,2,3)||is(9,2,3)){
  menu(add=>add('bolt','Огненный снаряд','Заговор · '+tier+'к10 огнём',action,true,()=>{
   turn.cantrip=true;spellAttack('Огненный снаряд',tier,10,0,true,'огонь')
  },null,120,0))
 }
 if(c.book?chosen('fireball'):[2,10].includes(j)||is(3,2)||is(0,2,3)||is(11,1)||is(5,0,6)||is(12,1,3)){
  if(sheet.magic.circle>=3)spells('fireball','Огненный шар',3,r=>(5+r)+'к6 огнём · ЛОВ вдвое · радиус 20 фт',r=>{
   if(state.over&&r<=5){turn.maxDice=true;state.over=false}
   burst('Огненный шар',1,r+5,6,is(2,4,10)?m[3]:0,true,state.chill?'холод':'огонь',dc,{radius:20})
   state.chill=false
  },()=>true,150)
 }
 if(c.book?chosen('thunder'):[2,5,6,10].includes(j)||is(3,4)){
  spells('thunder','Волна грома',1,r=>(r+1)+'к8 звуком и отталкивание · ТЕЛ',r=>{
   if(turn.maxThunder)turn.maxDice=true
   burst('Волна грома',2,r+1,8,0,true,'звук',dc,{length:15,push:2})
   turn.maxThunder=false
  },()=>true,15)
 }
 on('save',t=>{
  if(j===4&&l>=2&&t.i===1)t.adv=true
  if(j===0&&k===0&&l>=7&&t.name==='Инициатива')t.bonus+=Math.floor(p/2)
 })
 on('initiative',a=>{
  if(j===5&&l>=2)a.bonus+=Math.floor(p/2)
  if(is(0,0,7))a.bonus+=Math.ceil(p/2)
  if(j===4&&l>=7)a.adv=true
 })
 if(j===0){
  pool('wind','Второе дыхание',1)
  if(l>=2)pool('surge','Всплеск',l>=17?2:1)
  if(l>=9){
   pool('indomitable','Несгибаемый',l>=17?3:l>=13?2:1)
   on('failedSave',t=>{if(spend('indomitable')){t.total=roll(20)+t.bonus;log('Несгибаемый · переброс '+t.total)}})
  }
  menu(add=>{
   add('wind','Второе дыхание','Восстановить 1к10 + '+l+' ОЗ',bonus,injured(),()=>{
    heal(roll(10)+l,'Второе дыхание');c.fire('wind')
   },['wind'])
   if(l>=2)add('surge','Всплеск действий','Ещё одно действие за ход',free,s.used&&!s.extra&&!turn.surge||'Сначала завершите основное действие',()=>{
    s.used=false;turn.surge=true;c.fire('surge')
   },['surge'])
  })
 }
 if(c.book?chosen('mark'):j===1&&l>=2){
  spells('mark','Метка охотника',1,()=>'+1к6 к попаданиям оружием',()=>effect('Метка охотника',600),()=>!has('Метка охотника')||'Метка уже наложена',90,bonus,true)
  on('hit',({w,add})=>{if(w.weapon&&has('Метка охотника'))add(1,6)})
 }
 if(j===2){
  if(!is(2,0,2))spells('armor','Доспехи мага',1,()=> 'Базовый КД 13 + ЛОВ',()=>{s.ac+=3;state.armor=true},()=>!state.armor||'Доспехи уже действуют')
  passive('Магическое восстановление','Ячейки возвращаются во время отдыха между поединками.')
  if(l>=18)passive('Мастерство заклинаний','Щит применяется без ячейки на первом круге.')
  if(l>=20){
   pool('signature','Фирменное заклинание',1)
   menu(add=>add('signature','Фирменное заклинание','Огненный шар без ячейки · 8к6, спасбросок ЛОВ',action,!turn.bonusSpell||'Уже было бонусное заклинание',()=>{
    turn.leveled=true;burst('Огненный шар',1,8,6,0,true,'огонь',dc,{radius:20})
   },['signature'],150))
  }
 }
 if(c.book?chosen('missiles'):[2,10].includes(j)||[0,9].includes(j)&&k===2&&l>=3||is(7,11,3)||is(3,8)||is(12,3,3)){
  spells('missiles','Волшебная стрела',1,r=>(r+2)+' снарядов · каждый 1к4 + 1',r=>{
   const n=roll(4)+1+(is(2,4,10)?m[3]:0)
   const name='Волшебная стрела',shots=r+2,kind='силовой'
   hurt(n*shots,name+' · '+shots+' × '+n,kind,{name,shots,kind,spell:true})
  },()=>true,120)
 }
 if(c.book?chosen('shield'):[2,10].includes(j)||[0,9].includes(j)&&k===2&&l>=3||is(7,11,3)||is(11,5)||is(12,2,3)||is(12,1,3)){
  on('target',a=>{if(!a.ally&&has('Щит'))a.ac+=5})
  respond('shield','Щит','+5 КД до начала своего хода. При срабатывании расходуется ячейка.','defend',
   a=>!a.ally&&!a.hit.crit&&a.hit.total<a.ac+5&&(!turn.bonusSpell||state.enemyTurn)&&(!s.form||l>=18)&&!has('Отражение')&&!has('Щит')&&(state.freeShield||rank()||j===2&&l>=18),
   a=>{if(state.freeShield)state.freeShield=false;else if(!(j===2&&l>=18))takeSlot();effect('Щит');a.ac+=5;c.fire('shield')})
 }
 if(c.book?chosen('counter'):[2,10,11].includes(j)&&l>=5||is(8,8,9)||is(5,0,6)){
  respond('counter','Контрзаклинание','Потратить ячейку от третьего круга, чтобы остановить заклинание в пределах 60 фт','enemySpell',
   ()=>(!s.form||l>=18)&&(!turn.bonusSpell||state.enemyTurn)&&!has('Отражение')&&feet()<=60&&s.slots.some((v,i)=>v&&(i>=2||sheet.magic.pact)),a=>{
    const r=sheet.magic.pact?(takeSlot(),sheet.magic.circle):takeSlot(3)
    a.cancel=r>=a.rank||roll(20)+power+(is(2,0,10)?p:0)>=10+a.rank
    if(a.cancel)c.fire('counter')
   })
 }
 if(c.book?chosen('cure'):[1,3,5,6,8,12].includes(j)&&sheet.magic.circle||is(10,3)||is(11,4)){
  const cureMod=power
  const amount=r=>cureMod+(is(3,0)?2+r:0)+(is(12,0,5)?int(m[3]):0)
  const castHeal=(r,target)=>{
   const rolls=Array.from({length:r},()=>roll(8))
   if(is(10,3,6)&&!turn.healing&&rolls.some(n=>n<=3)&&spend('sorcery')){turn.healing=true;for(let i=0;i<rolls.length;i++)if(rolls[i]<=3)rolls[i]=roll(8)}
   heal((is(3,0,17)||is(3,10)&&!target.hp?8*r:rolls.reduce((sum,n)=>sum+n,0))+amount(r),'Лечение ран',target)
   if(target!==s&&is(3,0,6))heal(2+r,'Благословенный целитель')
   c.fire('healing',{r,target})
  }
  spells('cure','Лечение ран',1,r=>r+'к8 '+Realm.signed(amount(r))+' ОЗ',r=>castHeal(r,s),injured)
  spells('aid','Лечение союзника',1,r=>r+'к8 '+Realm.signed(amount(r))+' ОЗ',r=>castHeal(r,s.ally),()=>!!s.ally&&s.ally.hp<s.ally.max||'Нет раненого союзника')
 }
 if(j===3||j===8&&l>=3){
  if(l>=2)pool('channel','Божественный канал',j===8?1:l>=18?3:l>=6?2:1)
  if(j===3&&l>=2)menu(add=>add('turn','Изгнание нежити','Спасбросок МДР. Нежить убегает до первого урона или до минуты.',action,enemy.undead||'Только против нежити',()=>{
   const repel=()=>{
    if(feet()>30||enemySave(4))return
    const cr=l>=17?4:l>=14?3:l>=11?2:l>=8?1:l>=5?.5:0
    if(enemy.cr<=cr)hurt(s.enemyHP,'Уничтожение нежити')
    else inflict('Изгнан страхом',10)
   }
   repel();c.secondary(repel)
  },['channel'],30))
  if(j===3){
   menu(add=>add('flame','Священное пламя',tier+'к8 излучением · спасбросок ЛОВ',action,true,()=>{
    turn.cantrip=true
    burst('Священное пламя',1,tier,8,l>=8&&Talents.at(j,k,8)!=='Божественный удар'?m[4]:0,false,'излучение')
   },null,60,0))
   if(l>=8&&Talents.at(j,k,8)==='Божественный удар')on('hit',({w,add})=>{
    if(w.weapon&&!turn.divine&&!state.enemyTurn){
     turn.divine=true
     const kind=['излучение',null,null,'холод','звук','яд',w.kind,'некротический',null,'огонь',null,'психический',null,'излучение'][k]
     add(l>=14?2:1,8,0,kind||w.kind)
    }
   })
   if(l>=10){
    pool('divine','Вмешательство',1)
    menu(add=>add('intervention','Божественное вмешательство','Просьба об исцелении. Шанс '+(l===20?100:l)+'%.',action,injured(),()=>{
     if(l===20||roll(100)<=l)heal(70,'Исцеление')
     else log('Просьба осталась без ответа')
    },['divine']))
   }
  }
 }
 if(j===4){
  const rageBonus=l>=16?4:l>=9?3:2
  pool('rage','Ярость',l>=20?Infinity:l>=17?6:l>=12?5:l>=6?4:l>=3?3:2)
  menu(add=>{
   if(!has('Ярость'))add('rage','Ярость','+ '+rageBonus+' к урону вблизи. Сопротивление физическому урону, 10 раундов.',bonus,true,()=>{
    effect('Ярость',10);c.fire('rage')
   },['rage'])
   else add('calm','Закончить ярость','Завершить ярость досрочно',bonus,true,()=>expire('Ярость'))
   if(l>=2)add('reckless','Безрассудная атака','Преимущество вблизи. Враг тоже получает преимущество.',free,!turn.attacked&&!turn.reckless||'До первой атаки',()=>{turn.reckless=true})
  })
  on('equip',w=>{if(!w.ranged){if(has('Ярость'))w.damage+=rageBonus;if(turn.reckless)w.advantage=true}})
  on('target',({w,ally})=>{if(turn.reckless&&!ally)w.advantage=true})
  on('incoming',a=>{if(has('Ярость')&&a.physical)a.resist=true})
  on('end',()=>{if(l<15&&has('Ярость')&&!turn.attacked&&!state.wounded)expire('Ярость')})
  if(l>=11)on('fatal',()=>{
   if(has('Ярость')&&!s.hp){
    if(c.save(2,state.relentless??10,'Непреклонная ярость'))s.hp=1
    state.relentless=(state.relentless??10)+5
   }
  })
 }
 if(j===5){
  const die=l>=15?12:l>=10?10:l>=5?8:6
  pool('bard','Вдохновение',int(m[5]))
  menu(add=>{
   add('inspire','Вдохновение барда','Дать союзнику 1к'+die+' к следующей атаке',bonus,allyAlive()&&!state.inspire||'Нужен союзник без вдохновения',()=>{state.inspire=true},['bard'])
   add('mock','Злая насмешка',tier+'к4 психического урона и помеха · спасбросок МДР',action,true,()=>{
    turn.cantrip=true
    if(!enemySave(4)){hurt(dice(tier,4),'Насмешка','психический');turn.mock=s.unit}
   },null,60,0)
  })
  on('allyAttack',w=>{if(state.inspire){w.bonus+=roll(die);w.inspired=true;state.inspire=false}})
  if(l>=6)menu(add=>add('countercharm','Контрочарование','Преимущество против испуга и очарования до конца следующего хода',action,true,()=>effect('Контрочарование',2)))
  on('save',a=>{if(has('Контрочарование')&&/Страх|ужаса|Очарование/.test(a.name))a.adv=true})
 }
 if(j===6&&l>=2){
  pool('shape','Дикий облик',l>=20?Infinity:2)
  const forms=[['Волк',11,13,2,4,3,4,40],['Чёрный медведь',19,11,2,4,3,5,40],['Бурый медведь',34,11,2,6,4,6,40],['Пещерный медведь',42,12,2,6,5,7,40],['Анкилозавр',68,15,4,6,4,7,30],['Земляной элементаль',126,17,2,8,5,8,30]]
  const max=is(6,1)?(l>=10?5:l>=9?4:l>=6?3:2):l>=8?2:l>=4?1:0
  function revert(){
   if(!state.form)return
   s.formMax=s.form=0;state.form=null;s.ac=sheet.ac;s.speed=sheet.speed;s.left=Math.min(s.speed,s.left)
  }
  on('revert',revert)
  menu(add=>{
   if(s.form)add('revert','Вернуть обычный облик','Завершить превращение',bonus,true,revert)
   else forms.slice(0,max+1).forEach(([name,hp,ac,n,d,mod,hit,speed],i)=>{
    add(i?'shape'+i:'shape','Дикий облик · '+name,hp+' ОЗ · КД '+ac+' · '+n+'к'+d+' + '+mod,is(6,1)?bonus:action,true,()=>{
     state.form={name,damage:mod,bonus:hit,die:d,dice:n,ranged:false,weapon:true,reach:5}
     s.formMax=state.maxForm=hp;s.form=hp;s.ac=ac;s.left=Math.max(0,s.left+speed-s.speed);s.speed=speed
    },['shape',i===5?2:1])
   })
  })
  on('equip',w=>{if(s.form&&!w.ranged)Object.assign(w,state.form)})
  menu(add=>{
   if(!s.form)return
   const bear=state.form.name.includes('медведь'),earth=state.form.name==='Земляной элементаль'
   if(!bear&&!earth)return
   const w=state.form
   add('shapeMulti','Мультиатака · '+w.name,bear?'Укус и когти. Отдельный бросок на каждую атаку.':'Два удара по 2к8 + 5.',action,true,()=>{
    turn.attacked=true
    if(bear)strike({...w,name:'Укус',dice:1,die:w.die===4?6:8,kind:'колющий'})
    else strike({...w,name:'Удар',kind:'дробящий'})
    if(s.enemyHP)strike({...w,name:bear?'Когти':'Удар',kind:bear?'рубящий':'дробящий'})
   },null,earth?10:5)
  })
 }
 if(j===7){
  if(l>=7)menu(add=>add('calmMind','Спокойствие разума','Снять страх',action,state.afraid||'Вы не испуганы',()=>{state.afraid=false}))
  const die=2+2*tier
  const punch=()=>strike({...equipment('melee'),die,name:'Безоружный удар',savage:false,unarmed:true})
  c.punch=punch
  if(l>=2)pool('ki','Ци',l)
  c.punch=punch
  const unarmedReach=()=>has('Стихийная настройка')?15:has('Астральные руки')?10:5
  menu(add=>{
   const after=turn.mode==='melee'&&!s.extra||'Завершите ближнюю атаку'
   add('second','Безоружный удар','Боевые искусства · 1к'+die,bonus,after,punch,null,unarmedReach())
   if(l>=2){
    add('flurry','Шквал ударов','Два безоружных удара после действия Атака',bonus,turn.weapon&&!s.extra||close,()=>{
     turn.flurry=true;punch();if(!s.result)punch();c.fire('flurry')
    },['ki'],unarmedReach())
    add('defense','Терпеливая защита','Уклонение за 1 ци',bonus,true,()=>{s.dodge=true},['ki'])
    add('step','Поступь ветра · рывок','Добавить скорость к запасу движения',bonus,true,()=>{s.left+=s.speed},['ki'])
    add('leaveKi','Поступь ветра · отход','Отступить без провокации',bonus,true,()=>{s.disengaged=true},['ki'])
   }
   if(l>=5)add('stun','Ошеломляющий удар','Следующее попадание вблизи. Спасбросок ТЕЛ против '+dc+'. 1 ци при попадании.',free,pools.ki&&!turn.stun||'Нужно 1 ци и свободная подготовка',()=>{turn.stun=true})
   if(l>=18)add('empty','Пустое тело','Невидимость и сопротивление урону, кроме силового, на 1 минуту',action,true,()=>effect('Невидимость',10),['ki',4])
  })
  menu(add=>add('fist','Удар кулаком','Безоружная атака · 1к'+die,'attack',true,()=>{
   turn.mode='melee';turn.weapon=true;punch()
  },null,unarmedReach()))
  if(l>=3)respond('missiles','Отражение снарядов','Уменьшить урон от стрелы на 1к10 + ЛОВ + уровень','reduce',a=>!a.ally&&a.w.ranged&&!a.w.spell,a=>{
   a.hit.damage=Math.max(0,a.hit.damage-roll(10)-m[1]-l)
   if(!a.hit.damage&&feet()<=60&&spend('ki'))strike({name:'Возврат стрелы',die,damage:m[1],bonus:m[1]+p,ranged:true,weapon:true,disadvantage:feet()>20})
  })
  on('after',({w,hit})=>{
   if(turn.stun&&hit.hit&&w.weapon&&!w.ranged&&s.enemyHP&&spend('ki')){
    turn.stun=false
    if(!enemySave(2)){inflict('Ошеломление',2);c.ailments['Ошеломление'].untilTurnEnd=s.round+1}
   }
  })
  if(l>=14)on('failedSave',a=>{if(spend('ki'))a.total=roll(20)+a.bonus})
  if(l>=18)on('incoming',a=>{if(has('Невидимость')&&a.kind!=='силовой')a.resist=true})
 }
 if(j===8){
  if(l>=2)menu(add=>{
   if(state.smite!=null)add('cancelSmite','Отменить кару','Сохранить ячейку при следующем попадании.',free,true,()=>{delete state.smite})
  })
  pool('sense','Божественное чувство',int(1+m[5]))
  menu(add=>add('sense','Божественное чувство','Обнаружить нежить, небесных существ и исчадий в 60 фт',action,true,()=>{
   log(enemy.undead&&feet()<=60?'Обнаружена нежить · '+feet()+' фт':'Поблизости нет таких существ')
  },['sense']))
  if(l>=6)passive('Аура защиты','Бонус Харизмы уже добавлен к спасброскам в листе.')
  if(l>=14){
   pool('cleanse','Очищающее касание',int(m[5]))
   menu(add=>add('cleanse','Очищающее касание','Снять одно действующее на вас заклинание',action,!!s.concentration||state.afraid||'На вас нет доступных чар',()=>{
    if(state.afraid)state.afraid=false;else expire(s.concentration)
   },['cleanse']))
  }
  if(l>=2){
   spells('thunderSmite','Громовая кара',1,()=> 'Следующий удар вблизи · +2к6 звуком. СИЛ или отталкивание на 10 фт и падение.',()=>{},()=>!has('Громовая кара')||'Подготовлено',0,bonus,true)
   spells('wrathSmite','Гневная кара',1,()=> 'Следующий удар вблизи · +1к6 психического урона. МДР против страха.',()=>state.wrath=true,()=>!has('Гневная кара')||'Подготовлено',0,bonus,true)
   if(sheet.magic.circle>=2)spells('brandingSmite','Клеймящая кара',2,r=>'При попадании оружием · +'+r+'к6 излучением',r=>state.branding=r,()=>!has('Клеймящая кара')||'Подготовлено',0,bonus,true)
   on('hit',({w,add})=>{
    if(!w.weapon)return
    if(has('Клеймящая кара')&&state.branding){add(state.branding,6,0,'излучение');state.branding=0;inflict('Свет клейма',10,-1,dc,'Клеймящая кара')}
    if(w.ranged)return
    if(has('Громовая кара')){
     add(2,6,0,'звук');expire('Громовая кара')
     if(!enemySave(0)){moveEnemy(2);inflict('Сбит с ног')}
    }
    if(has('Гневная кара')&&state.wrath){
     add(1,6,0,'психический');state.wrath=false
     if(enemySave(4))expire('Гневная кара')
     else inflict('Страх',10,-1,dc,'Гневная кара')
    }
   })
  }
  if(l>=11)passive('Улучшенная божественная кара','Дополнительно 1к8 за каждое попадание оружием вблизи.')
  pool('hands','Наложение рук',l*5)
  menu(add=>{
   for(const [target,id,label] of [[s,'hands','Наложение рук'],[s.ally,'handsAlly','Помочь союзнику']]){
    if(!target)continue
    const n=Math.min(pools.hands,target.max-target.hp)
    for(const amount of [1,5,10,25])if(amount<n){
     add(id+amount,label+' · '+amount+' ОЗ','Использовать часть запаса лечения.',action,true,()=>heal(amount,label,target),['hands',amount])
    }
    add(id,label,'Восстановить '+n+' ОЗ',action,n>0||'Нет подходящей цели',()=>heal(n,label,target),['hands',n])
   }
   if(l>=2)s.slots.forEach((count,i)=>{
    if(count)add(i?'smite'+i:'smite','Божественная кара · '+(i+1)+' круг','При попадании вблизи +'+(Math.min(i+2,5)+Number(enemy.undead))+'к8 излучением',free,state.smite!==i||'Уже подготовлено',()=>{state.smite=i})
   })
  })
  on('hit',({w,add})=>{
   if(!w.weapon||w.ranged)return
   if(l>=11)add(1,8,0,'излучение')
   const i=state.smite
   if(s.slots[i]){turn.smitten=true;s.slots[i]--;add(Math.min(5,i+2)+Number(enemy.undead),8,0,'излучение');delete state.smite}
  })
 }
 if(j===9){
  passive('Скрытая атака','До '+Math.ceil(l/2)+'к6 один раз за ход при преимуществе либо с напарником у цели без помехи.')
  on('hit',a=>{
   const {w,add}=a
   if(turn.sneak||!w.weapon||w.netDis)return
   if(w.netAdv||allyAlive()&&melee()||is(9,4,3)&&melee()&&!c.secondary(melee)||has('Проницательный бой')){
    add(Math.ceil(l/2),6);a.sneak=turn.sneak=true;c.fire('sneak')
   }
  })
  if(l>=2)menu(add=>{
   add('sprint','Хитрое действие · рывок','Дополнительное движение',bonus,true,()=>{s.left+=s.speed})
   add('slip','Хитрое действие · отход','Безопасно выйти из ближнего боя',bonus,true,()=>{s.disengaged=true})
   if(l>=3)add('aim','Точный прицел','Преимущество на одну атаку в обмен на движение',bonus,!turn.moved||'Вы уже двигались',()=>{turn.aim=true;s.left=0})
  })
  on('swing',w=>{if(turn.aim){w.advantage=true;turn.aim=false}})
  if(l>=5)respond('uncanny','Невероятное уклонение','Вдвое уменьшить урон от попадания видимого противника','reduce',a=>!a.ally,a=>{a.hit.damage=Math.floor(a.hit.damage/2)})
  if(l>=18)on('target',a=>{if(!a.ally)a.w.advantage=false})
  if(l>=20){
   pool('luck','Удача вора',1)
   on('miss',a=>{if(spend('luck'))a.hit=Yard.attack({...a.w,fixed:19,forceHit:true,critAt:20},s.enemyAC,roll)})
  }
 }
 if(j===10&&l>=2){
  pool('sorcery','Чародейство',l)
  menu(add=>{
   if(l>=3){
    for(const [id,label,desc] of [
     ['quicken','Ускорить','Следующее заклинание за действие станет бонусным. Цена 2 единицы.'],
     ['distant','Увеличить дальность','Удвоить дальность заклинания или применить касанием с 30 фт. Цена 1 единица.'],
     ['twin','Удвоить','Одноцелевое заклинание по двум врагам. Цена равна кругу.']
    ])add(id,'Метамагия · '+label,desc+' Списание при применении.',free,
     turn.meta===id?'Уже выбрано':id==='twin'&&!c.otherAlive()?'Нужны два врага':pools.sorcery>0&&!turn.heighten||'Нет ресурса или выбрана метамагия',()=>{turn.meta=id})
    if(turn.meta)add('undoMeta','Отменить метамагию','Сбросить подготовку без расхода ресурса',free,true,()=>{delete turn.meta})
    add('quick','Ускоренное заклинание','Огненный снаряд бонусным действием',bonus,!turn.leveled||'Уже наложено заклинание уровня 1+',()=>{
     turn.bonusSpell=true;spellAttack('Огненный снаряд',tier,10,is(10,0,6)?m[5]:0,true,'огонь')
    },['sorcery',2],120)
    add('heighten','Усиленное воздействие','Помеха на следующий спасбросок от заклинания',free,!turn.heighten&&!turn.meta||'Уже подготовлено',()=>{turn.heighten=true},['sorcery',3])
   }
   if(l>=10)add('empower','Усиленное заклинание','Переброс низких костей урона следующего заклинания со спасброском в этот ход',free,!turn.empower||'Уже подготовлено',()=>{turn.empower=true},['sorcery'])
   if(l>=17)add('seeking','Ищущее заклинание','Перебросить промах заклинанием за 2 единицы чародейства при промахе',free,!turn.seeking&&pools.sorcery>=2||'Подготовлено или нет ресурса',()=>{turn.seeking=true})
   for(const [i,count] of s.slots.entries()){
    const n=i+1
    if(count)add('convert'+n,'Ячейка '+n+' → чародейство','Восстановить до '+n+' ед.',bonus,pools.sorcery<l||'Запас полон',()=>{
     s.slots[i]--;pools.sorcery=Math.min(l,pools.sorcery+n)
    })
   }
   for(const [i,cost] of [2,3,5,6,7].entries())if(cost<=l)add('slot'+i,'Создать ячейку · круг '+(i+1),'Гибкое колдовство',bonus,true,()=>{
    while(s.slots.length<=i)s.slots.push(0)
    s.slots[i]++
   },['sorcery',cost])
  })
  on('miss',a=>{if(turn.seeking&&a.w.spell&&spend('sorcery',2)){
   turn.seeking=false;a.hit=Yard.attack({...a.w,fixed:roll(20)},a.ac,roll)
  }})
  on('enemySave',a=>{if(turn.heighten){turn.heighten=false;a.dis=true}})
 }
 if(j===11){
  if(l>=2)passive('Мучительный взрыв','ХАР добавляется к урону каждого луча Мистического заряда.')
  if(l>=3){
   passive('Дар договора · цепь','Фамильяр помогает отвлечь цель вместо одной вашей атаки.')
   menu(add=>add('familiar','Атака фамильяра','Приказать бесу ударить жалом · сила яда зависит от спасброска ТЕЛ', 'attack',!turn.imp||'Фамильяр уже атаковал',()=>{
    turn.imp=true
    if(strike({name:'Жало беса',die:4,damage:3,bonus:5})?.hit&&!s.result)burst('Яд',2,3,6,0,true,'яд',11)
   },null,5))
  }
  if(!c.book)menu(add=>add('hex','Сглаз','Одна ячейка договора · +1к6 некротического урона при каждом попадании',bonus,
   rank()&&!turn.leveled&&!has('Сглаз')||'Нужна ячейка и свободная цель',()=>{takeSlot();turn.bonusSpell=true;focus('Сглаз',600)},null,90))
  if(!c.book)on('hit',({add})=>{if(has('Сглаз'))add(1,6,0,'некротический')})
  if(!c.book)for(const [min,name] of [[11,'Круг смерти'],[13,'Перст смерти'],[15,'Слабоумие'],[17,'Слово силы · смерть']])if(l>=min){
   pool('arc'+min,name,1)
   menu(add=>add('arc'+min,'Арканум · '+name,['8к6 некротического урона','7к8 + 30 некротического урона','4к6 психического урона','Смерть при 100 ОЗ и меньше'][(min-11)/2],action,!turn.bonusSpell||'Было бонусное заклинание',()=>{
    turn.leveled=true
    if(min===11)burst(name,2,8,6,0,true,'некротический',dc,{radius:60})
    if(min===13)burst(name,2,7,8,30,true,'некротический')
    if(min===15){hurt(dice(4,6),name,'психический');if(!s.result&&!enemySave(3))inflict('Нет магии',100)}
    if(min===17)hurt(s.enemyHP<=100?s.enemyHP:0,name)
   },['arc'+min],60))
  }
 }
 if(j===12){
  if(l>=7){
   pool('genius','Проблеск гениальности',int(m[3]))
   respond('flash','Проблеск гениальности','Добавить ИНТ к спасброску','failedSave',a=>a.total<a.threshold&&a.total+m[3]>=a.threshold,a=>{a.total+=m[3]},'genius')
  }
  if(l>=11){
   pool('device','Хранитель заклинания',2*int(m[3]))
   menu(add=>add('deviceAlly','Хранитель · помощь спутнику','Восстановить союзнику 1к8 + ИНТ ОЗ из устройства.',action,!!s.ally&&s.ally.hp<s.ally.max||'Нужен раненый спутник',()=>heal(roll(8)+m[3],'Хранитель',s.ally),['device']))
   menu(add=>add('device','Хранитель · Лечение ран','Запас в устройстве · 1к8 + ИНТ',action,injured(),()=>heal(roll(8)+m[3]),['device']))
  }
  if(l>=20){
   pool('infused','Предметы с инфузией',6)
   on('save',a=>{a.bonus+=pools.infused})
   respond('soul','Душа изобретения','Завершить инфузию и остаться с 1 ОЗ','fatal',()=>!s.hp,()=>{s.hp=1},'infused')
  }
 }
}
