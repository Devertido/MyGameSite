'use strict'
const goods=[
 ['dawn','theme','Персиковый сад','🍑',25],['ocean','theme','Полярная ночь','🌌',70],['jade','theme','Нефрит','🍃',120],
 ['fox','avatar','Лис','🦊',10],['panda','avatar','Панда','🐼',30],['owl','avatar','Сова','🦉',60],['dragon','avatar','Дракон','🐲',150],
 ['stars','frame','Искры','✨',15],['crown','frame','Корона','👑',50],['lotus','frame','Лотос','🪷',80]
]
for(const r of Realm.races.slice(1))goods.push([r.id,'race',r.name,'',r.cost])
const groups={theme:'Темы',avatar:'Аватары',frame:'Украшения'}
let lastRewardTotal=0
const valueOfField=f=>records.profile?.[f]?.value
const ownItem=id=>valueOfField('item:'+id)===true
function validMeasurementDate(d){
 return validDate(d)&&iso(new Date(d+'T12:00:00'))===d
}
function validProfileEntry(f,v){
 if(f.startsWith('book:'))return Grimoire.valid(f,v)
 if(f.startsWith('win:')||f.startsWith('asi:'))return Levels.valid(f,v)
 if(/^hero:[a-f0-9-]{36}$/.test(f))return v===null||Realm.valid(v)
 if(fields.includes(f))return validMetric(f,v)
 if(f.startsWith('kg:'))return validMeasurementDate(f.slice(3))&&validMetric('weight',v)
 if(f.startsWith('item:'))return goods.some(([id])=>f==='item:'+id)&&(v===true||v===null)
 return Object.keys(groups).some(g=>f==='equip:'+g&&(v===null||goods.some(([id,k])=>k===g&&id===v)))
}
const weights=profile=>Object.entries(profile??{}).filter(([f,v])=>f.startsWith('kg:')&&v.value!==null).map(([f,v])=>[f.slice(3),v.value]).sort(([a],[b])=>a.localeCompare(b))
function alignWeight(profile){
 const rows=weights(profile)
 if(rows.length&&profile.weight?.value!==null){
  const [d,n]=rows.at(-1)
  profile.weight={value:n,at:profile['kg:'+d].at}
 }
}
async function updateExtras(changes,message,health=false){
 if(busy||syncing){message.textContent='Идёт сохранение или синхронизация. Повторите через несколько секунд.';return false}
 if(health&&profileDirty){message.textContent='Сначала сохраните изменения во вкладке «Профиль».';return false}
 if(health&&!vaultKey&&!confirm('Сохранить данные веса в этом браузере без шифрования?'))return false
 busy=true
 try{
  const profile={...records.profile},at=stamp()
  for(const [f,value] of Object.entries(changes)){
   if(!validProfileEntry(f,value))throw Error()
   profile[f]={value,at}
  }
  if(health)profile.weight={value:weights(profile).at(-1)?.[1]??null,at}
  const savingKey=vaultKey,next={...records,profile}
  await pending
  if(savingKey){commit(await seal(savingKey,next));revision++}
  else writePlain(profile)
  if(savingKey&&!vaultKey)return true
  records.profile=profile
  if(health)refreshProfile()
  scheduleSync()
  renderExtras()
  return true
 }catch{message.textContent='Не удалось сохранить. Проверьте хранилище и другие вкладки.';return false}
 finally{busy=false}
}
function season(){
 const days=new Map(),weeks=new Map(),now=iso(today)
 const monday=d=>iso(day(d,-((d.getDay()+6)%7)))
 for(const h of list)for(const d of Object.keys(h.checks)){
  const n=completed(h,d)
  if(n&&d>=h.start&&d<=now)days.set(d,(days.get(d)||0)+n)
 }
 let coins=0
 for(const [d,n] of days){
  const week=monday(new Date(d+'T12:00:00'))
  const w=weeks.get(week)||{days:0,n:0}
  w.days++;w.n+=n;weeks.set(week,w)
  coins+=n*2+(n>=1?2:0)+(n>=3?5:0)
 }
 for(const w of weeks.values())coins+=(w.days>=5?20:0)+(w.n>=15?25:0)
 const daily=days.get(now)||0,w=weeks.get(monday(today))||{days:0,n:0}
 const quests=[['Сегодня · первый шаг',daily,1,2],['Сегодня · три выполнения',daily,3,5],['Неделя · пять активных дней',w.days,5,20],['Неделя · 15 выполнений',w.n,15,25]]
 const spent=goods.reduce((s,[id,,,,cost])=>s+(ownItem(id)?cost:0),0)
 return {quests,balance:Math.max(0,coins-spent),days:days.size,coins}
}
const ranks=[[1,'Новичок'],[3,'Искатель'],[6,'Знаток'],[10,'Мастер'],[20,'Чемпион'],[35,'Легенда']]
for(const [id,page] of [['heroStats','journey'],['heroShop','storePage']]){
 $(id).onclick=()=>{
  $('profileBtn').click()
  $('cabinetNav').querySelector('[aria-controls="'+page+'"]').click()
 }
}
function renderExtras(){
 const {quests,balance,days,coins}=season()
 lastRewardTotal=coins
 const level=journey?.level||1
 const next=ranks.find(([min])=>level<min)
 const rank=ranks.filter(([min])=>min<=level).at(-1)[1]
 $('rankBar').textContent=rank+' · '+balance+' 🪙'+(next?' · '+next[1]+' с уровня '+next[0]:' · Высший ранг')
 $('wallet').textContent=balance+' 🪙'
 $('quests').innerHTML=quests.map(([title,n,max,reward])=>'<div class="quest"><b>'+title+'</b><span>'+Math.min(n,max)+' / '+max+' · '+(n>=max?'✓ ':'')+'+'+reward+' 🪙</span><progress value="'+Math.min(n,max)+'" max="'+max+'"></progress></div>').join('')
 const trophies=[['🌱','Росток',1],['🪶','Перо',3],['🌙','Луна',7],['🧭','Компас',14],['💎','Кристалл',30],['🐉','Дракон',90]]
 $('relics').innerHTML=trophies.map(([symbol,name,min])=>'<div class="relic '+(days>=min?'found':'')+'"><strong>'+(days>=min?symbol:'🔒')+'</strong>'+name+'<small>'+min+' дн.</small></div>').join('')
 const equipped=g=>goods.find(([id,k])=>k===g&&ownItem(id)&&valueOfField('equip:'+g)===id)
 const skin=equipped('theme')
 let selected
 try{selected=localStorage.getItem('ritm-palette')}catch{}
 const base=Object.hasOwn(palettes,selected)?selected:'mint'
 const choice=skin?.[0]||base
 if(document.documentElement.dataset.palette!==choice)applyPalette(choice)
 const avatar=equipped('avatar'),frame=equipped('frame')
 $('identity').textContent=(avatar?.[3]||'')+(frame?.[3]||'')
 $('heroFace').textContent=$('identity').textContent||'🧭'
 $('heroRank').textContent=rank
 $('heroLevel').textContent='Уровень '+level
 $('heroTotal').textContent=$('experience').textContent
 $('heroNext').textContent=$('nextLevel').textContent
 $('heroMeter').max=$('meter').max
 $('heroMeter').value=$('meter').value
 $('heroGold').textContent=balance
 $('identity').title=rank+' · '+balance+' 🪙'
 $('profileBtn').querySelector('svg').style.display=avatar||frame?'none':''
 $('wares').replaceChildren()
 for(const [kind,label] of Object.entries(groups)){
  const section=document.createElement('section')
  section.innerHTML='<h3>'+label+'</h3>'
  for(const [id,k,name,symbol,price] of goods){
   if(k!==kind)continue
   const row=document.createElement('div'),btn=document.createElement('button')
   row.className='product'
   row.innerHTML='<b>'+symbol+' '+name+'</b>'
   const bought=ownItem(id),active=equipped(k)?.[0]===id
   btn.disabled=!bought&&balance<price
   btn.textContent=active?'Снять':bought?'Выбрать':'Купить · '+price+' 🪙'
   btn.onclick=async()=>{
    if(!bought&&!confirm('Купить «'+name+'» за '+price+' монет?'))return
    const changes={['equip:'+kind]:active?null:id}
    if(!bought)changes['item:'+id]=true
    if(await updateExtras(changes,$('storeStatus')))$('storeStatus').textContent=active?'Снято':name+' · выбрано'
   }
   row.append(btn);section.append(row)
  }
  $('wares').append(section)
 }
 renderWeights()
}

const numberKg=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})
const dateLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'2-digit',month:'short',year:'numeric'})
function renderWeights(){
 const all=weights(records.profile)
 $('weighDay').max=iso(today)
 if(!$('weighDay').value)$('weighDay').value=iso(today)
 const period=Number($('range').value)
 const rows=all.filter(([d])=>!period||d>=iso(day(today,1-period)))
 const plot=$('plot')
 plot.replaceChildren()
 $('weightDelta').textContent='Нет замеров'
 if(rows.length){
  const nums=rows.map(r=>r[1]),delta=nums.at(-1)-nums[0]
  $('weightDelta').textContent=numberKg(nums.at(-1))+' кг'+(rows.length>1?' · '+(delta>0?'+':'')+numberKg(delta)+' кг':'')
  const min=Math.min(...nums)-.5,max=Math.max(...nums)+.5
  const start=Date.parse(rows[0][0]),end=Date.parse(rows.at(-1)[0])
  const x=d=>end===start?225:56+352*(Date.parse(d)-start)/(end-start)
  const y=n=>18+133*(max-n)/(max-min)
  let graph=''
  for(let i=0;i<4;i++){
   const n=min+(max-min)*i/3
   graph+='<path stroke="var(--edge)" d="M52 '+y(n)+'H414"/><text x="0" y="'+(y(n)+5)+'">'+numberKg(n)+'</text>'
  }
  graph+='<polyline fill="none" stroke="var(--fill)" stroke-width="3" points="'+rows.map(([d,n])=>x(d)+','+y(n)).join(' ')+'"/>'
  for(const [d,n] of rows)graph+='<circle cx="'+x(d)+'" cy="'+y(n)+'" r="4" fill="var(--accent)"><title>'+dateLabel(d)+' · '+numberKg(n)+' кг</title></circle>'
  plot.innerHTML='<svg role="img" aria-label="Изменение веса в килограммах" viewBox="0 0 430 188" width="100%" fill="currentColor">'+graph+'<text x="48" y="181">'+dateLabel(rows[0][0])+'</text>'+(rows.length>1?'<text x="418" text-anchor="end" y="181">'+dateLabel(rows.at(-1)[0])+'</text>':'')+'</svg>'
 }else plot.textContent='Добавьте замер или выберите другой период.'
 $('weightLog').replaceChildren(...all.reverse().map(([d,n])=>{
  const row=document.createElement('div')
  row.className='product'
  const edit=document.createElement('button'),remove=document.createElement('button')
  edit.textContent=dateLabel(d)+' · '+numberKg(n)+' кг ✎'
  edit.onclick=()=>{$('weighDay').value=d;$('kg').value=numberKg(n);$('kg').focus()}
  remove.textContent='Удалить'
  remove.onclick=async()=>{
   if(confirm('Удалить замер за '+dateLabel(d)+'?')&&await updateExtras({['kg:'+d]:null},$('diaryStatus'),true))$('diaryStatus').textContent='Замер удалён'
  }
  row.append(edit,remove);return row
 }))
}
function parseKg(s){
 const n=Number(s.trim().replace(',','.'))
 return /^\d+([.,]\d{1,2})?$/.test(s.trim())&&validMetric('weight',n)?n:NaN
}
$('range').onchange=renderWeights
$('weigh').onsubmit=async e=>{
 e.preventDefault()
 const d=$('weighDay').value,n=parseKg($('kg').value)
 if(!validMeasurementDate(d)||d>iso(today)||!n){$('diaryStatus').textContent='Проверьте дату и вес в кг, до двух знаков после запятой.';return}
 if(valueOfField('kg:'+d)&&!confirm('Заменить замер за '+dateLabel(d)+'?'))return
 if(await updateExtras({['kg:'+d]:n},$('diaryStatus'),true)){
  $('kg').value='';$('weighDay').value=iso(today);$('diaryStatus').textContent='Записано · '+dateLabel(d)
 }
}
let draft={}
function dropDraft(){
 draft={};$('importWeight').hidden=true;$('weightPreview').textContent=''
}
$('weightText').oninput=dropDraft
$('account').addEventListener('close',()=>{
 $('weightText').value='';$('kg').value='';$('weighDay').value=iso(today);dropDraft()
})
$('previewWeight').onclick=()=>{
 dropDraft()
 const lines=$('weightText').value.trim().split(/\r?\n/)
 for(const [i,row] of lines.entries()){
  const [d,v,...extra]=row.trim().split(/[;\t]/)
  const n=parseKg((v||'').replace(/\s*(кг|kg)$/i,''))
  if(extra.length||!n||!validMeasurementDate(d)||d>iso(today)){
   $('weightPreview').textContent='Проверьте строку '+(i+1)+'. Формат ГГГГ-ММ-ДД;кг';return
  }
  draft['kg:'+d]=n
 }
 const ids=Object.keys(draft).sort()
 $('weightPreview').textContent='Дней: '+ids.length+'. Период: '+ids[0].slice(3)+' — '+ids.at(-1).slice(3)+'. Будет заменено: '+ids.filter(k=>valueOfField(k)).length
 $('importWeight').hidden=false
}
$('importWeight').onclick=async()=>{
 if(Object.keys(draft).length&&await updateExtras(draft,$('weightPreview'),true)){
  $('weightText').value='';dropDraft();$('weightPreview').textContent='Импорт завершён'
 }
}
if(webApp&&'serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready)
 .then(()=>{$('offlineStatus').textContent='Готово к работе без интернета. Для обмена с Диском нужна сеть.'})
 .catch(()=>{$('offlineStatus').textContent='Автономная загрузка недоступна. Откройте приложение онлайн ещё раз.'})
}
if(webApp)window.addEventListener('offline',()=>cloud('Без сети · изменения сохраняются на устройстве'))
