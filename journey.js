'use strict'
for(const nav of [$('mainNav'),$('cabinetNav')]){
 const buttons=[...nav.children]
 for(const button of buttons)button.onclick=()=>{
  for(const item of buttons){
   item.setAttribute('aria-pressed',item===button)
   $(item.getAttribute('aria-controls')).hidden=item!==button
  }
  if(nav.id==='cabinetNav')$('account').scrollTop=0
  if(nav.id==='cabinetNav')renderExtras()
  else window.scrollTo(0,0)
 }
}
const thoughts=[
 'Иногда вся тренировка начинается с того, что ты надеваешь кроссовки.',
 'Оставь на завтра самый простой первый шаг. Например, положи книгу на подушку.',
 'Если день пошёл не по плану, у тебя всё ещё есть следующие пять минут.',
 'У прогулки нет обязательного маршрута. Сегодня можно просто дойти до любимого дерева.',
 'Пауза между занятиями не стирает то, чему ты уже научился.',
 'Маленькое обещание себе легче сдержать. Начни с одной страницы.',
 'Порой лучший способ позаботиться о завтрашнем дне — вовремя закончить сегодняшний.',
 'Вчерашняя отметка — память о том, что у тебя уже получилось.',
 'У каждого дела есть короткая версия. Она выручает в занятый день.',
 'Выбирай такой темп, в котором хочется продолжать.',
 'Поставь стакан воды там, где утром первым делом окажется твоя рука.',
 'Заметь, что сегодня далось легче, чем неделю назад.',
 'Необязательно ждать понедельника, чтобы начать с одной минуты.',
 'Привычка растёт и в те дни, когда никто не видит твоих усилий.'
]
for(const selector of ['#cabinetNav','#ideas h2','#guideTitle','#lockedPanel h2','#titleText','#vaultTitle']){
 const el=document.querySelector(selector)
 const quote=document.createElement('aside')
 quote.className='daily'
 quote.innerHTML='<b>Цитата дня</b> <span></span>'
 const anchor=el.matches('#guideTitle,#titleText')?el.parentElement:el
 anchor.after(quote)
}
let quoteDay='',quoteOffset=0
try{const q=JSON.parse(localStorage.getItem('ritm-quote'));if(q&&Number.isInteger(q.offset)){quoteDay=q.day;quoteOffset=q.offset}}catch{}
for(const area of document.querySelectorAll('.daily,.copy')){
 const nav=document.createElement('div')
 nav.className='quoteNav'
 for(const delta of [-1,1]){
  const b=document.createElement('button');b.type='button';b.textContent=delta<0?'‹':'›'
  b.setAttribute('aria-label',delta<0?'Предыдущая цитата':'Следующая цитата')
  b.onclick=()=>{
   quoteOffset=(quoteOffset+delta+thoughts.length)%thoughts.length
   updateQuote()
   try{localStorage.setItem('ritm-quote',JSON.stringify({day:quoteDay,offset:quoteOffset}))}catch{}
  }
  nav.append(b)
 }
 if(area.classList.contains('daily'))area.prepend(nav);else area.append(nav)
}
function updateQuote(){
 if(quoteDay!==iso(today)){quoteDay=iso(today);quoteOffset=0}
 const i=Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000)%thoughts.length
 const line='«'+thoughts[(i+quoteOffset)%thoughts.length]+'»'
 $('quote').textContent=line
 document.querySelectorAll('.daily span').forEach(s=>s.textContent=line)
}
updateQuote()
const palettes={mint:'Стандартная',alpine:'Лавандовые Альпы',mono:'Монохром',astral:'Астрал',war:'Warcraft',space:'Mass Effect',kung:'Кунг-фу',yoga:'Йога',sea:'Море',berry:'Сирень',sand:'Терракота',night:'Ночь'}
const landscapeArt=document.querySelector('.hero svg')
const originalArt=landscapeArt.innerHTML
const art={
 ...themeScenes,
 war:'<circle cx="381" cy="71" r="62" fill="#eac381"/><path fill="#8e7564" d="M30 170 201 81 245 110 333 43 415 131 512 52 550 83V170"/><path fill="#504044" d="M200 170 313 118H362V75H357L377 38 396 75H391V95H410V53H405L427 9 449 53H444V95H461V72H456L475 35 495 72H489V128L550 100V170"/><path fill="#efbd68" d="M423 62h7v20h-7zM373 83h6v15h-6zM473 81h6v15h-6zM427 10V0l30 5z"/><path fill="#302934" d="M110 170Q243 120 400 141T550 118V170"/>',
 space:'<defs><linearGradient id="orb" x2=".8" y2="1"><stop stop-color="#b7f4ff"/><stop offset=".5" stop-color="#3984c5"/><stop offset="1" stop-color="#152044"/></linearGradient></defs><circle cx="380" cy="75" r="68" fill="url(#orb)"/><ellipse cx="380" cy="75" rx="135" ry="17" fill="none" stroke="#9defff" stroke-width="4" transform="rotate(-19 380 75)"/><path d="M128 170Q350 130 550 105V170" fill="#102741"/><path d="M436 89l70-31-24 29 16 10z" fill="#fbfcff"/><path stroke="#66dfff" stroke-width="3" d="M496 81l54-8M501 88l42 1"/><g fill="white"><circle cx="283" cy="19" r="2"/><circle cx="207" cy="99" r="2"/><circle cx="484" cy="18" r="2"/><circle cx="533" cy="41" r="3"/></g>',
 kung:'<circle cx="345" cy="78" r="58" fill="#da6041"/><path fill="#958876" d="M0 170 248 90 312 129 442 56 550 97V170"/><path fill="#403e37" d="M131 170Q300 107 550 137V170M429 140V92h48v48zM453 9Q441 40 404 44Q453 56 502 44Q466 39 453 9M453 42Q428 76 389 75Q451 91 517 75Q473 72 453 42M453 70Q422 102 376 101Q453 122 530 101Q484 103 453 70"/><path stroke="#403e37" stroke-width="9" d="M441 45v54m24 0V45"/>',
 yoga:'<circle cx="399" cy="88" r="78" fill="#ffc98c"/><path fill="#e1a9b2" d="M40 170Q170 92 329 124T550 85V170"/><path fill="#8f6793" d="M180 170Q355 135 550 124V170"/><g fill="#fcf2ff" stroke="#925486" stroke-width="3"><path d="M399 134Q336 144 302 82Q360 74 399 134M399 134Q462 144 496 82Q438 74 399 134"/><path d="M399 134Q342 112 344 49Q392 68 399 134M399 134Q456 112 454 49Q406 68 399 134"/><path d="M399 134Q352 84 399 22Q446 84 399 134"/></g>'
}
function applyPalette(id){
 document.documentElement.dataset.palette=id
 landscapeArt.setAttribute('preserveAspectRatio',id==='alpine'?'none':themeScenes[id]?'xMidYMid meet':'xMaxYMax meet')
 landscapeArt.innerHTML=art[id]||originalArt
 for(const b of $('palettes').children)b.setAttribute('aria-pressed',b.dataset.palette===id)
}
for(const [id,label] of Object.entries(palettes)){
 const b=document.createElement('button')
 b.dataset.palette=id
 b.textContent=label
 b.onclick=()=>{
  if(records.profile?.['equip:theme']?.value)updateExtras({'equip:theme':null},$('storeStatus'))
  applyPalette(id)
  try{localStorage.setItem('ritm-palette',id)}catch{warn()}
 }
 $('palettes').append(b)
}
let palette
try{palette=localStorage.getItem('ritm-palette')}catch{}
applyPalette(Object.hasOwn(palettes,palette)?palette:'mint')
const landscapes=[
 ['Лес',0,0,''],
 ['Лагуна',1,55,'#d6f0f8,#fdf3d5'],
 ['Лаванда',3,128,'#ede3fa,#ffe6d8'],
 ['Золотая осень',5,-95,'#f6ecd5,#fbdcca'],
 ['Рассвет',6,185,'#fae3ee,#e5e7ff']
]
const strengthSource='https://www.nhs.uk/live-well/exercise/strength-exercises/'
const skillsSource='https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/five-steps-to-mental-wellbeing/'
const ideas=[
 ['🏋️','Приседания с опорой','Поставьте ноги на ширине бёдер. Держась за спинку устойчивого стула, слегка согните колени и медленно выпрямитесь.','NHS · Силовые упражнения',strengthSource,'Приседания с опорой',10,0],
 ['💪','Отжимания от стены','Упритесь ладонями в стену на высоте груди. Медленно согните руки, приблизьтесь к стене и плавно оттолкнитесь.','NHS · Силовые упражнения',strengthSource,'Отжимания от стены',10,0],
 ['🦶','Подъёмы на носки','Держитесь за спинку устойчивого стула. Медленно поднимите обе пятки на комфортную высоту и опустите их.','NHS · Силовые упражнения',strengthSource,'Подъёмы на носки',10,0],
 ['🤸','Приставные шаги','Освободите место у стены. Медленно шагните вбок, приставьте вторую ногу. Повторите в другую сторону.','NHS · Равновесие','https://www.nhs.uk/live-well/exercise/balance-exercises/','Приставные шаги',5,1],
 ['🎓','Иностранный язык','Выберите три слова из урока. Придумайте с каждым короткую фразу и произнесите её вслух.','NHS · Новые навыки',skillsSource,'Выучить три слова',12,2],
 ['💻','Практическое занятие','Пройдите один небольшой урок курса и примените новый приём на своём примере.','NHS · Новые навыки',skillsSource,'Пройти урок курса',11,2],
 ['📞','Звонок близкому','Позвоните другу или родственнику, с которым давно не общались. Поделитесь одной новостью.','NHS · Общение',skillsSource,'Позвонить близкому',14,4],
 ['💬','Активное слушание','Спросите собеседника, как прошёл день. Выслушайте ответ и задайте уточняющий вопрос.','NHS · Общение',skillsSource,'Выслушать собеседника',8,4],
 ['🤝','Благодарность','Вспомните, кто сегодня вам помог. Скажите этому человеку, за что именно вы ему благодарны.','NHS · Поддержка других',skillsSource,'Поблагодарить человека',15,4],
 ['🪥','Чистка зубов','Чистите зубы пастой с фтором около двух минут дважды в день. Один раз перед сном, второй — в другое время. Отмечайте каждую чистку отдельно.','NHS · Уход за зубами','https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/','Чистить зубы дважды в день',16,5],
 ['☀️','Зарядка сидя','Сядьте прямо на устойчивый стул без колёс. Держась за края сиденья, поочерёдно поднимайте согнутые ноги на комфортную высоту и плавно опускайте. Ориентир — пять раз каждой ногой.','NHS · Упражнения сидя','https://www.nhs.uk/live-well/exercise/sitting-exercises/','Зарядка сидя',6,1],
 ['👟','Бодрая прогулка','Если вам подходит такой темп, попробуйте 10 минут быстрой ходьбы в день. Ориентир для темпа — вы можете говорить, но уже не можете петь.','NHS · Ходьба','https://www.nhs.uk/live-well/exercise/walking-for-health/','Быстрая ходьба 10 минут',3,5],
 ['🌙','Вечер без экрана','Выключайте электронные устройства минимум за 30 минут до сна. Отмечайте привычку, когда удалось провести эти полчаса без экрана.','CDC · Привычки для сна','https://www.cdc.gov/sleep/about/index.html','Без экрана за 30 минут до сна',4,3],
 ['🧼','Чистые руки','Перед едой вымойте руки с мылом. Трите ладони, тыльную сторону кистей, участки между пальцами и под ногтями не менее 20 секунд. Смойте мыло и высушите руки.','CDC · Мытьё рук','https://www.cdc.gov/clean-hands/about/index.html','Мыть руки перед едой',17,3],
 ['📚','Чтение 20 минут','Выберите книгу для удовольствия и оставьте её рядом с креслом. Можно читать перед сном. 20 минут — ваша цель, длительность можно менять.','NHS · Вечерний отдых','https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/','Читать 20 минут',1,2],
 ['🌿','Медитация','Устройтесь удобно. Следите за естественным вдохом и выдохом. Если отвлеклись, спокойно верните внимание к дыханию. Для начала выделите пару минут.','NHS · Медитация для начинающих','https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-meditate-for-beginners/','Медитация',2,3],
 ['🛌','Сон до 23:00','Старайтесь ложиться и вставать примерно в одно время. Если выбрали 23:00, заранее завершите дела. Подберите время под свой подъём и нужную продолжительность сна.','NHS · Режим сна','https://www.nhs.uk/every-mind-matters/mental-health-issues/sleep/','Сон до 23:00',4,5],
 ['💧','Пить воду','Пейте регулярно в течение дня. Держите воду под рукой. Количество отметок — это напоминание, а не норма жидкости. При назначенном ограничении жидкости придерживайтесь указаний врача.','NHS · Вода и напитки','https://www.nhs.uk/live-well/eat-well/water-drinks-nutrition/','Пить воду',0,5],
 ['🏃','Бег и восстановление','Если начинаете бегать, чередуйте лёгкий бег с ходьбой. В программе NHS предусмотрены три тренировки в неделю с днями отдыха между ними. Не бегайте каждый день ради серии отметок.','NHS · Couch to 5K','https://www.nhs.uk/live-well/exercise/get-running-with-couch-to-5k/','Бег или прогулка',3,1],
 ['🚿','Закаливание · прохладный душ','Начните с тёплого душа и постепенно делайте воду прохладнее. При головокружении, нехватке воздуха или сильном сердцебиении остановитесь. При заболеваниях сердца обсудите это с врачом заранее.','Cleveland Clinic · Холодный душ','https://health.clevelandclinic.org/are-cold-showers-good-for-you','Прохладный душ',0,5],
 ['❄️','Закаливание и холодная вода','При резком погружении в холодную воду дыхание и пульс могут участиться, а давление — подняться. Доказательства пользы ограничены. При заболеваниях сердца обсудите риски с врачом.','Американская кардиологическая ассоциация · Холодовой шок','https://www.heart.org/en/news/2022/12/09/youre-not-a-polar-bear-the-plunge-into-cold-water-comes-with-risks']
]
let journey,toastTimer
let selectedTheme=0
try{selectedTheme=Number(localStorage.getItem('ritm-landscape'))||0}catch{}

const xpPerCheck=10,xpPerLevel=100
function progressFor(habits,now){
 const dates=new Set(),last=iso(now)
 let count=0
 for(const h of habits){
  for(const [date,done] of Object.entries(h.checks)){
   if(done&&date>=h.start&&date<=last){dates.add(date);count+=Math.min(Number(done),goalFor(h,date))}
  }
 }
 let best=0,run=0,previous=''
 for(const date of [...dates].sort()){
  const yesterday=iso(day(new Date(date+'T12:00:00'),-1))
  run=previous===yesterday?run+1:1
  best=Math.max(best,run)
  previous=date
 }
 const goals=[
  ['🌱','Первый шаг','Первая отметка',count,1],
  ['🔥','В ритме','Дни подряд с отметками',best,3],
  ['⭐','Десятка','Всего отметок',count,10],
  ['🏅','Целая неделя','Дни подряд с отметками',best,7],
  ['💎','Полсотни','Всего отметок',count,50],
  ['🏆','Долгая дистанция','Разные дни с отметками',dates.size,30]
 ]
 const won=goals.filter(g=>g[3]>=g[4]).length
 return {xp:count*xpPerCheck,level:1+Math.floor(count*xpPerCheck/xpPerLevel),goals,won}
}
function renderJourney(){
 journey=progressFor(list,today)
 const {xp,level,goals,won}=journey
 $('levelSeal').textContent=level
 $('level').textContent='Уровень '+level
 $('experience').textContent=xp+' XP всего'
 $('meter').max=xpPerLevel
 $('meter').value=xp%xpPerLevel
 $('nextLevel').textContent='До уровня '+(level+1)+' ещё '+(xpPerLevel-xp%xpPerLevel)+' XP'
 $('trophies').textContent=won+' из '+goals.length
 $('badges').innerHTML=goals.map(([icon,name,desc,value,target])=>{
  const done=value>=target
  return '<div class="medal '+(done?'won':'')+'"><b>'+icon+' '+name+'</b><small>'+desc+' · '+Math.min(target,value)+' / '+target+'</small><strong>'+(done?'✓ Получено':'В процессе')+'</strong></div>'
 }).join('')
 renderThemes()
 renderAdvice()
}
function renderThemes(){
 const active=landscapes[selectedTheme]?.[1]<=journey.won?selectedTheme:0
 const hero=document.querySelector('.hero')
 hero.style.background=active?'linear-gradient(105deg,'+landscapes[active][3]+')':''
 hero.querySelector('svg').style.filter='hue-rotate('+landscapes[active][2]+'deg)'
 $('themes').replaceChildren(...landscapes.map(([name,need],i)=>{
  const b=document.createElement('button')
  b.disabled=need>journey.won
  b.textContent=b.disabled?'🔒 '+name+' · '+need+' 🏆':name
  b.setAttribute('aria-pressed',active===i)
  b.onclick=()=>{
   selectedTheme=i
   try{localStorage.setItem('ritm-landscape',String(i))}catch{}
   renderThemes()
   $('themes').children[i].focus({preventScroll:true})
  }
  return b
 }))
}
let praiseIndex=0
const compliments=['Отлично!','Так держать!','Здорово получается!','Ещё один шаг!','Хорошая работа!']
function announce(before,removed,complete,repeated,coins){
 const toast=$('earned')
 clearTimeout(toastTimer)
 const card=document.createElement('div')
 card.className='praise'
 if(removed){
  card.textContent='Отметка отменена · −'+xpPerCheck+' XP · '+coins+' 🪙'
  card.style.animation='none'
  toast.replaceChildren(card)
  toastTimer=setTimeout(()=>toast.replaceChildren(),1500)
  return
 }
 const messages=['+'+xpPerCheck+' XP','+'+coins+' 🪙']
 if(coins>2)messages.push('Задание выполнено!')
 if(before.level<journey.level)messages.push('Ритм · ур. '+journey.level)
 const promotions=Levels.promoted(records.profile,before.xp,journey.xp)
 if(promotions.length)messages.push(promotions.length===1?promotions[0][0]+' · ур. '+promotions[0][1]:'Новый уровень у героев · '+promotions.length)
 journey.goals.forEach(([icon,name,,value,target],i)=>{
  if(value>=target&&before.goals[i][3]<target)messages.push(icon+' '+name)
 })
 for(const [name,need] of landscapes)if(before.won<need&&journey.won>=need)messages.push('Открыт пейзаж «'+name+'»')
 const star=document.createElement('div')
 star.className='spark'
 star.setAttribute('aria-hidden','true')
 star.textContent='★'
 for(let i=0;i<12;i++){
  const bit=document.createElement('i')
  bit.style.setProperty('--angle',i*30+'deg')
  bit.style.background=['#ffc34e','#5adab4','#ff9381','#98b3ff'][i%4]
  star.append(bit)
 }
 const words=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('span')
 title.textContent=complete&&repeated?'Дневная цель выполнена!':compliments[praiseIndex++%compliments.length]
 detail.textContent=messages.join(' · ')
 words.append(title,detail)
 card.append(star,words)
 toast.replaceChildren(card)
 toastTimer=setTimeout(()=>toast.replaceChildren(),2200)
}
const matchIdeas={
 '🪥':/зуб|чистк[аи] зуб/,
 '☀️':/зарядк|разминк|гимнастик/,
 '👟':/прогул|гулять|ходьб|шаг[аио]/,
 '🌙':/без экран|без телефон|без гаджет/,
 '🧼':/мыть рук|мытье рук|помыть рук/,
 '📚':/чита|чтени|книг/,
 '🌿':/медита|осознанност/,
 '🛌':/(^|[^а-я])(сон|спать|отбой|засып|ложиться)/,
 '💧':/(пить|стакан|выпи|выпь|пей).*вод|^вод[ауые]($| )/,
 '🏃':/(^|[^а-я])(бег|пробеж|бежа)/,
 '🚿':/закал|облива|прохладн.*душ|холодн.*душ|контрастн.*душ/,
 '❄️':/закал|облива|моржев|холодн.*вод/
}
let onlyMine=false,ideaGroup=-1
function ideaFilters(){
 $('ideaGroups').replaceChildren(...[-1,...abilities.keys()].map(i=>{
  const button=document.createElement('button')
  if(i>=0)button.dataset.stat=i
  button.textContent=i<0?'Все группы':abilities[i][0]
  button.setAttribute('aria-pressed',i===ideaGroup)
  button.onclick=()=>{ideaGroup=i;renderAdvice()}
  return button
 }))
}
$('myIdeas').onclick=()=>{onlyMine=true;renderAdvice()}
$('allIdeas').onclick=()=>{onlyMine=false;renderAdvice()}
function renderAdvice(){
 ideaFilters()
 const suggestions=ideas.map(idea=>{
  const matches=[]
  list.forEach(({name},index)=>{
   const text=name.toLowerCase().replaceAll('ё','е')
   if(name===idea[5]||matchIdeas[idea[0]]?.test(text))matches.push(index)
  })
  return {idea,matches}
 }).sort((a,b)=>Number(!!b.matches.length)-Number(!!a.matches.length))
 $('myIdeas').setAttribute('aria-pressed',onlyMine)
 $('allIdeas').setAttribute('aria-pressed',!onlyMine)
 const area=$('advice')
 area.replaceChildren()
 for(const {idea,matches} of suggestions){
  if(onlyMine&&!matches.length)continue
  const [icon,title,body,label,url,name,index,group]=idea
  if(ideaGroup!==-1&&group!==ideaGroup)continue
  const card=document.createElement('section')
  card.className='idea'+(matches.length?' matched':'')
  card.innerHTML='<h3>'+icon+' '+title+'</h3><p>'+body+'</p><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' ↗</a>'
  if(name){
   const badge=document.createElement('small')
   badge.dataset.stat=group
   badge.textContent=abilities[group][0]
   card.prepend(badge)
  }
  if(icon==='🚿'){
   const note=document.createElement('p')
   note.textContent='В исследовании холодного душа участники не сообщили о значимом сокращении числа дней болезни. Не стремитесь к ледяной воде.'
   const link=document.createElement('a')
   link.href='https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0161749'
   link.target='_blank';link.rel='noopener noreferrer';link.textContent='PLOS ONE · Исследование ↗'
   card.append(note,link)
  }
  if(!name){
   const info=document.createElement('small')
   info.textContent='Справочная информация · без задания'
   card.append(info)
  }else if(matches.length){
   for(const id of matches){
    const btn=document.createElement('button')
    btn.textContent='✎ '+list[id].name
    btn.title='Изменить привычку'
    btn.onclick=()=>edit(id)
    card.append(btn)
   }
  }else{
   const btn=document.createElement('button')
   btn.textContent='＋ Добавить привычку'
   btn.onclick=()=>{
    edit()
    $('habit').value=name;suggestLabel()
    $('ability').value=group
    if(index===16)$('targetCount').value=2
    $('icons').children[index].click()
   }
   card.append(btn)
  }
  area.append(card)
 }
 if(!area.children.length)area.textContent='Для этого фильтра нет совпадений. Попробуйте другую группу или вкладку «Все».'
}

// Local artwork shared by the picker and the full-page background.
function wallpaperImage(sky,horizon,art){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" preserveAspectRatio="none"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="1" stop-color="'+horizon+'"/></linearGradient></defs><path fill="url(#sky)" d="M0 0H800V450H0Z"/>'+art+'</svg>'
 return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")'
}
const wallChoices=[
 ['plain','Как в теме',''],
 ['forest','Хвойный лес',wallpaperImage('#a2d8ce','#fff4c9',`
 <circle cx="635" cy="150" r="60" fill="#fff5d0"/>
 <path fill="#8bbcb1" d="M0 220L155 106 287 244 431 160 547 248 746 123 800 162V450H0Z"/>
 <path fill="#4e9186" d="M0 174Q400 464 800 214V450H0Z"/>
 <path fill="#22615c" d="M0 319Q180 248 435 373Q652 287 800 303V450H0Z"/>
 ${Array.from({length:29},(_,i)=>{
 const x=i*29,h=70+(i*73)%127,y=390+34*Math.sin(i)
 return '<path fill="#134743" d="M'+x+' '+(y-h)+'l-20 '+h*.58+'h9l-21 '+h*.42+'h64l-21 -'+h*.42+'h9Z"/>'
 }).join('')}<path fill="#134743" d="M0 348Q410 356 800 340V450H0Z"/>`)],
 ['dunes','Барханы',wallpaperImage('#eda18c','#ffeec4',`
 <circle cx="139" cy="177" r="77" fill="#ffedb0"/>
 <path fill="#f6c077" d="M0 242Q141 171 412 278T800 216V450H0Z"/>
 <path fill="#db8257" d="M0 312Q420 342 635 194Q745 130 800 149V450H0Z"/>
 <path fill="#f5ad62" d="M800 149Q608 238 529 450H800Z"/>
 <path fill="#aa514b" d="M0 279Q337 292 513 450H0Z"/>
 <path fill="#783d49" d="M800 304Q621 296 254 450H800Z"/>`)],
 ['cosmos','Звёздная ночь',wallpaperImage('#101638','#805aab',`
 ${Array.from({length:135},(_,i)=>'<circle fill="#fff" cx="'+(i*137%800)+'" cy="'+(i*i*7+i*13)%421+'" r="'+(i%5*.43+.6)+'"/>').join('')}
 <g transform="translate(658 174) rotate(-22)"><circle r="72" fill="#c6baff"/><ellipse rx="128" ry="19" fill="none" stroke="#f1c8ed" stroke-width="9"/><path d="M-72 0a72 72 0 0 1 144 0" fill="#c6baff"/></g>
 <path fill="#393264" d="M0 267L117 187 282 337 443 291 578 372 800 269V450H0Z"/>
 <path fill="#141d41" d="M0 303L181 370 235 347 459 421 800 317V450H0Z"/>`)],
 ['surf','Морская волна',wallpaperImage('#78c8e1','#fff4d5',`
 <circle cx="190" cy="166" r="56" fill="#fff1bb"/>
 ${['#6ec4ce','#b5efed','#379ab9','#22779c','#185271'].map((color,i)=>'<path fill="'+color+'" d="M0 '+(213+i*43)+'q100 '+(i%2?95:-93)+' 200 0t200 0t200 0t200 0V450H0Z"/>').join('')}`)],
 ['petals','Сакура',wallpaperImage('#e4d6f6','#ffe5de',`
 <path fill="none" stroke="#674160" stroke-width="12" d="M-10 387Q47 209 325 131M110 224Q168 128 155 49M813 224Q651 251 547 396"/>
 ${Array.from({length:28},(_,i)=>{
 const x=i<18?30+(i*73)%278:554+(i*93)%258,y=(i<18?266-x*.55:350-(x-554)*.48)+i*43%126-63
 return '<g transform="translate('+x+' '+y+') scale('+(0.45+(i%6)*.2)+')">'+[0,72,144,216,288].map(a=>'<ellipse cy="-16" rx="13" ry="18" transform="rotate('+a+')" fill="'+(i%2?'#fffbf6':'#f7acca')+'"/>').join('')+'<circle r="6" fill="#c44b78"/></g>'
 }).join('')}`)]
]
function setWallpaper(id){
 const [key,,image]=wallChoices.find(w=>w[0]===id)||wallChoices[0]
 const root=document.documentElement
 if(image){
  root.style.setProperty('--wall-image',image)
  root.dataset.wall=key
 }else{
  root.style.removeProperty('--wall-image')
  delete root.dataset.wall
 }
 $('wallFade').disabled=!image
 $('wallHint').hidden=!!image
 for(const b of $('wallpapers').children)b.setAttribute('aria-pressed',b.dataset.wall===key)
}
for(const [id,label,image] of wallChoices){
 const b=document.createElement('button')
 b.type='button'
 b.dataset.wall=id
 b.innerHTML='<span></span><b></b>'
 b.lastChild.textContent=label
 b.firstChild.style.backgroundImage=image
 b.onclick=()=>{
  setWallpaper(id)
  try{localStorage.setItem('ritm-wall',id)}catch{warn()}
 }
 $('wallpapers').append(b)
}
try{setWallpaper(localStorage.getItem('ritm-wall'))}catch{setWallpaper('plain')}

function applyTransparency(save=false){
 const root=document.documentElement.style
 for(const id of ['cardFade','wallFade']){
  const slider=$(id)
  $(id+'Value').textContent=slider.value+'%'
  slider.setAttribute('aria-valuetext',slider.value+'%')
  if(save)try{localStorage.setItem('ritm-'+id,slider.value)}catch{warn()}
 }
 root.setProperty('--card-opacity',(100-$('cardFade').valueAsNumber)+'%')
 root.setProperty('--wall-alpha',String((100-$('wallFade').valueAsNumber)/100))
}
for(const id of ['cardFade','wallFade']){
 const slider=$(id)
 try{
  const value=localStorage.getItem('ritm-'+id)
  if(value!==null&&/^\d+$/.test(value))slider.value=value
 }catch{}
 slider.oninput=()=>applyTransparency()
 slider.onchange=()=>applyTransparency(true)
}
$('resetGlass').onclick=()=>{
 for(const id of ['cardFade','wallFade'])$(id).value=$(id).defaultValue
 applyTransparency(true)
}
applyTransparency()
