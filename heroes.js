'use strict'
const Realm=(()=>{
 // Sheet order is STR, DEX, CON, INT, WIS, CHA. IDs in the habit tracker differ.
 const stats=['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма']
 const races=[
  {name:'Человек',id:'human',bonus:[1,1,1,1,1,1],cost:0,info:'Общий язык и ещё один язык на выбор.'},
  {name:'Лесной эльф',id:'wood-elf',bonus:[0,2,0,0,1,0],cost:30,info:'Тёмное зрение, Внимательность, транс, наследие фей, маскировка в природе, эльфийское оружие.'},
  {name:'Холмовой дварф',id:'hill-dwarf',bonus:[0,0,2,0,1,0],cost:40,info:'Тёмное зрение, стойкость к яду, знание камня, кузнечные инструменты, дварфийское оружие. +1 ОЗ за уровень.'},
  {name:'Полуорк',id:'half-orc',bonus:[2,0,1,0,0,0],cost:50,info:'Тёмное зрение, Запугивание, непреклонная стойкость и свирепые атаки.'},
  {name:'Горный дварф',id:'mountain-dwarf',bonus:[2,0,2,0,0,0],cost:40,info:'Тёмное зрение, стойкость к яду, лёгкие и средние доспехи.'},
  {name:'Высший эльф',id:'high-elf',bonus:[0,2,0,1,0,0],cost:30,info:'Тёмное зрение, Внимательность, транс, дополнительный язык и заговор.'},
  {name:'Дроу',id:'drow',bonus:[0,2,0,0,0,1],cost:45,info:'Тёмное зрение 120 футов, Внимательность, чувствительность к солнцу.'},
  {name:'Легконогий полурослик',id:'lightfoot',bonus:[0,2,0,0,0,1],cost:25,info:'Малый размер. Удача позволяет перебросить единицу. Легко прячется.'},
  {name:'Коренастый полурослик',id:'stout',bonus:[0,2,1,0,0,0],cost:25,info:'Малый размер, удача и стойкость к яду.'},
  {name:'Лесной гном',id:'forest-gnome',bonus:[0,1,0,2,0,0],cost:30,info:'Малый размер, тёмное зрение, природные иллюзии.'},
  {name:'Скальный гном',id:'rock-gnome',bonus:[0,0,1,2,0,0],cost:30,info:'Малый размер, тёмное зрение, создание механических игрушек.'},
  {name:'Драконорождённый',id:'dragonborn',bonus:[2,0,0,0,0,1],cost:50,info:'Драконье наследие, дыхание и сопротивление стихии.'},
  {name:'Полуэльф',id:'half-elf',bonus:[0,0,0,0,0,2],cost:35,info:'Тёмное зрение, ещё два навыка и один язык на выбор.'},
  {name:'Тифлинг',id:'tiefling',bonus:[0,0,0,1,0,2],cost:45,info:'Тёмное зрение, сопротивление огню, адское наследие.'}
 ]
 const classes=[
  {name:'Воин',hp:10,standard:[15,13,14,8,12,10],saves:[0,2],skills:[0,1,2,4,6,7,9,10],features:'Второе дыхание. Боевой стиль — оборона (+1 КД в доспехах).',gear:'Кольчуга, щит, длинный меч, два ручных топора, набор путешественника.'},
  {name:'Следопыт',hp:10,standard:[12,15,13,10,14,8],saves:[0,1],skills:[0,1,2,3,5,6,7,8],features:'Избранный враг — нежить. Излюбленная местность — лес. Дополнительный язык — великаний.',gear:'Кожаный доспех, два коротких меча, длинный лук, колчан с 20 стрелами, набор путешественника.'},
  {name:'Волшебник',hp:6,standard:[8,14,13,15,12,10],saves:[3,4],skills:[3,4,7,11,12,13],features:'Магическое восстановление и книга заклинаний.',gear:'Боевой посох, магическая фокусировка, набор учёного, книга заклинаний.'},
  {name:'Жрец',hp:8,standard:[13,10,14,8,15,12],saves:[4,5],skills:[4,7,12,13,14],features:'Божественная магия от Мудрости.',gear:'Доспех домена, щит, булава, лёгкий арбалет, 20 болтов, набор священника, священный символ.'},
  {name:'Варвар',hp:12,standard:[15,13,14,8,12,10],saves:[0,2],skills:[0,1,2,5,6,10],features:'Ярость и защита без доспехов.',gear:'Секира, ручные топоры и дротики.'},
  {name:'Бард',hp:8,standard:[8,14,13,12,10,15],saves:[1,5],skills:Array.from({length:18},(_,i)=>i),features:'Вдохновение барда и заклинания от Харизмы.',gear:'Кожаный доспех, рапира, кинжал и лютня.'},
  {name:'Друид',hp:8,standard:[10,14,13,12,15,8],saves:[3,4],skills:[1,2,5,6,7,11,12,13],features:'Друидический язык и заклинания от Мудрости.',gear:'Кожаный доспех, деревянный щит, скимитар, фокусировка.'},
  {name:'Монах',hp:8,standard:[12,15,13,8,14,10],saves:[0,1],skills:[0,4,7,8,9,13],features:'Боевые искусства и защита без доспехов.',gear:'Боевой посох и дротики.'},
  {name:'Паладин',hp:10,standard:[15,10,13,8,12,14],saves:[4,5],skills:[0,7,10,12,13,14],features:'Божественное чувство и наложение рук.',gear:'Кольчуга, щит, длинный меч, метательные копья, священный символ.'},
  {name:'Плут',hp:8,standard:[8,15,13,14,10,12],saves:[1,3],skills:[0,2,3,7,8,9,10,14,15,16,17],features:'Компетентность, скрытая атака и воровской жаргон.',gear:'Кожаный доспех, рапира, короткий лук и воровские инструменты.'},
  {name:'Чародей',hp:6,standard:[8,14,13,10,12,15],saves:[2,5],skills:[7,10,11,13,14,15],features:'Врождённая магия от Харизмы.',gear:'Два кинжала, магическая фокусировка и набор путешественника.'},
  {name:'Колдун',hp:8,standard:[8,14,13,12,10,15],saves:[4,5],skills:[3,4,5,10,11,13,15],features:'Магия договора от Харизмы.',gear:'Кожаный доспех, кинжалы, лёгкий арбалет и фокусировка.'},
  {name:'Изобретатель',hp:8,standard:[8,14,13,15,12,10],saves:[2,3],skills:[2,3,4,5,11,12,16],features:'Магические устройства и заклинания от Интеллекта.',gear:'Чешуйчатый доспех, кинжал, лёгкий арбалет и инструменты.'},
  {name:'Кровавый охотник',hp:10,standard:[10,15,14,13,12,8],saves:[1,3],skills:[0,3,4,6,7,9,11,13],features:'Проклятия и обряды от Интеллекта. Обряд требует ОЗ, но усиливает оружие.',gear:'Чешуйчатый доспех, рапира, длинный лук, стрелы и набор алхимика.'},
  {name:'Псион',hp:6,standard:[8,14,13,15,12,10],saves:[3,4],skills:[2,3,7,10,11,12,14],features:'Заклинания от Интеллекта. Кости псионической энергии усиливают удары и защищают от урона.',gear:'Посох, кристалл и набор учёного.'}
 ]
 // Existing indices stay stable in local saves and in the encrypted profile.
 const paths=[
  [3,'Воинский архетип','Чемпион|Мастер боевых искусств|Мистический рыцарь|Рыцарь Пурпурного Дракона|Мистический лучник|Кавалерист|Самурай|Рыцарь Эха|Пси-воин|Рунный рыцарь'],
  [3,'Архетип следопыта','Охотник|Повелитель зверей|Сумрачный охотник|Странник горизонта|Убийца монстров|Странник фей|Хранитель роя|Наездник на драконах'],
  [2,'Магическая традиция','Ограждение|Вызов|Прорицание|Очарование|Воплощение|Иллюзия|Некромантия|Преобразование|Песнь клинка|Военная магия|Хронургия|Гравитургия|Орден писцов'],
  [1,'Домен','Жизнь|Знание|Свет|Природа|Буря|Обман|Война|Смерть|Магия|Кузня|Успокоение|Порядок|Мир|Сумерки'],
  [3,'Путь дикости','Берсерк|Тотемный воин|Бушующий в бою|Хранитель предков|Вестник бури|Фанатик|Зверь|Дикая магия|Исполин'],
  [3,'Коллегия','Знания|Доблесть|Очарование|Мечи|Шёпот|Красноречие|Творение|Духи'],
  [2,'Круг','Земля|Луна|Сны|Пастырь|Споры|Звёзды|Дикий огонь'],
  [3,'Путь монаха','Открытая ладонь|Тень|Четыре стихии|Долгая смерть|Солнечная душа|Пьяный мастер|Кэнсэй|Милосердие|Астральное я|Восходящий дракон'],
  [3,'Священная клятва','Преданность|Древние|Месть|Клятвопреступник|Корона|Покорение|Искупление|Слава|Наблюдатели'],
  [3,'Плутовской архетип','Вор|Убийца|Мистический ловкач|Вдохновитель|Головорез|Сыщик|Разведчик|Фантом|Клинок души'],
  [1,'Происхождение','Драконья кровь|Дикая магия|Штормовое чародейство|Божественная душа|Теневая магия|Аберрантный разум|Заводная душа|Лунное чародейство'],
  [1,'Покровитель','Архифея|Исчадие|Великий Древний|Бессмертный|Небожитель|Ведьмовской клинок|Бездонный|Гений|Нежить'],
  [3,'Специализация','Алхимик|Артиллерист|Боевой кузнец|Бронник'],
  [3,'Орден',''],
  [3,'Псионическая дисциплина','']
 ]
 paths.forEach(([level,title,options],i)=>{
  const list=options?options.split('|'):[]
  Talents.extra[i].forEach((entry,index)=>{list[index]=entry.name})
  Object.assign(classes[i],{level,title,paths:list})
 })
 const aliases=['Fighter','Ranger','Wizard','Cleric','Barbarian','Bard','Druid','Monk','Paladin','Rogue Разбойник','Sorcerer','Warlock Чернокнижник','Artificer Артифисер','Blood Hunter Охотник на кровь','Psion Псионик']
 const normalize=str=>str.toLowerCase().replaceAll('ё','е')
 const catalog=classes.flatMap((job,i)=>job.paths.map((name,sub)=>{
  const entry=Talents.extra[i][sub]
  const alias=i===0&&sub===3?'Знаменосец Banneret':entry?.alias||''
  return {job:i,sub,name,source:entry?.source||'D&D 5e',added:!!entry,
   level:Talents.levels(i,sub)[0],terms:normalize([job.name,aliases[i],name,alias,job.title,entry?.source].join(' '))}
 }))
 function search(query='',added=false){
  const words=normalize(query).trim().split(/\s+/)
  return catalog.filter(a=>(!added||a.added)&&words.every(word=>a.terms.includes(word)))
 }
 const domains=['Благословение, Лечение ран','Приказ, Опознание','Огненные ладони, Огонь фей','Дружба с животными, Разговор с животными','Туманное облако, Волна грома','Очарование личности, Маскировка','Божественное благоволение, Щит веры','Псевдожизнь, Луч болезни','Обнаружение магии, Волшебная стрела','Опознание, Палящая кара','Порча, Псевдожизнь','Приказ, Героизм','Героизм, Убежище','Огонь фей, Сон']
 // Players can plan their subclass before they reach its first unlock.
 const specialties={
  0:['Чаще наносит критические удары','Использует боевые манёвры и кости превосходства','Сочетает удары оружием с магией волшебника','Поддерживает соратников, когда восстанавливает силы','Наделяет стрелы магическими эффектами','Защищает союзников и сражается верхом','Получает преимущество в атаке за счёт боевого духа','Сражается вместе со своим магическим отражением','Перемещает предметы и защищается силой мысли','Наносит руны на снаряжение и увеличивается в бою'],
  1:['Выбирает приёмы против одиночных врагов или целых групп','Выходит в бой вместе со зверем','Наносит быстрый удар из темноты','Чувствует порталы и усиливает атаки энергией других миров','Определяет уязвимости чудовищ и выслеживает цель','Очаровывает собеседников и наносит психический урон','Управляет роем мелких существ','Призывает дракончика, который растёт вместе с героем'],
  2:['Создаёт магический барьер от урона','Призывает предметы и существ','Предвидит исход бросков','Зачаровывает разум','Направляет разрушительные заклинания в обход союзников','Создаёт правдоподобные образы и звуки','Черпает силы в магии смерти','Меняет свойства материи','Сочетает магию, фехтование и подвижную защиту','Быстро реагирует на угрозы и отражает удары','Влияет на течение времени','Меняет вес предметов и существ','Пробуждает разум в книге заклинаний'],
  4:['В неистовстве обрушивает на врага дополнительные удары','Черпает силу в духах животных','Атакует шипами доспеха','Духи предков защищают союзников','Окружает себя стихийной бурей','Усиливает оружие силой божества','Отращивает когти, клыки или хвост','Ярость вызывает непредсказуемые магические эффекты','В ярости увеличивается и атакует с большего расстояния'],
  5:['Сбивает врагов с толку меткими словами','Поддерживает союзников в бою оружием','Вдохновляет чарами фей','Выполняет росчерки клинком','Превращает страх в психический урон','Убеждает и ослабляет решимость','Воплощает образы с помощью музыки','Призывает силу историй о духах'],
  6:['Получает магию родной местности','Превращается в могучих зверей','Лечит союзников энергией Страны Фей','Призывает духов зверей для поддержки отряда','Окружает себя опасными спорами','Принимает облик созвездия','Призывает огненного духа для атаки и спасения'],
  7:['Сбивает противников с ног ударами ладони','Использует темноту и безмолвие','Управляет стихиями с помощью ци','Получает временные ОЗ при победе над врагом','Выпускает лучи света','Уклоняется от ударов обманчивыми движениями','Оттачивает мастерство избранного оружия','Исцеляет или ранит касанием','Проявляет призрачные руки для дальних ударов','Атакует дыханием дракона'],
  8:['Освящает оружие и изгоняет нежить','Призывает силы природы','Преследует одного опасного противника','Подчиняет нежить и наводит ужас','Принимает вызов и защищает соратников','Устрашает врагов','Решает конфликты мирно и карает агрессоров','Совершает атлетические подвиги','Защищает мир от пришельцев с других планов'],
  9:['Быстро применяет предметы и взбирается на стены','Особенно опасен при внезапной атаке','Применяет иллюзии и невидимую магическую руку','Маскируется и руководит союзниками','Ведёт подвижную дуэль один на один','Распознаёт ложь и изучает движения противника','Ускользает при сближении с врагом','Использует силу душ умерших','Создаёт клинки из психической энергии'],
  12:['Готовит экспериментальные эликсиры','Создаёт магическую пушку','Сражается вместе со стальным защитником','Улучшает свой магический доспех']
 }
 function pathInfo(h){
  const job=classes[h.job],i=h.sub??0
  const extra=Talents.extra[h.job][i]
  if(extra)return extra.info+' '+((h.level??1)>=extra.levels[0]?'Подкласс открыт.':'Доступно с '+extra.levels[0]+'-го уровня.')
  if(job.level>1)return specialties[h.job][i]+'. '+((h.level??1)>=job.level?'Подкласс открыт.':'Доступно с '+job.level+'-го уровня.')
  if(h.job===3)return 'Всегда подготовлены — '+domains[i]+'.'+(i===6?' В бою доступна дополнительная атака.':i===0?' Лечение ран восстанавливает ещё 3 ОЗ.':'')
  if(h.job===10)return ['Драконья стойкость даёт +1 ОЗ и базовый КД 13 без доспехов.','Всплески дикой магии и потоки хаоса.','Стихийный язык и порыв ветра.','Доступ к магии жреца и благосклонность богов.','Глаза тьмы и сила могилы.','Телепатическая речь и псионические заклинания.','Магия порядка и восстановление равновесия.','Смена лунных фаз и лунное пламя.'][i]
  return ['Фейское присутствие внушает страх или очаровывает.','Благословение Тёмного даёт временные ОЗ после победы.','Пробуждённый разум позволяет общаться мысленно.','Среди мёртвых — защита от нежити и болезней.','Исцеляющий свет и дополнительные заговоры.','Воин проклятий использует Харизму для ударов клинком.','Щупальце глубин и дар моря.','Сосуд гения и гнев стихии.','Устрашающая форма и временные ОЗ.'][i]
 }
 const pathName=h=>classes[h.job].paths[h.sub??0]
 const small=h=>[7,8,9,10].includes(h.race)
 function vision(h){
  if(h.job===3&&h.sub===13)return 60
  if(h.job===10&&h.sub===4)return 24
  const base=h.race===6?24:[0,7,8,11].includes(h.race)?0:12
  return h.job===1&&h.sub===2&&h.level>=3?(base?base+6:12):base
 }
 const skillSlots=h=>[2,3,2,2,2,3,2,2,2,4,2,2,2,3,2][h.job]
 const bonus=(h,i)=>races[h.race].bonus[i]+Number(h.race===12&&(h.plus??[1,2]).includes(i))
 const skills=['Атлетика','Уход за животными','Внимательность','Расследование','История','Природа','Выживание','Проницательность','Скрытность','Акробатика','Запугивание','Магия','Медицина','Религия','Убеждение','Обман','Ловкость рук','Выступление']
 const skillStats=[0,4,4,3,3,3,4,4,1,1,5,3,4,4,5,5,1,5]
 const backgrounds=[
  ['Солдат',[0,10],'Воинское звание · игра в кости, наземный транспорт · 10 зм'],
  ['Мудрец',[11,4],'Исследователь · два дополнительных языка · 10 зм'],
  ['Прислужник',[7,13],'Приют верных · два дополнительных языка · 15 зм'],
  ['Преступник',[15,8],'Преступные связи · игральные карты, воровские инструменты · 15 зм'],
  ['Агент Димиров',[15,8],'Один дополнительный язык и список чар гильдии, включая «Кодировку мыслей»']
 ]
 const alignments=['Законно-добрый','Нейтрально-добрый','Хаотично-добрый','Законно-нейтральный','Нейтральный','Хаотично-нейтральный','Законно-злой','Нейтрально-злой','Хаотично-злой']
 const languages=['Эльфийский','Дварфский','Орочий','Гномий','Гоблинский','Полуросликов','Великаний','Драконий','Инфернальный']
 const mod=n=>Math.floor((n-10)/2)
 const signed=n=>n<0?String(n):'+'+n
 const methods={standard:'Стандартный набор',roll:'Броски 4к6',points:'Распределение 27 очков'}
 const pointCosts=[0,1,2,3,4,5,7,9]
 const cost=n=>pointCosts[n-8]??Infinity
 const budget=base=>base.reduce((left,n)=>left-cost(n),27)
 const standalone=h=>Object.hasOwn(methods,h.method)
 function validBase(h){
  if(!Array.isArray(h.base)||h.base.length!==6||!h.base.every(n=>Number.isInteger(n)&&n>=3&&n<=18))return false
  // Older heroes have a stored base but always use the tracker.
  if(h.method===undefined||h.method==='ritm')return true
  if(h.method==='points')return budget(h.base)>=0
  if(h.method==='standard')return [...h.base].sort((a,b)=>a-b).join(',')==='8,10,12,13,14,15'
  return h.method==='roll'
 }
 function sheet(h,scores){
  const level=h.level||1,job=h.job,sub=h.sub??0
  const base=standalone(h)?h.base.map((v,i)=>v+bonus(h,i)):[0,1,5,2,3,4].map(i=>scores[i].value)
  const boosted=base.map((v,i)=>Math.min(20,v+(h.boost?.[i]??0)))
  const values=boosted.map((v,i)=>v+Number(job===4&&level===20&&(i===0||i===2))*4)
  const mods=values.map(mod)
  const draconic=h.job===10&&!(h.sub??0)
  const hitDie=classes[job].hp,perLevel=mods[2]+Number(h.race===2)+Number(draconic)
  const hp=hitDie+perLevel+(level-1)*Math.max(1,hitDie/2+1+perLevel)
  const heavy=h.job===0||h.job===8||h.job===3&&[0,3,4,6,9,11,13].includes(h.sub??0)
  const [,dex,con,,wis]=mods
  let ac=[19,11+dex,10+dex,heavy?18:16+Math.min(2,dex),10+dex+con,11+dex,13+dex,
   10+dex+wis,18,11+dex,(draconic?13:10)+dex,11+dex,14+Math.min(2,dex),14+Math.min(2,dex),10+dex][h.job]
  if(job===5&&sub===8&&level>=3)ac=Math.max(ac,10+dex+mods[5])
  const slow=small(h)||[2,4].includes(h.race)
  let speed=(slow?25:h.race===1?35:30)-(heavy&&values[0]<13&&![2,4].includes(h.race)?10:0)
  if(job===8&&sub===7&&level>=7)speed+=10
  if(job===7&&level>=2)speed+=10+Math.floor((level-2)/4)*5
  if(job===4&&level>=5||job===9&&sub===6&&level>=9)speed+=10
  if(job===13&&level>=10)speed+=5
  if(job===3&&sub===9)ac+=1+Number(level>=6)
  const proficiency=Levels.prof(level),attacks=Levels.attacks(job,sub,level)
  const magic=Levels.magic(job,sub,level)
  const saves=stats.map((_,i)=>mods[i]+proficiency*Number(classes[job].saves.includes(i)||job===7&&level>=14||i===4&&(job===9&&level>=15||job===1&&sub===2&&level>=7||job===0&&sub===6&&level>=7))+(job===8&&level>=6?Math.max(1,mods[5]):0))
  if(job===13&&level>=10)for(const i of [0,1,2])saves[i]+=Math.max(1,mods[3])
  const skillsKnown=[...fixed(h),...h.picks]
  const expert=new Set()
  if(job===9||job===5&&level>=3){
   for(const i of skillsKnown.slice(0,level>=(job===9?6:10)?4:2))expert.add(i)
  }
  if(job===0&&sub===3&&level>=7){
   if(!skillsKnown.includes(14))skillsKnown.push(14)
   expert.add(14)
  }
  if(job===9&&sub===6&&level>=3)for(const i of [5,6]){
   if(!skillsKnown.includes(i))skillsKnown.push(i)
   expert.add(i)
  }
  const checks=skillsKnown.map(i=>({i,bonus:mods[skillStats[i]]+proficiency*(expert.has(i)?2:1)+(i===14&&job===0&&sub===6&&level>=7?wis:0)}))
  return {values,base,boosted,mods,hp,ac,speed,level,proficiency,attacks,magic,saves,checks}
 }
 function racialSkills(h){return [1,5,6].includes(h.race)?[2]:h.race===3?[10]:[]}
 function fixed(h){return [...new Set([...racialSkills(h),...backgrounds[h.bg][1]])]}
 function skillCount(h){return skillSlots(h)+2+racialSkills(h).length+Number(h.race===12)*2-fixed(h).length}
 function options(h){
  const pool=skillCount(h)>skillSlots(h)?skills.map((_,i)=>i):classes[h.job].skills
  return pool.filter(i=>!fixed(h).includes(i))
 }
 function tongues(h){
  const native=[-1,0,1,2,1,0,0,5,5,3,3,7,0,8][h.race]
  return [native,h.job===1?6:-1].filter(i=>i>=0)
 }
 function extraLanguages(h){return Number([0,5,12].includes(h.race))+([1,2].includes(h.bg)?2:Number(h.bg===4))}
 function unique(a,n,pool){return Array.isArray(a)&&a.length===n&&new Set(a).size===n&&a.every(i=>pool.includes(i))}
 function valid(h){
  if(h?.traits!==undefined&&(!Array.isArray(h.traits)||h.traits.length!==5||!h.traits.every(v=>typeof v==='string'&&v.length<=120)))return false
  if(!h||typeof h.name!=='string'||!h.name.trim()||h.name.length>32)return false
  if(![h.job,h.race,h.bg,h.alignment].every(Number.isInteger)||!classes[h.job]||!races[h.race]||!backgrounds[h.bg]||!alignments[h.alignment])return false
  if(h.sub!==undefined&&(!Number.isInteger(h.sub)||!classes[h.job].paths[h.sub]))return false
  if(h.plus!==undefined&&!unique(h.plus,2,[0,1,2,3,4]))return false
  return validBase(h)&&
   unique(h.picks,skillCount(h),options(h))&&classes[h.job].skills.filter(i=>h.picks.includes(i)).length>=skillSlots(h)&&
   unique(h.lang,extraLanguages(h),languages.map((_,i)=>i).filter(i=>!tongues(h).includes(i)))
 }
 function preset(job=0,race=0){
  const h={name:'',method:'ritm',race,job,sub:0,bg:[0,3,1,2,0,3,2,2,0,3,1,1,1,0,1][job],alignment:1,base:[...classes[job].standard]}
  fill(h)
  return h
 }
 function fill(h){
  const pool=options(h)
  h.picks=[...new Set([...classes[h.job].skills.filter(i=>pool.includes(i)),...pool])].slice(0,skillCount(h))
  h.lang=languages.map((_,i)=>i).filter(i=>!tongues(h).includes(i)).slice(0,extraLanguages(h))
 }
 function roll(random=Math.random){
  return Array.from({length:6},()=>Array.from({length:4},()=>Math.floor(random()*6)+1).sort((a,b)=>b-a))
 }
 return {bonus,pathName,pathInfo,catalog,search,vision,small,methods,budget,cost,standalone,roll,stats,races,classes,skills,skillStats,backgrounds,alignments,languages,mod,signed,sheet,fixed,skillCount,options,tongues,extraLanguages,valid,preset,fill}
})()
