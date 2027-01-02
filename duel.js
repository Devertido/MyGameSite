'use strict'
// One encounter starts after a long rest. No combat state is saved to the tracker.
const Duel=(()=>{
 const statNames=['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР']
 const types=['Страж','Лучник','Некромант','Скелет','Лютый волк','Элементаль огня']
 function opponent(level,type){
  const i=Number(type),base=Levels.opponent(level,i===1||i===2)
  return {...base,name:types[i],type:i,cr:[.25,.5,1,2,3,4][Math.min(5,Math.floor((level-1)/4))],undead:i===3,caster:i===2,beast:i===4,elemental:i===5,humanoid:i<=2,
   saves:i===2?[0,2,1,3,2,1]:i===1?[1,2,1,0,1,0]:[2,1,2,0,i===3?-1:1,0]}
 }
 function start(hero,sheet,board,type=0,roll=n=>1+Math.floor(Math.random()*n),paired=false,encounter=null,meal=0,{onEnemyStep,ammoStore,onEffect,second=false}={}){
  const l=sheet.level||1,p=sheet.proficiency||2,j=hero.job,k=hero.sub??0,m=sheet.mods
  const enemy=opponent(l,type),melee=()=>feet()===5
  const book=hero.spellBook?SpellCombat.load(hero,m):null
  const dcIndex=[0,4,3,4,0,5,4,4,5,1,5,5,3,3,3][j]
  const power=m[book&&book.r.circle?book.r.casting:(j===0||j===9)&&k===2?3:dcIndex],dc=8+p+power,tier=Levels.tier(l)
  const is=(job,sub,n=1)=>j===job&&k===sub&&l>=n
  const bundle=Yard.ammunition(hero)
  let reserve=(bundle?.size??0)*2
  const s={level:l,foe:enemy.name,enemyType:enemy.type,archer:enemy.type===1,paired,reward:enemy.reward,round:1,
   get ammo(){return ammoStore?.count??reserve},magic:sheet.magic.circle>0,
   hp:sheet.hp,max:sheet.hp,ac:sheet.ac,enemyHP:enemy.hp,enemyMax:enemy.hp,enemyAC:enemy.ac,
   encounter,pos:encounter?.origin??board.get('-3,0'),enemy:encounter?.tile??board.get('3,0'),log:[],result:'',attacks:sheet.attacks,
   speed:sheet.speed,left:sheet.speed,used:false,extra:0,reacted:false,disengaged:false,dodge:false,
   bonus:false,reaction:false,concentration:'',temp:0,form:0,ward:0,slots:[...sheet.magic.slots],ally:null}
  const partner=encounter?encounter.reinforcement:second?board.get('2,1'):null
  s.group=!!(partner&&!partner.wall&&partner!==s.enemy&&partner!==s.pos&&!encounter?.blocked.has(partner)&&board.get(partner.id)===partner)
  s.unit=1
  if(s.group)s.other={unit:2,enemy:partner,enemyHP:enemy.hp,reacted:false,ailments:{},surprised:false}
  const log=text=>{
   s.log.unshift('Раунд '+s.round+' · '+(s.group?'№'+s.unit+' · ':'')+text)
   if(s.log.length>120)s.log.length=120
   s.last=text
  }
  const feet=()=>HexField.distance(s.pos,s.enemy)*5
  const occupied=t=>encounter?.blocked.has(t)||otherAlive()&&t===s.other.enemy||s.echoes?.includes(t)
  const visible=t=>!encounter||HexField.sees(board,s.pos,t,Realm.vision(hero),encounter.torch)
  const canSee=()=>visible(s.enemy)
  // Emit before HP changes. The board can replay several hits in order without
  // rolling again or reading the translated combat log.
  let effects=0
  function emit(source,target,weapon,amount,miss=false){
   effects++
   if(!onEffect)return
   const seen=canSee()
   if(!seen&&(source==='foe'||target==='foe'))return
   const {name,kind,spell,ranged,crit,heal,projectile,shots}=weapon
   onEffect(s,{source,target,name,kind,spell,ranged,crit,heal,projectile,shots,amount,miss,seen})
  }
  const dice=(n,die)=>Array.from({length:n},()=>roll(die)).reduce((a,b)=>a+b,0)
  const int=n=>Math.max(1,n)
  const d20=(adv,dis)=>{const r=roll(20);return !!adv===!!dis?r:adv?Math.max(r,roll(20)):Math.min(r,roll(20))}
  const state={get dim(){return !encounter?.torch&&(enemy.caster||enemy.undead)}},turn={},pools={},names={},until={},ailments={},auto={},hooks={}
  const on=(event,fn)=>(hooks[event]??=[]).push(fn)
  const fire=(event,data={})=>{for(const fn of hooks[event]||[])fn(data);return data}
  // A group rolls one initiative. Positions, reactions and conditions belong
  // to individual creatures, even while an effect temporarily changes target.
  const otherAlive=()=>s.other?.enemyHP>0
  const seeOther=()=>!!(otherAlive()&&visible(s.other.enemy))
  const inRadius=(radius=Infinity)=>otherAlive()&&HexField.distance(s.enemy,s.other.enemy)*5<=radius
  function swap(){
   const b=s.other
   for(const key of ['enemy','enemyHP','reacted','unit']){
    const previous=s[key];s[key]=b[key];b[key]=previous
   }
   ;[enemy.surprised,b.surprised]=[b.surprised,enemy.surprised]
   const saved={...ailments}
   for(const key in ailments)delete ailments[key]
   Object.assign(ailments,b.ailments)
   b.ailments=saved
  }
  function secondary(fn,radius=Infinity,blind=false){
   if(!inRadius(radius)||s.result||!blind&&!seeOther())return
   swap()
   try{return fn()}finally{swap()}
  }
  function settle(){
   if(!s.enemyHP&&otherAlive())swap()
  }
  const finish=fn=>(...args)=>{
   try{return fn(...args)}finally{settle()}
  }
  function defeat(killed){
   s.enemyHP=0
   if(killed)fire('kill',{unit:s.unit})
   if(!otherAlive()&&!s.result){s.result='Победа';fire('win')}
  }
  const marks=new Map()
  const mark=key=>marks.set(key,s.unit)
  const targetEffects=new Set(['Метка охотника','Сглаз','Проклятие','Метка всадника','Обет вражды','Добыча','Проницательный бой','Путь к могиле','Клеймо','Мистический удар'])
  const someoneNear=()=>melee()&&!helpless()&&!afflicted('Ослепление')||inMeleeOfOther()
  const inMeleeOfOther=()=>otherAlive()&&HexField.distance(s.pos,s.other.enemy)===1&&secondary(()=>!helpless()&&!afflicted('Ослепление'))
  function groupMenu(add){
   if(seeOther()){
    const b=s.other
    add('swapTarget','Цель · '+enemy.name+' №'+b.unit,b.enemyHP+' ОЗ · '+HexField.distance(s.pos,b.enemy)*5+' фт. Можно нажать на врага на поле.','free',true,swap)
   }
   if(s.concentration){
    const key=s.concentration
    add('dropFocus','Прервать концентрацию',key,'free',true,()=>expire(key))
    if(['Метка охотника','Сглаз'].includes(key)&&marks.get(key)!==s.unit&&!otherAlive()){
     add('remark','Перенести · '+key,'Без расхода ячейки','bonus',state.markLost<s.round||'Со следующего хода',()=>mark(key),null,90)
    }
   }
  }
  on('kill',()=>{if(marks.get(s.concentration)===s.unit)state.markLost=s.round})
  function blocked(){
   if(!otherAlive()&&!s.echoes?.length)return encounter?.blocked
   const blockedTiles=new Set(encounter?.blocked)
   if(otherAlive())blockedTiles.add(s.other.enemy)
   for(const tile of s.echoes||[])blockedTiles.add(tile)
   return blockedTiles
  }
  function pool(key,label,max){
   pools[key]=max;names[key]=label
  }
  function spend(key,n=1){
   if(!(pools[key]>=n))return false
   pools[key]-=n
   if(key==='sorcery')fire('sorcerySpent',{n})
   return true
  }
  const rank=()=>s.slots.findIndex(n=>n>0)+1
  function takeSlot(min=1,max=9){
   const index=s.slots.findIndex((n,i)=>n>0&&i+1>=min&&i<max)
   if(index<0)return 0
   s.slots[index]--;return index+1
  }
  function reaction(key,label,cost,trigger,run){
   if(auto[key]===false||s.reaction||s.result||!trigger||cost&&!spend(cost))return false
   s.reaction=true;log('Реакция · '+label);run()
   return true
  }
  function expire(key){
   if(!until[key])return
   delete until[key];marks.delete(key)
   if(s.concentration===key)s.concentration=''
   fire('expire',{key})
  }
  function focus(key,duration=10){
   if(s.concentration)expire(s.concentration)
   s.concentration=key;effect(key,duration)
   log('Концентрация · '+key)
  }
  function effect(key,rounds=1){
   until[key]=s.round+rounds
   if(targetEffects.has(key))mark(key)
  }
  const has=key=>!!until[key]&&(!marks.has(key)||marks.get(key)===s.unit)||key==='Невидимость'&&!!until['Высшая невидимость']
  const afflicted=key=>!!ailments[key]||key==='Опутан'&&!!ailments['Огненные оковы']
  function inflict(name,rounds=1,repeat=-1,threshold=dc,source=''){
   if(name==='Отравление'&&(enemy.undead||enemy.elemental)){log('Иммунитет · '+name);return}
   ailments[name]={end:s.round+rounds,repeat,threshold,source}
   log(enemy.name+' · '+name)
   if(name==='Подчинение')defeat(false)
  }
  on('expire',({key})=>{
   if(key==='Призыв элементаля'&&s.ally?.name==='Элементаль'||key==='Призыв животных'&&s.ally?.name==='Волк')s.ally=null
   for(const list of [ailments,s.other?.ailments||{}])for(const [name,a] of Object.entries(list))if(a.source===key)delete list[name]
  })
  const helpless=()=>afflicted('Ошеломление')||afflicted('Паралич')||afflicted('Сон')||afflicted('Недееспособность')||afflicted('Изгнание')
  const noReaction=()=>has('Удар зефира')||helpless()||afflicted('Без реакции')||afflicted('Очарование')||s.reacted
  function enemySave(i,threshold=dc,dis=false){
   const test=fire('enemySave',{i,dis:dis||i===1&&afflicted('Опутан'),bonus:enemy.saves[i]+Math.floor((l-1)/5),threshold})
   const natural=test.fixed??d20(test.adv,test.dis)
   const total=natural+test.bonus
   const result=(!(afflicted('Ошеломление')||afflicted('Паралич'))||i!==0&&i!==1)&&total>=threshold
   log('Спасбросок цели · '+statNames[i]+' '+total+' против '+threshold+' · '+(result?'успех':'провал'))
   return result
  }
  function save(i,threshold,name,magic=false){
   const test=fire('save',{i,threshold,name,magic,dis:state.exhaustion>=3,adv:i===1&&s.dodge,bonus:sheet.saves[i]})
   const n=test.fixed??d20(test.adv,test.dis)
   test.total=Math.max(test.floor||1,n)+test.bonus
   if(test.total<threshold)fire('failedSave',test)
   log(name+' · '+statNames[i]+' '+test.total+' против '+threshold)
   if(test.total>=threshold)fire('saved',test)
   return test.total>=threshold
  }
  function adjust(n,kind,grave){
   if(enemy.undead&&kind==='яд'||enemy.elemental&&['огонь','яд'].includes(kind))return 0
   return Math.max(0,Math.floor(n))*(grave||enemy.undead&&kind==='дробящий'?2:1)
  }
  function hurt(n,label,kind='',weapon){
   if(s.result||!s.enemyHP||afflicted('Изгнание'))return
   const packet=fire('damageOut',{n,kind,label})
   if(kind==='огонь'&&afflicted('Масло')&&!turn.oil){packet.n+=5;turn.oil=true}
   // Immunity and vulnerability affect only the corresponding damage type.
   const riders=weapon?.riders||[]
   const total=riders.reduce((v,a)=>v+a.n,0)
   const factor=n?packet.n/n:1
   const dealt=adjust(packet.n-total*factor,kind,weapon?.grave)+riders.reduce((v,a)=>v+adjust(a.n*factor,a.kind,weapon?.grave),0)
   emit(weapon?.ally?'ally':'hero','foe',weapon||{name:label,kind,spell:true},dealt)
   s.enemyHP=Math.max(0,s.enemyHP-dealt)
   if(label)log(label+' · урон '+dealt+(kind?' · '+kind:''))
   if(dealt){
    delete ailments['Изгнан страхом'];delete ailments['Недееспособность'];delete ailments['Очарование']
    fire('hurt',{dealt,kind})
   }
   if(!s.enemyHP&&!s.result)defeat(true)
   return dealt
  }
  function areaIncludes(area){
   if(!area||!seeOther())return false
   if(encounter&&area.radius&&!HexField.clear(board,s.enemy,s.other.enemy))return false
   const a=s.enemy,b=s.other.enemy
   if(area.radius)return inRadius(area.radius)
   const range=HexField.distance(s.pos,b)*5
   if(!range||range>area.length)return false
   const x=a.x-s.pos.x,y=a.y-s.pos.y,dx=b.x-s.pos.x,dy=b.y-s.pos.y
   return x*dx+y*dy>0&&Math.abs(x*dy-y*dx)<=(area.line?Math.hypot(x,y)*Math.sqrt(3)/2:(x*dx+y*dy)/2)+1e-6
  }
  function burst(label,index,n,die,bonus=0,half=true,kind='',threshold=dc,area){
   const both=areaIncludes(area)
   const test=()=>{
    turn.radiant=kind==='огонь'||kind==='излучение'
    const passed=enemySave(index,threshold)
    turn.radiant=false
    return passed
   }
   const passed=test()
   const values=Array.from({length:n},()=>turn.maxDice?die:roll(die))
   if(turn.empower){
    values.sort((x,y)=>x-y)
    for(let i=0;i<Math.min(values.length,int(m[5]));i++)if(values[i]<=die/2)values[i]=roll(die)
    turn.empower=false
   }
   const sum=Math.max(0,values.reduce((total,v)=>total+v,bonus))
   turn.maxDice=false
   const apply=saved=>{
    const dealt=hurt(saved?(half?Math.floor(sum/2):0):sum,label,kind)
    if(!saved&&s.enemyHP)area?.onFail?.()
    if(!saved&&s.enemyHP&&area?.push)moveEnemy(area.push)
    if(!saved&&s.enemyHP&&area?.flee&&!noReaction()&&!afflicted('Опутан')&&!afflicted('Обездвижен')){
     s.reacted=true
     if(melee())fire('opportunity',{stop:false})
     if(!turn.hold&&s.enemyHP)moveEnemy(6)
    }
    return dealt
   }
   const damage=apply(passed)
   if(both)secondary(()=>apply(test()))
   return damage
  }
  function heal(n,name='Лечение',target=s){
   if(!target||target===s&&target.hp<=0&&!state.undying)return
   const amount=Math.min(Math.max(0,n),target.max-target.hp)
   if(amount)emit('hero',target===s?'hero':'ally',{name,spell:true,heal:true},amount)
   target.hp+=amount
   if(target===s&&target.hp>0)state.undying=false
   log(name+' · '+(target===s?'герой':target.name)+' +'+amount+' ОЗ')
  }
  function potionReason(){
   if(s.result)return 'Бой завершён'
   if(s.form)return 'Вернитесь в обычный облик'
   if(turn.still||s.used)return 'Действие потрачено'
   if(s.hp>=s.max)return 'Здоровье полное'
   return ''
  }
  function drink(consume){
   if(potionReason()||!consume())return false
   s.used=true
   heal(dice(2,4)+2,'Лечебное зелье')
   return true
  }
  function temp(n){s.temp=Math.max(s.temp,n,0);log('Временные ОЗ · '+s.temp)}
  function receive(n,kind='рубящий',source=enemy.name,weapon={name:source,spell:true,kind}){
   if(s.result)return
   const impact=()=>emit('foe','hero',weapon,n)
   if(!n){impact();return 0}
   const absorbed=Math.min(s.ward,n)
   s.ward-=absorbed;n-=absorbed
   if(absorbed)log('Барьер поглотил '+absorbed)
   if(!n){impact();return 0}
   const packet=fire('incoming',{n,kind,spell:!!weapon.spell,physical:['рубящий','колющий','дробящий'].includes(kind)})
   if(packet.immune)n=0
   else n=Math.max(0,Math.floor(packet.n/(packet.resist?2:1)))
   impact()
   if(!n){log(source+' · весь урон предотвращён');return 0}
   state.wounded=true
   const shield=Math.min(s.temp,n);s.temp-=shield
   const form=Math.min(s.form,n-shield);s.form-=form
   if(form&&!s.form){fire('revert');log('Дикий облик рассеялся')}
   s.hp=Math.max(0,s.hp-(n-shield-form))
   if(s.hp===0){
    if(hero.race===3&&!s.spent){s.hp=1;s.spent=true;log('Стойкость полуорка')}
    else fire('fatal',{n,kind})
   }
   if(!s.hp&&!state.undying&&!s.result){
    if(s.concentration)expire(s.concentration)
    s.result='Поражение';return n
   }
   if(s.concentration&&!save(2,Math.max(10,Math.floor(n/2)),'Концентрация')){
    const lost=s.concentration;expire(lost);log('Потеря концентрации · '+lost)
   }
   fire('damaged',{n,kind})
   return n
  }
  // Companions share the hero's token on this single-player board.
  function companion(name,hp,die,bonus=p+power,damage=p,ac=12+p,free=false){
   s.ally={name,hp,max:hp,die,bonus,damage,ac,free,temp:0}
   log(name+' · '+hp+' ОЗ')
  }
  const allyAlive=()=>!!s.ally&&s.ally.hp>0
  function assist(){
   const {count}=fire('allyAction',{count:1})
   for(let i=0;i<count&&s.enemyHP;i++)allyStrike()
  }
  function allyStrike(){
   if(!allyAlive()||s.result||afflicted('Изгнание')||!canSee())return
   const a=s.ally
   const w={name:a.name,die:a.die,damage:a.damage,bonus:a.bonus,ally:true,advantage:!!turn.help||afflicted('Опутан')||afflicted('Паралич')||afflicted('Ошеломление'),autoCrit:melee()&&afflicted('Паралич')}
   fire('allyAttack',w)
   const hit=Yard.attack(w,s.enemyAC,roll)
   if(hit.hit){
    fire('allyDamage',{hit,w})
    hit.damage=hurt(hit.damage,null,w.kind||'',{...w,crit:hit.crit,ranged:!melee()})??0
   }
   else emit('ally','foe',{...w,ranged:!melee()},0,true)
   log(a.name+' · '+Yard.outcome(w,s.enemyAC,hit))
   fire('allyHit',{w,hit})
  }
  // Emit the actual route, including forced moves and changes of direction.
  function stepEnemy(next){
   if(onEnemyStep)onEnemyStep(s,next,canSee(),visible(next))
   if(state.fearSource===s.enemy)state.fearSource=next
   s.enemy=next
  }
  function moveEnemy(n,away=true){
   if(n<=0)return
   for(let i=0;i<n;i++){
    const next=s.enemy.edges.find(x=>x&&!x.wall&&x!==s.pos&&!occupied(x)&&(HexField.distance(x,s.pos)*5-feet())===(away?5:-5))
    if(!next)break
    stepEnemy(next)
   }
   log('Дистанция · '+feet()+' фт')
  }
  function teleport(n){
   turn.teleport=n
   log('Выберите свободный гекс в радиусе '+n+' фт')
  }
  function jump(tile){
   if(!turn.teleport||s.result||!tile||tile.wall||tile===s.enemy||board.get(tile.id)!==tile||occupied(tile)||!visible(tile)||HexField.distance(s.pos,tile)*5>turn.teleport)return false
   if(tile===s.pos)return false
   if(turn.placeEcho){
    s.echoes??=[]
    if(s.echoes.length>=(l>=18?2:1))s.echoes.shift()
    s.echoes.push(tile);effect('Эхо',600)
    turn.placeEcho=false;turn.teleport=0
    log('Эхо призвано · до цели '+HexField.distance(tile,s.enemy)*5+' фт')
    return true
   }
   s.pos=tile;turn.teleport=0;log('Перемещение без провокации · до цели '+feet()+' фт')
   return true
  }
  function equipment(mode){
   const w=Yard.weapon(hero,m,feet(),mode)
   w.weapon=!w.spell
   w.kind??=w.spell?(j===11?'силовой':j===14?'психический':'огонь'):w.ranged?'колющий':[2,3,7,14].includes(j)?'дробящий':'рубящий'
   fire('equip',w)
   return w
  }
  const dis=w=>!w.ignoreDis&&!!(w.disadvantage||w.ranged&&someoneNear()&&!w.projected||afflicted('Невидимость цели'))
  function readyWeapon(mode=melee()?'melee':'ranged'){
   const w=equipment(mode)
   if(w.unavailable)return w.name
   if(w.ammo&&!s.ammo)return w.ammo.empty
   return canSee()&&feet()<=w.reach||'Цель вне досягаемости'
  }
  function spendAmmo(w){
   if(!w.ammo)return true
   try{
    if(s.ammo>0){
     if(!ammoStore){reserve--;return true}
     if(ammoStore.spend())return true
    }
    log(w.ammo.empty+' · пополните запас у торговца в Тихой Пристани.')
   }catch{log('Не удалось сохранить боеприпасы. Выстрел отменён.')}
   return false
  }
  function strike(w,prepaid=false){
   if(s.result||!s.enemyHP||afflicted('Изгнание')||!canSee())return
   if(!prepaid&&!spendAmmo(w))return
   if(!state.enemyTurn)turn.attacked=true
   w.extra=[...(w.extra||[])]
   w.weapon??=false
   w.ranged=!!w.ranged
   if(turn.hidden||afflicted('Сон')||afflicted('Ошеломление')||afflicted('Паралич')||afflicted('Опутан')||afflicted('Ослепление')||has('Невидимость')||turn.adv)w.advantage=true
   if(state.afraid||state.exhaustion>=3)w.disadvantage=true
   if(afflicted('Сбит с ног')){if(melee())w.advantage=true;else w.disadvantage=true}
   if((afflicted('Паралич')||afflicted('Сон'))&&melee())w.autoCrit=true
   fire('swing',w)
   const blocked=dis(w)
   w.netAdv=!!w.advantage&&!blocked
   w.netDis=blocked&&!w.advantage
   let hit=Yard.attack(w,s.enemyAC,roll,blocked)
   const test={w,hit,ac:s.enemyAC}
   if(!hit.hit)fire('miss',test)
   hit=test.hit
   let applied=0
   if(hit.hit){
    w.riders=[]
    const add=(count,die,flat=0,kind=w.kind)=>{
     const extra=Array.from({length:count*(hit.crit?2:1)},()=>roll(die))
     const n=extra.reduce((a,b)=>a+b,flat)
     if(kind!==w.kind)w.riders.push({n,kind})
     hit.dice.push(...extra);hit.damage+=n;w.damage+=flat
    }
    fire('hit',{w,hit,add})
    applied=hurt(hit.damage,null,w.kind,{...w,crit:hit.crit})??0
    hit.damage=applied
   }else emit('hero','foe',w,0,true)
   log(w.name+' · '+Yard.outcome(w,s.enemyAC,hit))
   turn.hidden=false
   if(!s.result)fire('after',{w,hit,applied})
   return hit
  }
  function spellAttack(name,n,die,damage=0,ranged=true,kind='силовой'){
   return strike({name,dice:n,die,damage,ranged,spell:true,kind,bonus:power+p})
  }
  function canShoot(mode){
   const w=equipment(mode)
   return !w.unavailable&&!s.result&&(!w.ammo||s.ammo>0)&&canSee()&&!afflicted('Изгнание')&&feet()<=w.reach&&(!s.used||s.extra>0&&(!w.spell||turn.canReplace))&&!(w.spell&&s.form&&l<18)
  }
  function shoot(mode){
   if(!canShoot(mode))return
   const w=equipment(mode)
   if(!spendAmmo(w))return
   if(!s.used&&(!w.spell||is(2,8,6))){
    const action=fire('attackAction',{count:s.attacks})
    s.extra=action.count-1
   }else if(s.used){
    s.extra--
    if(w.spell)turn.canReplace=false
   }
   s.used=true;turn.attacked=true
   if(w.spell){turn.cantrip=true;turn.canReplace=false}
   else{turn.weapon=true;turn.mode=mode}
   for(let i=0;i<w.beams&&!s.result;i++)strike({...w},true)
  }
  const producers=[],reactions=[],notes=[]
  function menu(fn){producers.push(fn)}
  function passive(label,text){notes.push({label,text})}
  function respond(id,label,desc,event,check,run,cost){
   reactions.push({id,label,desc,cost})
   on(event,a=>reaction(id,label,cost,check(a),()=>run(a)))
  }
  function abilities(){
   if(s.result)return []
   const entries=[]
   function add(id,label,desc,cost,condition,run,pay,range,spell,ammunition){
    if(book&&['flame','mock','hex','bolt','quick','signature'].includes(id)&&!book.allows(id))return
    let reason=''
    const [resource,n=1]=pay||[]
    if(spell===0&&cost==='action'&&is(2,8,6)&&s.used&&turn.canReplace&&s.extra)cost='attack'
    if(turn.still)reason='Восстановление после ускорения'
    else if(cost==='action'&&s.used)reason='Действие потрачено'
    else if(cost==='bonus'&&s.bonus)reason='Бонусное действие потрачено'
    else if(cost==='attack'&&s.used&&!s.extra)reason='Нет атак'
    else if(resource&&!(pools[resource]>=n))reason='Недостаточно ресурса · '+names[resource]
    else if(range&&afflicted('Изгнание'))reason='Цель временно изгнана'
    else if(range&&!canSee())reason='Цель вне поля зрения'
    else if(range&&feet()>range)reason='Нужно подойти на '+range+' фт'
    else if(condition!==true)reason=condition||'Условия не выполнены'
    if(book&&spell!=null){
     const base=id.split('-')[0]
     const card=base.startsWith('book')?Grimoire.byID.get(Number(base.slice(4))):Grimoire.byKey.get(SpellCombat.native[base])
     if(card&&!label.includes(card.title))desc=card.title+' · '+desc
    }
    entries.push({id,spell,ammunition,label,desc,cost,range,reason,available:!reason,resource,n,run,remaining:pools[resource],price:resource?names[resource]+' · '+n+' из '+(pools[resource]===Infinity?'∞':pools[resource]):''})
   }
   for(const fill of producers)fill(add)
   if(allyAlive()&&!s.ally.free)add('pet',s.ally.name,'Приказать спутнику атаковать','bonus',!canSee()?'Цель вне поля зрения':!turn.pet||'Спутник уже атаковал',()=>{turn.pet=true;assist()})
   return entries
  }
  function tactic(key){
   if(s.result)return
   if(key.startsWith('reaction:')){
    const id=key.slice(9)
    if(reactions.some(r=>r.id===id))auto[id]=auto[id]===false
    return
   }
   const a=abilities().find(a=>a.id===key)
   if(a?.available){
    if(a.ammunition&&!spendAmmo(a.ammunition))return
    if(a.resource&&!spend(a.resource,a.n))return
    if(a.cost==='bonus')s.bonus=true
    if(a.cost==='action'){
     s.used=true
     if(a.spell===0&&is(2,8,6)){
      s.extra=fire('attackAction',{count:s.attacks}).count-1;turn.canReplace=false
     }
    }
    if(a.cost==='attack'&&a.spell===0)turn.canReplace=false
    if(a.cost==='attack'){
     turn.attacked=true
     if(!s.used){s.used=true;s.extra=fire('attackAction',{count:s.attacks}).count-1}
     else s.extra--
    }
    log(a.label)
    const before=effects
    a.run()
    if(a.spell===0)fire('castTrick')
    if(a.spell!=null&&before===effects)emit('hero',a.range?'foe':'hero',{name:a.label,spell:true},null)
    return
   }
   if(s.used)return
   if(key==='dash'){s.left+=s.speed;log('Рывок · доступно '+s.left+' фт')}
   else if(key==='dodge'){s.dodge=true;log('Уклонение · помеха врагу')}
   else if(key==='leave'){s.disengaged=true;log('Отход · можно отступить без ответного удара')}
   else return
   s.used=true
  }
  function enemyHit(opportunity=false){
   if(afflicted('Тени')&&!melee()){log('Тени скрывают цель');return}
   if(!s.enemyHP||!canSee()||helpless()||s.result||afflicted('Очарование')||afflicted('Изгнание'))return
   const bow=s.archer&&!opportunity&&!melee(),spell=enemy.caster&&!opportunity&&!afflicted('Нет магии')
   if(spell){
    const blast=s.round%3===2,mental=s.round%3===0
    const magic=fire('enemySpell',{rank:blast?1:mental?2:0,cancel:false})
    if(magic.cancel||s.result||!s.enemyHP)return
    if(blast||mental){
     const name=blast?'Ледяной взрыв':'Шёпот ужаса'
     const success=save(blast?1:4,8+enemy.bonus,name,true)
     if(s.result)return
     if(mental&&!success&&!has('Аура отваги')&&!has('Героизм')&&!state.fearless){
      state.afraid=true;state.fearSource=s.enemy;log('Страх · помеха на атаки до конца следующего хода')
     }
     const evade=blast&&state.evasion
     const n=Math.floor(dice(enemy.dice+Number(blast),6)/(success?2:1))
     const taken=receive(evade?success?0:Math.floor(n/2):n,blast?'холод':'психический',name)
     log(name+' · урон '+(taken||0)+(evade?' · Увёртливость':''))
     return
    }
   }
   const w={name:enemy.beast?'Укус':enemy.elemental?'Огненное касание':spell?'Ледяной луч':bow?'Лук':s.archer?'Кинжал':'Меч',die:spell?8:s.archer&&!bow?4:6,dice:enemy.dice,bonus:enemy.bonus,damage:enemy.damage,
    ranged:spell||bow,spell,kind:enemy.elemental?'огонь':enemy.beast?'колющий':spell?'холод':bow||s.archer?'колющий':'рубящий',
    disadvantage:s.dodge||afflicted('Ослепление')||afflicted('Страх')||afflicted('Отравление')||afflicted('Опутан')||has('Невидимость')||spell&&melee()||turn.mock===s.unit}
   if(turn.mock===s.unit)turn.mock=false
   const ally=allyAlive()&&!opportunity&&s.round%2===0
   if(ally&&afflicted('Вызов')||!ally&&afflicted('Сияние'))w.disadvantage=true
   const test=fire('target',{w,ally,ac:ally?s.ally.ac:s.ac,cancel:false,opportunity})
   if(test.cancel||s.result||!s.enemyHP)return
   let a=test.hit=Yard.attack(w,test.ac,roll)
   if(a.hit){fire('defend',test);a=test.hit}
   if(s.result||!s.enemyHP)return
   if(test.cancel||!a.crit&&a.total<test.ac){a.hit=false;a.damage=0}
   if(!a.hit){
    a.damage=0;a.crit=false
    emit('foe',test.ally?'ally':'hero',w,0,true)
    fire('evaded',test)
   }
   if(s.result||!s.enemyHP)return
   const label=(opportunity?'Ответный удар':enemy.name)+(test.ally?' → '+s.ally.name:'')+' · '+w.name
   if(a.hit)fire('reduce',test)
   if(s.result||!s.enemyHP)return
   if(test.ally){
    if(a.hit)emit('foe','ally',{...w,crit:a.crit},a.damage)
    const n=Math.max(0,a.damage-s.ally.temp)
    s.ally.temp=Math.max(0,s.ally.temp-a.damage)
    s.ally.hp=Math.max(0,s.ally.hp-n)
   }else if(a.hit){
    a.damage=receive(a.damage,w.kind,w.name,{...w,crit:a.crit})??0
   }
   log(label+' · '+Yard.outcome(w,test.ac,a))
   if(!s.result&&s.enemyHP&&a.hit){
    fire('struck',test)
    if(!s.result&&enemy.beast&&!test.ally&&!has('Крылья сумрака')&&!save(0,8+enemy.bonus,'Укус')){
     state.prone=true;log('Вы сбиты с ног. Подъём отнимет половину движения.')
    }
   }
   if(!s.result&&s.enemyHP)fire('attacked',test)
  }
  function risk(from=s.pos,to){
   const check=()=>!s.disengaged&&!noReaction()&&!has('Невидимость')&&(!to||HexField.distance(from,s.enemy)===1&&HexField.distance(to,s.enemy)>1)
   return !!(check()||secondary(check))
  }
  function walk(t){
   if(state.afraid&&t&&HexField.distance(t,state.fearSource||s.enemy)<HexField.distance(s.pos,state.fearSource||s.enemy)){log('Страх мешает подойти ближе');return false}
   if(s.result||!t||occupied(t)||t===s.enemy||!s.pos.edges.includes(t)||t.wall||s.left<5)return false
   const provoke=()=>{
    if(melee()&&HexField.distance(t,s.enemy)>1&&!noReaction()&&!s.disengaged&&!has('Невидимость')){
     s.reacted=true;enemyHit(true)
    }
   }
   provoke();secondary(provoke)
   if(s.result)return false
   s.pos=t;s.left-=5;turn.moved=true;turn.steps=(turn.steps||0)+1
   return true
  }
  function reply(){
   state.enemyTurn=true
   try{
    if(s.enemyHP)replyOne()
    secondary(replyOne,Infinity,true)
   }finally{state.enemyTurn=false;settle()}
  }
  function replyOne(){
   s.reacted=false;turn.hold=false;turn.sneak=false
   fire('enemyStart')
   if(s.result||!s.enemyHP)return
   const distance=feet()
   if(enemy.surprised){enemy.surprised=false;log('Противник застигнут врасплох')}
   else if(helpless()||afflicted('Очарование'))log(enemy.name+' пропускает ход')
   else{
    let speed=afflicted('Медлительность')?15:afflicted('Замедление')||afflicted('Колючки')?20:30
    const caster=enemy.caster&&!afflicted('Нет магии')
    if(has('Духовные стражи')&&feet()<=15||state.surge===7&&has('Ярость'))speed=Math.floor(speed/10)*5
    if(afflicted('Сбит с ног')){delete ailments['Сбит с ног'];speed-=15}
    if(afflicted('Опутан')||afflicted('Обездвижен'))speed=0
    if(afflicted('Изгнан страхом')||caster&&melee()&&speed&&!afflicted('Вызов')){
     if(melee()&&speed)fire('opportunity',{stop:false})
     if(s.result)return
     if(!turn.hold)moveEnemy(speed/5)
     if(caster&&!afflicted('Изгнан страхом'))enemyHit()
     else log('Цель отступает')
    }
    else{
     if((!s.archer&&!caster||!canSee()||afflicted('Тени'))&&speed&&!afflicted('Страх')){
      const path=HexField.route(s.enemy,s.pos,null,blocked())
      let steps=Math.min(speed/5,path.length-1)
      if((s.archer||caster)&&!afflicted('Тени')){
       const line=path.findIndex(t=>visible(t))
       if(line>=0)steps=Math.min(steps,line+1)
      }
      if(steps>0){
       for(let i=0;i<steps;i++)stepEnemy(path[i])
       if(afflicted('Колючки'))hurt(dice(l>=18?4:2,6),'Колючки','рубящий')
       log(enemy.name+' проходит '+steps*5+' фт')
      }
     }
     if(feet()<=15&&distance>15)fire('approach')
     if(!canSee())log('Враг вне поля зрения')
     else if(s.archer||caster||melee()){
      enemyHit()
      if(!s.result&&s.enemyHP&&enemy.type===0&&l>=5&&melee()&&!helpless())enemyHit()
     }
     else log('До противника '+feet()+' фт')
    }
   }
   if(s.result||!s.enemyHP)return
   const current=Object.entries(ailments)
   fire('enemyEnd')
   for(const [key,a] of current){
    if(ailments[key]!==a)continue
    if(a.repeat>=0&&enemySave(a.repeat,a.threshold)){delete ailments[key];if(a.source&&s.concentration===a.source&&!Object.values(s.other?.ailments||{}).some(b=>b.source===a.source))expire(a.source)}
   }
  }
  function begin(){
   if(state.lastStand){state.lastStand=false;state.finalTurn=true}
   s.bonus=s.used=s.reaction=s.dodge=s.disengaged=false;s.extra=0
   for(const name of Object.keys(turn))delete turn[name]
   for(const [key,end] of Object.entries(until))if(end<=s.round)expire(key)
   for(const list of [ailments,s.other?.ailments||{}])for(const [key,a] of Object.entries(list))if(a.end<=s.round)delete list[key]
   s.left=s.speed+(state.pursuit||0);state.pursuit=0
   if(state.prone){s.left=Math.max(0,s.left-Math.ceil(s.speed/10)*5);state.prone=false}
   fire('start')
  }
  function end(){
   if(s.result)return
   if(allyAlive()&&s.ally.free){assist();settle()}
   if(s.result)return
   fire('end');settle()
   for(const list of [ailments,s.other?.ailments||{}])for(const [key,a] of Object.entries(list))if(a.untilTurnEnd<=s.round)delete list[key]
   state.afraid=false;state.fearSource=null
   if(s.result)return
   if(turn.again){begin();log('Второй ход');return}
   if(state.finalTurn&&s.hp<=1){s.hp=0;s.result='Поражение';return}
   state.finalTurn=false;state.wounded=false
   if(s.first)reply()
   if(!s.result){
    s.round++
    if(!s.first)reply()
   }
   if(!s.result)begin()
  }
  function resources(){
   const items=[]
   if(bundle)items.push(bundle.name+' · '+s.ammo)
   if(s.slots.length)items.push((sheet.magic.pact?'Договор · '+sheet.magic.circle+' круг × ':'Ячейки · ')+s.slots.join(' / '))
   for(const [key,n] of Object.entries(pools))items.push(names[key]+' · '+(n===Infinity?'∞':n))
   if(s.ward)items.push('Барьер · '+s.ward)
   if(s.temp)items.push('Временные ОЗ · '+s.temp)
   if(state.smite!=null&&s.slots[state.smite])items.push('Кара · круг '+(state.smite+1))
   if(turn.stun)items.push('Ошеломление подготовлено')
   if(turn.teleport)items.push((turn.placeEcho?'Эхо · ':'Прыжок · ')+turn.teleport+' фт')
   if(s.form)items.push('Зверь · '+s.form+' ОЗ')
   if(s.ally)items.push(s.ally.name+' · '+s.ally.hp+'/'+s.ally.max+' ОЗ')
   if(state.exhaustion)items.push('Истощение · '+state.exhaustion)
   if(state.afraid)items.push('Страх')
   if(state.undying)items.push('На грани смерти')
   if(s.concentration)items.push('Концентрация · '+s.concentration)
   return items.join('   ')
  }
  function status(){
   const items=Object.keys(until).map(label=>label+' ('+(until[label]-s.round)+')')
   if(s.group)for(const [key,unit] of marks){
    const i=items.findIndex(label=>label.startsWith(key+' ('))
    if(i>=0)items[i]+=' · №'+unit
   }
   if(seeOther())items.unshift('Вторая цель · '+enemy.name+' №'+s.other.unit+' · '+s.other.enemyHP+' ОЗ')
   if(state.star!=null&&has('Звёздная форма'))items.push(['Лучник','Чаша','Дракон'][state.star])
   if(state.riteKind)items.push('Обряд · '+state.riteKind)
   if(state.totem!=null)items.push('Тотем · '+['Орёл','Медведь','Волк'][state.totem])
   if(state.beast!=null)items.push('Зверь · '+['Когти','Укус','Хвост'][state.beast])
   if(state.study)items.push(state.study)
   if(state.arrow)items.push('Чародейская стрела подготовлена')
   if(turn.meta)items.push('Метамагия · '+({quicken:'ускорение',distant:'дальность',twin:'удвоение'})[turn.meta])
   if(state.maneuver)items.push('Манёвр подготовлен')
   if(turn.feint)items.push('Финт подготовлен')
   if(Object.keys(ailments).length)items.push('Цель · '+Object.keys(ailments).join(', '))
   return items
  }
  const ctx={book,s,enemy,hero,secondary,inRadius:radius=>seeOther()&&inRadius(radius),otherAlive:seeOther,mark,sheet,l,j,k,p,m,power,dc,tier,is,log,roll,dice,d20,int,feet:()=>canSee()?feet():Infinity,melee,fire,on,state,turn,pools,pool,spend,rank,takeSlot,
   reaction,respond,menu,passive,effect,has,expire,focus,inflict,afflicted,ailments,helpless,enemySave,save,hurt,burst,receive,heal,temp,
   companion,assist,allyAlive,moveEnemy,teleport,equipment,readyWeapon,dis,strike,spellAttack}
  menu(groupMenu)
  Object.assign(s,{feet,canSee,seeOther,potionReason,drink,walk:finish(walk),equipment,dis,canShoot,shoot:finish(shoot),abilities,resources,status,tactic:finish(tactic),end:finish(end),auto,reactions,notes,turn,jump,risk})
  if(j===9&&k===1&&l>=3&&!paired){enemy.surprised=roll(20)+m[1]+p>10+enemy.saves[4];if(s.other)s.other.surprised=enemy.surprised;if(enemy.surprised)log('Засада удалась')}
  if(paired)companion('Союзник',8+4*l,6,p+2,2,12+p,true)
  respond('opportunity','Провоцированная атака','Ударить врага, когда он покидает вашу досягаемость','opportunity',melee,()=>{
   const hit=strike(equipment('melee'))
   if(is(0,5,10)&&hit?.hit)turn.hold=true
   if(is(8,2,7)&&hit?.hit)state.pursuit=Math.floor(s.speed/10)*5
  })
  ClassCombat(ctx)
  PathCombat(ctx)
  if(book)SpellCombat.attach(ctx)
  if(j===7&&l>=7||j===9&&l>=7){
   state.evasion=true
   passive('Увёртливость','Против эффектов с половиной урона при спасброске ЛОВ. При успехе урона нет, при провале получаете половину.')
  }
  if(j===8&&l>=10){state.fearless=true;passive('Аура отваги','Защищает от страха.')}
  if(j===4&&k===0&&l>=6){on('rage',()=>{state.fearless=true;state.afraid=false});on('expire',a=>{if(a.key==='Ярость')state.fearless=false})}
  for(const text of Yard.effects(hero,l)){
   const [label,...parts]=text.split(' · ')
   if(!notes.some(n=>n.label===label)&&parts.length)passive(label,parts.join(' · '))
  }
  if(meal){temp(meal);log('Ужин в таверне · +'+meal+' временных ОЗ')}
  const init=fire('initiative',{bonus:m[1]})
  const initiative=d20(init.adv,false)+init.bonus,other=roll(20)+(s.archer?2:1)
  s.first=initiative>=other
  log('Инициатива '+initiative+' против '+other+' · '+(s.first?'вы начинаете':'начинает '+s.foe))
  if(!s.first)reply()
  if(!s.result)begin()
  settle()
  return s
 }
 return {start,opponent}
})()
