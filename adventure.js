'use strict'
const adventure=(()=>{
 const traits=['Черта характера','Вторая черта','Идеал','Привязанность','Слабость']
 const R=Realm,page=$('crPage'),scroll=$('crScroll'),status=$('crStatus')
 const visible=()=>!$('crypt').hidden&&!document.body.classList.contains('locked')&&!document.hidden
 const field=HexField.view($('crMap'),(n,area,known,message,action)=>{
  $('crScene').textContent=area.name+(area.tint===3?' · 5 фт за клетку':' · '+Math.floor(100*known/area.board.size)+'%')
  $('crCount').classList.toggle('training',area.tint===3)
  $('crCount').textContent=area.tint===3?'Тренировка':'◆ '+n+' / 3'
  $('crHint').textContent=message
  $('crActions').hidden=!action
  $('crZoom').hidden=!!action
  $('crConfirm').textContent=action||''
  $('crConfirm').disabled=action==='Вне досягаемости'
 })
 let draft,active,scores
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
  const a=el(p,'canvas');a.width=a.height=36;drawPawn(a,h)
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
 function summary(h){
  const s=R.sheet(h,scores)
  return 'Ур. 1 · '+s.hp+' ОЗ · КД '+s.ac+' · '+s.speed+' футов'
 }
 function describe(p,h){
  const {mods}=R.sheet(h,scores),job=R.classes[h.job]
  el(p,'h3',summary(h))
  el(p,'p',R.races[h.race].info)
  el(p,'p',job.features)
  el(p,'p',job.gear)
  if(h.job>=2){
   const mage=h.job===2,amount=Math.max(1,1+mods[mage?3:4])
   const spells=mage?['Щит','Волшебная стрела','Сон','Обнаружение магии','Доспехи мага','Падение пёрышком']:['Лечащее слово','Указующий перст','Щит веры','Приказ','Убежище','Обнаружение магии']
   el(p,'p',mage?'Заговоры — Огненный снаряд, Свет, Волшебная рука. Книга — '+spells.join(', '):'Заговоры — Указание, Свет, Священное пламя.')
   el(p,'p','Подготовлено — '+spells.slice(0,amount).join(', '))
  }
  el(p,'p',R.backgrounds[h.bg][0]+' · '+R.backgrounds[h.bg][2])
  el(p,'p','Мастерство +2 · Спасброски — '+job.saves.map(i=>R.stats[i]+' '+R.signed(mods[i]+2)).join(', '))
  el(p,'p','Навыки — '+[...R.fixed(h),...h.picks].map(i=>R.skills[i]+' '+R.signed(mods[R.skillStats[i]]+2)).join(', '))
  el(p,'p','Языки — '+['Общий',...[...R.tongues(h),...h.lang].map(i=>R.languages[i])].join(', '))
 }
 function sheet(h){
  scores=abilityScores()
  const p=$('crInfo');p.replaceChildren()
  el(p,'h2',h.name)
  el(p,'p',[R.races[h.race].name,R.classes[h.job].name,R.alignments[h.alignment]].join(' · '))
  const {values,mods}=R.sheet(h,scores)
  el(p,'p','Характеристики из «Ритма» · обновляются по итогам недели.')
  const grid=el(p,'div','','crStats')
  R.stats.forEach((n,i)=>el(grid,'div',n+' '+values[i]+' ('+R.signed(mods[i])+')'))
  h.traits?.forEach((v,i)=>{if(v.trim())el(p,'p',traits[i]+' — '+v)})
  describe(p,h);$('crSheet').showModal();$('crSheet').scrollTop=0
 }
 function reset(){
  $('crMaps').hidden=true;$('crCoins').hidden=false
  field.close();scores=null;active=null;draft=null
  $('crSheet').close();$('crInfo').replaceChildren();page.replaceChildren()
  $('crDetails').textContent=status.textContent=''
  $('crWorld').hidden=true;scroll.hidden=false;scroll.scrollTop=0
 }
 function enter(id,h){
  if(!visible()||!unlocked(R.races[h.race]))return
  reset();scores=abilityScores();active=h;scroll.hidden=true;$('crWorld').hidden=false
  $('crDetails').textContent=h.name+' · '+R.classes[h.job].name+' · Ур. 1 ›'
  $('crMaps').hidden=false;$('crCoins').hidden=true
  field.open(id,h,R.sheet(h,scores))
 }
 function roster(){
  page.replaceChildren()
  const top=row(page)
  el(top,'h2','Мои герои')
  button(top,'＋ Создать героя',()=>{reset();scores=abilityScores();draft=R.preset();editor()},true)
  el(page,'p','Начните с тренировки во дворе замка или выберите одно из трёх подземелий. В каждом подземелье найдите три кристалла и вернитесь к северным вратам. Меняйте локацию кнопкой «Карты» во время похода.')
  const grid=el(page,'div','','crGrid')
  function card(id,h,legacy=false){
   const p=panel(grid),r=R.races[h.race],head=row(p)
   portrait(head,h);el(head,'h3',h.name)
   el(p,'p',r.name+' · '+R.classes[h.job].name)
   el(p,'p',summary(h))
   if(legacy)el(p,'p','Раса и класс из прежнего похода. Новый лист первого уровня.')
   const actions=row(p)
   button(actions,'Лист',()=>sheet(h))
   if(unlocked(r)){
    button(actions,'Продолжить',()=>enter(id,h),true)
    button(actions,'Тренировка',()=>{enter(id,h);field.change(3)})
   }
   else offer(actions,r)
  }
  for(const [id,v] of Object.entries(records.profile||{}))if(id.startsWith('hero:')&&R.valid(v.value))card(id,v.value)
  try{
   const old=JSON.parse(localStorage.getItem('ritm-crypt-1'))
   if(old&&[old.job,old.race].every(n=>Number.isInteger(n)&&n>=0&&n<4)){
    card('legacy',{...R.preset(old.job,old.race),name:'Герой склепа'},true)
   }
  }catch{}
  if(!grid.children.length)el(panel(grid),'p','Начните с создания героя. Человек доступен сразу.')
  el(page,'h2','Расы · Ритм ур. '+(journey?.level||1))
  el(page,'p','Монеты за привычки открывают расу один раз для всех ваших героев.')
  for(const r of R.races){
   const p=panel(page),head=row(p);el(head,'h3',r.name);offer(head,r);el(p,'p',r.info)
  }
 }
 function editor(){
  const h=draft,pos=scroll.scrollTop
  page.replaceChildren()
  const top=row(page);portrait(top,h);el(top,'h2','Новый герой')
  el(page,'p','D&D 5e · 2014 · Уровень 1. Стартовое снаряжение и умения подобраны по классу.')
  const p=panel(page),name=el(el(p,'label','Имя героя'),'input')
  name.maxLength=32;name.value=h.name;name.placeholder='Введите имя';name.id='crName'
  name.oninput=()=>{h.name=name.value}
  const grid=el(p,'div','','crGrid')
  function choice(key,title,items){
   select(grid,title,items,h[key],i=>{
    h[key]=i
    if(key!=='alignment')R.fill(h)
    editor()
   })
  }
  choice('race','Раса',R.races.map(r=>r.name+(unlocked(r)?'':' · '+r.cost+' ◉')))
  const race=R.races[h.race]
  choice('job','Класс',R.classes.map(c=>c.name))
  choice('bg','Предыстория',R.backgrounds.map(b=>b[0]))
  choice('alignment','Мировоззрение',R.alignments)
  if(!unlocked(race))offer(row(p),race)
  const stats=panel(page),{values,mods}=R.sheet(h,scores)
  el(stats,'h3','Характеристики')
  el(stats,'p','Значения из «Ритма». Выполняйте привычки, чтобы повысить характеристики по итогам недели.')
  const cells=el(stats,'div','','crStats')
  R.stats.forEach((n,i)=>el(el(cells,'label',n),'div',values[i]+' ('+R.signed(mods[i])+')'))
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
  describe(panel(page),h)
  const footer=row(page)
  button(footer,'Создать и войти',async()=>{
   if(!h.name.trim()){name.focus();name.reportValidity();return}
   const id='hero:'+uid(),hero=structuredClone({...h,name:h.name.trim()})
   if(!unlocked(race)||!R.valid(hero))return
   if(await updateExtras({[id]:hero},status)&&draft===h){
    refresh();enter(id,hero)
   }
  },true).disabled=!unlocked(race)
  name.required=true;name.pattern='.*\\S.*'
  button(footer,'Отмена',()=>{reset();refresh()})
  scroll.scrollTop=pos
 }
 function refresh(){
  if(!visible())return
  scores=abilityScores()
  $('crCoins').textContent=season().balance+' ◉'
  if(active&&!unlocked(R.races[active.race]))reset()
  if(!active&&!draft)roster()
  else if(draft)editor()
 }
 $('crHeroes').onclick=()=>{reset();refresh()}
 $('crDetails').onclick=()=>sheet(active)
 $('crMaps').onclick=()=>{
  const p=$('crInfo');p.replaceChildren()
  el(p,'h2','Карты')
  const descriptions=['Древнее святилище','15 залов · каменные галереи','25 залов · ледяные переходы','Тренировка · 5 манекенов']
  HexField.maps.forEach((area,i)=>{
   const current=$('crScene').textContent.startsWith(area.name+' ·')
   const b=button(p,area.name,()=>{
    $('crSheet').close()
    if(!current)field.change(i)
   },current)
   b.classList.add('crChoice')
   el(b,'small',descriptions[i]+' · '+area.count+' проходимых клеток')
  })
  el(p,'p','Выберите клетку и подтвердите путь. Во дворе нажмите на манекен для атаки. Перетаскивайте карту и меняйте масштаб двумя пальцами или колесом мыши.')
  el(p,'p','Затемнённые места уже разведаны. Стены закрывают обзор. '+(active.race?'Тёмное зрение действует на 12 клеток.':'Вы видите на 5 клеток и дальше в свете факелов.'))
  el(p,'p','Разведка и положение каждого героя сохраняются на этом устройстве отдельно для каждой карты.')
  $('crSheet').showModal();$('crSheet').scrollTop=0
 }
 $('crConfirm').onclick=()=>field.confirm()
 $('crCancel').onclick=()=>field.cancel()
 $('crMinus').onclick=()=>field.scale(-.25)
 $('crPlus').onclick=()=>field.scale(.25)
 $('crAll').onclick=()=>field.scale(0)
 $('crFocus').onclick=()=>field.center()
 document.addEventListener('keydown',e=>{
  if(!active||!visible()||$('crSheet').open||e.ctrlKey||e.altKey||e.metaKey)return
  const i=['KeyD','KeyE','KeyW','KeyA','KeyZ','KeyX'].indexOf(e.code)
  if(i>=0)field.move(i)
 })
 const root=document.documentElement
 let ownsFullscreen=false
 function exitScreen(){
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
