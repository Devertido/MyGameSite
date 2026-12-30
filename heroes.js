'use strict'
const Realm=(()=>{
 // Sheet order is STR, DEX, CON, INT, WIS, CHA. IDs in the habit tracker differ.
 const stats=['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма']
 const races=[
  {name:'Человек',id:'human',cost:0,plus:[0,0,0,0,0,0],info:'Общий язык и ещё один язык на выбор.'},
  {name:'Лесной эльф',id:'wood-elf',cost:30,plus:[0,2,0,0,1,0],info:'Тёмное зрение, Внимательность, транс, наследие фей, маскировка в природе, эльфийское оружие.'},
  {name:'Холмовой дварф',id:'hill-dwarf',cost:40,plus:[0,0,2,0,1,0],info:'Тёмное зрение, стойкость к яду, знание камня, кузнечные инструменты, дварфийское оружие. +1 ОЗ за уровень.'},
  {name:'Полуорк',id:'half-orc',cost:50,plus:[2,0,1,0,0,0],info:'Тёмное зрение, Запугивание, непреклонная стойкость и свирепые атаки.'}
 ]
 const classes=[
  {name:'Воин',hp:10,standard:[15,13,14,8,12,10],saves:[0,2],skills:[0,1,2,4,6,7,9,10],features:'Второе дыхание. Боевой стиль — оборона (+1 КД в доспехах).',gear:'Кольчуга, щит, длинный меч, два ручных топора, набор путешественника.'},
  {name:'Следопыт',hp:10,standard:[12,15,13,10,14,8],saves:[0,1],skills:[0,1,2,3,5,6,7,8],features:'Избранные враги — великаны. Излюбленная местность — лес. Дополнительный язык — великаний.',gear:'Кожаный доспех, два коротких меча, длинный лук, колчан с 20 стрелами, набор путешественника.'},
  {name:'Волшебник',hp:6,standard:[8,14,13,15,12,10],saves:[3,4],skills:[3,4,7,11,12,13],features:'Магическое восстановление. Две ячейки 1-го круга.',gear:'Боевой посох, магическая фокусировка, набор учёного, книга заклинаний.'},
  {name:'Жрец',hp:8,standard:[13,10,14,8,15,12],saves:[4,5],skills:[4,7,12,13,14],features:'Домен жизни. Ученик жизни, тяжёлые доспехи. Две ячейки 1-го круга. Благословение и Лечение ран подготовлены всегда.',gear:'Кольчуга, щит, булава, лёгкий арбалет, 20 болтов, набор священника, священный символ.'}
 ]
 const skills=['Атлетика','Уход за животными','Внимательность','Расследование','История','Природа','Выживание','Проницательность','Скрытность','Акробатика','Запугивание','Магия','Медицина','Религия','Убеждение','Обман','Ловкость рук','Выступление']
 const skillStats=[0,4,4,3,3,3,4,4,1,1,5,3,4,4,5,5,1,5]
 const backgrounds=[
  ['Солдат',[0,10],'Воинское звание · игра в кости, наземный транспорт · 10 зм'],
  ['Мудрец',[11,4],'Исследователь · два дополнительных языка · 10 зм'],
  ['Прислужник',[7,13],'Приют верных · два дополнительных языка · 15 зм'],
  ['Преступник',[15,8],'Преступные связи · игральные карты, воровские инструменты · 15 зм']
 ]
 const alignments=['Законно-добрый','Нейтрально-добрый','Хаотично-добрый','Законно-нейтральный','Нейтральный','Хаотично-нейтральный','Законно-злой','Нейтрально-злой','Хаотично-злой']
 const languages=['Эльфийский','Дварфский','Орочий','Гномий','Гоблинский','Полуросликов','Великаний','Драконий']
 const mod=n=>Math.floor((n-10)/2)
 const signed=n=>n<0?String(n):'+'+n
 function sheet(h,scores){
  // Human scores already include all weekly gains. Keep old base arrays for save compatibility.
  const values=h.race===0?[0,1,5,2,3,4].map(i=>scores[i].value):h.base.map((v,i)=>v+races[h.race].plus[i])
  const mods=values.map(mod)
  const hp=classes[h.job].hp+mods[2]+Number(h.race===2)
  const ac=[19,11+mods[1],10+mods[1],18][h.job]
  const speed=[30,35,25,30][h.race]-((h.job===0||h.job===3)&&values[0]<13&&h.race!==2?10:0)
  return {values,mods,hp,ac,speed}
 }
 function fixed(h){
  const racial=h.race===1?[2]:h.race===3?[10]:[]
  return [...new Set([...racial,...backgrounds[h.bg][1]])]
 }
 function skillCount(h){return (h.job===1?3:2)+2+Number(h.race===1||h.race===3)-fixed(h).length}
 function options(h){
  const pool=h.race===3&&h.bg===0?skills.map((_,i)=>i):classes[h.job].skills
  return pool.filter(i=>!fixed(h).includes(i))
 }
 function tongues(h){return [h.race-1,h.job===1?6:-1].filter(i=>i>=0)}
 function extraLanguages(h){return Number(!h.race)+([1,2].includes(h.bg)?2:0)}
 function unique(a,n,pool){return Array.isArray(a)&&a.length===n&&new Set(a).size===n&&a.every(i=>pool.includes(i))}
 function valid(h){
  if(h?.traits!==undefined&&(!Array.isArray(h.traits)||h.traits.length!==5||!h.traits.every(v=>typeof v==='string'&&v.length<=120)))return false
  if(!h||typeof h.name!=='string'||!h.name.trim()||h.name.length>32)return false
  if(![h.job,h.race,h.bg,h.alignment].every(Number.isInteger)||!classes[h.job]||!races[h.race]||!backgrounds[h.bg]||!alignments[h.alignment])return false
  return Array.isArray(h.base)&&h.base.length===6&&h.base.every(x=>Number.isInteger(x)&&x>=3&&x<=18)&&
   unique(h.picks,skillCount(h),options(h))&&classes[h.job].skills.filter(i=>h.picks.includes(i)).length>=(h.job===1?3:2)&&
   unique(h.lang,extraLanguages(h),languages.map((_,i)=>i).filter(i=>!tongues(h).includes(i)))
 }
 function preset(job=0,race=0){
  const h={name:'',race,job,bg:[0,3,1,2][job],alignment:1,base:[...classes[job].standard]}
  fill(h)
  return h
 }
 function fill(h){
  const pool=options(h)
  h.picks=[...new Set([...classes[h.job].skills.filter(i=>pool.includes(i)),...pool])].slice(0,skillCount(h))
  h.lang=languages.map((_,i)=>i).filter(i=>!tongues(h).includes(i)).slice(0,extraLanguages(h))
 }
 function roll(){
  return Array.from({length:6},()=>Array.from({length:4},()=>Math.floor(Math.random()*6)+1).sort((a,b)=>b-a))
 }
 return {stats,races,classes,skills,skillStats,backgrounds,alignments,languages,mod,signed,sheet,fixed,skillCount,options,tongues,extraLanguages,valid,preset,fill,roll}
})()
