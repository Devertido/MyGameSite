'use strict'
// Local to the hero's pack. Silver never debits the habit tracker's wallet.
const Settlement=(()=>{
 const prices={buy:6,sell:2,meal:4,lantern:24,restock:3}
 const jobs=[
  {id:'delivery',name:'К ужину',goal:2,pay:8,description:'Заберите у торговца пряности и отнесите их в таверну.'},
  {id:'patrol',name:'Дорога домой',goal:2,pay:12,description:'Победите двух врагов на картах. Спарринги во дворе не считаются.'},
  {id:'gems',name:'Свет для маяка',goal:3,pay:15,description:'Найдите три новых кристалла на любых картах.'},
  {id:'escape',name:'Вести из глубин',goal:1,pay:18,description:'Пройдите «Блуждающие залы» и выйдите по золотой лестнице.',repeat:true}
 ]
 function restore(data){
  const silver=data?.silver,progress={}
  for(const job of jobs){
   const n=data?.progress?.[job.id]
   if(Number.isInteger(n)&&n>=-1&&n<=job.goal)progress[job.id]=n
  }
  return {silver:Number.isSafeInteger(silver)&&silver>=0?silver:15,meal:data?.meal===true,
   lantern:data?.lantern===true,progress}
 }
 function advance(town,id,count=1){
  const job=jobs.find(j=>j.id===id),n=town.progress[id]
  if(!job||!(n>=0&&n<job.goal)||!Number.isInteger(count)||count<=0)return false
  town.progress[id]=Math.min(n+count,job.goal)
  return true
 }
 function hint(job,n){
  if(n===job.goal)return 'Вернитесь за наградой к доске заданий.'
  if(job.id==='delivery')return n===1?'Передайте пряности в таверне.':'Заберите пряности у торговца.'
  return job.description
 }
 // Apply to a fresh snapshot and persist the item and payment in one write.
 function transact(pack,action,id,bundle){
  const t=pack.town,p=t.progress
  if(action==='take'||action==='claim'){
   const job=jobs.find(j=>j.id===id)
   if(!job)return
   if(action==='take'){
    if(p[id]!==undefined&&!(job.repeat&&p[id]===-1))return
    p[id]=0
    return 'Принято задание «'+job.name+'».'
   }
   if(p[id]!==job.goal)return
   p[id]=-1;t.silver+=job.pay
   return 'Задание выполнено. Получено '+job.pay+' серебряных.'
  }
  if(action==='pickup'&&p.delivery===0){
   advance(t,'delivery')
   return 'Пряности в рюкзаке. Отнесите их в таверну.'
  }
  if(action==='deliver'&&p.delivery===1){
   advance(t,'delivery')
   return 'Пряности доставлены. Заберите награду на доске.'
  }
  if(action==='sell'&&pack.potions>0){
   pack.potions--;t.silver+=prices.sell
   return 'Зелье продано за '+prices.sell+' серебряных.'
  }
  if(!Object.hasOwn(prices,action)||t.silver<prices[action])return
  if(action==='restock'&&bundle&&Number.isSafeInteger(pack.ammo+bundle.size)){
   pack.ammo+=bundle.size;t.silver-=prices.restock
   return bundle.name+' · +'+bundle.size+'. В запасе '+pack.ammo+'.'
  }
  if(action==='buy'){
   pack.potions++;t.silver-=prices.buy
   return 'Лечебное зелье в рюкзаке.'
  }
  if(action==='lantern'&&!t.lantern){
   t.lantern=true;t.silver-=prices.lantern
   return 'Фонарь сменил факел. Радиус света — 50 фт.'
  }
  if(action==='meal'&&!t.meal){
   t.meal=true;t.silver-=prices.meal
   return 'Вы поужинали. В начале следующего боя получите 5 временных ОЗ.'
  }
 }
 return {prices,jobs,restore,advance,transact,hint}
})()
