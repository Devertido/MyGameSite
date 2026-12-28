const abilities=[
 ['Сила','💪','Силовые тренировки',/силов|отжим|присед|гантел|штанг|подтяг|планк|тренаж|пресс/],
 ['Ловкость','🏹','Координация и гибкость',/йог|растяж|заряд|баланс|танц|теннис|гибк|размин|ловк/],
 ['Интеллект','📖','Чтение и обучение',/читат|чтени|книг|урок|курс|уч[иёе]|англ|язык|код|програм|изуч|задач/],
 ['Мудрость','🦉','Внимание и рефлексия',/медит|дневник|осознан|дыха|благодар|экран|телефон|итоги|планир/],
 ['Харизма','🎭','Общение и речь',/общени|разговор|друз|звон|речь|дикци|оратор|знаком|выступ|семь|родител|вокал/],
 ['Телосложение','🛡️','Здоровье, сон и выносливость',/вод[ау]|бег|бежать|пробеж|сон|спать|зуб|душ|прогул|ходьб|шаг|закал|облива|мыть|плав|велос/]
]
const mondayOf=d=>day(d,-((d.getDay()+6)%7))
function suggestAbility(name){
 const i=abilities.findIndex(a=>a[3].test(name.toLowerCase()))
 return i<0?3:i
}
function abilityAt(h,date){
 let group=suggestAbility(h.name),since=''
 for(const d in h.groups)if(d<=date&&d>since){group=h.groups[d];since=d}
 return group
}
function assignAbility(h,group){
 const start=iso(mondayOf(today))
 h.groups={[h.start]:abilityAt(h,h.start),...h.groups,[start<h.start?h.start:start]:group}
}
function abilityWeek(start){
 const results=abilities.map(()=>({yes:0,total:0,names:[]}))
 for(const h of list){
  const r=results[abilityAt(h,iso(start)<h.start?h.start:iso(start))]
  for(let i=0;i<7;i++){
   const date=iso(day(start,i))
   if(date<h.start)continue
   if(!i||date===h.start)r.names.push(h.name)
   r.total+=goalFor(h,date)
   if(date<=iso(today))r.yes+=completed(h,date)
  }
 }
 return results.map(r=>({...r,won:r.total>0&&10*r.yes>=7*r.total}))
}
function abilityScores(){
 const monday=mondayOf(today),previous=day(monday,-7)
 const weeks=new Set([iso(previous)])
 for(const h of list)for(const [date,count] of Object.entries(h.checks)){
  if(count&&date>=h.start&&date<iso(monday))weeks.add(iso(mondayOf(new Date(date+'T12:00:00'))))
 }
 const values=abilities.map(()=>10),current=abilityWeek(monday)
 for(const w of [...weeks].sort()){
  abilityWeek(new Date(w+'T12:00:00')).forEach((r,i)=>{
   const gain=Number(r.won&&values[i]<20)
   values[i]+=gain
   if(w===iso(previous))current[i].gain=gain
  })
 }
 return current.map((r,i)=>({...r,value:values[i]}))
}
// Порядок отображения независим от сохранённых идентификаторов характеристик.
const trackerOrder=[0,1,5,3,2,4]
let abilityFilter=-1
function trackerAbility(h){
 const end=iso(day(mondayOf(today),offset*7+6))
 return abilityAt(h,end<h.start?h.start:end)
}
function renderAbilities(){
 const stats=abilityScores()
 const label=d=>fmt(d,{day:'numeric',month:'short'})
 $('statWeek').textContent=label(mondayOf(today))+' — '+label(day(mondayOf(today),6))
 drawRadar(stats)
 $('abilities').replaceChildren(...stats.map((r,i)=>{
  const [name,icon,hint]=abilities[i],card=document.createElement('div')
  card.className='statCard';card.dataset.stat=i
  const modifier=Math.floor((r.value-10)/2)
  card.innerHTML='<b>'+icon+' '+name+'</b><div><strong>'+r.value+'</strong> <small>мод. +'+modifier+'</small>'+(r.gain?' <b class="gain">+1 за неделю</b>':'')+'</div><progress max="'+(r.total||1)+'" value="'+r.yes+'" aria-label="'+name+'"></progress><small>'+(r.total?r.yes+' из '+r.total+' · '+(r.value===20?'Максимум':r.won?'Цель достигнута':'До +1 ещё '+(Math.ceil(r.total*7/10)-r.yes)):'Нет привычек')+'</small><span></span>'
  card.lastChild.textContent=r.names.join(' · ')||hint
  return card
 }))
 const counts=abilities.map(()=>0)
 for(const h of list)counts[trackerAbility(h)]++
 if(!counts[abilityFilter])abilityFilter=-1
 $('groupFilters').replaceChildren(...[-1,...trackerOrder].filter(i=>i===-1||counts[i]).map(i=>{
  const btn=document.createElement('button')
  if(i>=0)btn.dataset.stat=i
  btn.textContent=i===-1?'Все · '+list.length:abilities[i][1]+' '+abilities[i][0]+' · '+counts[i]
  btn.setAttribute('aria-pressed',i===abilityFilter)
  btn.onclick=()=>{abilityFilter=i;render()}
  return btn
 }))
}
abilities.forEach(([name,icon],i)=>$('ability').add(new Option(icon+' '+name,i)))
function suggestLabel(){
 $('ability').options[0].textContent='Авто · '+abilities[suggestAbility($('habit').value)][0]
}
$('habit').addEventListener('input',suggestLabel)
const abilityLabels=['СИЛ','ЛОВ','ИНТ','МДР','ХАР','ТЕЛ']
function drawRadar(stats){
 const svg=$('statRadar')
 const point=(i,r)=>{
  const a=i*Math.PI/3
  return [170+Math.sin(a)*r,142-Math.cos(a)*r]
 }
 const polygon=values=>values.map((v,i)=>point(i,v*5).join(',')).join(' ')
 const grid=[5,10,15,20].map(v=>'<polygon points="'+polygon(stats.map(()=>v))+'" fill="none" stroke="var(--edge)" stroke-width="1.5"/>').join('')
 const axes=stats.map((r,i)=>'<path d="M170 142L'+point(i,100).join(' ')+'" stroke="var(--edge)"/>').join('')
 const shape='<polygon points="'+polygon(stats.map(r=>r.value))+'" fill="var(--accent)" fill-opacity=".21" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>'
 const labels=stats.map((r,i)=>{
  const [x,y]=point(i,r.value*5),[tx,ty]=point(i,132)
  return '<circle data-stat="'+i+'" cx="'+x+'" cy="'+y+'" r="4.5" fill="var(--accent)" stroke="var(--panel)" stroke-width="2"/><text x="'+tx+'" y="'+(ty+5)+'">'+abilityLabels[i]+' '+r.value+'</text>'
 }).join('')
 svg.innerHTML=grid+axes+shape+labels
 svg.setAttribute('aria-label',stats.map((r,i)=>abilities[i][0]+' '+r.value+' из 20').join(', '))
 $('radarWeek').textContent='Эта неделя · '+$('statWeek').textContent
 $('weekTargets').replaceChildren(...stats.map((r,i)=>{
  const row=document.createElement('div')
  const goal=Math.ceil(r.total*7/10),left=Math.max(0,goal-r.yes)
  const status=r.value===20?'Максимум':!goal?'Нет привычек':!left?'✓ Условие +1 выполнено':'Ещё '+left+' до +1'
  row.dataset.stat=i
  row.className='weekTarget'+(r.won?' ready':'')
  row.innerHTML='<b>'+abilities[i][0]+'<span>'+r.value+'</span></b><i aria-hidden="true"><span style="width:'+(goal?Math.min(100,100*r.yes/goal):0)+'%"></span></i><small>'+(goal&&left&&r.value<20?r.yes+' из '+goal+' · ':'')+status+'</small>'
  return row
 }))
}
