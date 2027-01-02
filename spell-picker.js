'use strict'
function SpellPicker(p,{h,mods,el,button,save,back}){
 const G=Grimoire,r=G.rules(h,mods),available=G.parts.filter(key=>r.caps[key])
 const title={...G.names,known:r.wizard?'Книга':'Известные',all:'Все · '+G.all.length}
 const root=el(p,'div','','crSpells')
 const heading=el(root,'div','','spellHeading')
 el(heading,'h2',r.circle?'Заклинания':'Справочник')
 el(heading,'small',Realm.classes[r.j].name+' · Ур. '+r.l+(r.circle?' · '+r.circle+' круг':''))
 let b=G.fit(r,h.spellBook),part=available.find(key=>b[key].length<r.caps[key])||available[0]||'all'
 const tabs=el(root,'div','','spellTabs'),controls={}
 const actions=el(root,'div','','spellActions')
 const error=el(root,'div','','spellError')
 error.setAttribute('role','status')
 button(actions,'Назад',back)
 if(r.circle){
  button(actions,'Дополнить',()=>{b=G.fill(r,b);draw(true)}).title='Подобрать заклинания на свободные места'
  const apply=button(actions,'Сохранить',async()=>{
   apply.disabled=true
   try{await save(G.fit(r,b),error)}finally{apply.disabled=false}
  },true)
 }
 const help=el(root,'details','','spellHelp'),summary=el(help,'summary')
 const notes=['«В бою» означает, что игра рассчитывает основной эффект. У отдельных чар действуют упрощения для дуэли. «Справка» — выбор и описание без автоматического эффекта. Полные описания открываются на DnD.su через интернет.']
 if(r.circle){
  notes.unshift('Снимите отметку, чтобы заменить заклинание. «Дополнить» заполнит свободные места. Менять набор можно между боями.')
  if(r.wizard)notes.push('В книгу попадают шесть заклинаний на первом уровне и по два на следующих. В бою работают подготовленные заклинания и заговоры. Сначала добавьте чары в книгу, затем отметьте их в разделе «Подготовка».')
  if(r.secrets)notes.push('Магические тайны позволяют выбрать заклинания других классов. Лимит — '+r.secrets+'.')
  if(r.caps.arcana)notes.push('Арканумы выбираются отдельно, по одному на каждый доступный круг от 6-го до 9-го.')
  if(r.schoolLimit)notes.push('Школы — '+r.schoolLimit.map(i=>G.schools[i]).join(', ')+'. Заклинаний других школ — до '+r.outside+'.')
 }
 if(r.auto.length)notes.push('Даны подклассом без расхода мест — '+r.auto.map(a=>a.title).join(', ')+'.')
 for(const text of notes)el(help,'p',text)
 const filters=el(root,'div','','spellFilters')
 const query=el(filters,'input');query.type='search';query.placeholder='Название на русском или английском'
 query.setAttribute('aria-label','Поиск заклинаний')
 function dropdown(label,items){
  const select=el(filters,'select')
  select.setAttribute('aria-label',label)
  for(const [i,text] of items.entries())select.add(new Option(text,i))
  select.onchange=()=>draw(true)
  return select
 }
 const rank=dropdown('Круг',['Все круги','Заговоры',...Array.from({length:9},(_,i)=>i+1+' круг')])
 const school=dropdown('Школа',['Все школы',...G.schools.slice(1)])
 const mode=dropdown('Фильтр',['Все чары','В бою','Выбраны','Ритуалы','Справка'])
 query.oninput=()=>draw(true)
 const status=el(root,'div','','spellStatus'),list=el(root,'div','','spellResults')
 list.setAttribute('aria-label','Список заклинаний')
 let limit=32
 for(const key of [...available,'all']){
  controls[key]=button(tabs,'',()=>{
   part=key;rank.value=school.value=mode.value='0';query.value='';draw(true)
  })
 }
 const labelRank=a=>a.rank?'Круг '+a.rank:'Заговор'
 const chosen=a=>G.parts.some(key=>b[key].includes(a.id))||r.fixed.includes(a.id)
 function draw(reset=false){
  if(reset)limit=32
  const pos=reset?0:list.scrollTop
  const needle=G.normalize(query.value),filter=Number(mode.value),level=Number(rank.value)-1
  for(const [key,btn] of Object.entries(controls)){
   btn.textContent=title[key]+(key==='all'?'':' '+b[key].length+'/'+r.caps[key])
   btn.setAttribute('aria-pressed',String(key===part))
  }
  summary.textContent='Как выбрать'+(r.auto.length?' · От подкласса '+r.auto.length:'')
  const options=G.all.filter(a=>{
   if(part!=='all'&&(!r.allows(a,part)||part==='ready'&&r.wizard&&!b.known.includes(a.id)))return false
   if(level>=0&&a.rank!==level||+school.value&&a.school!==+school.value||!a.search.includes(needle))return false
   return [true,SpellCombat.supported(a),chosen(a),a.ritual,!SpellCombat.supported(a)][filter]
  })
  if(part!=='all')options.sort((a,z)=>Number(b[part].includes(z.id))-Number(b[part].includes(a.id)))
  const hint=part==='all'?'Общий каталог':part==='ready'&&r.wizard?'Из книги':part==='known'&&r.wizard?'В книгу':'Для героя'
  status.textContent=hint+' · '+options.length+(part==='all'?'':'   /   Свободно '+(r.caps[part]-b[part].length))
  error.textContent=''
  list.replaceChildren()
  if(!options.length)el(list,'p',part==='ready'&&r.wizard&&!b.known.length?'Сначала добавьте заклинания в книгу.':'Нет совпадений. Проверьте фильтры или откройте «Все».')
  for(const a of options.slice(0,limit)){
   const slot=part!=='all'?part:available.find(key=>r.allows(a,key))
   const fixed=r.fixed.includes(a.id),picked=fixed||!!slot&&b[slot].includes(a.id)
   const entry=el(list,'article','','spellEntry'+(picked?' picked':''))
   const details=el(entry,'details'),caption=el(details,'summary')
   el(caption,'strong',a.title)
   const info=el(caption,'small',[labelRank(a),G.schools[a.school],SpellCombat.supported(a)?'В бою':'Справка'].join(' · '))
   if(SpellCombat.supported(a))info.className='spellLive'
   el(details,'p',a.en+' · '+[G.times[a.time],a.components,a.focus?'Концентрация':'',a.ritual?'Ритуал':''].filter(Boolean).join(' · '))
   const jobs=a.jobs.map(i=>Realm.classes[i].name)
   if(G.dimir.has(a.key))jobs.push('Агент Димиров')
   if(a.paths.includes(135)||a.paths.includes(136))jobs.push('Хронургия и гравитургия')
   el(details,'p',jobs.join(', '))
   const source=el(details,'a','Описание ↗ · '+a.sources.map(i=>SpellData.sources[i]).join(', '))
   source.href='https://dnd.su/spells/'+a.link+'/';source.target='_blank';source.rel='noopener noreferrer'
   if(fixed||!slot){
    el(entry,'small',fixed?'Дано':'—').title=fixed?'Дано подклассом':'Недоступно на этом уровне или для этого класса'
    if(!fixed)el(details,'p','Недоступно этому герою на текущем уровне.')
   }else{
    const btn=button(entry,picked?'✓':'＋',()=>{
     if(picked)G.omit(b,slot,a.id)
     else if(!G.add(r,b,slot,a)){error.textContent=r.reason(b,slot,a);return}
     draw()
     list.querySelector('[data-spell="'+a.id+'"]')?.focus({preventScroll:true})
    })
    btn.dataset.spell=a.id
    btn.setAttribute('aria-label',(picked?'Убрать ':'Выбрать ')+a.title)
    btn.setAttribute('aria-pressed',String(picked))
    btn.title=r.reason(b,slot,a)||title[slot]
   }
  }
  if(options.length>limit)button(list,'Показать ещё · '+(options.length-limit),()=>{limit+=32;draw()})
  list.scrollTop=pos
 }
 draw(true)
}
