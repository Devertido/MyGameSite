// After npm run build, with playwright-core and a Chromium browser installed.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')

async function run(){
 const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined})
 try{
  const p=await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>r.request().isNavigationRequest()?
   r.fulfill({path:path.join(__dirname,'../dist/index.html'),contentType:'text/html'}):r.abort())
  // Inspect actual decoded samples and scheduled starts without replacing Web Audio.
  await p.addInitScript(()=>{
   const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop
   window.cues=[]
   window.stopped=0
   proto.start=function(time,offset,length){
    const b=this.buffer
    const samples=b.getChannelData(0).subarray(Math.round(offset*b.sampleRate),Math.round((offset+length)*b.sampleRate))
    if(!samples.some(x=>Math.abs(x)>.01))throw Error('Silent sound at '+offset)
    cues.push(offset)
    return start.call(this,time,offset,length)
   }
   proto.stop=function(){window.stopped++;return stop.call(this)}
  })
  await p.goto('https://ritm.test/')
  await p.evaluate(async()=>{
   const data={}
   for(const [name,job] of [['Кай',2],['Мира',1]]){
    data['hero:'+uid()]={...Realm.preset(job),name,sub:0,method:'standard'}
   }
   if(!await updateExtras(data,$('crStatus')))throw Error('Test hero')
  })
  const tap=id=>p.click('#'+id)
  const wait=()=>p.waitForFunction(()=>!$('crEnd').disabled)
  const sound=()=>p.getAttribute('#crSound','aria-pressed')
  const clips=()=>p.evaluate(()=>cues)
  async function fight(name){
   await p.locator('#crPage .crPanel').filter({hasText:name}).first().getByText('Продолжить').click()
   await p.evaluate(()=>Math.random=()=>.53)
   await tap('crFight')
   await p.getByText(/^Страж · КД/).click()
   await wait()
  }
  await p.click('[aria-controls=crypt]')
  await fight('Кай')
  await tap('crRanged');await wait()
  assert.deepEqual(await clips(),[1.88,2.68])
  await p.evaluate(()=>Math.random=()=>.8)
  await tap('crEnd');await wait()
  const before=await clips()
  assert(before.includes(0)&&before.includes(.22))
  assert.deepEqual(before.slice(-2),[.44,.74])
  await tap('crSound')
  assert.equal(await sound(),'false')
  await tap('crMelee');await wait()
  assert.deepEqual(await clips(),before)
  await tap('crHeroes')
  await p.reload()
  await p.click('[aria-controls=crypt]')
  assert.equal(await sound(),'false')
  await fight('Мира')
  await tap('crSound')
  await tap('crRanged');await wait()
  assert.deepEqual(await clips(),[1.14,1.54])
  await tap('crHeroes')
  await fight('Кай')
  // Switch off while the spell is flying. Stop the tail and suppress impact.
  await tap('crRanged')
  await p.waitForFunction(()=>cues.includes(1.88))
  await p.evaluate(()=>$('crSound').click())
  await wait()
  assert(await p.evaluate(()=>stopped>0))
  assert.deepEqual(await clips(),[1.14,1.54,1.88])
  assert.deepEqual(errors,[])
  console.log('Game sound and mute checks passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
