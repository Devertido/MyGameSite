'use strict'
const adventure=(()=>{
 const traits=['Черта характера','Вторая черта','Идеал','Привязанность','Слабость']
 const R=Realm,page=$('crPage'),scroll=$('crScroll'),status=$('crStatus')
 const visible=()=>!$('crypt').hidden&&!document.body.classList.contains('locked')&&!document.hidden
 const sounds=GameAudio.create($('crypt'),$('crSound'),visible)
 let battle=null
 const field=HexField.view($('crMap'),(n,area,known,message,action,fight,moving,trainingWeapon,cue)=>{
  battle=fight
  pins.hidden=!area.town||moving
  $('crPack').disabled=moving||!!fight?.saving
  $('crPack').classList.toggle('lit',field.inventory().lit)
  $('crScene').textContent=cue?.round?'Раунд '+cue.round+' · '+(cue.fx?(cue.fx.spell?'Магия':'Атака'):'Перемещение'):
   fight?'Раунд '+fight.round+' · '+(fight.result||'Ход '+fight.left+'/'+fight.speed+' фт'+(fight.canSee()?' · цель '+(fight.group?'№'+fight.unit+' · ':'')+fight.feet()+' фт':' · нет обзора')):
   area.name+(area.tint===3||area.art?' · 5 фт за клетку':' · '+Math.floor(100*known/area.board.size)+'%')
  $('crCount').hidden=area.tint===3||!!fight
  $('crCount').textContent=area.town?field.inventory().town.silver+' сер.':'◆ '+n+' / 3'
  $('crHint').textContent=fight?.awardText||message
  $('crHint').scrollTop=0
  $('crActions').hidden=!action
  $('crGuide').hidden=!area.exit||!!fight
  $('crGuide').disabled=moving
  $('crZoom').hidden=!!action||!!fight
  $('crConfirm').textContent=action||''
  $('crCancel').disabled=$('crSwitch').disabled=!!cue
  $('crConfirm').disabled=moving||action==='Вне досягаемости'||action==='Не хватает хода'
  $('crSwitch').hidden=!trainingWeapon
  $('crSwitch').textContent=trainingWeapon?.ranged?'В ближний':'В дальний'
  $('crMagic').hidden=!fight?.magic||!cue&&!!fight.result
  $('crMagic').disabled=moving
  $('crFight').textContent=fight?'Тактика':area.town?'Места':area.tint===3?'⚔ Бой':'Враги'
  $('crFight').disabled=moving
  $('crMaps').textContent=fight?'Журнал':'Карты'
  $('crMaps').disabled=$('crDetails').disabled=!!cue
  $('crFighting').hidden=!fight||!!action
  if(!fight)return
  const done=!cue&&!!fight.result
  for(const mode of ['melee','ranged']){
   const w=fight.equipment(mode)
   const b=$(mode==='melee'?'crMelee':'crRanged')
   b.hidden=done||!!w.unavailable
   b.disabled=moving||!fight.canShoot(mode)
   b.title=w.name+' · '+w.reach+' фт · '+R.signed(w.bonus)+' к атаке'
   b.textContent=(mode==='melee'?'Ближний':'Дальний')+(fight.feet()<=w.reach&&fight.dis(w)?' ↓':w.advantage?' ↑':'')+(fight.extra&&!w.spell?' ×'+fight.extra:'')
   if(w.ammo){
    b.title+=' · '+w.ammo.name+' · '+fight.ammo
    if(fight.ammo){
     const stock=el(b,'span',' '+fight.ammo,'crAmmo')
     stock.classList.toggle('low',fight.ammo<=3)
    }else b.textContent=w.ammo.empty
   }
  }
  $('crLeave').disabled=!!fight.saving
  $('crEnd').disabled=moving||!!fight.saving
  const victoryOnMap=fight.encounter&&fight.result==='Победа'
  $('crEnd').textContent=!done?'Конец хода':victoryOnMap?'Продолжить':fight.encounter?'Повторить':'Ещё бой'
  $('crLevelUp').hidden=!fight.awarded
  $('crLeave').hidden=!done||!!victoryOnMap
  if(done&&fight.result==='Победа'&&!fight.key)void victory(fight)
 },winId=>!!valueOfField(Levels.prefix(active.progress.id,'win')+winId),placeSigns,sounds)
 function tactics(p,b,dialog,tab){
  const flags=el(p,'div','','crTurn')
  for(const [label,spent] of [['Действие',b.used],['Бонус',b.bonus],['Реакция',b.reaction]]){
   el(flags,'span',(spent?'− ':'● ')+label,spent?'spent':'')
  }
  const status=b.status()
  if(status.length)el(p,'p',status.join(' · '),'crFeature')
  const amounts=b.resources().split('   ').filter(Boolean)
  if(amounts.length){
   const reserves=el(p,'div','','crReserves')
   for(const text of amounts)el(reserves,'span',text)
  }
  const list=b.abilities(),names={action:'Действие',bonus:'Бонусное',free:'Свободное',attack:'Вместо атаки'}
  const tabs=el(p,'div','','crTabs36'),details=el(p,'div')
  const controls={}
  const switchTab=id=>{
   for(const [key,btn] of Object.entries(controls))btn.setAttribute('aria-pressed',String(key===id))
   details.replaceChildren()
   if(id==='react'){
    el(details,'p','Первая подходящая реакция сработает автоматически. Отключите лишние, чтобы сберечь реакцию и ресурсы до начала вашего хода.')
    for(const r of b.reactions){
     const control=button(details,'',()=>{b.tactic('reaction:'+r.id);refresh()})
     control.classList.add('crChoice','crToggle36')
     const refresh=()=>{
      const enabled=b.auto[r.id]!==false
      control.setAttribute('aria-pressed',String(enabled))
      control.textContent=r.label
      el(control,'span',enabled?'Вкл':'Выкл')
      el(control,'small',r.desc)
     }
     refresh()
    }
    return
   }
   if(id==='passive'){
    for(const n of b.notes){
     const note=el(details,'div','','crNote36')
     el(note,'strong',n.label)
     el(note,'div',n.text)
    }
    return
   }
   if(id==='moves'){
    const actions=row(details)
    for(const [label,key] of [['Рывок','dash'],['Уклонение','dodge'],['Отход','leave']]){
     button(actions,label,()=>{dialog.close();field.cancel();field.play(key)}).disabled=b.used
    }
    el(details,'p',b.extra?'Осталось атак оружием · '+b.extra:b.used?'Основное действие потрачено.':'Атак за действие · '+b.attacks)
   }
   if(id==='magic'&&b.spellList?.length){
    const library=el(details,'details','','spellHelp')
    el(library,'summary','Мои заклинания · '+b.spellList.length)
    for(const a of b.spellList){
     const item=el(library,'p')
     const text=a.time==='reaction'&&SpellCombat.supported(a)?'Реакция':SpellCombat.supported(a)?'В бою':'Справка'
     const link=el(item,'a',a.title+' ↗')
     link.href='https://dnd.su/spells/'+a.link+'/';link.target='_blank';link.rel='noopener noreferrer'
     el(item,'small',' · '+(a.rank?'Круг '+a.rank:'Заговор')+' · '+text)
    }
   }
   const items=list.filter(a=>id==='moves'?a.spell==null:a.spell!=null)
   let search,spellRank=-1
   if(items.length>7){
    search=el(details,'input')
    search.type='search';search.placeholder=id==='magic'?'Найти заклинание':'Найти приём'
    search.setAttribute('aria-label',search.placeholder)
    search.oninput=()=>render(spellRank)
   }
   const render=rank=>{
    spellRank=rank
    options.replaceChildren()
    const norm=t=>t.toLowerCase().replaceAll('ё','е').trim()
    const query=norm(search?.value||'')
    const subset=items.filter(a=>(rank<0||a.spell===rank)&&norm(a.label+' '+a.desc).includes(query))
    if(!subset.length)el(options,'p',!items.length&&id==='magic'?'Нет активных чар. Проверьте реакции и книгу.':'Совпадений нет')
    for(const a of subset.sort((a,b)=>Number(b.available)-Number(a.available))){
     const btn=button(options,a.label,()=>{dialog.close();field.cancel();field.play(a.id)})
     btn.classList.add('crChoice')
     btn.disabled=!a.available
     el(btn,'small',[a.spell===0?'Заговор без ячейки':'',names[a.cost],a.range?a.range+' фт':'',a.price,a.desc].filter(Boolean).join(' · '))
     if(!a.available)el(btn,'small',a.reason,'crReason')
    }
   }
   const ranks=[...new Set(items.map(a=>a.spell))].sort((x,y)=>x-y)
   if(id==='magic'&&ranks.length>1){
    const select=el(el(details,'label','Круг заклинания'),'select')
    select.add(new Option('Все заклинания','-1'))
    for(const n of ranks)select.add(new Option(n===0?'Заговоры · без ячеек':n+' круг',n))
    select.onchange=()=>render(+select.value)
   }
   const options=el(details,'div')
   render(-1)
  }
  for(const [key,label,show] of [['moves','Приёмы',true],['magic','Магия',b.spellList?.length||list.some(a=>a.spell!=null)],['react','Реакции',b.reactions.length],['passive','Эффекты',b.notes.length]]){
   if(show)controls[key]=button(tabs,label,()=>switchTab(key))
  }
  switchTab(controls[tab]?tab:'moves')
 }
 function fightMenu(log=false,tab='moves'){
  const p=$('crInfo'),dialog=$('crSheet')
  p.replaceChildren()
  function option(label,fn,gold=false){
   return button(p,label,()=>{dialog.close();fn()},gold)
  }
  const visibleTargets=field.enemies()
  if(visibleTargets){
   el(p,'h2','Враги в поле зрения')
   el(p,'p',visibleTargets.length?'Выберите цель. Бой начнётся после подтверждения на карте.':'Вокруг тихо. Исследуйте другие залы.')
   if(visibleTargets.length){
    const ally=el(p,'label','','crAlly36'),check=el(ally,'input')
    check.type='checkbox';check.checked=field.paired
    check.onchange=()=>{field.paired=check.checked}
    el(ally,'span','С союзником до смены героя')
    const group=el(p,'label','','crAlly36'),second=el(group,'input')
    second.type='checkbox';second.checked=field.reinforce
    second.onchange=()=>{field.reinforce=second.checked}
    el(group,'span','Подкрепление врага до смены героя')
   }
   for(const foe of visibleTargets){
    const b=option(foe.name+' · '+foe.feet+' фт',()=>field.choose(foe.tile))
    b.classList.add('crChoice')
    el(b,'small',foe.hp+' ОЗ · КД '+foe.ac+' · +'+foe.reward+' XP')
   }
   el(p,'p','С подкреплением появится второй такой же враг, если рядом есть свободная видимая клетка. Опыт за бой прежний. При отступлении вы вернётесь на исходную клетку.')
   option('Вернуться на карту',()=>field.cancel()).classList.add('crChoice')
   dialog.showModal();dialog.scrollTop=0;return
  }
  el(p,'h2',battle?'Поединок · раунд '+battle.round:'Спарринг во дворе')
  if(!battle){
   el(p,'p','Выберите соперника. Первым ходит тот, кто выигрывает инициативу. При равенстве начинаете вы.')
   const ally=el(p,'label','','crAlly36'),check=el(ally,'input')
   check.type='checkbox'
   el(ally,'span','С союзником')
   const group=el(p,'label','','crAlly36'),second=el(group,'input')
   second.type='checkbox'
   el(group,'span','Два противника')
   el(p,'p','Нажмите на врага, чтобы сменить цель. Красная рамка отмечает выбранную цель. Опыт начисляется один раз за бой.')
   const titles=[active.level>=5?'Две атаки мечом вблизи':'Сближается и бьёт мечом','Стреляет издалека, вблизи достаёт кинжал','Ледяные заклинания и страх · сумрак','Нежить · уязвим к дробящему урону · сумрак','Зверь · сбивает с ног укусом','Стихийное существо · не боится огня']
   titles.forEach((text,type)=>{
    const foe=Duel.opponent(active.level,type)
    const b=option(foe.name+' · КД '+foe.ac+' · '+foe.hp+' ОЗ',()=>field.startFight(type,check.checked,second.checked),!type)
    b.classList.add('crChoice')
    el(b,'small',text+' · +'+foe.reward+' XP')
   })
   el(p,'p','Союзник атакует автоматически с вашей клетки. Некоторые подклассы занимают это место своим спутником. Каждый бой начинается после длительного отдыха.')
  }else if(log){
   el(p,'h3','Журнал · последние события')
   for(const line of battle.log)el(p,'p',line)
   dialog.showModal();dialog.scrollTop=0;return
  }else{
   const b=battle
   el(p,'p','Вы · '+b.hp+'/'+b.max+' ОЗ · КД '+b.ac+' · '+b.left+' фт')
   el(p,'p',b.canSee()?b.foe+(b.group?' №'+b.unit:'')+' · '+b.enemyHP+'/'+b.enemyMax+' ОЗ · КД '+b.enemyAC+' · '+b.feet()+' фт':b.foe+' · вне поля зрения')
   if(!b.result){
    tactics(p,b,dialog,tab)
   }
   option(b.encounter&&!b.result?'Отступить':'Вернуться на карту',()=>{field.cancel();field.play('exit')}).classList.add('crChoice')
   option(b.group?'Показать всех бойцов':'Показать обоих бойцов',()=>field.center()).classList.add('crChoice')
  }
  el(p,'h3','Как сражаться')
  el(p,'p','Кнопка «Тактика» открывает действия и умения. В разделе «Реакции» можно отключить автоматическое срабатывание. За ход можно дополнительно использовать одно бонусное действие. Подробности бросков — в журнале.')
  el(p,'p','За ход можно пройти расстояние в пределах скорости и совершить действие. Число атак за действие зависит от уровня. Нажмите на клетку, подтвердите путь. Цель — соперник в красной рамке. После атаки можно продолжить движение.')
  el(p,'p','↑ даёт преимущество (лучший из двух бросков), ↓ означает помеху (худший). Стрельба вплотную идёт с помехой. Уход из ближнего боя даёт сопернику ответный удар. Отход предотвращает его, рывок добавляет движение, уклонение даёт врагу помеху.')
  el(p,'p','В спарринге можно выбрать двух противников. Коснитесь врага, чтобы переключить цель. Заклинания по площади могут задеть обе цели. На карте второй враг включается в меню «Враги». Спарринг длится до 0 ОЗ. При выходе из приключения бой сбрасывается. Здоровье, позиция и прогресс на обычной карте сохраняются.')
  dialog.showModal();dialog.scrollTop=0
 }
 const pins=$('crTownPins')
 const destinations={shop:['Торговец',325,223],inn:['Таверна',1170,217],board:['Задания',685,850]}
 function placeSigns(left,top,size,w,h){
  for(const pin of pins.children){
   const [,px,py]=destinations[pin.dataset.place]
   const x=left+(px-768)*size/36,y=top+(py-496)*size/36
   pin.hidden=x< -20||x>w+20||y<0||y>h+28
   const half=w<420?57:65
   pin.style.left=Math.max(half,Math.min(w-half,x))+'px'
   pin.style.top=Math.max(52,Math.min(h-6,y+(pin.dataset.place==='board'?50:0)))+'px'
  }
 }
 for(const pin of pins.children)pin.onclick=()=>village(pin.dataset.place)
 function journal(parent,town,act){
  for(const job of Settlement.jobs){
   const n=town.progress[job.id],done=n===-1,ready=n===job.goal
   if(!act&&(n===undefined||done))continue
   const entry=el(parent,'div','','crContract'+(ready?' ready':''))
   const head=el(entry,'div','','crJobTitle')
   el(head,'b',job.name)
   el(head,'span',done?'Получено':n===undefined?'+'+job.pay+' сер.':n+' / '+job.goal)
   if(!done||job.repeat)el(entry,'p',n===undefined||done?job.description:Settlement.hint(job,n))
   if(!act)continue
   if(ready)act(entry,'Забрать '+job.pay+' сер.','claim',job.id)
   else if(n===undefined||done&&job.repeat)act(entry,done?'Взять снова · +'+job.pay+' сер.':'Взять задание','take',job.id)
   else if(!done)el(entry,'small','В работе · награда '+job.pay+' сер.')
  }
 }
 function village(tab='board',notice=''){
  if(!active||battle||field.scene!==HexField.town.tint||!visible())return
  const dialog=$('crSheet'),root=$('crInfo')
  const bag=field.inventory(),t=bag.town,cost=Settlement.prices
  const scroll=notice?dialog.scrollTop:0
  root.replaceChildren()
  const p=el(root,'div','','crVillage')
  el(p,'h2',HexField.town.name)
  el(p,'p',active.name+' · Серебро '+t.silver+' · Зелья '+bag.potions,'crPurse')
  const tabs=el(p,'div','','crVillageTabs')
  for(const [id,[title]] of Object.entries(destinations)){
   const b=button(tabs,title,()=>village(id),tab===id)
   b.setAttribute('aria-pressed',String(tab===id))
  }
  if(notice)el(p,'div',notice,'crReceipt').setAttribute('role','status')
  function act(parent,label,action,id='',disabled=false){
   const control=button(parent,label,()=>{
    if(!control.isConnected||!visible())return
    const result=field.trade(action,id)
    if(result)village(tab,result)
   },action!=='sell')
   control.dataset.action=action
   if(id)control.dataset.job=id
   control.disabled=!!disabled
   return control
  }
  function person(name,line){
   const card=el(p,'div','','crKeeper')
   const frame=el(card,'div','','crPortrait')
   const portrait=el(frame,'img')
   portrait.alt='';portrait.src=$('art-villagers').src
   if(tab==='inn')portrait.className='inn'
   const body=el(card,'div')
   el(body,'b',name);el(body,'p',line)
  }
  if(tab==='board'){
   el(p,'h3','Доска заданий')
   journal(p,t,act)
  }else if(tab==='shop'){
   person('Фарид · торговец',t.progress.delivery===0?'Пряности для Миры уже собраны. Успеешь отнести к ужину?':'Зелья беру и продаю. А с фонарём дальше видно в темноте.')
   if(t.progress.delivery===0)act(p,'Забрать пряности','pickup')
   if(bag.bundle){
    const ammo=el(p,'div','','crContract')
    el(ammo,'b',bag.bundle.name+' · в запасе '+bag.ammo)
    el(ammo,'p','Один боеприпас за атаку, в том числе при промахе.')
    act(ammo,'Купить '+bag.bundle.size+' шт. · '+cost.restock+' сер.','restock','',t.silver<cost.restock)
   }
   const wares=el(p,'div','','crContract')
   el(wares,'b','Лечебное зелье')
   el(wares,'p','Восстанавливает 2к4 + 2 ОЗ в бою.')
   const controls=el(wares,'div','','crTrade')
   act(controls,'Купить · '+cost.buy+' сер.','buy','',t.silver<cost.buy)
   act(controls,'Продать · '+cost.sell+' сер.','sell','',!bag.potions)
   const lamp=el(p,'div','','crContract')
   el(lamp,'b','Шахтёрский фонарь')
   el(lamp,'p','Заменяет факел. Освещает до 50 футов вместо 40.')
   if(t.lantern)el(lamp,'small','Уже в рюкзаке')
   else act(lamp,'Купить · '+cost.lantern+' сер.','lantern','',t.silver<cost.lantern)
  }else{
   person('Мира · хозяйка таверны',t.progress.delivery===1?'Пахнет корицей и гвоздикой! Это от Фарида?':'Запечённая рыба, травы и горячий хлеб. С дороги самое то!')
   if(t.progress.delivery===1)act(p,'Передать пряности','deliver')
   const meal=el(p,'div','','crContract')
   el(meal,'b','Ужин у очага')
   el(meal,'p','Даёт 5 временных ОЗ в начале следующего боя. Они примут урон первыми.')
   if(t.meal)el(meal,'small','Вы сыты · бонус готов')
   else act(meal,'Поужинать · '+cost.meal+' сер.','meal','',t.silver<cost.meal)
   el(p,'h3','Слухи у камина')
   el(p,'p','За обратную дорогу из Блуждающих залов платят каждый раз. Только не забудьте сначала взять заказ на доске.')
  }
  el(p,'p','Серебро и задания хранятся у героя на этом устройстве. Монеты «Ритма» остаются в кошельке привычек.','crLocal')
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=scroll
  if(notice&&scroll>0)p.querySelector('.crReceipt').scrollIntoView({block:'nearest'})
 }
 $('crFight').onclick=()=>field.scene===HexField.town.tint?village():fightMenu()
 $('crMagic').onclick=()=>fightMenu(false,'magic')
 $('crMelee').onclick=()=>field.play('melee')
 $('crRanged').onclick=()=>field.play('ranged')
 $('crEnd').onclick=()=>battle?.result==='Победа'&&!battle.awarded?victory(battle):field.play(battle?.result?'retry':'end')
 $('crLevelUp').onclick=()=>road(active)
 $('crLeave').onclick=()=>field.play('exit')
 $('crSwitch').onclick=()=>field.switchAttack()
 let draft,active,scores,choices,activeId
 const cleaned=new Set()
 function el(parent,tag,text='',cls=''){
  const node=document.createElement(tag)
  node.className=cls;node.textContent=text;parent.append(node)
  return node
 }
 const panel=p=>el(p,'div','','crPanel'),row=p=>el(p,'div','','crRow')
 function button(p,title,action,gold=false){
  const b=el(p,'button',title,gold?'crGold':'')
  b.type='button';b.onclick=action;return b
 }
 function select(p,title,items,val,change){
  const s=el(el(p,'label',title),'select')
  items.forEach((name,i)=>{if(name!=null)s.add(new Option(name,i))})
  s.value=val;s.onchange=()=>change(+s.value)
  return s
 }
 function portrait(p,h){
  const a=el(p,'canvas','','crPawn')
  drawPawn(a,h)
 }
 const unlocked=r=>!r.cost||ownItem(r.id)
 function offer(p,r){
  const missing=r.cost-season().balance
  if(unlocked(r)){el(p,'strong',r.cost?'Открыто':'Бесплатно');return}
  button(p,'Открыть за '+r.cost+' ◉',async()=>{
   if(unlocked(r)||season().balance<r.cost||!confirm('Открыть расу «'+r.name+'» для всех героев за '+r.cost+' монет «Ритма»?'))return
   if(await updateExtras({['item:'+r.id]:true},status)&&visible())refresh()
  }).disabled=missing>0
  if(missing>0)el(p,'p','Не хватает '+missing+' ◉')
 }
 function current(id,h){
  const hero=Levels.build(h,id==='legacy'?h.growthId:id,journey?.xp??0,records.profile)
  const saved=G.snapshot(hero.progress.id,hero.level,records.profile)
  return {...hero,spellBook:saved?.book,bookLevel:saved?.level}
 }
 function levelMeter(bar,{total,base,next}){
  bar.max=next?next-base:1
  bar.value=next?total-base:1
 }
 function progressBox(p,h,detail=false){
  const {total,next,habitXP,combat,wins}=h.progress
  const card=el(p,'div','','crXp')
  const top=row(card)
  el(top,'b','Уровень '+h.level+' / 20')
  el(top,'span',total.toLocaleString('ru-RU')+' XP')
  const bar=el(card,'progress')
  levelMeter(bar,h.progress)
  bar.setAttribute('aria-label','Опыт до следующего уровня')
  el(card,'small',next?'До уровня '+(h.level+1)+' ещё '+(next-total).toLocaleString('ru-RU')+' XP':'Максимальный уровень')
  if(detail){
   el(card,'small','Привычки · '+habitXP.toLocaleString('ru-RU')+' XP')
   el(card,'small','Победы · '+wins+' · '+combat.toLocaleString('ru-RU')+' XP')
  }
 }
 function pendingBoost(h){
  return Levels.increases(h.job).filter(n=>n<=h.level&&!h.picksByLevel[n])
 }
 const G=Grimoire
 function casterDraft(){
  const h={...draft,level:Levels.levelOf(journey?.xp??0)}
  const r=G.rules(h,R.sheet(h,scores).mods)
  if(r.circle){
   const saved=choices.books?.[h.job+'-'+h.sub]
   h.spellBook=saved?G.fit(r,saved):G.fill(r)
  }
  return h
 }
 function pendingMagic(h){
  return Levels.magic(h.job,h.sub,h.level).circle>0&&(!h.spellBook||h.bookLevel!==h.level)
 }
 function spellPanel(p,h,creating=false){
  const stats=R.sheet(h,scores),r=G.rules(h,stats.mods)
  const block=panel(p);block.classList.add('crBookPanel')
  const line=row(block)
  el(line,'h3',r.circle?'Книга заклинаний':'Заклинания')
  el(line,'small',r.circle?'Круг '+r.circle:'D&D 5e')
  if(r.circle){
   if(h.spellBook){
    const b=G.fit(r,h.spellBook)
    const missing=G.slotsLeft(r,b)
    el(block,'p',G.parts.filter(key=>r.caps[key]).map(key=>(key==='known'&&r.wizard?'В книге':G.names[key])+' '+b[key].length+'/'+r.caps[key]).join(' · '))
    if(missing)el(block,'p','Свободных мест — '+missing+'.','crFeature')
    if(!creating&&h.bookLevel<h.level)el(block,'p','Новый уровень! Проверьте доступные заклинания.','crFeature')
    if(!creating&&h.bookLevel>h.level)el(block,'p','Набор временно ограничен текущим уровнем. Сохранённая книга вернётся при восстановлении опыта.')
    if(creating&&!choices.books?.[h.job+'-'+h.sub])el(block,'p','Предложен стартовый набор. Его можно изменить.')
   }else el(block,'p','До первого сохранения действует прежний набор. Выберите свою магию или нажмите «Дополнить».')
   if(r.auto.length)el(block,'p','От подкласса · '+r.auto.map(a=>a.title).join(', '))
  }else el(block,'p',Levels.magic(r.j,r.k,20).circle?'Магия откроется на уровне '+G.firstLevel(r.j)+'.':'Этот класс и подкласс не используют ячейки.')
  const btn=button(block,r.circle?'Выбрать заклинания':'Справочник · '+G.all.length,()=>openBook(h,creating),!!r.circle&&(!creating&&pendingMagic(h)))
  btn.classList.add('crPickMagic')
  if(battle&&!battle.result){btn.disabled=true;el(block,'small','Изменения доступны после боя.')}
 }
 function openBook(h,creating){
  const dialog=$('crSheet'),p=$('crInfo'),id=h.progress?.id
  const original=draft,initial=h.spellBook
  p.replaceChildren()
  const back=()=>creating?dialog.close():road(h)
  const save=async(book,error)=>{
   const changed=()=>error.textContent='Данные изменились. Откройте выбор заново.'
   if(!visible()||battle&&!battle.result)return changed()
   if(creating){
    if(draft!==original||draft.job!==h.job||draft.sub!==h.sub||Levels.levelOf(journey?.xp??0)!==h.level)return changed()
    choices.books??={}
    choices.books[h.job+'-'+h.sub]=book
    dialog.close();editor();return
   }
   const fresh=current(id,h)
   if(!valueOfField(id)&&!h.growthId||fresh.level!==h.level||fresh.spellBook!==initial)return changed()
   const key=G.bookKey(id,h.level)
   if(await updateExtras({[key]:book},error)&&visible()){
    refresh()
    if(dialog.open&&error.isConnected)road(current(id,h))
   }
  }
  SpellPicker(p,{h,el,button,save,back,mods:R.sheet(h,scores).mods})
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
 }
 function develop(p,h){
  const left=pendingBoost(h)
  const buttonText=left.length?'Развитие · +'+left.length*2:'Развитие'
  const b=button(p,buttonText+(pendingMagic(h)?' ✦':''),()=>road(h),left.length>0||pendingMagic(h))
  b.classList.add('crGrowth')
 }
 function road(h){
  const dialog=$('crSheet'),p=$('crInfo')
  p.replaceChildren()
  el(p,'h2',h.name+' · Развитие')
  el(p,'p',R.classes[h.job].name+' · '+R.pathName(h))
  progressBox(p,h,true)
  spellPanel(p,h)
  const pending=pendingBoost(h)
  if(pending.length)el(p,'p','Доступно очков характеристик — '+pending.length*2+'. Каждое повышение даёт два очка. Предел до классовых бонусов — 20.')
  if(battle&&!battle.result)el(p,'p','Распределение очков доступно после поединка.')
  const stats=R.sheet(h,scores)
  const cells=el(p,'div','','crStats')
  R.stats.forEach((name,i)=>el(cells,'div',name+' '+stats.values[i]+' ('+R.signed(stats.mods[i])+')'))
  for(const n of Levels.increases(h.job).filter(n=>n<=h.level)){
   const used=h.picksByLevel[n]
   const pair=used?used.map(i=>R.stats[i]+' +1').join(' · '):'Распределить +2'
   const b=button(p,'Ур. '+n+' · '+pair,()=>allocation(h,n),!used)
   b.classList.add('crChoice')
   b.disabled=!!battle&&!battle.result
  }
  el(p,'h3','Умения по уровням')
  el(p,'p','Золотым выделены умения подкласса. В бою откройте «Тактику», чтобы увидеть условия и стоимость действий, реакции и постоянные эффекты. Для умений по нескольким целям выберите двух противников. Включите союзника для групповых умений. Часть возможностей из настольной игры, включая ролевые и исследовательские, показана для справки.')
  const buttons=row(p),steps=el(p,'div','','crSteps')
  function show(filter){
   steps.replaceChildren()
   for(const b of buttons.children)b.setAttribute('aria-pressed',String(b.dataset.mode===filter))
   const order=Array.from({length:20},(_,i)=>i+1)
   for(const n of filter==='learned'?order.reverse():order){
    const {items,path}=Levels.events(h,n)
    if(filter==='learned'&&n>h.level||filter==='ahead'&&n<=h.level||filter==='path'&&!path)continue
    const mark=n===h.level?'current':n<h.level?'done':'future'
    const step=el(steps,'div','','crStep '+mark)
    const head=row(step)
    el(head,'b',(n<=h.level?'✓ ':'')+'Уровень '+n)
    el(head,'small',Levels.xp[n-1].toLocaleString('ru-RU')+' XP')
    if(items.length)el(step,'p',items.join(' · '))
    if(path){
     el(step,'p',R.pathName(h)+' · '+path,'crFeature')
    }
    if(!items.length&&!path)el(step,'p','Рост ОЗ и ресурсов класса')
   }
  }
  for(const [mode,title] of [['learned','Открыто'],['ahead','Впереди'],['path','Подкласс']]){
   const b=button(buttons,title,()=>show(mode))
   b.dataset.mode=mode
   if(mode==='ahead')b.disabled=h.level===20
  }
  buttons.classList.add('crFilters')
  show('learned')
  el(p,'p','Каждая сохранённая отметка даёт 10 XP всем героям. Отмена уменьшает опыт. Выбор характеристик сохранится до возврата уровня. За победу опыт получает только участник. Поражения и манекены опыт не дают.')
  button(p,'Лист героя',()=>sheet(h))
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
 }
 function allocation(h,n){
  const p=$('crInfo'),dialog=$('crSheet'),id=h.progress.id
  const key=Levels.prefix(id,'asi')+n
  const initial=valueOfField(key)
  const boost=[...h.boost]
  for(const i of h.picksByLevel[n]||[])boost[i]--
  const start=R.sheet({...h,boost},scores).boosted
  const pair=[]
  function redraw(){
   p.replaceChildren()
   el(p,'h2','Очки · уровень '+n)
   el(p,'p',pair.length===2?'Проверьте итоговые значения и нажмите «Применить».':'Осталось очков — '+(2-pair.length)+'. Повысьте одну характеристику на 2 или две на 1.')
   const cells=el(p,'div','','crBoost')
   R.stats.forEach((name,i)=>{
    const count=pair.filter(j=>j===i).length,v=start[i]+count
    el(cells,'span',name)
    el(cells,'b',String(start[i])+(count?' → '+v:''))
    const minus=button(cells,'−',()=>{pair.splice(pair.indexOf(i),1);redraw()})
    const plus=button(cells,'+',()=>{pair.push(i);redraw()})
    minus.disabled=!count;plus.disabled=v>=20||pair.length===2
    minus.setAttribute('aria-label','Уменьшить · '+name);plus.setAttribute('aria-label','Повысить · '+name)
   })
   const error=el(p,'p'),actions=row(p)
   const cancel=button(actions,'Отмена',()=>road(h))
   const save=button(actions,'Применить',async()=>{
    if(!visible()||(!valueOfField(id)&&!h.growthId)||initial!==valueOfField(key)||current(id,h).level<n){
     error.textContent='Данные изменились. Откройте лист заново.';return
    }
    save.disabled=cancel.disabled=true
    if(await updateExtras({[key]:[...pair]},error)){
     if(!visible())return
     refresh()
     if(dialog.open&&save.isConnected)road(current(id,h))
    }else save.disabled=cancel.disabled=false
   },true)
   save.disabled=pair.length!==2
   if(start.reduce((sum,v)=>sum+20-v,0)<2)error.textContent='Недостаточно места для двух очков. Можно перераспределить прошлые повышения.'
  }
  redraw();dialog.scrollTop=0
 }
 function updateActive(){
  if(!active)return
  active=current(activeId,active)
  levelMeter($('crTopXp'),active.progress)
  $('crDetails').textContent=active.name+' · Ур. '+active.level+' · '+R.classes[active.job].name+(pendingBoost(active).length||pendingMagic(active)?' ↑':' ›')
  field.upgrade(active,R.sheet(active,scores))
 }
 async function victory(fight){
  if(fight.saving||fight.awarded)return
  const id=active.progress.id,legacy=activeId==='legacy'
  const key=fight.key??=Levels.prefix(id,'win')+(fight.encounter?.winId??uid())
  fight.saving=true
  $('crEnd').disabled=$('crLeave').disabled=true
  $('crHint').textContent='Победа! Сохраняем опыт…'
  const error={textContent:''}
  for(let i=0;i<80&&(busy||syncing)&&!document.body.classList.contains('locked');i++)await new Promise(resolve=>setTimeout(resolve,100))
  if(document.body.classList.contains('locked')||(!valueOfField(id)&&!legacy))return
  const previous=valueOfField(key)
  const ok=!!previous||await updateExtras({[key]:fight.reward},error)
  fight.saving=false
  if(battle!==fight||!active||document.body.classList.contains('locked'))return
  $('crEnd').disabled=$('crLeave').disabled=false
  if(!ok){
   $('crEnd').textContent='Сохранить XP'
   $('crHint').textContent=error.textContent+' Повторите сохранение.'
   return
  }
  $('crLevelUp').hidden=false
  fight.awarded=true
  const gained=field.award(fight,!previous)
  updateActive()
  const notice=(gained?'Зелье +'+gained+' · ':'')+(previous?'Опыт уже получен':'+'+fight.reward+' XP')+' · '+(active.level>fight.level?'Новый уровень '+active.level+'! '+(pendingMagic(active)?'Выберите заклинания в «Развитии».':'Откройте «Развитие».'):'Всего '+active.progress.total+' XP')
  fight.awardText=notice
  fight.log.unshift(notice)
  $('crHint').textContent=notice
  $('crEnd').textContent=fight.encounter?'Продолжить':'Ещё бой'
 }
 function summary(h){
  const s=R.sheet(h,scores)
  return 'Ур. '+s.level+' · '+s.hp+' ОЗ · КД '+s.ac+' · '+s.speed+' футов'
 }
 function weaponLine(w){
  return 'Атака '+R.signed(w.bonus)+' · урон '+(w.beams>1?w.beams+' × ':'')+(w.dice||1)+'к'+w.die+(w.damage?R.signed(w.damage):'')+' · '+w.normal+(w.reach>w.normal?'/'+w.reach:'')+' фт'
 }
 function inventory(){
  if(!active||!visible()||$('crPack').disabled)return
  const dialog=$('crSheet'),root=$('crInfo')
  root.replaceChildren()
  const p=el(root,'div','','crInventory')
  const bag=field.inventory(),sheet=R.sheet(active,scores)
  el(p,'h2','Инвентарь')
  el(p,'p',active.name+' · '+(battle?.hp??sheet.hp)+'/'+(battle?.max??sheet.hp)+' ОЗ · '+bag.town.silver+' сер.','crOwner')
  if(bag.town.meal)el(p,'p','Ужин в таверне · +5 временных ОЗ в следующем бою','crReceipt')
  if(battle?.temp)el(p,'p','Временные ОЗ · '+battle.temp,'crReceipt')
  function item(icon,name,desc,use){
   const control=use?button(p,'',()=>{
    dialog.close()
    if(active&&visible())use()
   }):el(p,'div')
   control.className='crItem'
   const slot=el(control,'div','','crIcon')
   const canvas=el(slot,'canvas')
   canvas.setAttribute('aria-hidden','true')
   drawItem(canvas,icon)
   const body=el(control,'div')
   el(body,'b',name);el(body,'small',desc)
   return control
  }
  const torch=item('torch',bag.town.lantern?'Фонарь':'Факел',bag.lit?'Горит · свет до '+(bag.town.lantern?50:40)+' фт':'Погашен · без расхода топлива',field.toggleTorch)
  torch.id='crTorch'
  torch.disabled=!!battle?.result
  torch.classList.toggle('lit',bag.lit)
  el(torch,'span',bag.lit?'Потушить':'Зажечь')
  const potion=item('potion','Лечебное зелье','2к4 + 2 ОЗ · действие',field.drink)
  potion.id='crPotion'
  potion.disabled=!!bag.reason
  if(bag.reason)el(potion.children[1],'small',bag.reason,'crReason')
  el(potion,'span',bag.reason?'× '+bag.potions:'Выпить · '+bag.potions)
  if(bag.bundle){
   const ammo=item('ammo',bag.bundle.name,'Запас у торговца в Тихой Пристани. Тренировка на манекенах бесплатна.')
   el(ammo,'span','× '+bag.ammo)
  }
  if(bag.crystals!==null){
   const count=[1,2,4].filter(bit=>bag.crystals&bit).length
   const crystals=item('shard','Кристаллы карты','Каждый новый кристалл даёт зелье'+(battle?.encounter?' после победы.':'.'))
   el(crystals,'span',count+' / 3')
  }
  if(Object.values(bag.town.progress).some(n=>n>=0)){
   el(p,'h3','Задания')
   journal(p,bag.town)
  }
  el(p,'h3','Боевой набор')
  for(const mode of ['melee','ranged']){
   const w=battle?battle.equipment(mode):Yard.weapon(active,sheet.mods,5,mode)
   item(w.spell?'magic':w.ranged?'bow':'sword',w.name,weaponLine(w))
  }
  const gear=el(p,'details')
  el(gear,'summary','Снаряжение класса')
  el(gear,'p',R.classes[active.job].gear)
  el(p,'p','Инвентарь, серебро и задания сохраняются для этого героя на устройстве.','crLocal')
  dialog.showModal();dialog.scrollTop=0
 }
 drawItem($('crPackIcon'),'bag')
 $('crPack').onclick=inventory
 function describe(p,h){
  const {mods,level,magic,proficiency,saves,attacks,checks}=R.sheet(h,scores),job=R.classes[h.job]
  el(p,'h3',summary(h))
  el(p,'p',R.races[h.race].info)
  el(p,'p',job.features)
  el(p,'p',job.title+' · '+R.pathName(h)+'. '+R.pathInfo(h))
  el(p,'p',job.gear)
  el(p,'h3','Боевые параметры')
  el(p,'p','Атак оружием за действие · '+attacks+'   /   Мастерство +'+proficiency)
  if(magic.circle)el(p,'p',magic.pact?'Магия договора · '+magic.slots[0]+' яч. '+magic.circle+' круга':'Ячейки по кругам · '+magic.slots.map((count,i)=>(i+1)+' — '+count).join(' / '))
  for(const text of Yard.effects(h,level))el(p,'p',text,'crFeature')
  for(const mode of ['melee','ranged']){
   const w=Yard.weapon(h,mods,5,mode)
   el(p,'p',w.unavailable?w.name:w.name+' · '+weaponLine(w))
  }
  if(h.spellBook){
   const {spells,b,r}=G.resolve(h,mods,h.spellBook)
   el(p,'p','Выбрано · '+(spells.map(a=>a.title).join(', ')||'пока ничего'))
   if(r.wizard)el(p,'p','Книга · '+b.known.map(id=>G.byID.get(id).title).join(', '))
  }
  el(p,'p',R.backgrounds[h.bg][0]+' · '+R.backgrounds[h.bg][2])
  el(p,'p','Спасброски — '+saves.map((v,i)=>R.stats[i]+' '+R.signed(v)).join(', '))
  el(p,'p','Навыки — '+checks.map(({i,bonus})=>R.skills[i]+' '+R.signed(bonus)).join(', '))
  el(p,'p','Языки — '+['Общий',...[...R.tongues(h),...h.lang].map(i=>R.languages[i])].join(', '))
 }
 function sheet(h){
  scores=abilityScores()
  const p=$('crInfo');p.replaceChildren()
  el(p,'h2',h.name)
  progressBox(p,h,true);develop(p,h)
  spellPanel(p,h)
  el(p,'p',[R.races[h.race].name,R.classes[h.job].name,R.alignments[h.alignment]].join(' · '))
  const {values,mods}=R.sheet(h,scores)
  el(p,'p',R.standalone(h)?'D&D 5e · '+R.methods[h.method]+' · с бонусами расы':'Характеристики из «Ритма» · обновляются по итогам недели.')
  const grid=el(p,'div','','crStats')
  R.stats.forEach((n,i)=>el(grid,'div',n+' '+values[i]+' ('+R.signed(mods[i])+')'))
  h.traits?.forEach((v,i)=>{if(v.trim())el(p,'p',traits[i]+' — '+v)})
  describe(p,h);if(!$('crSheet').open)$('crSheet').showModal();$('crSheet').scrollTop=0
 }
 function reset(){
  $('crPack').hidden=true;$('crMaps').hidden=true;$('crCoins').hidden=false
  field.close();battle=null;scores=null;active=null;activeId=null;draft=null;choices=null
  $('crSheet').close();$('crInfo').replaceChildren();page.replaceChildren()
  $('crDetails').textContent=status.textContent=''
  $('crWorld').hidden=true;scroll.hidden=false;scroll.scrollTop=0
 }
 function enter(id,h){
  if(!visible()||!unlocked(R.races[h.race]))return
  reset();scores=abilityScores();active=current(id,h);activeId=id;scroll.hidden=true;$('crWorld').hidden=false
  updateActive()
  $('crPack').hidden=false;$('crMaps').hidden=false;$('crCoins').hidden=true
  field.open(id,active,R.sheet(active,scores))
 }
 function deletePrompt(id,h){
  const p=$('crInfo'),dialog=$('crSheet'),legacy=id==='legacy'
  p.replaceChildren()
  el(p,'h2','Удалить героя «'+h.name+'»?')
  el(p,'p',R.races[h.race].name+' · '+R.classes[h.job].name)
  el(p,'p',legacy?'Будут удалены прежний поход и прогресс этого героя на этом устройстве.':'Лист героя и его прогресс на картах будут удалены. При следующей синхронизации удаление передастся на другие устройства.')
  el(p,'p','Привычки, монеты, открытые расы и остальные герои сохранятся.')
  const error=el(p,'p')
  error.setAttribute('role','alert')
  const actions=row(p)
  const no=button(actions,'Отмена',()=>dialog.close())
  const yes=button(actions,'Удалить героя',async()=>{
   yes.disabled=true
   try{
    const changes=Levels.remove(h.progress.id,records.profile)
    if(!legacy)changes[id]=null
    if(Object.keys(changes).length&&!await updateExtras(changes,error))return
    if(legacy)localStorage.removeItem('ritm-crypt-1')
    if(yes.isConnected)dialog.close()
    if(visible())refresh()
    if(legacy)HexField.forget(id)
   }catch{
    status.textContent='Проверьте доступ к хранилищу устройства.'
   }finally{yes.disabled=false}
  })
  yes.className='crDanger'
  dialog.showModal()
  dialog.scrollTop=0
  no.focus({preventScroll:true})
 }
 function roster(){
  page.replaceChildren()
  const top=row(page)
  el(top,'h2','Мои герои')
  button(top,'＋ Создать героя',startDraft,true)
  el(page,'p','Начните с манекенов во дворе или нажмите «Карты». Исследуйте поляну, перейдите мост или отправляйтесь в подземелье. Одна клетка — 5 футов.')
  const grid=el(page,'div','','crGrid')
  function card(id,h,legacy=false){
   h=current(id,h)
   const p=panel(grid),r=R.races[h.race],head=row(p)
   portrait(head,h);el(head,'h3',h.name)
   el(p,'p',r.name+' · '+R.classes[h.job].name+' · '+R.pathName(h))
   el(p,'p',R.standalone(h)?'D&D 5e · '+R.methods[h.method]:'Характеристики из «Ритма»')
   el(p,'p',summary(h))
   progressBox(p,h)
   if(pendingMagic(h))el(p,'small','✦ Выбор заклинаний доступен в разделе «Развитие».','crFeature')
   if(legacy)el(p,'p','Раса и класс из прежнего похода.')
   const actions=row(p)
   button(actions,'Лист',()=>sheet(h))
   develop(actions,h)
   if(unlocked(r)){
    button(actions,'Продолжить',()=>enter(id,h),true)
    button(actions,'Тренировка',()=>{enter(id,h);field.change(3)})
   }
   else offer(actions,r)
   const remove=button(actions,'Удалить',()=>deletePrompt(id,h))
   remove.className='crRemove'
   remove.setAttribute('aria-label','Удалить героя '+h.name)
  }
  for(const [id,v] of Object.entries(records.profile||{}))if(id.startsWith('hero:')&&R.valid(v.value))card(id,v.value)
  try{
   const old=JSON.parse(localStorage.getItem('ritm-crypt-1'))
   if(old&&[old.job,old.race].every(n=>Number.isInteger(n)&&n>=0&&n<4)){
    if(!/^hero:[a-f0-9-]{36}$/.test(old.growthId)){
     old.growthId='hero:'+uid()
     localStorage.setItem('ritm-crypt-1',JSON.stringify(old))
    }
    card('legacy',{...R.preset(old.job,old.race),growthId:old.growthId,name:'Герой склепа'},true)
   }
  }catch{}
  if(!grid.children.length)el(panel(grid),'p','Начните с создания героя. Человек доступен сразу.')
  el(page,'h2','Расы · Ритм ур. '+(journey?.level||1))
  el(page,'p','Монеты за привычки открывают расу один раз для всех ваших героев.')
  const market=el(page,'div','','crGrid')
  for(const r of R.races){
   const p=panel(market),head=row(p);el(head,'h3',r.name);offer(head,r);el(p,'p',r.info)
  }
 }
 function startDraft(){
  reset()
  scores=abilityScores()
  draft=R.preset()
  choices={last:'standard',points:Array(6).fill(8)}
  editor()
 }
 function reroll(){
  choices.dice=R.roll()
  choices.roll=choices.dice.map(([a,b,c])=>a+b+c)
 }
 function setMethod(method){
  const h=draft
  h.method=method
  if(method!=='ritm')choices.last=method
  if(method==='roll'&&!choices.roll)reroll()
  h.base=choices[method]||[...R.classes[h.job].standard]
  editor()
 }
 function abilityEditor(h){
  const stats=panel(page),{values,mods}=R.sheet(h,scores)
  el(stats,'h3','Характеристики')
  const modes=row(stats),independent=R.standalone(h)
  modes.classList.add('crModes')
  for(const [label,custom] of [['Из «Ритма»',false],['С нуля по D&D',true]]){
   const b=button(modes,label,()=>{
    if(independent!==custom)setMethod(custom?choices.last:'ritm')
   },independent===custom)
   b.setAttribute('aria-pressed',String(independent===custom))
  }
  if(!independent){
   el(stats,'p','Значения из «Ритма». Выполняйте привычки, чтобы повысить характеристики по итогам недели.')
   const cells=el(stats,'div','','crStats')
   R.stats.forEach((n,i)=>el(el(cells,'label',n),'div',values[i]+' ('+R.signed(mods[i])+')'))
   return
  }
  el(stats,'p','Характеристики этого героя не зависят от привычек. Бонусы расы уже включены в итог.')
  const methods=Object.keys(R.methods)
  select(stats,'Способ распределения',Object.values(R.methods),methods.indexOf(h.method),i=>setMethod(methods[i])).id='crMethod'
  const points=h.method==='points'
  const actions=row(stats)
  if(points){
   el(actions,'strong','Осталось '+R.budget(h.base)+' из 27').id='crBudget'
   button(actions,'Сбросить',()=>{choices.points=Array(6).fill(8);setMethod('points')})
   el(stats,'p','Начните с 8. До 13 каждый шаг стоит 1 очко, до 14 и 15 — по 2.')
  }else{
   if(h.method==='roll'){
    button(actions,'Перебросить 4к6',()=>{reroll();setMethod('roll')})
    const log=el(stats,'details')
    el(log,'summary','Броски без младшей кости')
    choices.dice.forEach(([a,b,c,d])=>{
     const line=el(log,'div',a+' + '+b+' + '+c+' = '+(a+b+c)+' · ')
     el(line,'s',d)
    })
   }else button(actions,'По классу',()=>{delete choices.standard;setMethod('standard')})
   el(stats,'p','Выберите базовое число, чтобы поменять два значения местами.')
  }
  const grid=el(stats,'div','','crAllocation')
  for(const text of ['Параметр','База','Раса','Итог'])el(grid,'small',text)
  R.stats.forEach((n,i)=>{
   const id='crAbility'+i
   el(grid,'label',n).htmlFor=id
   const s=el(grid,'select')
   s.id=id
   if(points){
    const max=R.budget(h.base)+R.cost(h.base[i])
    for(let v=8;v<=15;v++){
     const opt=new Option(v,v)
     opt.disabled=R.cost(v)>max
     s.add(opt)
    }
    s.value=h.base[i]
    s.onchange=()=>{
     if(R.cost(+s.value)<=max)h.base[i]=+s.value
     editor()
    }
   }else{
    h.base.forEach((v,j)=>s.add(new Option(v,j)))
    s.value=i
    s.onchange=()=>{
     const j=+s.value
     ;[h.base[i],h.base[j]]=[h.base[j],h.base[i]]
     choices[h.method]=h.base
     editor()
    }
   }
   const extra=R.bonus(h,i)
   el(grid,'span',extra?'+'+extra:'—')
   el(grid,'b',values[i]+' ('+R.signed(mods[i])+')')
  })
 }
 function choosePath(job,sub){
  if(draft.job!==job){
   draft.job=job
   if(!choices.standard&&draft.method==='standard')draft.base=[...R.classes[job].standard]
   R.fill(draft)
  }
  draft.sub=sub
  editor()
 }
 function catalog(){
  const pos=scroll.scrollTop,h=draft,level=Levels.levelOf(journey?.xp??0)
  let selected=null,added=false
  page.replaceChildren()
  const head=row(page)
  el(head,'h2','Классы и подклассы')
  function close(item){
   if(item)choosePath(item.job,item.sub)
   else editor()
   scroll.scrollTop=pos
   $('crCatalog').focus({preventScroll:true})
  }
  button(head,'К герою',()=>close())
  const tools=el(page,'div','','crFinder')
  const search=el(tools,'input')
  search.type='search';search.id='crSearch';search.placeholder='Класс или подкласс'
  search.setAttribute('aria-label','Найти класс или подкласс')
  const tabs=row(tools)
  tabs.classList.add('crFilters')
  const all=button(tabs,'Все · '+R.catalog.length,()=>filter(false))
  const fresh=button(tabs,'Новые · '+R.search('',true).length,()=>filter(true))
  const results=el(page,'div','','crCatalogResults')
  function filter(next){
   selected=null;added=next;search.value='';render()
  }
  function render(){
   results.replaceChildren()
   all.setAttribute('aria-pressed',String(!added))
   fresh.setAttribute('aria-pressed',String(added))
   scroll.scrollTop=0
   const matches=R.search(search.value,added).filter(a=>selected===null||a.job===selected)
   if(!matches.length){
    el(results,'p','Совпадений нет. Попробуйте другое название или откройте весь каталог.')
    button(results,'Сбросить поиск',()=>filter(false))
    return
   }
   if(selected===null&&!search.value.trim()){
    const grid=el(results,'div','','crClassGrid')
    for(const [i,job] of R.classes.entries()){
     const paths=matches.filter(a=>a.job===i)
     if(!paths.length)continue
     const tile=button(grid,'',()=>{selected=i;render()})
     tile.dataset.classId=i
     if(h.job===i)tile.setAttribute('aria-current','true')
     portrait(tile,{job:i,race:h.race})
     const line=el(tile,'span')
     el(line,'b',job.name)
     el(line,'small','к'+job.hp+' · '+(added?'Новых':'Подклассов')+' '+paths.length)
    }
    return
   }
   if(selected!==null){
    const bar=row(results)
    const back=button(bar,'‹ К классам',()=>{selected=null;render()})
    const job=R.classes[selected]
    el(bar,'h3',job.name)
    el(results,'p','Кость хитов к'+job.hp+' · Спасброски — '+job.saves.map(i=>R.stats[i]).join(', ')+'. '+job.features)
    back.focus({preventScroll:true})
   }else el(results,'p','Найдено · '+matches.length).setAttribute('role','status')
   const list=el(results,'div','','crPathGrid')
   for(const a of matches){
    const item={job:a.job,sub:a.sub,level}
    const card=el(list,'div','','crPathCard')
    const pick=button(card,'',()=>close(a))
    pick.dataset.path=a.job+'-'+a.sub
    if(h.job===a.job&&h.sub===a.sub)pick.setAttribute('aria-current','true')
    el(pick,'small',R.classes[a.job].name+' · '+a.source)
    el(pick,'b',a.name)
    const caption=Talents.extra[a.job][a.sub]?.info||R.pathInfo(item).replace(/ (Доступно с \d+-го уровня|Подкласс открыт)\.$/,'')
    el(pick,'span',caption)
    const info=el(card,'details')
    el(info,'summary','Умения с '+a.level+'-го уровня')
    for(const n of Talents.levels(a.job,a.sub)){
     el(info,'div',n+' ур. · '+Talents.at(a.job,a.sub,n),n<=level?'crFeature':'')
    }
   }
  }
  search.oninput=()=>{selected=null;render()}
  render()
 }
 function editor(){
  const h=draft,pos=scroll.scrollTop
  page.replaceChildren()
  const top=row(page);portrait(top,h);el(top,'h2','Новый герой')
  el(page,'p','Уровень '+Levels.levelOf(journey?.xp??0)+' по привычкам · D&D 5e. Подкласс можно выбрать заранее.')
  const browse=button(page,'',catalog)
  browse.id='crCatalog'
  el(browse,'b','Выбрать из каталога')
  el(browse,'small',R.classes.length+' классов · '+R.catalog.length+' вариант подкласса')
  const p=panel(page),name=el(el(p,'label','Имя героя'),'input')
  name.maxLength=32;name.value=h.name;name.placeholder='Введите имя';name.id='crName'
  name.oninput=()=>{h.name=name.value}
  const grid=el(p,'div','','crGrid')
  function choice(key,title,items){
   return select(grid,title,items,h[key],i=>{
    if(key==='job')return choosePath(i,0)
    h[key]=i
    if(key!=='alignment')R.fill(h)
    editor()
   })
  }
  choice('race','Раса',R.races.map(r=>r.name+(unlocked(r)?'':' · '+r.cost+' ◉')))
  const race=R.races[h.race]
  choice('job','Класс',R.classes.map(c=>c.name)).id='crClass'
  const job=R.classes[h.job]
  select(grid,'Подкласс · '+job.title,job.paths,h.sub,i=>{h.sub=i;editor()}).id='crSubclass'
  choice('bg','Предыстория',R.backgrounds.map(b=>b[0]))
  choice('alignment','Мировоззрение',R.alignments)
  const extra=Talents.extra[h.job][h.sub]
  if(extra)el(p,'small',extra.source+' · адаптация для дуэлей','crFeature')
  el(p,'p',R.pathInfo({...h,level:Levels.levelOf(journey?.xp??0)}))
  if(!unlocked(race))offer(row(p),race)
  if(h.race===12&&R.standalone(h)){
   h.plus??=[1,2]
   const pair=el(p,'div','','crGrid')
   h.plus.forEach((n,i)=>select(pair,'Полуэльф · +1',R.stats.slice(0,5),n,j=>{
    if(h.plus[1-i]===j)h.plus[1-i]=n
    h.plus[i]=j;editor()
   }))
  }
  abilityEditor(h)
  const caster=casterDraft()
  spellPanel(page,caster,true)
  const training=panel(page)
  el(training,'h3','Владения')
  el(training,'p','От расы и предыстории — '+R.fixed(h).map(i=>R.skills[i]).join(', '))
  const picks=el(training,'div','','crGrid')
  function pick(arr,title,items,available){
   arr.forEach((n,i)=>{
    const swap=j=>{
     const next=[...arr],k=arr.indexOf(j)
     if(k!==-1)next[k]=n
     next[i]=j
     return next
    }
    select(picks,title+' '+(i+1),items.map((label,j)=>available(j,swap(j))?label:null),n,j=>{
     arr.splice(0,arr.length,...swap(j));editor()
    })
   })
  }
  pick(h.picks,'Навык',R.skills,(j,next)=>R.options(h).includes(j)&&R.valid({...h,name:'A',picks:next}))
  pick(h.lang,'Язык',R.languages,j=>!R.tongues(h).includes(j))
  const story=el(panel(page),'details')
  el(story,'summary','Характер и цели')
  h.traits??=traits.map(()=>'')
  traits.forEach((label,i)=>{
   const input=el(el(story,'label',label),'input')
   input.maxLength=120;input.value=h.traits[i];input.oninput=()=>{h.traits[i]=input.value}
  })
  describe(panel(page),caster)
  const footer=row(page)
  button(footer,'Создать и войти',async()=>{
   if(!h.name.trim()){name.focus();name.reportValidity();return}
   const id='hero:'+uid(),hero=structuredClone({...h,name:h.name.trim()})
   if(!unlocked(race)||!R.valid(hero))return
   const changes={[id]:hero},build=casterDraft()
   if(build.spellBook)changes[G.bookKey(id,build.level)]=build.spellBook
   if(await updateExtras(changes,status)&&draft===h){
    refresh();enter(id,hero)
   }
  },true).disabled=!unlocked(race)
  name.required=true;name.pattern='.*\\S.*'
  button(footer,'Отмена',()=>{reset();refresh()})
  scroll.scrollTop=pos
 }
 function refresh(){
  if(active&&(!unlocked(R.races[active.race])||(activeId!=='legacy'&&!valueOfField(activeId))))reset()
  for(const [id,entry] of Object.entries(records.profile||{})){
   if(!id.startsWith('hero:')||entry.value!==null||cleaned.has(id))continue
   try{HexField.forget(id);cleaned.add(id)}
   catch{status.textContent='Не удалось удалить локальный прогресс на картах.'}
  }
  if(!visible())return
  scores=abilityScores()
  $('crCoins').textContent=season().balance+' ◉'
  if(active)updateActive()
  else if(!draft)roster()
  else if(draft)editor()
 }
 $('crHeroes').onclick=()=>{reset();refresh()}
 $('crDetails').onclick=()=>sheet(active)
 $('crMaps').onclick=()=>{
  if(battle)return fightMenu(true)
  const p=$('crInfo');p.replaceChildren()
  const heading=el(p,'div','','crMapHeading')
  el(heading,'h2','Карты')
  const toggle=el(heading,'label','Сетка')
  const grid=el(toggle,'input')
  grid.id='crGrid';grid.type='checkbox';grid.checked=field.grid
  grid.onchange=()=>{field.grid=grid.checked}
  const inRun=field.scene===HexField.runIndex
  const run=field.savedRun()
  if(run){
   const b=button(p,inRun?HexField.runName:'Продолжить поход',()=>{
    $('crSheet').close()
    if(!inRun)field.change(HexField.runIndex)
   },inRun)
   b.classList.add('crChoice')
   el(b,'small',(inRun?'Текущий поход':HexField.runName)+' · разведано '+run.percent+'% · врагов осталось '+run.foes+' из '+run.rooms)
  }
  const enter=()=>{$('crSheet').close();field.newDungeon()}
  const fresh=button(p,'Новое подземелье',()=>{
   if(!run)return enter()
   p.replaceChildren()
   el(p,'h2','Заменить подземелье?')
   el(p,'p','Герой потеряет путь и кристаллы текущего похода. Опыт за победы и остальные карты сохранятся.')
   button(p,'Оставить текущую карту',()=>$('crMaps').click(),true).classList.add('crChoice')
   button(p,'Создать другую карту',enter).classList.add('crChoice','crRemove')
   $('crSheet').scrollTop=0
  })
  fresh.classList.add('crChoice','crNewRun')
  el(fresh,'small','Случайная карта · 9–14 залов')
  el(fresh,'small','Выход по золотой лестнице')
  if(run)el(p,'p','Кнопка «К выходу» подскажет путь. Чтобы прервать поход и вернуться позже, выберите другую карту.','crNote36')
  const descriptions=['Древнее святилище','15 залов · каменные галереи','25 залов · ледяные переходы','Тренировка · 5 манекенов']
  for(const area of [HexField.town,...HexField.outdoors,...HexField.maps]){
   const i=area.tint
   const current=field.scene===i
   const b=button(p,'',()=>{
    $('crSheet').close()
    if(!current)field.change(i)
   },current)
   b.classList.add('crChoice','crPlace')
   const thumb=el(b,'canvas')
   thumb.width=thumb.height=144
   thumb.setAttribute('aria-hidden','true')
   BattleArt.thumbnail(area,thumb)
   const label=el(b,'span',area.name)
   const total=HexField.homes(area).length
   const enemies=HexField.spawn(area,area.start,id=>!!valueOfField(Levels.prefix(active.progress.id,'win')+id))
   const count=enemies.size?'Враги · '+enemies.size+' из '+total:'Все враги побеждены'
   el(label,'small',area.town?'Поселение · Торговец, таверна и задания':(area.art?area.count+' клеток':descriptions[i])+(total?' · '+count:''))
  }
  el(p,'p','Сетка отмечает доступную для движения местность. Выберите клетку и подтвердите путь. Для боя коснитесь противника и нажмите «Вступить в бой». Побеждённые враги исчезают для этого героя. Во дворе нажмите на манекен для атаки. Перетаскивайте карту и меняйте масштаб двумя пальцами или колесом мыши.')
  el(p,'p','В подземельях затемнённые места уже разведаны. Стены закрывают обзор. Факел освещает до 8 клеток, фонарь — до 10. '+(R.vision(active)?'Тёмное зрение действует на '+R.vision(active)+' клеток.':'Вы видите на 5 клеток и дальше в свете факелов.'))
  el(p,'p','Разведка и положение каждого героя сохраняются на этом устройстве отдельно для каждой карты.')
  $('crSheet').showModal();$('crSheet').scrollTop=0
 }
 $('crConfirm').onclick=()=>field.confirm()
 $('crCancel').onclick=()=>field.cancel()
 $('crMinus').onclick=()=>field.scale(-.25)
 $('crPlus').onclick=()=>field.scale(.25)
 $('crAll').onclick=()=>field.scale(0)
 $('crFocus').onclick=()=>field.center()
 $('crGuide').onclick=()=>field.guide()
 document.addEventListener('keydown',e=>{
  if(!active||!visible()||$('crSheet').open||e.ctrlKey||e.altKey||e.metaKey)return
  const i=['KeyD','KeyE','KeyW','KeyA','KeyZ','KeyX'].indexOf(e.code)
  if(i>=0)field.move(i)
 })
 const root=document.documentElement
 const themeColor=document.querySelector('meta[name=theme-color]'),homeColor=themeColor.content
 let ownsFullscreen=false
 function exitScreen(){
  themeColor.content=homeColor
  sounds.pause()
  reset()
  if(!ownsFullscreen)return
  ownsFullscreen=false
  if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{})
 }
 function home(){
  $('mainNav').firstElementChild.click()
  $('mainNav').firstElementChild.focus({preventScroll:true})
 }
 $('crHome').onclick=home
 $('mainNav').addEventListener('click',event=>{
  if($('crypt').hidden){exitScreen();return}
  themeColor.content='#243856'
  sounds.unlock()
  $('crypt').scrollTop=0
  refresh()
  $('crHome').focus({preventScroll:true})
  // Installed web apps already occupy the screen. Keep the CSS layout if the browser declines.
  if(event.isTrusted&&document.fullscreenEnabled&&!document.fullscreenElement&&!matchMedia('(display-mode: standalone)').matches){
   ownsFullscreen=true
   root.requestFullscreen().then(()=>{
    if(!visible()||!ownsFullscreen){
     ownsFullscreen=true
     exitScreen()
    }
   }).catch(()=>{ownsFullscreen=false})
  }
 })
 document.addEventListener('fullscreenchange',()=>{
  if(ownsFullscreen&&!document.fullscreenElement){
   ownsFullscreen=false
   if(visible())home()
  }
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&visible()&&!document.querySelector('dialog[open]'))home()
 })

 document.addEventListener('visibilitychange',refresh)
 return {refresh,exitScreen}
})()
