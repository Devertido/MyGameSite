'use strict'
// D&D 5e (2014), single-class progression. Stored records never contain derived totals.
const Levels=(()=>{
 const xp=[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000]
 const rewards=[50,100,150,250,500,600,750,900,1100,1200,1600,2000,2200,2500,2800,3200,3900,4200,4900,5700]
 const levelOf=total=>xp.filter(n=>total>=n).length
 const prof=level=>2+Math.floor((level-1)/4)
 const tier=level=>1+Number(level>=5)+Number(level>=11)+Number(level>=17)
 const increases=job=>[4,8,12,16,19,...(job===0?[6,14]:job===9?[10]:[])].sort((a,b)=>a-b)
 const full=['','2','3','42','43','432','433','4331','4332','43331','43332','433321','433321','4333211','4333211','43332111','43332111','433321111','433331111','433332111','433332211']
 function magic(job,sub,l){
  if(job===11&&l)return {pact:true,slots:[l===1?1:l<11?2:l<17?3:4],circle:Math.min(5,Math.ceil(l/2))}
  if(job===13&&sub===3&&l>=3)return {pact:true,slots:[l<6?1:2],circle:l>=19?4:l>=13?3:l>=7?2:1}
  let n=0
  if([2,3,5,6,10,14].includes(job))n=l
  if(job===12||[1,8].includes(job)&&l>=2)n=Math.ceil(l/2)
  if(l>=3&&((job===0||job===9)&&sub===2||job===7&&sub===11))n=Math.ceil(l/3)
  const slots=[...full[n]].map(Number)
  return {slots,circle:slots.length}
 }
 const prefix=(id,kind)=>kind+':'+id.slice(5)+':'
 const owner='[a-f0-9-]{36}'
 const winKey=new RegExp('^win:'+owner+':'+owner+'$')
 const asiKey=new RegExp('^asi:'+owner+':(4|6|8|10|12|14|16|19)$')
 function valid(key,v){
  if(winKey.test(key))return v===null||rewards.includes(v)
  if(asiKey.test(key))return v===null||Array.isArray(v)&&v.length===2&&v.every(i=>Number.isInteger(i)&&i>=0&&i<6)
  return false
 }
 function build(h,id,habitXP,profile={}){
  const win=prefix(id,'win'),asi=prefix(id,'asi')
  let combat=0,wins=0
  for(const [key,entry] of Object.entries(profile))if(key.startsWith(win)&&entry.value&&valid(key,entry.value)){
   combat+=entry.value;wins++
  }
  const total=habitXP+combat,level=levelOf(total)
  const picks={},boost=Array(6).fill(0)
  for(const n of increases(h.job))if(n<=level){
   const pair=profile[asi+n]?.value
   if(pair&&valid(asi+n,pair)){
    picks[n]=pair
    for(const i of pair)boost[i]++
   }
  }
  return {...h,level,boost,picksByLevel:picks,progress:{id,habitXP,combat,wins,total,base:xp[level-1],next:xp[level]}}
 }
 // Use the merged history of checks for all heroes, never a second copy of each habit.
 function promoted(profile,previous,next){
  if(next<=previous)return []
  const totals=new Map(),changes=[]
  for(const [f,item] of Object.entries(profile??{})){
   if(!winKey.test(f)||!item.value)continue
   const id='hero:'+f.split(':')[1]
   totals.set(id,(totals.get(id)||0)+item.value)
  }
  for(const [id,item] of Object.entries(profile??{}))if(id.startsWith('hero:')&&item.value){
   const earned=totals.get(id)||0,now=levelOf(earned+next)
   if(now>levelOf(earned+previous))changes.push([item.value.name,now])
  }
  return changes
 }
 function remove(id,profile){
  const changes={}
  for(const key of Object.keys(profile??{}))if(key.startsWith(prefix(id,'win'))||key.startsWith(prefix(id,'asi'))||key.startsWith(prefix(id,'book')))changes[key]=null
  return changes
 }
 function attacks(job,sub,l){
  if(job===0)return l>=20?4:l>=11?3:l>=5?2:1
  if(l>=5&&([1,4,7,8,13].includes(job)||job===12&&[2,3].includes(sub)))return 2
  if(l>=6&&(job===2&&sub===8||job===5&&[1,3].includes(sub)))return 2
  return 1
 }
 function opponent(level,archer){
  const rank=prof(level)-2
  return {hp:(archer?8:11)+(level-1)*(archer?5:6),ac:(archer?12:13)+rank,bonus:4+rank,
   damage:1+Math.floor((level-1)/3),dice:1+Math.floor((level-1)/7),reward:rewards[level-1]}
 }
 const classFeatures=[
  {1:'Второе дыхание и боевой стиль',2:'Всплеск действий',5:'Две атаки',9:'Несгибаемый',11:'Три атаки',13:'Несгибаемый ×2',17:'Всплеск действий ×2 и Несгибаемый ×3',20:'Четыре атаки'},
  {1:'Избранный враг и местность',2:'Боевой стиль и заклинания',3:'Первозданная осведомлённость',5:'Две атаки',6:'Новый враг и местность',8:'Тропами земли',10:'Маскировка и новая местность',14:'Исчезновение и новый враг',18:'Дикие чувства',20:'Убийца врагов'},
  {1:'Книга заклинаний и магическое восстановление',18:'Мастерство заклинаний',20:'Фирменные заклинания'},
  {1:'Божественная магия',2:'Божественный канал и изгнание нежити',5:'Уничтожение нежити до ПО ½',6:'Божественный канал ×2',8:'Уничтожение нежити до ПО 1',10:'Божественное вмешательство',11:'Уничтожение нежити до ПО 2',14:'Уничтожение нежити до ПО 3',17:'Уничтожение нежити до ПО 4',18:'Божественный канал ×3',20:'Безошибочное божественное вмешательство'},
  {1:'Ярость и защита без доспехов',2:'Безрассудная атака и чувство опасности',5:'Две атаки и быстрое передвижение',7:'Звериный инстинкт',9:'Сильный критический удар · +1 кость',11:'Непреклонная ярость',13:'Критический удар · +2 кости',15:'Неукротимая ярость',17:'Критический удар · +3 кости',18:'Неукротимая мощь',20:'Первобытный чемпион · +4 СИЛ и ТЕЛ, предел 24'},
  {1:'Вдохновение барда 1к6',2:'Мастер на все руки и песня отдыха',3:'Компетентность',5:'Источник вдохновения · 1к8',6:'Контрочарование',9:'Песня отдыха 1к8',10:'Магические тайны, компетентность и вдохновение 1к10',13:'Песня отдыха 1к10',14:'Магические тайны',15:'Вдохновение 1к12',17:'Песня отдыха 1к12',18:'Магические тайны',20:'Высшее вдохновение'},
  {1:'Друидический язык и магия',2:'Дикий облик до ПО ¼',4:'Дикий облик до ПО ½ и плавание',8:'Дикий облик до ПО 1 и полёт',18:'Вечное тело и заклинания в облике зверя',20:'Архидруид'},
  {1:'Боевые искусства и защита без доспехов',2:'Ци, шквал ударов, терпеливая защита, поступь ветра',3:'Отражение снарядов',4:'Медленное падение',5:'Две атаки и ошеломляющий удар',6:'Магические удары',7:'Увёртливость и спокойствие разума',9:'Бег по стенам и воде',10:'Чистота тела',13:'Язык солнца и луны',14:'Алмазная душа · все спасброски',15:'Вечное тело',18:'Пустое тело',20:'Совершенное «я»'},
  {1:'Наложение рук и божественное чувство',2:'Боевой стиль, магия и божественная кара',3:'Божественное здоровье',5:'Две атаки',6:'Аура защиты',10:'Аура отваги',11:'Улучшенная божественная кара',14:'Очищающее касание',18:'Расширение аур до 30 фт'},
  {1:'Компетентность и воровской жаргон',2:'Хитрое действие',5:'Невероятное уклонение',6:'Компетентность',7:'Увёртливость',11:'Надёжный талант',14:'Слепое чутьё',15:'Скользкий ум · спасброски Мудрости',18:'Неуловимость',20:'Удача вора'},
  {1:'Врождённое колдовство',2:'Источник магии',3:'Метамагия',10:'Дополнительная метамагия',17:'Дополнительная метамагия',20:'Магическое восстановление'},
  {1:'Магия договора',2:'Таинственные воззвания',3:'Дар договора',11:'Таинственный арканум VI',13:'Арканум VII',15:'Арканум VIII',17:'Арканум IX',20:'Мистический мастер'},
  {1:'Магические устройства и заклинания',2:'Инфузии предметов',3:'Нужный инструмент',6:'Компетентность с инструментами',7:'Проблеск гениальности',10:'Знаток магических предметов',11:'Хранитель заклинания',14:'Учёный по магическим предметам',18:'Мастер магических предметов',20:'Душа изобретения'},
  {1:'Проклятие крови и охотничье чутьё · к4',2:'Багровый обряд и стрельба',5:'Две атаки и кость крови к6',6:'Клеймо возмездия и второе проклятие',9:'Знание тёмных тайн',10:'Закалённое тело · +5 фт и усиление спасбросков',11:'Кость крови к8',13:'Клеймо оков и третье проклятие',14:'Закалённая душа',17:'Кость крови к10 и четвёртое проклятие',20:'Мастер крови'},
  {1:'Псионическая энергия · к6 и заклинания',2:'Ментальная защита',5:'Кости энергии к8',7:'Ментальная дисциплина',11:'Кости энергии к10',13:'Усиленная защита',17:'Кости энергии к12',20:'Источник мысли'}
 ]
 function events(h,n){
  const j=h.job,sub=h.sub??0
  const items=[classFeatures[j][n]]
  if(increases(j).includes(n))items.push('Повышение характеристик · +2')
  if(j===9&&n%2)items.push('Скрытая атака '+Math.ceil(n/2)+'к6')
  if(j===7&&[2,6,10,14,18].includes(n))items.push('Скорость +'+(10+Math.floor((n-2)/4)*5)+' фт')
  if(j===7&&[1,5,11,17].includes(n))items.push('Боевые искусства 1к'+(2+2*tier(n)))
  if(j===4&&[9,16].includes(n))items.push('Урон ярости +'+(n===9?3:4))
  if(j===11&&[5,7,9,12,15,18].includes(n))items.push('Новое воззвание')
  if(prof(n)>prof(n-1))items.push('Мастерство +'+prof(n))
  const m=magic(j,sub,n),prev=magic(j,sub,n-1)
  if(m.circle&&[2,3,5,6,10,11,12,14].includes(j)&&[5,11,17].includes(n))items.push('Усиленные заговоры')
  if(m.circle>prev.circle)items.push('Магия · круг '+m.circle)
  const path=Talents.at(j,sub,n)
  return {items:items.filter(Boolean),path}
 }
 return {xp,rewards,levelOf,prof,tier,increases,magic,prefix,valid,build,promoted,remove,attacks,opponent,events}
})()
