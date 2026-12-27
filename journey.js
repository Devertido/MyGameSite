'use strict'
for(const nav of [$('mainNav'),$('cabinetNav')]){
 const buttons=[...nav.children]
 for(const button of buttons)button.onclick=()=>{
  for(const item of buttons){
   item.setAttribute('aria-pressed',item===button)
   $(item.getAttribute('aria-controls')).hidden=item!==button
  }
  if(nav.id==='cabinetNav')$('account').scrollTop=0
  else window.scrollTo(0,0)
 }
}
const palettes={mint:'Мята',sea:'Море',berry:'Сирень',sand:'Терракота',night:'Ночь'}
function applyPalette(id){
 document.documentElement.dataset.palette=id
 for(const b of $('palettes').children)b.setAttribute('aria-pressed',b.dataset.palette===id)
}
for(const [id,label] of Object.entries(palettes)){
 const b=document.createElement('button')
 b.dataset.palette=id
 b.textContent=label
 b.onclick=()=>{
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
const ideas=[
 ['🪥','Чистка зубов','Чистите зубы пастой с фтором около двух минут дважды в день. Один раз перед сном, второй — в другое время. Поставьте отметку после обеих чисток.','NHS · Уход за зубами','https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/','Чистить зубы дважды в день',16],
 ['☀️','Зарядка сидя','Сядьте прямо на устойчивый стул без колёс. Держась за края сиденья, поочерёдно поднимайте согнутые ноги на комфортную высоту и плавно опускайте. Ориентир — пять раз каждой ногой.','NHS · Упражнения сидя','https://www.nhs.uk/live-well/exercise/sitting-exercises/','Зарядка сидя',6],
 ['👟','Бодрая прогулка','Если вам подходит такой темп, попробуйте 10 минут быстрой ходьбы в день. Ориентир для темпа — вы можете говорить, но уже не можете петь.','NHS · Ходьба','https://www.nhs.uk/live-well/exercise/walking-for-health/','Быстрая ходьба 10 минут',3],
 ['🌙','Вечер без экрана','Выключайте электронные устройства минимум за 30 минут до сна. Отмечайте привычку, когда удалось провести эти полчаса без экрана.','CDC · Привычки для сна','https://www.cdc.gov/sleep/about/index.html','Без экрана за 30 минут до сна',4],
 ['🧼','Чистые руки','Перед едой вымойте руки с мылом. Трите ладони, тыльную сторону кистей, участки между пальцами и под ногтями не менее 20 секунд. Смойте мыло и высушите руки.','CDC · Мытьё рук','https://www.cdc.gov/clean-hands/about/index.html','Мыть руки перед едой',17],
 ['❄️','Закаливание и холодная вода','При резком погружении в холодную воду дыхание и пульс могут участиться, а давление — подняться. Доказательства пользы ограничены. При заболеваниях сердца обсудите риски с врачом.','Американская кардиологическая ассоциация · Холодовой шок','https://www.heart.org/en/news/2022/12/09/youre-not-a-polar-bear-the-plunge-into-cold-water-comes-with-risks']
]
let journey,toastTimer
let selectedTheme=0
try{selectedTheme=Number(localStorage.getItem('ritm-landscape'))||0}catch{}

function progressFor(habits,now){
 const dates=new Set(),last=iso(now)
 let count=0
 for(const h of habits){
  for(const [date,done] of Object.entries(h.checks)){
   if(done&&date>=h.start&&date<=last){dates.add(date);count++}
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
 return {xp:count*10,level:1+Math.floor(count/10),goals,won}
}
function renderJourney(){
 journey=progressFor(list,today)
 const {xp,level,goals,won}=journey
 $('levelSeal').textContent=level
 $('level').textContent='Уровень '+level
 $('experience').textContent=xp+' XP всего'
 $('meter').value=xp%100
 $('nextLevel').textContent='До уровня '+(level+1)+' ещё '+(100-xp%100)+' XP'
 $('trophies').textContent=won+' из '+goals.length
 $('badges').innerHTML=goals.map(([icon,name,desc,value,target])=>{
  const done=value>=target
  return '<div class="medal '+(done?'won':'')+'"><b>'+icon+' '+name+'</b><small>'+desc+' · '+Math.min(target,value)+' / '+target+'</small><strong>'+(done?'✓ Получено':'В процессе')+'</strong></div>'
 }).join('')
 renderThemes()
 document.querySelectorAll('#advice button').forEach((b,i)=>{
  b.disabled=list.some(h=>h.name===ideas[i][5])
  b.textContent=b.disabled?'✓ Уже в списке':'＋ Добавить привычку'
 })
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
function announce(before,removed){
 const messages=[removed?'−10 XP':'+10 XP']
 if(before.level<journey.level)messages.push('Уровень '+journey.level)
 journey.goals.forEach(([icon,name,,value,target],i)=>{
  if(value>=target&&before.goals[i][3]<target)messages.push(icon+' '+name)
 })
 for(const [name,need] of landscapes)if(before.won<need&&journey.won>=need)messages.push('Открыт пейзаж «'+name+'»')
 $('earned').textContent=messages.join(' · ')
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>{$('earned').textContent=''},3000)
}
for(const [icon,title,body,label,url,name,index] of ideas){
 const card=document.createElement('section')
 card.className='idea'
 card.innerHTML='<h3>'+icon+' '+title+'</h3><p>'+body+'</p><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' ↗</a>'
 if(name){
  const b=document.createElement('button')
  b.onclick=()=>{
   edit()
   $('habit').value=name
   $('icons').children[index].click()
  }
  card.append(b)
 }else{
  const info=document.createElement('small')
  info.textContent='Справочная информация · без задания'
  card.append(info)
 }
 $('advice').append(card)
}
