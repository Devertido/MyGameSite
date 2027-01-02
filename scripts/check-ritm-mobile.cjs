// Optional browser check after npm run build. Requires playwright-core and its WebKit binary.
const {webkit,devices}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')

// CSS pixels: width, height, top, sides, bottom. Include the shorter Safari viewport.
const screens=[
 [375,667],[375,629],[375,812,44,0,34],[414,896,44,0,34],[414,715],
 [390,844,47,0,34],[428,926,47,0,34],[393,852,59,0,34],[430,932,59,0,34],
 [402,874,62,0,34],[440,956,62,0,34],[420,912,62,0,34],[393,659],[320,530],[375,540],
 [667,375],[667,285],[812,375,0,44,21],[844,390,0,47,21],[896,414,0,44,21],
 [852,393,0,59,21],[932,430,0,59,21],[956,440,0,62,21],[812,290,0,50,21],[812,265,0,50,21]
]
async function resize(page,[width,height,top=0,side=0,bottom=0]){
 await page.setViewportSize({width,height})
 await page.evaluate(insets=>{
  for(const [key,value] of Object.entries(insets)){
   document.documentElement.style.setProperty('--safe-'+key,value+'px')
  }
  return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))
 },{t:top,b:bottom,l:side,r:side})
}

async function check(page,[w,h,top=0,side=0,bottom=0]){
 const xp=await page.locator('#crTopXp').boundingBox()
 if(top>=40&&w<=600&&w<h){
  assert(xp&&xp.height===4&&Math.abs(xp.y+xp.height-top)<1,'XP inside status area '+w)
 }else assert(!xp||!xp.height,'no XP over controls '+w)
 const controls=await page.locator('.crTop button:visible,#crWorld button:visible,#crHint,#crScene,#crMap').evaluateAll(items=>
  items.map(el=>{
   const {left,top,right,bottom,width,height}=el.getBoundingClientRect()
   return {id:el.id||el.dataset.place,left,top,right,bottom,width,height,button:el.tagName==='BUTTON',
    clipped:el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1}
  }))
 for(const box of controls){
  const label=w+'×'+h+' '+box.id
  assert(box.left>=side-1&&box.right<=w-side+1&&box.top>=top-1&&box.bottom<=h-bottom+1,label)
  if(box.button)assert(box.height>=44&&box.width>=44,label)
  if(box.id!=='crDetails')assert(!box.clipped,label)
 }
 const board=controls.find(c=>c.id==='crMap')
 assert(board.height>=h-top-bottom-(w>h?1:225))
 return board
}

async function run(){
 const browser=await webkit.launch()
 try{
  const page=await browser.newPage({...devices['iPhone 15 Pro'],serviceWorkers:'block',reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().isNavigationRequest()
   ?r.fulfill({path:path.join(__dirname,'../dist/index.html'),contentType:'text/html'})
   :r.abort())
  await page.goto('https://ritm.test/')
  const tint=()=>page.locator('meta[name=theme-color]').getAttribute('content')
  const homeTint=await tint()
  assert.equal(await page.locator('meta[name=apple-mobile-web-app-status-bar-style]').getAttribute('content'),'black-translucent')
  for(const screen of screens){
   await resize(page,screen)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'home '+screen)
  }
  const portrait=screens[5],landscape=screens[18]
  await resize(page,portrait)
  await page.click('[aria-controls=crypt]')
  assert.equal(await tint(),'#243856')
  assert.equal(await page.locator('#crypt').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px')
  for(const screen of screens){
   await resize(page,screen)
   const [,,safe=0]=screen
   const bar=await page.locator('.crTop').boundingBox()
   assert(Math.abs(bar.y-safe)<1,'hero menu top inset '+screen)
  }
  await resize(page,portrait)
  await page.getByRole('button',{name:'Создать героя'}).click()
  assert(await page.locator('#crPage .crPawn').evaluate(el=>
   el.width===288&&el.height===288&&el.clientWidth===54&&getComputedStyle(el).imageRendering==='auto'))
  // Every race/class combination and opponent fits within its transparent sprite.
  await page.evaluate(()=>{
   const canvas=document.createElement('canvas'),side=288
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   function checkToken(label){
    const pixels=ctx.getImageData(0,0,side,side).data
    const alpha=(x,y)=>pixels[(x+y*side)*4+3]
    if(canvas.width!==side||canvas.height!==side||!alpha(135,120))throw Error('Missing sprite '+label)
    for(let i=0;i<side;i++){
     if(alpha(i,0)||alpha(i,side-1)||alpha(0,i)||alpha(side-1,i))throw Error('Clipped sprite '+label)
    }
   }
   for(let job=0;job<Realm.classes.length;job++)for(let race=0;race<Realm.races.length;race++){
    drawPawn(canvas,{job,race})
    checkToken(job+' / '+race)
   }
   for(let type=0;type<6;type++){
    drawFoe(canvas,type)
    checkToken('enemy '+type)
   }
  })
  await page.fill('#crName','Астра')
  await page.click('#crCatalog')
  assert.equal(await page.locator('[data-class-id]').count(),15)
  for(const screen of screens){
   await resize(page,screen)
   assert(await page.locator('#crPage').evaluate(node=>node.scrollWidth<=node.clientWidth+1),'class grid '+screen)
  }
  await resize(page,portrait)
  await page.getByRole('button',{name:/Новые · 33/}).click()
  await page.click('[data-class-id="13"]')
  assert.equal(await page.locator('[data-path]').count(),4)
  await page.locator('.crPathCard summary').first().click()
  assert(await page.getByText('18 ур. · Последний обряд').isVisible())
  await page.fill('#crSearch','КАРТОГРАФ')
  await page.click('[data-path="12-4"]')
  assert.equal(await page.inputValue('#crClass'),'12')
  assert.equal(await page.inputValue('#crSubclass'),'4')
  assert.equal(await page.inputValue('#crName'),'Астра')
  await page.click('#crCatalog')
  await page.fill('#crSearch','псион телепат')
  await page.click('[data-path="14-3"]')
  assert.equal(await page.inputValue('#crSubclass'),'3')
  await page.selectOption('#crClass','0')
  assert.equal(await page.inputValue('#crSubclass'),'0')
  await page.fill('#crName','Щ'.repeat(32))
  await page.getByRole('button',{name:'Создать и войти'}).click()
  await page.waitForSelector('#crMap')
  await page.waitForFunction(()=>{
   const map=document.getElementById('crMap')
   return map.width===map.clientWidth*Math.min(3,devicePixelRatio)&&map.height===map.clientHeight*Math.min(3,devicePixelRatio)
  },null,{timeout:3000})
  const sound=page.getByRole('button',{name:'Звук в игре'})
  assert.equal(await sound.getAttribute('aria-pressed'),'true')
  await sound.tap()
  assert.equal(await sound.getAttribute('aria-pressed'),'false')
  await sound.tap()
  assert.equal(await sound.getAttribute('aria-pressed'),'true')
  await page.click('#crPack')
  assert(await page.isDisabled('#crPotion'))
  for(const screen of screens){
   await resize(page,screen)
   assert(await page.evaluate(()=>['crSheet','crTorch','crPotion'].every(id=>{
    const el=document.getElementById(id)
    return el.scrollWidth<=el.clientWidth+1
   })),'inventory overflow '+screen)
  }
  await page.click('#crTorch')
  assert(await page.locator('#crPack').evaluate(b=>b.classList.contains('lit')))
  for(const screen of screens){
   await resize(page,screen)
   await check(page,screen)
  }
  await resize(page,portrait)
  const board=await check(page,portrait)
  const tap=offset=>page.touchscreen.tap(board.left+board.width*(.5+offset),board.top+board.height/2)
  await tap(.05)
  await resize(page,landscape)
  assert.match(await page.textContent('#crConfirm'),/5 фт/)
  await page.click('#crConfirm')
  await resize(page,portrait)
  await tap(.16)
  await page.evaluate(()=>{
   Math.random=()=>.999
   const ctx=document.getElementById('crMap').getContext('2d')
   const fill=ctx.fillText
   window.hitLabels=new Set()
   ctx.fillText=function(label,...args){
    if(/−|Промах|Блок/.test(label))window.hitLabels.add(label)
    return fill.call(this,label,...args)
   }
  })
  await page.click('#crConfirm')
  assert.match(await page.textContent('#crHint'),/d20/)
  // Reduced motion retains a stationary number even on a training dummy.
  assert(await page.evaluate(()=>[...window.hitLabels].some(t=>/^Крит! −[0-9]+$/.test(t))))
  assert(await page.isEnabled('#crConfirm'))
  for(const screen of screens){
   await resize(page,screen)
   await check(page,screen)
  }
  await page.waitForFunction(()=>['court','forest','bridge','floors','town','villagers'].every(id=>{
   const img=document.getElementById('art-'+id)
   return img.naturalWidth>0&&img.src.startsWith('data:image/webp')
  }),null,{timeout:5000})
  await resize(page,portrait)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.click('#crFight')
  await page.evaluate(()=>{
   const rolls=[.98,.01]
   Math.random=()=>rolls.shift()??.01
  })
  await page.getByText(/^Страж · КД/).click()
  await page.click('#crEnd')
  assert.match(await page.textContent('#crScene'),/Перемещение/)
  assert(await page.isDisabled('#crEnd')&&await page.isDisabled('#crMaps'))
  await page.waitForFunction(()=>!document.getElementById('crEnd').disabled)
  assert.match(await page.textContent('#crScene'),/Раунд 2.*цель 5 фт/)
  assert(await page.evaluate(()=>window.hitLabels.has('Промах')))
  assert.match(await page.textContent('#crRanged'),/10/)
  await page.evaluate(()=>{
   window.hitLabels.clear()
   const rolls=[.999,.999]
   Math.random=()=>rolls.shift()??.01
  })
  await page.click('#crRanged')
  assert(await page.isDisabled('#crEnd'))
  assert.match(await page.textContent('#crRanged'),/9/)
  await resize(page,landscape)
  assert(await page.isVisible('#crRanged .crAmmo'))
  await resize(page,portrait)
  await page.waitForFunction(()=>!document.getElementById('crEnd').disabled)
  assert(await page.evaluate(()=>[...window.hitLabels].some(t=>t.startsWith('Крит!'))))
  await page.click('#crFight')
  await page.getByText('Вернуться на карту',{exact:true}).click()
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.click('#crFight')
  await page.getByText('Два противника',{exact:true}).click()
  await page.getByText(/^Страж · КД/).click()
  assert.match(await page.textContent('#crScene'),/цель №1/)
  await page.click('#crFight')
  await page.locator('button.crChoice').filter({hasText:'Цель · Страж №2'}).click()
  assert.match(await page.textContent('#crScene'),/цель №2/)
  await page.click('#crEnd')
  assert.match(await page.textContent('#crScene'),/Раунд 2/)
  await page.click('#crFight')
  assert(await page.locator('#crInfo').evaluate(node=>node.scrollWidth<=node.clientWidth+1))
  await page.getByText('Вернуться на карту',{exact:true}).click()
  await page.click('#crMaps')
  assert(await page.isChecked('#crGrid'))
  await page.uncheck('#crGrid')
  await page.locator('.crPlace').filter({hasText:'Солнечная поляна'}).click()
  await resize(page,portrait)
  assert.match(await page.textContent('#crScene'),/Солнечная поляна/)
  const glade=await check(page,portrait)
  await page.touchscreen.tap(glade.left+glade.width*.59,glade.top+glade.height/2)
  assert.match(await page.textContent('#crConfirm'),/5 фт/)
  await page.click('#crConfirm')
  await page.click('#crMaps')
  assert(!await page.isChecked('#crGrid'))
  await page.check('#crGrid')
  await page.locator('.crPlace').filter({hasText:'Каменный мост'}).click()
  await page.click('#crAll')
  for(const screen of screens){
   await resize(page,screen)
   await check(page,screen)
  }
  await page.click('#crMaps')
  await page.locator('.crPlace').filter({hasText:'Тихая Пристань'}).click()
  for(const screen of screens){
   await resize(page,screen)
   await check(page,screen)
   assert.equal(await page.locator('#crTownPins button:visible').count(),3)
  }
  await resize(page,portrait)
  await page.click('[data-place=board]')
  await page.click('[data-action=take][data-job=delivery]')
  await page.click('#crSheet>button')
  await page.click('[data-place=shop]')
  await page.click('[data-action=pickup]')
  await page.click('#crSheet>button')
  await page.click('[data-place=inn]')
  await page.click('[data-action=deliver]')
  await page.click('#crSheet>button')
  await page.click('#crFight')
  await page.click('[data-action=claim][data-job=delivery]')
  assert.match(await page.innerText('.crPurse'),/Серебро 23/)
  await page.click('#crSheet>button')
  await page.click('[data-place=shop]')
  await page.click('[data-action=restock]')
  assert.match(await page.innerText('.crVillage'),/в запасе 14/)
  await page.click('#crSheet>button')
  await page.click('#crHeroes')
  await page.getByRole('button',{name:'Создать героя'}).click()
  await page.fill('#crName','Ирвинг')
  await page.locator('#crPage select').nth(1).selectOption('2')
  await page.click('#crPage .crPickMagic')
  for(const screen of screens){
   await resize(page,screen)
   assert(await page.locator('#crInfo').evaluate(node=>node.scrollWidth<=node.clientWidth+1),'spellbook '+screen)
  }
  await resize(page,portrait)
  await page.fill('.spellFilters input','fire bolt')
  await page.getByRole('button',{name:'Убрать Огненный снаряд'}).click()
  await page.fill('.spellFilters input','БРЫЗГИ')
  await page.getByRole('button',{name:'Выбрать Брызги кислоты'}).click()
  await page.click('.spellActions .crGold')
  await page.getByRole('button',{name:'Создать и войти'}).click()
  await page.click('#crFight')
  await page.getByText(/^Страж · КД/).click()
  for(const screen of screens){
   await resize(page,screen)
   await check(page,screen)
  }
  await resize(page,portrait)
  await page.click('#crMagic')
  await page.selectOption('#crInfo select','0')
  assert(await page.locator('.crChoice').filter({hasText:'Брызги кислоты'}).isVisible())
  await page.locator('.crChoice').filter({hasText:'Ледяной луч'}).click()
  assert(await page.isDisabled('#crRanged'))
  await page.click('#crHome')
  assert(await page.isVisible('#home'))
  assert.equal(await tint(),homeTint)
  assert.deepEqual(errors,[])
  console.log('Mobile checks passed on',screens.length,'viewport configurations')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
