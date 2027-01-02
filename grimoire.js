'use strict'
// Single-class spellcasting for the 2014 ruleset. Keys are independent of
// translations, display order and the changing spell level of a slot.
const Grimoire=(()=>{
 const schools=['','Воплощение','Вызов','Иллюзия','Некромантия','Ограждение','Очарование','Преобразование','Прорицание']
 const times={action:'Действие',bonus_action:'Бонусное',reaction:'Реакция',minute:'Минуты',hour:'Часы'}
 const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/['’]/g,'').replace(/[-/]/g,' ').trim()
 const byID=new Map(),byKey=new Map()
 const all=SpellData.rows.map(([link,title,en,rank,school,jobs,paths,sources,focus,ritual,time,components])=>{
  const id=parseInt(link,10),key=en.toLowerCase().replace(/[^a-z0-9]+/g,'-')
  const spell={id,key,title,en,rank,school,jobs,paths,sources,focus,ritual,time,components,link,
   search:normalize([title,en,schools[school],...sources.map(n=>SpellData.sources[n])].join(' '))}
  byID.set(id,spell);byKey.set(key,spell)
  return spell
 }).sort((a,b)=>a.rank-b.rank||a.title.localeCompare(b.title,'ru'))
 const bookKey=(id,level)=>Levels.prefix(id,'book')+level
 const parts=['tricks','known','ready','arcana']
 const empty=()=>({tricks:[],known:[],ready:[],arcana:[]})
 function valid(key,v){
  if(!/^book:[a-f0-9-]{36}:([1-9]|1[0-9]|20)$/.test(key))return false
  if(v===null)return true
  if(!v||Array.isArray(v)||typeof v!=='object'||Object.keys(v).length!==4)return false
  return parts.every((part,i)=>{
   const list=v[part]
   return Array.isArray(list)&&list.length<=[10,48,32,4][i]&&new Set(list).size===list.length&&list.every(id=>{
    const a=byID.get(id)
    return a&&(part==='tricks'?a.rank===0:part==='arcana'?a.rank>=6:a.rank>0)
   })
  })
 }
 function snapshot(id,level,profile){
  for(let n=level;n>0;n--){
   const key=bookKey(id,n),v=profile?.[key]?.value
   if(v&&valid(key,v))return {level:n,book:v}
  }
  // A hero may have been created above level one. If the habit XP goes
  // below that first snapshot, fit its choices to the lower level instead
  // of falling back to the unrestricted pre-book combat menu.
  for(let n=level+1;n<=20;n++){
   const key=bookKey(id,n),v=profile?.[key]?.value
   if(v&&valid(key,v))return {level:n,book:v}
  }
  return null
 }
 const classMap={
  1:[0,0,204,203,205,206,207,208],2:[0,0,0,0,0,0,0,0,0,0,135,136,137],
  3:[148,149,152,151,146,150,147,153,154,155,156,158,157,159],
  5:[0,0,0,0,0,0,0,107],6:[139,0,0,0,145,144,143],
  8:[183,184,185,186,187,189,188,190,191],9:[0,0,194],
  10:[0,0,0,211,212,214,215,286],11:[164,165,166,167,169,168,170,171,172],
  12:[160,161,162,163]
 }
 const counts={
  1:[0,0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11],
  5:[0,4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22],
  10:[0,2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15],
  11:[0,2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],
  13:[0,0,0,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10],
  third:[0,0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13]
 }
 const dimir=new Set('encode-thoughts mage-hand disguise-self sleep detect-thoughts pass-without-trace gaseous-form meld-into-stone nondetection arcane-eye freedom-of-movement modify-memory'.split(' '))
 const firstLevel=j=>[0,7,9,13].includes(j)?3:[1,8].includes(j)?2:1
 function rules(h,mods){
  const {job:j,sub:k=0,level:l=1}=h
  const {circle,pact}=Levels.magic(j,k,l)
  const wizard=j===2,third=[0,7,9].includes(j),prepared=[2,3,6,8,12].includes(j)
  const casting=[3,4,3,4,0,5,4,3,5,3,5,5,3,3,3][j]
  const known=wizard?6+(l-1)*2:third?counts.third[l]:j===14?counts[10][l]:counts[j]?.[l]||0
  const tricks=third?2+(j===9?1:0)+Number(l>=10):j===13?2+Number(l>=10):j===12?2+Number(l>=10)+Number(l>=14):
   ({2:3,3:3,5:2,6:2,10:4,11:2,14:2}[j]||0)+([2,3,5,6,10,11,14].includes(j)?Number(l>=4)+Number(l>=10):0)
  const ready=prepared?Math.max(1,([8,12].includes(j)?Math.floor(l/2):l)+mods[casting]):0
  const secrets=j===5?2*(Number(k===0&&l>=6)+Number(l>=10)+Number(l>=14)+Number(l>=18)):0
  const caps={tricks:circle?tricks:0,known:circle?known+(j===5&&k===0&&l>=6?2:0):0,
   ready:circle?Math.min(ready,wizard?known:32):0,arcana:j===11?Math.min(4,Math.max(0,Math.floor((l-9)/2))):0}
  const grant=classMap[j]?.[k]
  const schoolLimit=j===0?[1,5]:j===9?[3,6]:null
  const outside=1+Number(l>=8)+Number(l>=14)+Number(l>=20)
  const base=third?2:j===13?11:j
  const grants=a=>grant&&a.paths.includes(grant)
  const main=a=>a.jobs.includes(base)||h.bg===4&&dimir.has(a.key)||j===10&&k===3&&a.jobs.includes(3)||
   j===14&&([3,6,8].includes(a.school)&&a.jobs.some(b=>[2,5,10,11].includes(b))||['mind-sliver','dissonant-whispers','mind-spike','raulothim-s-psychic-lance','telekinesis'].includes(a.key))||
   j===2&&l>=2&&[10,11].includes(k)&&grants(a)||j===11&&grants(a)
  const basic=a=>main(a)||j===5&&secrets>0&&a.jobs.length>0
  // Grants do not cost a preparation or known slot. Expanded pact lists
  // instead add options to learn. Use the forest for the Circle of the Land.
  const forest=['barkskin','spider-climb','call-lightning','plant-growth','divination','freedom-of-movement','commune-with-nature','tree-stride']
  const auto=all.filter(a=>{
   if(!circle||a.rank>circle)return false
   if(j===10&&k===3)return a.key==='cure-wounds'
   if(j===11&&k===4&&['sacred-flame','light'].includes(a.key))return true
   if(j===6&&k===0)return l>=3&&forest.includes(a.key)
   if(j===9&&k===2)return a.key==='mage-hand'
   if(!grants(a))return false
   if(j===3)return true
   if([1,8,12].includes(j))return l>=3
   if(j===6)return l>=2&&(k!==4||a.rank!==1)
   if(j===10)return [4,5,6,7].includes(k)&&(k!==4||l>=3)
   if(j===5)return l>=3
   return false
  })
  const fixed=auto.map(a=>a.id)
  if(j===9&&circle&&k===2)caps.tricks--
  const allows=(a,part)=>{
   if(!a||!circle||fixed.includes(a.id)||!caps[part])return false
   if(part==='arcana')return a.jobs.includes(11)&&a.rank>=6&&a.rank<=5+caps.arcana
   if(!basic(a)||a.rank>circle)return false
   return part==='tricks'?a.rank===0:a.rank>0
  }
  function reason(book,part,a){
   if(!allows(a,part))return 'Недоступно для этого героя'
   if(book[part].includes(a.id))return ''
   if(part==='ready'&&wizard&&!book.known.includes(a.id))return 'Сначала добавьте заклинание в книгу'
   if(part==='arcana'&&book.arcana.some(id=>byID.get(id).rank===a.rank))return 'Уже выбран арканум этого круга'
   if(part==='known'&&schoolLimit&&!schoolLimit.includes(a.school)&&book.known.filter(id=>!schoolLimit.includes(byID.get(id).school)).length>=outside)return 'Лимит заклинаний других школ исчерпан'
   if(j===5&&!main(a)&&[...book.tricks,...book.known].filter(id=>!main(byID.get(id))).length>=secrets)return 'Нет свободных Магических тайн'
   if(book[part].length>=caps[part])return 'Сначала снимите один выбор'
   return ''
  }
  return {j,k,l,circle,pact,prepared,wizard,caps,auto,fixed,main,allows,reason,schoolLimit,outside,secrets,casting}
 }
 function add(r,b,part,a,equip=true){
  if(!a||b[part].includes(a.id)||r.reason(b,part,a))return false
  b[part].push(a.id)
  if(equip&&part==='known'&&r.wizard&&!r.reason(b,'ready',a))b.ready.push(a.id)
  return true
 }
 function omit(b,part,id){
  b[part]=b[part].filter(n=>n!==id)
  if(part==='known')b.ready=b.ready.filter(n=>n!==id)
 }
 function fit(r,book){
  const b=empty()
  if(book)for(const part of parts)for(const id of book[part]||[])add(r,b,part,byID.get(id),false)
  return b
 }
 const preferences=[
  'fire-bolt ray-of-frost shocking-grasp mage-hand',
  'hunter-s-mark cure-wounds zephyr-strike entangle',
  'fire-bolt ray-of-frost shocking-grasp magic-missile shield mage-armor burning-hands sleep detect-magic',
  'sacred-flame toll-the-dead guidance healing-word guiding-bolt cure-wounds bless shield-of-faith inflict-wounds',
  '', 'vicious-mockery mage-hand healing-word dissonant-whispers thunderwave heroism',
  'produce-flame thorn-whip healing-word cure-wounds entangle thunderwave',
  'fire-bolt ray-of-frost shield', 'bless thunderous-smite cure-wounds shield-of-faith',
  'fire-bolt minor-illusion tasha-s-hideous-laughter sleep disguise-self',
  'fire-bolt ray-of-frost shocking-grasp light magic-missile shield',
  'eldritch-blast chill-touch hex armor-of-agathys hellish-rebuke',
  'fire-bolt shocking-grasp cure-wounds faerie-fire false-life',
  'eldritch-blast chill-touch hex armor-of-agathys',
  'mind-sliver mage-hand dissonant-whispers tasha-s-hideous-laughter'
 ]
 function fill(r,book=empty()){
  const b=fit(r,book)
  const wanted=preferences[r.j].split(' ').map(k=>byKey.get(k)).filter(Boolean)
  const preferred=a=>SpellCombat.supported(a)&&r.main(a)
  const choices=all.filter(preferred).sort((a,b)=>b.rank-a.rank)
  const spread=[]
  for(let i=0;i<3;i++)for(let n=r.circle;n>1;n--){
   const a=choices.filter(a=>a.rank===n)[i]
   if(a)spread.push(a)
  }
  const list=[...wanted.filter(a=>!a.rank),...wanted.filter(a=>a.rank).slice(0,2),...spread,...wanted,...choices,...all.filter(r.main),...all]
  for(const part of parts){
   if(b[part].length>=r.caps[part])continue
   for(const a of part==='ready'&&r.wizard?b.known.map(id=>byID.get(id)):list){
    if(b[part].length>=r.caps[part])break
    add(r,b,part,a)
   }
  }
  return b
 }
 const names={tricks:'Заговоры',known:'Известные',ready:'Подготовка',arcana:'Арканум'}
 const slotsLeft=(r,b)=>parts.reduce((n,key)=>n+r.caps[key]-b[key].length,0)
 function resolve(h,mods,book){
  const r=rules(h,mods),b=fit(r,book)
  const ids=[...r.fixed,...b.tricks,...(r.prepared?b.ready:b.known),...b.arcana]
  return {r,b,spells:ids.map(id=>byID.get(id))}
 }
 return {all,schools,times,dimir,byID,byKey,bookKey,valid,parts,empty,snapshot,firstLevel,rules,fit,add,omit,fill,names,slotsLeft,resolve,normalize}
})()
