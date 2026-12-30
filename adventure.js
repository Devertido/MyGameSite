'use strict'
const adventure=(()=>{
 const key='ritm-crypt-1',map=$('crMap'),paint=cryptPainter(map)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const names=['Костяной зал','Лестница теней','Затонувшие своды','Забытый храм','Зал Стража']
 let training
 let replay,run,record=0,setup=true,hero,scores=[],target,moves=[],log=[],timer,animation=[],started=0,lastPaint=0
 const visible=()=>!$('crypt').hidden&&!document.body.classList.contains('locked')&&!document.hidden
 const issue=()=>{$('crSave').textContent='Браузер не сохранил поход. Можно продолжать до закрытия страницы.'}
 try{
  const raw=localStorage.getItem(key)
  run=Crypt.read(raw)
  if(raw&&!run)issue()
  const high=Number(localStorage.getItem(key+'-best'))
  if(Number.isSafeInteger(high)&&high>0)record=high
 }catch{issue()}
 function persist(){
  try{
   localStorage.setItem(key,JSON.stringify(run))
   localStorage.setItem(key+'-best',String(record))
  }catch{issue()}
 }
 function setText(id,text){$(id).textContent=text}
 function rollSheet(){
  training=abilityScores()
  scores=training.map(a=>a.value)
  hero=Crypt.sheet(run,journey.level,scores)
 }
 function makeHero(race,job){
  setup=true;target=null;log=[];animation=[]
  run=Crypt.start(race,job,journey.level,scores)
  rollSheet()
  render()
 }
 function hint(msg){setText('crHint',msg)}
 function render(msg){
  const {room,phase,job,race}=run
  $('crHint').classList.remove('crDanger')
  const battle=phase==='fight'&&!setup,won=phase==='won'
  const alive=Crypt.living(run),hp=Math.max(0,hero.max-run.hurt)
  if(!alive.includes(target))target=alive.sort((a,b)=>Crypt.dist(a,run)-Crypt.dist(b,run))[0]
  moves=battle?Crypt.paths(run,run,hero.steps-run.used).slice(1):[]
  $('crSetup').hidden=!setup;$('crNew').hidden=setup
  $('crBattle').hidden=!battle;$('crResult').hidden=setup||battle
  setText('crChapter',setup?'ПРИКЛЮЧЕНИЯ  /  РЕКОРД '+record:'ЗАЛ '+room+'  /  '+names[(room-1)%5].toUpperCase())
  setText('crWho',hero.job[0]+' • Ур. '+hero.level)
  setText('crArmor','КД '+hero.armor)
  setText('crSteps','Шаги '+(hero.steps-run.used)+'/'+hero.steps)
  setText('crHP',hp+' / '+hero.max+' ОЗ')
  $('crLifeBar').style.width=100*hp/hero.max+'%'
  const damage='1к'+hero.die+(hero.power?Crypt.signed(hero.power):'')
  const attack='К20'+Crypt.signed(hero.hit)+' · Урон '+damage+' · Дальность '+hero.range
  setText('crProgress',journey.xp+' XP · ещё '+(xpPerLevel-journey.xp%xpPerLevel)+' XP до уровня '+(hero.level+1)+' · Рекорд '+record)
  const main=hero.job[1],stat=training[main],label=abilities[main][0]
  const goal=stat.value===20?'Достигнут максимум.':!stat.total?'Добавьте привычку этой группы.':stat.won?'Недельная цель достигнута. +1 в понедельник.':'До +1 в понедельник осталось выполнить '+(Math.ceil(stat.total*7/10)-stat.yes)+' повт.'
  setText('crGoal',label+' '+stat.value+' • '+goal)
  setText('crPractice',stat.total?'Мои привычки · '+abilityLabels[main]:'Подобрать привычку · '+abilityLabels[main])
  setText('crSummary',Crypt.races[race][0]+' • '+hero.job[0]+' • Лист героя')
  setText('crDetail',attack+'. Главная характеристика — '+abilities[hero.job[1]][0].toLowerCase()+'. Ловкость влияет на защиту, Телосложение — на здоровье, Мудрость — на лечение, Харизма — на отдых. Рун клинка — '+run.blade+', сердец гор — '+run.heart+'.')
  $('crScores').replaceChildren(...trackerOrder.map(i=>{
   const node=document.createElement('span')
   node.dataset.stat=i;node.textContent=abilityLabels[i]+' '+scores[i];node.title=abilities[i][0]
   return node
  }))
  if(setup){
   for(const [id,num] of [['crJobs',job],['crRaces',race]])Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===num))
   setText('crRaceInfo',Crypt.races[race][1])
   setText('crJobInfo',hero.job[6]+'. '+hero.job[7])
   hint(attack+'. Уровень и характеристики взяты из ваших привычек.')
  }else if(battle){
   setText('crTurn','ВАШ ХОД • '+run.turn)
   setText('crPopulation','Врагов '+alive.length+' / '+run.foes.length)
   const [name,,ac]=Crypt.kinds[target.type]
   setText('crName',name+' • '+target.hp+'/'+target.max+' ОЗ')
   setText('crEnemyInfo','КД '+ac+' · До цели '+Crypt.dist(run,target)+' кл.')
   $('crPrev').disabled=$('crNext').disabled=alive.length<2
   const distance=Crypt.approach(run,run,target,hero.range)?.length??Infinity
   const ready=distance<=hero.steps-run.used
   const stranded=!ready&&(run.used===hero.steps||!Number.isFinite(distance))
   $('crAttack').disabled=stranded
   $('crBlock').classList.toggle('crGold',stranded)
   $('crAttack').classList.toggle('crGold',!stranded)
   setText('crAttack',ready?(distance?'Шаг + удар':'Атака '+damage):'Сблизиться')
   setText('crBlock',stranded?'Завершить +5 КД':'Защита +5')
   setText('crDrink','Зелье × '+run.potions)
   $('crDrink').disabled=!run.hurt||!run.potions
   setText('crSkill',hero.job[6]+(run.cool?' · '+run.cool:''))
   $('crSkill').disabled=!!run.cool||!ready
   setText('crSkillInfo',hero.job[7]+(run.cool?' Осталось ходов до готовности — '+run.cool+'.':''))
   const tip=stranded?'Цель недоступна. Смените цель или завершите ход с защитой.':ready&&distance?'Нажмите на врага или умение — герой сам подойдёт и атакует.':!ready?'Сблизьтесь с врагом или дождитесь его под защитой.':'Цель в зоне атаки. Нажмите на врага или выберите действие.'
   const danger=Crypt.danger(run)
   const inZone=danger&&Crypt.canHit(run,danger,run,2)
   $('crHint').classList.toggle('crDanger',!!inZone)
   hint(inZone?'Страж бьёт по красным клеткам! Выйдите из зоны или выберите защиту.':danger?'Страж готовит удар. Вы в безопасности, пока остаётесь вне красной зоны.':msg||tip)
   $('crHistory').hidden=!log.length
   $('crLog').replaceChildren(...log.map(t=>{
    const li=document.createElement('li')
    if(t.startsWith('Вы →'))li.className='crYourRoll'
    else if(t.includes('атакует'))li.className='crEnemyRoll'
    li.textContent=t
    return li
   }))
   $('crLog').scrollTop=0
  }else{
   hint(won?'Ворота открыты. Выберите награду для перехода.':'Герой пал. Ваши отметки и опыт сохранены.')
   setText('crOutcome',won?'ЗАЛ ЗАЧИЩЕН':'ПОХОД ЗАВЕРШЁН')
   setText('crFinish',won?'Награда за победу':'Пройдено залов — '+(room-1))
   setText('crRecap','Побеждено врагов — '+run.kills+'. Рекорд — '+record+' залов. '+(won?'При переходе вы восстановите до '+hero.rest+' ОЗ.':log[0]||'Попробуйте другой класс или повысьте уровень за выполнение привычек.'))
   $('crLoot').hidden=!won;$('crRetry').hidden=won
   setText('crTrain',won?'К привычкам • поход сохранён':'Прокачать героя привычками')
  }
  if(!animation.length)paint(run,hero,moves,setup?null:target,0,null)
 }
 function tick(time){
  if(!visible()){timer=0;return}
  const e=animation[0]
  if(e){
   if(!started)started=time
   const t=Math.min(1,(time-started)/(e.path?100*(e.path.length-1):320))
   const unit=e.actor===-1?replay:replay.foes[e.actor]
   paint(replay,hero,[],replay.foes[run.foes.indexOf(target)],time,{...e,unit,t})
   if(t===1){
    if(e.path)Object.assign(unit,e.path.at(-1))
    if(e.victim===-1)replay.hurt+=e.loss
    else if(e.loss)replay.foes[e.victim].hp-=e.loss
    if(e.heal)replay.hurt-=e.heal
    animation.shift();started=0
    if(!animation.length){replay=null;render()}
   }
  }else if(time-lastPaint>140&&!reduced.matches){
   paint(run,hero,moves,setup?null:target,time,null);lastPaint=time
  }
  timer=animation.length||!reduced.matches?requestAnimationFrame(tick):0
 }
 function refresh(){
  if(!visible())return
  if(!run){scores=abilityScores().map(a=>a.value);makeHero(0,0)}
  else{
   rollSheet()
   if(run.phase==='fight'&&run.hurt>=hero.max)run.hurt=hero.max-1
   render()
  }
  if(!timer)timer=requestAnimationFrame(tick)
 }
 function act(mode,p){
  if(!visible()||setup||run.phase!=='fight'||animation.length)return
  replay=structuredClone(run)
  const result=Crypt.action(run,hero,mode,p)
  if(result.error){hint(result.error);return}
  if(run.phase==='won')record=Math.max(record,run.room)
  persist()
  log=[...result.log.reverse(),...log].slice(0,30)
  animation=reduced.matches?[]:result.events
  started=0
  if(!animation.length)render()
  else{
   setText('crTurn','ХОД '+replay.turn)
   hint('Ход разыгрывается…')
   if(!timer)timer=requestAnimationFrame(tick)
  }
 }
 function cycle(n){
  if(animation.length)return
  const enemies=Crypt.living(run)
  target=enemies[(enemies.indexOf(target)+n+enemies.length)%enemies.length];render()
 }
 function enter(){
  setup=false;log=['Вы вошли в зал. Первый ход за вами. '+(run.room%5?'Следующий Страж — в зале '+(run.room+5-run.room%5)+'.':'Каждый третий ход Страж бьёт по площади.')]
  rollSheet();persist();render()
  $('crypt').scrollTop=0
 }
 function createButtons(id,items,choose){
  items.forEach(([label],i)=>{
   const b=document.createElement('button')
   b.textContent=label
   if(id!=='crRaces'){
    const detail=document.createElement('span')
    detail.textContent=id==='crJobs'?abilityLabels[items[i][1]]+' · '+(items[i][5]===1?'вблизи':'до '+items[i][5]+' кл.'):items[i][1]
    b.append(detail)
   }
   b.onclick=()=>choose(i)
   $(id).append(b)
  })
 }
 setup=!run
 createButtons('crRaces',Crypt.races,i=>makeHero(i,run.job))
 createButtons('crJobs',Crypt.jobs,i=>makeHero(run.race,i))
 createButtons('crLoot',Crypt.relics,i=>{Crypt.advance(run,hero,i);target=null;enter()})
 $('crEnter').onclick=enter
 $('crNew').onclick=()=>{
  if(animation.length||run.phase!=='lost'&&!confirm('Завершить текущий поход и выбрать нового героя? Рекорд и привычки сохранятся.'))return
  try{localStorage.removeItem(key)}catch{issue()}
  makeHero(run.race,run.job)
 }
 $('crRetry').onclick=()=>{makeHero(run.race,run.job);enter()}
 $('crPractice').onclick=()=>{
  const id=hero.job[1]
  if(training[id].total){
   $('mainNav').firstElementChild.click()
   $('now').click()
   $('groupFilters').querySelector('[data-stat="'+id+'"]').click()
   $('groupFilters').scrollIntoView({block:'start'})
  }else{
   ideaGroup=id;onlyMine=false;renderAdvice()
   $('mainNav').querySelector('[aria-controls=ideas]').click()
  }
 }
 $('crTrain').onclick=()=>$('mainNav').firstElementChild.click()
 $('crRules').onclick=()=>{$('crGuide').showModal();$('crGuide').scrollTop=0}
 $('crPrev').onclick=()=>cycle(-1)
 $('crNext').onclick=()=>cycle(1)
 $('crAttack').onclick=()=>act('hit',target)
 $('crSkill').onclick=()=>act('special',target)
 $('crBlock').onclick=()=>act('guard')
 $('crDrink').onclick=()=>act('potion')
 map.onclick=e=>{
  if(setup){$('crEnter').focus();return}
  const r=map.getBoundingClientRect(),p={x:Math.floor((e.clientX-r.left)*11/r.width),y:Math.floor((e.clientY-r.top)*9/r.height)}
  const f=Crypt.living(run).find(u=>Crypt.at(u,p))
  if(f){if(!animation.length)target=f;act('hit',f)}
  else act('walk',p)
 }
 document.addEventListener('keydown',e=>{
  if(!visible()||setup||run.phase!=='fight'||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]}
  const d=dirs[e.code]
  if(d){e.preventDefault();act('walk',{x:run.x+d[0],y:run.y+d[1]})}
 })
 const root=document.documentElement
 let ownsFullscreen=false
 function exitScreen(){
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
