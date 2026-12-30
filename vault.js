'use strict'
const boxKey='ritm-encrypted-v1', clientKey='ritm-google-id'
const encoder=new TextEncoder(), decoder=new TextDecoder()
let vaultKey, stored, plain, records={}, pending=Promise.resolve(), importing, busy=false
let token='', expires=0, timer, revision=0, syncing=false
let queued=false,expiryTimer,lockEpoch=0
const uid=()=>crypto.randomUUID()
let lastChange=0
const fields=['weight','height','age']
function validMetric(field,n){
 return n===null||Number.isFinite(n)&&n>0&&n<=({weight:1000,height:300,age:130})[field]&&(field!=='age'||Number.isInteger(n))
}
function readMetrics(){
 const values={}
 for(const field of fields){
  const input=$(field),raw=input.value.trim().replace(',','.')
  const n=raw===''?null:/^\d+(\.\d{1,2})?$/.test(raw)?Number(raw):NaN
  input.setCustomValidity(validMetric(field,n)?'':field==='age'?'Введите целое число от 1 до 130.':'Введите положительное число до '+(field==='height'?'300 см':'1000 кг')+', до двух знаков после запятой.')
  values[field]=n
 }
 const {weight,height,age}=values
 $('bmi').textContent=!$('accountForm').matches(':valid')?'Проверьте введённые значения.':
  age&&age<20?'Расчёт доступен с 20 лет.':
  weight&&height&&age?(weight/(height/100)**2).toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1})+' кг/м²':'Укажите вес, рост и возраст для расчёта.'
 return values
}
let profileDirty=false
function refreshProfile(){
 profileDirty=false
 for(const f of fields)$(f).value=String(records.profile?.[f]?.value??'').replace('.',',')
 $('accountInfo').textContent=vaultKey?'Профиль сохраняется вместе с привычками в зашифрованном виде.':'Шифрование выключено. Чтобы защитить профиль, включите шифрование во вкладке «Настройки».'
 readMetrics()
}
$('profileBtn').onclick=()=>{
 if(stored&&!vaultKey)return
 $('cabinetNav').firstElementChild.click()
 refreshProfile()
 $('account').showModal()
}
$('exitAccount').onclick=()=>$('account').close()
$('account').onclose=()=>{$('accountForm').reset();$('bmi').textContent=''}
$('accountForm').oninput=()=>{profileDirty=true;readMetrics()}
$('clearProfile').onclick=()=>{
 profileDirty=true
 for(const f of fields)$(f).value=''
 readMetrics()
 $('accountInfo').textContent='Нажмите «Сохранить», чтобы удалить данные профиля. Старые резервные копии не изменятся.'
}
$('accountForm').onsubmit=async e=>{
 e.preventDefault()
 const values=readMetrics()
 if(!$('accountForm').reportValidity())return
 const changed=fields.filter(f=>(records.profile?.[f]?.value??null)!==values[f])
 if(!changed.length)return $('account').close()
 if(!vaultKey&&Object.values(values).some(v=>v!==null)&&!confirm('Сохранить личные данные в этом браузере без шифрования?'))return
 const at=stamp(),profile={...records.profile}
 for(const f of changed)profile[f]={value:values[f],at}
 if(changed.includes('weight')&&values.weight!==null)profile['kg:'+iso(today)]={value:values.weight,at}
 const button=e.submitter||$('accountForm').querySelector('.primary')
 button.disabled=true
 busy=true
 try{
  const savingKey=vaultKey,next={...records,profile}
  await pending
  if(savingKey){
   commit(await seal(savingKey,next))
   revision++
  }else writePlain(profile)
  if(savingKey&&!vaultKey)return
  records.profile=profile
  $('account').close()
  scheduleSync()
 }catch{$('accountInfo').textContent='Не удалось сохранить профиль. Проверьте хранилище и другие вкладки «Ритма».'}
 finally{busy=false;button.disabled=false}
}
function writePlain(profile){
 if(localStorage.getItem(boxKey)||plain!==localStorage.getItem(key))throw Error('another tab')
 const text=JSON.stringify(profile?{list,profile}:list)
 localStorage.setItem(key,text);plain=text
}
const stamp=()=>{
 lastChange=Math.max(Date.now(),lastChange+1)
 return lastChange+'-'+uid()
}
const bytes64=b=>{let s='';for(const n of new Uint8Array(b))s+=String.fromCharCode(n);return btoa(s)}
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function readKey(input){
 const raw=un64(input.trim())
 if(raw.length!==32)throw Error()
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
async function seal(k,data){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,encoder.encode(JSON.stringify(data)))
 return JSON.stringify({ritm:1,iv:bytes64(iv),data:bytes64(encrypted)})
}
async function openData(k,text){
 const obj=JSON.parse(text)
 if(obj.ritm!==1)throw Error()
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(obj.iv)},k,un64(obj.data))
 const result=JSON.parse(decoder.decode(raw))
 if(!result||typeof result!=='object'||Array.isArray(result))throw Error()
 for(const [id,r] of Object.entries(result)){
  if(id==='profile'){
   for(const [f,item] of Object.entries(r))if(!validProfileEntry(f,item.value)||typeof item.at!=='string')throw Error()
   continue
  }
  if(!/^(base[0-4]|[a-f0-9-]{36})$/.test(id)||typeof r.name!=='string'||!symbols[r.i]||!Number.isInteger(r.i)||!validDate(r.start)||typeof r.at!=='string'||!r.days)throw Error()
  for(const [d,g] of Object.entries(r.groups??{}))if(!validDate(d)||!Number.isInteger(g)||!abilities[g])throw Error()
  for(const [d,n] of Object.entries(r.goals??{}))if(!validDate(d)||!Number.isInteger(n)||n<1||n>99)throw Error()
  for(const [d,v] of Object.entries(r.days)){
   if(!validDate(d)||typeof v.at!=='string'||typeof v.done!=='boolean')throw Error()
   if(v.count!==undefined&&(!Number.isInteger(v.count)||v.count<0||v.count>99))throw Error()
  }
 }
 return result
}
const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)
function initial(items){
 const data={}
 items.forEach((h,i)=>{
  const n=defaults.findIndex(x=>x.name===h.name&&x.i===h.i)
  const id=n>=0&&!data['base'+n]?'base'+n:uid()
  data[id]={groups:h.groups,name:h.name,i:h.i,start:h.start,goals:h.goals??{},at:'0',pos:i,days:Object.fromEntries(Object.entries(h.checks).map(([d,n])=>[d,{done:!!n,count:Number(n),at:'0'}]))}
 })
 return data
}
function merge(a,b){
 const out=structuredClone(a)
 for(const [id,r] of Object.entries(b)){
  if(id==='profile'){
   out.profile??={}
   for(const f of Object.keys(r))if(!out.profile[f]||out.profile[f].at<r[f].at)out.profile[f]=r[f]
   if(Object.keys(out.profile).some(f=>f.startsWith('kg:')))alignWeight(out.profile)
   continue
  }
  const old=out[id]
  if(!old){out[id]=structuredClone(r);continue}
  const days={...old.days}
  for(const [d,v] of Object.entries(r.days))if(!days[d]||days[d].at<v.at)days[d]=v
  out[id]={...(old.at>=r.at?old:r),start:old.start<r.start?old.start:r.start,days}
 }
 return out
}
function display(){
 list=Object.entries(records).filter(([id,r])=>id!=='profile'&&!r.deleted).sort((a,b)=>a[1].pos-b[1].pos||a[0].localeCompare(b[0])).map(([id,r])=>({
 id,groups:r.groups,name:r.name,i:r.i,start:r.start,goals:r.goals??{},checks:Object.fromEntries(Object.entries(r.days).filter(([,v])=>v.done).map(([d,v])=>[d,v.count??1]))
 }))
 render()
}
function capture(){
 const at=stamp()
 for(const h of list){
  h.id??=uid()
  const r=records[h.id]??={start:h.start,days:{},pos:Date.now()}
  if(JSON.stringify(h.groups)!==JSON.stringify(r.groups)||h.name!==r.name||h.i!==r.i||JSON.stringify(h.goals??{})!==JSON.stringify(r.goals??{}))Object.assign(r,{groups:h.groups,name:h.name,i:h.i,goals:h.goals,at})
  for(const d of new Set([...Object.keys(h.checks),...Object.keys(r.days)])){
   const count=Number(h.checks[d]||0),old=r.days[d]
   if(count!==(old?.count??Number(!!old?.done)))r.days[d]={done:count>0,count,at}
  }
 }
 for(const [id,r] of Object.entries(records))if(id!=='profile'&&!r.deleted&&!list.some(h=>h.id===id))Object.assign(r,{deleted:true,at})
}
function state(msg){$('state').textContent=msg}
function cloud(msg,short=msg){
 $('cloud').textContent=msg
 $('syncStatus').textContent=short
 $('syncLabel').textContent=token?'Синхронизировать':'Подключить Диск'
 $('quickSync').disabled=syncing
}
function scheduleSync(){
 if(!token){cloud('Только на устройстве');return}
 queued=true
 cloud('Ожидается отправка изменений')
 clearTimeout(timer)
 timer=setTimeout(sync,600)
}
function resumeSync(){
 if(queued&&!editingData()&&!syncing)sync()
}
for(const dialog of ['modal','account','vault'])$(dialog).addEventListener('close',resumeSync)
$('quickSync').onclick=()=>{
 if(!vaultKey||!/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test($('client').value.trim())){
  $('profileBtn').click()
  $('cabinetNav').querySelector('[aria-controls="privacy"]').click()
  if(vaultKey)$('connect').click()
  return
 }
 $('connect').click()
}
function commit(text){
 if(localStorage.getItem(boxKey)!==stored||localStorage.getItem(key)!==plain)throw Error('another tab')
 localStorage.setItem(boxKey,text)
 stored=text
 localStorage.removeItem(key)
 plain=null
}
function save(){
 render()
 if(!vaultKey){
  try{
   if(localStorage.getItem(boxKey)||plain!==localStorage.getItem(key))return location.reload()
   writePlain(records.profile)
  }catch{warn()}
  return
 }
 capture();revision++
 const data=structuredClone(records),k=vaultKey
 state('Сохраняю…')
 pending=pending.then(async()=>{
  commit(await seal(k,data))
  state('Зашифровано на устройстве • AES-256-GCM')
  scheduleSync()
 }).catch(()=>{
  state('Не удалось сохранить. Сделайте резервную копию перед перезагрузкой.')
  cloud('Не удалось сохранить изменения на устройстве.')
 })
}
const localApp=location.origin==='http://127.0.0.1:47839'
const webApp=location.origin==='https://devertido.github.io'
const currentVersion=$('version').textContent
$('updateStatus').textContent=(localApp?'Локальная версия ':'Версия ')+currentVersion
$('checkUpdate').hidden=!webApp
$('checkUpdate').onclick=async()=>{
 const button=$('checkUpdate'),status=$('updateStatus')
 button.disabled=true
 try{
  status.textContent='Проверяем версию…'
  const url=new URL(location.href)
  url.searchParams.set('update',Date.now())
  const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error()
  const latest=(await response.text()).match(/<small id=version [^>]*>(\d+\.\d+)<\/small>/)?.[1]
  if(!latest)throw Error()
  if(latest===currentVersion){status.textContent='Установлена актуальная версия '+latest;return}
  status.textContent='Доступна версия '+latest
  await pending
  if(busy||syncing||queued||profileDirty){status.textContent+=' • Сохраните профиль и дождитесь синхронизации.';return}
  if(confirm('Загрузить версию '+latest+'? Потребуется снова разблокировать приложение и подключить Google Диск.'))location.replace(url.href)
 }catch{status.textContent='Не удалось проверить версию. Проверьте подключение к интернету.'}
 finally{button.disabled=false}
}
if(localApp){
 document.title='Ритм · Локально'
 $('version').textContent='Локально · '+currentVersion
 $('localRestore').onclick=()=>$('source').click()
 $('client').closest('details').querySelector('ol b').textContent=location.origin
}
function boot(){
 try{
  stored=localStorage.getItem(boxKey);plain=localStorage.getItem(key)
  $('localWelcome').hidden=!localApp||!!stored||!!plain
  $('client').value=localStorage.getItem(clientKey)||''
  if(stored){
   document.body.classList.add('locked')
   bioStatus()
   $('protect').textContent='Разблокировать'
   state('Данные зашифрованы. Введите ключ, чтобы открыть привычки.')
   $('status').textContent='Ключ хранится в памяти только до блокировки или перезагрузки.'
  }else{
   if(plain){
    const saved=JSON.parse(plain)
    if(Array.isArray(saved))list=saved
    else{list=saved.list;records.profile=saved.profile}
   }
   render()
  }
 }catch{warn();document.body.classList.add('locked');$('unlockNow').disabled=true;$('lockMessage').textContent=$('status').textContent}
}
const pwStore='ritm-local-password-v1'
let usingPassword=false
async function wrappingKey(password,salt){
 const base=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,
  {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function fromPassword(password,entry){
 const key=await wrappingKey(password,un64(entry.salt))
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(entry.iv)},key,un64(entry.data))
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
function passwordStatus(){
 const enabled=!!localStorage.getItem(pwStore)
 $('passwordTools').hidden=false
 $('setPassword').textContent=enabled?'Изменить пароль':'Задать пароль'
 $('forgetPassword').hidden=!enabled
 $('passwordInfo').textContent=enabled?'Пароль включён только в этом браузере. Можно также войти по ключу.':'Можно настроить вход по паролю на этом устройстве.'
 $('status').textContent='Для восстановления копии и подключения нового устройства сохраните исходный ключ.'
}
$('setPassword').onclick=()=>{
 $('passwordError').textContent=''
 $('passwordDialog').showModal()
}
$('cancelPassword').onclick=()=>$('passwordDialog').close()
$('passwordDialog').onclose=()=>$('passwordForm').reset()
$('forgetPassword').onclick=()=>{
 if(!confirm('Отключить пароль? Для следующего входа понадобится исходный ключ.'))return
 localStorage.removeItem(pwStore)
 passwordStatus()
}
$('passwordForm').onsubmit=async e=>{
 e.preventDefault()
 if(busy||!vaultKey)return
 const password=$('newPassword').value
 if(Array.from(password.trim()).length<6||password!==$('repeatPassword').value){
  $('passwordError').textContent='Проверьте длину и совпадение паролей.';return
 }
 const raw=$('verifyRecovery').value.trim()
 busy=true
 $('passwordError').textContent='Проверка ключа…'
 try{
  await openData(await readKey(raw),stored)
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await wrappingKey(password,salt),un64(raw))
  const entry={salt:bytes64(salt),iv:bytes64(iv),data:bytes64(data)}
  await openData(await fromPassword(password,entry),stored)
  if(!$('passwordDialog').open)return
  localStorage.setItem(pwStore,JSON.stringify(entry))
  passwordStatus()
  $('passwordDialog').close()
 }catch{$('passwordError').textContent='Пароль не сохранён. Проверьте ключ восстановления и доступ к хранилищу.'}
 finally{busy=false}
}
const bioStore='ritm-passkey-v1'
const bioAvailable=location.protocol==='https:'&&!!window.PublicKeyCredential&&!!navigator.credentials
const applePhone=/iPhone|iPad|iPod/.test(navigator.userAgent)
const random32=()=>crypto.getRandomValues(new Uint8Array(32))
let enrolling=null
function bioStatus(){
 const enabled=!!localStorage.getItem(bioStore)
 $('bioTools').hidden=false
 $('bioSetup').hidden=!bioAvailable||enabled
 $('bioSetup').textContent=applePhone?'Настроить Face ID':'Настроить ключ доступа'
 $('bioRemove').hidden=!enabled
 $('bioInfo').textContent=!bioAvailable?'Для ключа доступа откройте HTTPS-версию в поддерживаемом браузере.':
  enabled?'Вход по ключу доступа включён в этом браузере.':'На iPhone с Safari 18 или новее можно использовать Face ID. Способ подтверждения выбирает устройство.'
 $('bioOpen').hidden=!enabled||!bioAvailable
 $('bioOpen').textContent=applePhone?'Войти с Face ID':'Войти по ключу доступа'
 $('unlockNow').textContent=localStorage.getItem(pwStore)?'Пароль или ключ':'Ввести ключ'
 if(!vaultKey)$('lockMessage').textContent='Выберите способ разблокировки.'
}
function bioMessage(error){
 if(error.name==='NotAllowedError'||error.name==='AbortError')return 'Подтверждение отменено или недоступно. Повторите попытку или войдите обычным способом.'
 if(error.name==='NotSupportedError')return 'Этот браузер или менеджер ключей не поддерживает PRF. Используйте пароль или ключ восстановления.'
 return 'Не удалось открыть данные. Проверьте ключ доступа и ключ восстановления «Ритма».'
}
async function deviceKey(entry){
 const credential=await navigator.credentials.get({publicKey:{
  challenge:random32(),rpId:location.hostname,userVerification:'required',timeout:60000,
  allowCredentials:[{type:'public-key',id:un64(entry.id)}],
  extensions:{prf:{eval:{first:un64(entry.salt)}}}
 }})
 const result=credential?.getClientExtensionResults().prf?.results?.first
 if(!result||result.byteLength!==32)throw new DOMException('PRF','NotSupportedError')
 if(bytes64(credential.rawId)!==entry.id)throw Error()
 return crypto.subtle.importKey('raw',result,'AES-GCM',false,['encrypt','decrypt'])
}
$('bioSetup').onclick=()=>{
 $('bioForm').hidden=true
 $('bioCreate').hidden=false
 $('bioError').textContent=''
 $('bioDialog').showModal()
}
$('bioCancel').onclick=()=>$('bioDialog').close()
$('bioDialog').onclose=()=>{enrolling=null;$('bioForm').reset()}
$('bioCreate').onclick=async()=>{
 if(busy||!vaultKey)return
 busy=true
 $('bioCreate').disabled=true
 $('bioError').textContent=''
 try{
  const credential=await navigator.credentials.create({publicKey:{
   challenge:random32(),rp:{id:location.hostname,name:'Ритм'},
   user:{id:random32(),name:'Ritm '+uid().slice(0,6),displayName:'Ритм'},
   pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
   authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',userVerification:'required'},
   timeout:60000,attestation:'none',extensions:{prf:{}}
  }})
  if(!$('bioDialog').open)return
  if(credential.getClientExtensionResults().prf?.enabled===false)throw new DOMException('PRF','NotSupportedError')
  enrolling={id:bytes64(credential.rawId),salt:bytes64(random32())}
  $('bioCreate').hidden=true
  $('bioForm').hidden=false
  $('bioRecovery').focus()
 }catch(e){$('bioError').textContent=bioMessage(e)}
 finally{busy=false;$('bioCreate').disabled=false}
}
$('bioForm').onsubmit=async e=>{
 e.preventDefault()
 if(!enrolling||busy||!vaultKey)return
 const entry=enrolling,raw=$('bioRecovery').value.trim()
 busy=true
 $('bioConfirm').disabled=true
 $('bioError').textContent=''
 try{
  const wrapping=await deviceKey(entry)
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},wrapping,un64(raw))
  const saved={...entry,iv:bytes64(iv),data:bytes64(data)}
  await openData(await unwrapBio(wrapping,saved),stored)
  if(!$('bioDialog').open||entry!==enrolling)return
  localStorage.setItem(bioStore,JSON.stringify(saved))
  $('bioDialog').close()
  bioStatus()
 }catch(error){$('bioError').textContent=bioMessage(error)}
 finally{busy=false;$('bioConfirm').disabled=false}
}
async function unwrapBio(wrapping,entry){
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(entry.iv)},wrapping,un64(entry.data))
 if(raw.byteLength!==32)throw Error()
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
$('bioRemove').onclick=()=>{
 if(!confirm('Отключить быстрый вход в этом браузере? Запись в менеджере ключей останется. Для входа понадобится пароль или ключ восстановления.'))return
 localStorage.removeItem(bioStore)
 bioStatus()
}
$('bioOpen').onclick=async()=>{
 if(busy||vaultKey||!stored)return
 busy=true
 $('bioOpen').disabled=true
 try{
  await pending
  const entry=JSON.parse(localStorage.getItem(bioStore))
  const k=await unwrapBio(await deviceKey(entry),entry)
  const data=await openData(k,stored)
  if(localStorage.getItem(boxKey)!==stored||$('vault').open)return
  showUnlocked(k,data)
 }catch(error){$('lockMessage').textContent=bioMessage(error)}
 finally{busy=false;$('bioOpen').disabled=false}
}
function unlockMode(byPassword){
 usingPassword=byPassword
 $('pass').value=''
 $('pass').autocomplete=byPassword?'current-password':'off'
 $('passLabel').textContent=byPassword?'Пароль «Ритма»':'Ключ восстановления'
 $('pass').placeholder=byPassword?'Введите пароль':'Вставьте сохранённый ключ'
 $('switchUnlock').textContent=byPassword?'Войти по ключу восстановления':'Войти по паролю'
 $('problem').textContent=''
}
$('switchUnlock').onclick=()=>{unlockMode(!usingPassword);$('pass').focus()}
function ask(file=null){
 importing=file
 const passwordEnabled=!!stored&&!file&&!!localStorage.getItem(pwStore)
 $('switchUnlock').hidden=!passwordEnabled
 unlockMode(passwordEnabled)
 $('emptyOption').hidden=!!plain
 $('emptyStart').checked=!plain
 $('setup').hidden=!!stored||!!file
 $('vaultTitle').textContent=file?'Восстановление':stored?'Разблокировка':'Шифрование'
 $('notice').textContent=file?'Копия будет проверена до замены данных.':stored?'Введите сохранённый ключ.':'Создайте ключ один раз. Если он уже есть, вставьте его ниже. После перезагрузки ключ потребуется снова.'
 if(passwordEnabled)$('notice').textContent='Используйте пароль этого устройства или ключ восстановления.'
 $('accept').textContent=stored||file?'Открыть':'Зашифровать'
 $('problem').textContent=''
 $('vault').showModal()
}
$('generate').onclick=()=>{$('emptyStart').checked=false;$('secret').textContent=bytes64(crypto.getRandomValues(new Uint8Array(32)));$('pass').value=''}
$('vault').onclose=()=>{$('secret').textContent='';$('pass').value='';importing=null}
$('cancelKey').onclick=()=>$('vault').close()
$('protect').onclick=async()=>{
 if(!vaultKey)return ask()
 await pending
 if(stored&&JSON.stringify(await openData(vaultKey,stored))===JSON.stringify(records))location.reload()
 else state('Не удалось сохранить изменения. Сделайте резервную копию.')
}
$('restore').onclick=()=>$('source').click()
$('unlockNow').onclick=()=>ask()
$('restoreLocked').onclick=()=>$('source').click()
$('source').onchange=()=>{const f=$('source').files[0];if(f)ask(f);$('source').value=''}
$('unlock').onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 busy=true
 $('accept').disabled=true
 try{
  await pending
  const input=$('pass').value.trim()
  if($('secret').textContent&&input!==$('secret').textContent)throw Error()
  const k=usingPassword?await fromPassword($('pass').value,JSON.parse(localStorage.getItem(pwStore))):await readKey(input)
  if(!$('vault').open)return
  let data=stored?await openData(k,stored):initial(plain?list:[])
  if(!stored&&records.profile)data.profile=records.profile
  if(importing){
   const copy=await openData(k,await importing.text())
   if(!confirm('Заменить привычки и профиль копией? Старая копия без профиля оставит его без изменений. После синхронизации изменения попадут на другие устройства.'))return
   const at=stamp()
   for(const [id,r] of Object.entries(data)){
    if(id==='profile')continue
    if(!copy[id])copy[id]={...r,deleted:true}
    for(const d of Object.keys(r.days))copy[id].days[d]??={done:false,at}
   }
   for(const [id,r] of Object.entries(copy)){
    if(id==='profile')continue
    r.at=at;for(const v of Object.values(r.days))v.at=at
   }
   if(copy.profile){
    for(const f of new Set([...fields,...Object.keys(data.profile??{}),...Object.keys(copy.profile)]))copy.profile[f]={value:copy.profile[f]?.value??null,at}
   }else if(data.profile)copy.profile=data.profile
   data=copy
  }else if(!stored&&!plain&&!$('emptyStart').checked)data=initial(list)
  const text=await seal(k,data)
  await openData(k,text)
  commit(text)
  $('vault').close()
  showUnlocked(k,data)
 }catch{$('problem').textContent=usingPassword?'Проверьте пароль или войдите по ключу восстановления.':'Проверьте ключ, файл и доступность хранилища. Используйте тот же ключ на всех устройствах.'}
 finally{busy=false;$('accept').disabled=false}
}
function showUnlocked(k,data){
  const resumeDrive=token&&!vaultKey&&!importing
  $('localWelcome').hidden=true
  records=data;vaultKey=k;revision++
  if(document.hidden){autoLock();return}
  document.body.classList.remove('locked')
  armIdleLock()
  $('protect').textContent='Заблокировать'
  $('secureTools').hidden=false
  $('syncHint').hidden=true
  $('backup').hidden=false
  $('backupHint').textContent='Сохраните зашифрованную копию привычек и профиля. Для восстановления нужен тот же ключ.'
  if($('account').open){
   if(importing||!profileDirty)refreshProfile()
   else $('accountInfo').textContent='Шифрование включено. Сохраните изменения профиля.'
  }
  passwordStatus()
  bioStatus()
  state('Зашифровано на устройстве • AES-256-GCM')
  display()
  if(resumeDrive){queued=true;setTimeout(resumeSync,0);return}
  if(token)disconnect()
  cloud($('client').value?'Подключите Google Диск':'Только на устройстве')
}
$('backup').onclick=async()=>{
 const name='Ritm-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
 try{
  const data=structuredClone(records),backupKey=vaultKey
  const handle=window.showSaveFilePicker?await showSaveFilePicker({suggestedName:name,id:'ritm-backup'}):null
  const text=await seal(backupKey,data)
  await openData(backupKey,text)
  if(handle){
   const writer=await handle.createWritable()
   await writer.write(text);await writer.close()
   await openData(backupKey,await (await handle.getFile()).text())
   state('Копия сохранена и проверена • '+name)
  }else{
   const a=document.createElement('a')
   a.download=name;a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   state('Загрузка запрошена. Проверьте файл '+name)
  }
 }catch(e){if(e.name!=='AbortError')state('Ошибка резервной копии. Проверьте папку и свободное место.')}
}
const scope='https://www.googleapis.com/auth/drive.appdata'
function disconnect(){
 token='';expires=0;clearTimeout(timer);clearTimeout(expiryTimer);queued=false
 $('disconnect').hidden=true;$('connect').textContent='Подключить Google Диск'
 cloud('Синхронизация остановлена.','Диск отключён')
}
$('disconnect').onclick=disconnect
$('connect').onclick=async()=>{
 if(token&&Date.now()<expires)return sync()
 const client_id=$('client').value.trim()
 if(!/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(client_id)){
  $('client').closest('details').open=true
  cloud('Введите Client ID по инструкции ниже.');$('client').focus();return
 }
 if(!localApp&&!webApp)return cloud('Откройте установленный «Ритм» или веб-версию для подключения Google.')
 localStorage.setItem(clientKey,client_id)
 if(!window.google?.accounts?.oauth2){
  const s=document.createElement('script')
  s.src='https://accounts.google.com/gsi/client'
  s.onload=()=>cloud('Google готов. Ещё раз нажмите «Подключить Google Диск» для входа.','Нажмите ещё раз для входа')
  s.onerror=()=>cloud('Не удалось загрузить Google. Проверьте подключение.')
  cloud('Загрузка Google…');document.head.append(s);return
 }
 const fail=()=>cloud('Вход не завершён. Проверьте Client ID и разрешение всплывающих окон.')
 google.accounts.oauth2.initTokenClient({client_id,scope,include_granted_scopes:false,error_callback:fail,callback:r=>{
  if(!r.access_token||!r.scope?.split(' ').includes(scope))return fail()
  token=r.access_token;expires=Date.now()+(Number(r.expires_in)-60)*1000
  clearTimeout(expiryTimer)
  expiryTimer=setTimeout(()=>{disconnect();cloud('Войдите в Google снова')},Math.max(0,expires-Date.now()))
  $('disconnect').hidden=false;$('connect').textContent='Синхронизировать'
  sync()
 }}).requestAccessToken({prompt:'select_account'})
}
function editingData(){
 return !vaultKey||busy||$('modal').open||$('vault').open||($('account').open&&($('privacy').hidden||profileDirty))
}
async function sync(){
 if(!vaultKey||!token||syncing||checkIdleLock())return
 if(editingData()){
  queued=true
  if($('account').open&&profileDirty)cloud('Сохраните изменения профиля или закройте кабинет без сохранения и повторите синхронизацию.')
  return
 }
 if(Date.now()>=expires){disconnect();cloud('Сеанс завершён. Подключите Google Диск повторно.');return}
 clearTimeout(timer)
 queued=false
 syncing=true
 const session=token,epoch=lockEpoch
 cloud('Синхронизация…')
 const api=async(path,options={})=>{
  if(epoch!==lockEpoch||session!==token)throw Error()
  const res=await fetch('https://www.googleapis.com/'+path,{...options,headers:{...options.headers,Authorization:'Bearer '+session},signal:AbortSignal.timeout(30000)})
  if(res.status===401){disconnect();cloud('Войдите в Google снова')}
  if(!res.ok||epoch!==lockEpoch||session!==token)throw Error()
  return res.text()
 }
 try{
  const device=localStorage.getItem('ritm-device')||uid()
  localStorage.setItem('ritm-device',device)
  const name='ritm-v1-'+device+'.json'
  const files=[]
  let page=''
  do{
   const params=new URLSearchParams({spaces:'appDataFolder',q:"trashed = false and name contains 'ritm-v1-'",fields:'nextPageToken,files(id,name)',pageSize:100})
   if(page)params.set('pageToken',page)
   const batch=JSON.parse(await api('drive/v3/files?'+params))
   files.push(...batch.files);page=batch.nextPageToken
  }while(page)
  let remote={},mine
  for(const file of files){
   const data=await openData(vaultKey,await api('drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media'))
   remote=merge(remote,data)
   if(file.name===name)mine=file
  }
  await pending
  if(epoch!==lockEpoch||editingData()||session!==token)throw Error()
  const rev=revision
  const merged=merge(records,remote)
  const text=await seal(vaultKey,merged)
  if(epoch!==lockEpoch||rev!==revision||session!==token||editingData())throw Error()
  commit(text);records=merged;display()
  if($('account').open)refreshProfile()
  if(JSON.stringify(merged)!==JSON.stringify(remote)||!files.length){
   if(mine)await api('upload/drive/v3/files/'+encodeURIComponent(mine.id)+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body:text})
   else{
    const boundary='ritm'+uid()
    const part='--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'
    const body=part+JSON.stringify({name,parents:['appDataFolder']})+'\r\n'+part+text+'\r\n--'+boundary+'--\r\n'
    await api('upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})
   }
  }
  if(rev===revision){
   queued=false
   clearTimeout(timer)
   cloud('Синхронизировано • '+new Date().toLocaleTimeString())
  }else scheduleSync()
 }catch{
  if(epoch===lockEpoch&&session===token){
   if(editingData())queued=true
   cloud('Синхронизация не подтверждена. Проверьте связь, аккаунт и совпадение ключей. Повторите попытку.',queued?'Ожидается отправка':'Не синхронизировано')
  }
 }finally{
  syncing=false
  $('quickSync').disabled=false
  if(queued&&!editingData()){clearTimeout(timer);timer=setTimeout(resumeSync,600)}
 }
}
setInterval(()=>{if(!document.hidden)sync()},60000)
// Visibility handling and the idle deadline are kept together below.
window.addEventListener('online',sync)
window.addEventListener('storage',e=>{if(e.key===boxKey||e.key===key)location.reload()})

// Automatic lock applies only to an encrypted vault. Keep the Drive session in
// memory, but pause all Drive reads/writes until a successful unlock.
const idleLimit=5*60*1000
let lockTimer,lastInput=0,lastTick=0
function autoLock(idle=false){
 if(!vaultKey)return
 document.body.classList.add('locked')
 clearTimeout(lockTimer)
 clearTimeout(timer)
 lockEpoch++;revision++
 adventure.exitScreen()
 vaultKey=null
 if(token)queued=true
 records={};list=[];importing=null;profileDirty=false
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
 for(const id of ['accountForm','passwordForm','bioForm','unlock','form','weigh'])$(id).reset()
 for(const id of ['pass','weightText','habit','kg','verifyRecovery','newPassword','repeatPassword','bioRecovery'])$(id).value=''
 for(const id of ['secret','bmi','earned'])$(id).textContent=''
 dropDraft()
 bioStatus()
 $('lockMessage').textContent=idle?'Прошло 5 минут бездействия. Разблокируйте «Ритм».':'Приложение скрывалось. Разблокируйте «Ритм».'
 // Discard rendered data and handlers which captured the old habits.
 render()
}
function checkIdleLock(){
 if(!vaultKey)return false
 const elapsed=Math.max(Date.now()-lastInput,performance.now()-lastTick)
 if(document.hidden||elapsed>=idleLimit){
  autoLock(elapsed>=idleLimit)
  return true
 }
 return false
}
function armIdleLock(){
 clearTimeout(lockTimer)
 lastInput=Date.now()
 lastTick=performance.now()
 function expire(){
  if(!vaultKey||checkIdleLock())return
  const elapsed=Math.max(Date.now()-lastInput,performance.now()-lastTick)
  lockTimer=setTimeout(expire,Math.max(1,idleLimit-elapsed))
 }
 lockTimer=setTimeout(expire,idleLimit)
}
function userActivity(event){
 if(!vaultKey||!event.isTrusted)return
 if(checkIdleLock()){
  event.stopImmediatePropagation()
  if(event.cancelable)event.preventDefault()
  return
 }
 armIdleLock()
}
for(const type of ['pointerdown','pointermove','keydown','wheel','touchstart','touchmove','input','click']){
 window.addEventListener(type,userActivity,{capture:true,passive:false})
}
window.addEventListener('pagehide',()=>autoLock())
window.addEventListener('pageshow',checkIdleLock)
window.addEventListener('focus',checkIdleLock)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)autoLock()
 else if(!checkIdleLock())sync()
})
