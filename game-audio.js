'use strict'
// One mono sound bank. Times in seconds include a short gap between cuts.
const GameAudio=(()=>{
 const clips={
  left:[0,.18],right:[.22,.18],swing:[.44,.26],strike:[.74,.36],
  bow:[1.14,.36],thunk:[1.54,.30],spell:[1.88,.76],burst:[2.68,.50]
 }
 function create(root,button,visible){
  const key='ritm-game-sound',playing=new Set()
  let enabled=true,context,buffer,loading,foot=0,lastStep=-Infinity,lastQuick=-Infinity
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function render(){
   button.setAttribute('aria-pressed',String(enabled))
   button.title=enabled?'Выключить звук':'Включить звук'
  }
  function stop(){
   for(const node of playing)node.stop()
   playing.clear()
   lastStep=lastQuick=-Infinity
  }
  function pause(){
   stop()
   if(context?.state==='running')context.suspend().catch(()=>{})
  }
  // Start or resume directly from a gesture, before awaiting any I/O on iOS.
  function unlock(){
   if(!enabled||!visible())return
   try{
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    context??=new Context()
    if(context.state!=='running')context.resume().catch(()=>{})
    if(!loading&&!buffer){
     loading=fetch(button.dataset.sounds).then(r=>r.arrayBuffer())
      .then(data=>context.decodeAudioData(data))
      .then(audio=>{buffer=audio})
      .catch(()=>{loading=null})
    }
   }catch{} // An unavailable audio device must not interrupt combat.
  }
  function ready(){
   return enabled&&buffer&&context?.state==='running'&&visible()
  }
  function play(name,volume,rate=1,delay=0){
   if(!ready())return
   const [offset,length]=clips[name]
   const source=context.createBufferSource(),level=context.createGain()
   source.buffer=buffer
   source.playbackRate.value=rate
   level.gain.value=volume
   source.connect(level)
   level.connect(context.destination)
   source.onended=()=>{
    playing.delete(source)
    source.disconnect()
    level.disconnect()
   }
   playing.add(source)
   source.start(context.currentTime+delay,offset,length)
  }
  function step(enemy=false){
   // An instant route in reduced motion should not play every step at once.
   if(!ready()||context.currentTime-lastStep<.08)return
   lastStep=context.currentTime
   foot=1-foot
   play(foot?'left':'right',enemy ? .25:.32,enemy ? .86:1)
  }
  function launch(fx){
   const enemy=fx.source==='foe'
   switch(fx.style){
    case 'slash':play('swing',.42,enemy ? .91:1.06);break
    case 'arrow':play('bow',.61,enemy ? .92:1);break
    case 'aura':play('spell',.45,fx.heal?1.21:.96);break
    case 'lightning':play('spell',.48,1.37);break
    case 'spell':play('spell',.5,fx.kind==='огонь' ? .84:fx.kind==='холод'?1.22:1);break
    default:play('swing',.4,fx.style==='axe' ? .78:1.3)
   }
  }
  function impact(fx,delay=0){
   if(fx.miss||fx.amount==null||fx.heal)return
   const volume=fx.crit ? .73:.58
   if(!fx.amount)play('strike',.36,1.38,delay)
   else if(fx.style==='spell'||fx.style==='lightning')play('burst',volume,fx.kind==='огонь' ? .86:1.13,delay)
   else if(fx.style==='slash'&&fx.target!=='dummy')play('strike',volume,fx.crit ? .8:1,delay)
   else play('thunk',volume,fx.crit ? .83:1,delay)
  }
  function instant(fx){
   if(!ready()||context.currentTime-lastQuick<.08)return
   lastQuick=context.currentTime
   launch(fx)
   impact(fx,.095)
  }
  button.onclick=()=>{
   enabled=!enabled
   try{localStorage.setItem(key,enabled?'on':'off')}catch{}
   render()
   if(enabled)unlock()
   else pause()
  }
  root.addEventListener('click',event=>{
   if(!button.contains(event.target))unlock()
  },true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  window.addEventListener('pagehide',pause)
  render()
  return {unlock,stop,pause,step,launch,impact,instant}
 }
 return {create}
})()
