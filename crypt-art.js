'use strict'
function cryptPainter(canvas){
 const c=canvas.getContext('2d'),unit=32,W=352,H=288
 const ink='#100f21',slate='#363b52'
 c.imageSmoothingEnabled=false
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
 const glow=(x,y,r,a,b)=>{
  const g=c.createRadialGradient(x,y,1,x,y,r)
  g.addColorStop(0,a);g.addColorStop(1,b)
  box(x-r,y-r,r*2,r*2,g)
 }
 const offset=(x,y,fn)=>{c.save();c.translate(Math.round(x),Math.round(y));fn();c.restore()}
 const frame=(x,y,w,h,dark,light,middle)=>{
  box(x,y,w,h,dark);box(x+1,y+1,w-2,h-3,light);box(x+1,y+3,w-2,h-5,middle)
 }
 function sprite(rows,colors,x,y,scale=1){
  rows.forEach((row,j)=>[...row].forEach((k,i)=>{if(colors[k])box(x+i*scale,y+j*scale,scale,scale,colors[k])}))
 }
 const bodies=[
  ['...kkkkkk...','..kssssssk..','.kswwssggsk.','.ksggyyggsk.','.kskkkkkksk.','.kskceceksk.','..kgkcckgk..','.kbssssssbk.','ksswggggsssk','kgbsgyygsbgk','.kksbyybskk.','..kggkkggk..','..kkk..kkk..'],
  ['.....kk.....','...kkllkk...','..kllaaadk..','.klaadddadk.','.kadkkkkkdk.','kadkcecekadk','kadkcccckadk','.kddaaadddk.','kkaabbbbaakk','kcdabybbadck','.kkbbbybbkk.','..kbbkkbbk..','..kkk..kkk..'],
  ['......kk....','.....klak...','....klaak...','...klaadak..','..klyyyyyyk.','kkllllaaaakk','..kdkeekkdk.','..kdccccadk.','.kladyyadak.','kcaadyydaack','.kadybbydak.','kadddkkdddak','kkkkk..kkkkk'],
  ['....kkkk....','..kkwwwwkk..','.kwwyyyywwk.','.kwywwywwyk.','.kwkcccckwk.','.kskceceksk.','..kskccksk..','.kywwyywwyk.','kswssyysswsk','kcywwwwwwyck','.kkwybbywkk.','..kwykkwyk..','..kkk..kkk..']
 ]
 const bones=[
  '...kkkkkk...','..kwwwwwwk..','.kwwwwwsswk.','.kwkkkkkkwk.','.kwkrkkrkwk.','.kswwkkwwsk.','..kswsswsk..','...kwwwwk...','.kkkkttkkkk.','kwkwswwswkwk','kskwkkkkwksk','.kkswwwwskk.','..kwskkswk..','..kkk..kkk..'
 ]
 const corpse=['....kkkk....','..kkgggrkk..','.kgllggggdk.','.kglgggggdk.','.kgkekgkekk.','.kdgggddgdk.','..kdkwwkkk..','.kbbggggbbk.','kgbdbbdbbdgk','kdgbbbrbbgdk','.kkddbdbdkk.','..kgdkkbdk..','..kkk..kkk..']
 function actor(job,race,type,selected,hit,dir){
  const enemy=type!==undefined
  box(-11,9,22,5,'#0a0b16b0');box(-8,8,16,8,'#0a0b1677')
  if(selected){
   const col=enemy?'#ff9578':'#87ffcf'
   for(const d of [-1,1])for(const v of [-1,1]){
    box(d===1?10:-16,v===1?14:-15,7,2,col);box(d===1?15:-16,v===1?9:-15,2,7,col)
   }
  }
  const colors={k:ink,w:'#fff5d7',s:'#adbdce',g:'#60748c',y:'#f8bd51',c:['#edab78','#ffe3bf','#bf784d','#91c480'][race],e:'#172233',b:'#734537',l:'#64deca',a:'#239787',d:'#264b65'}
  if(job===2)Object.assign(colors,{l:'#d4acff',a:'#8a65dd',d:'#483578',e:'#a9ffff'})
  if(hit)for(const k in colors)if(k!=='k')colors[k]='#fff4cd'
  if(enemy){
   if(type===1)sprite(corpse,{...colors,e:'#ffcc43',r:'#cc6758',l:'#d4ee88',g:'#7cb677',d:'#3b6551',b:'#765466'},-12,-14,2)
   else{
    if(type===3){box(-12,-6,24,20,'#8b2b4e');box(-14,6,28,6,'#b74247')}
    sprite(bones,{...colors,t:'#aa8677',r:'#ff574e',w:type===3?'#ffce82':'#fff0c9',s:'#bd9990'},-12,-15,2)
    if(type===3){
     box(-9,-14,18,5,'#cf702f')
     for(let i=-1;i<=1;i++)box(i*7-2,-17,4,6,'#ffdb6b')
     box(-2,-12,4,3,'#da3754')
    }
    if(type===2){box(-9,-13,18,4,'#803e47');box(-5,-15,11,3,'#a74c55')}
   }
  }else{
   sprite(bodies[job],colors,-12,-13,2)
   if(race===2){box(-4,-1,8,4,'#be6736');box(-2,3,4,2,'#dd8a42')}
   if(race===1){box(-12,-4,4,2,colors.c);box(8,-4,4,2,colors.c)}
   if(race===3){box(-4,-2,2,3,'#fff4be');box(2,-2,2,3,'#fff4be')}
  }
  if(type===1)return
  c.save();c.scale(dir,1)
  if(type===2||!enemy&&job===1){
   box(9,-7,1,18,'#e3deb5');box(10,-6,2,16,'#9d552e');box(12,-4,2,12,'#efb65b');box(14,-1,2,6,'#ffc875')
   box(5,1,12,1,'#f9e3b4')
  }else if(!enemy&&job>=2){
   box(10,-8,3,21,'#71412e');box(10,-8,1,19,'#ffc76c')
   box(8,-10,7,6,'#e69738');box(9,-12,5,7,job===2?'#9dfcff':'#ffe285')
   box(10,-11,2,4,'#fff')
   if(job===3)box(7,-9,9,2,'#ffefb7')
  }else{
   box(9,-10,5,15,ink);box(10,-9,3,11,enemy?'#b3a3ac':'#7bddff');box(10,-7,1,9,'#fff')
   box(11,-11,1,3,'#fff');box(7,2,9,2,'#e6a54b');box(10,4,3,5,'#784735')
   if(!enemy||type===3){
    frame(-15,0,10,10,ink,'#ffe57e',enemy?'#963454':'#3774af')
    box(-13,8,6,3,'#fdb556');box(-11,3,2,5,'#ffda71')
   }
  }
  c.restore()
 }
 let terrain,terrainKey
 function environment(s){
  const key=s.room%5
  if(terrainKey===key)return
  terrainKey=key
  let seed=key*971+42
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor((seed/4294967296)*n)}
  const floor=['#403347','#363951','#303f4e','#3e354f','#364649'][key]
  const edge=['#745570','#545775','#456474','#6b567e','#56716d'][key]
  box(0,0,W,H,'#111421')
  for(let i=0;i<11;i++)for(let j=0;j<9;j++)offset(i*32,j*32,()=>{
   if(i===0||j===0||i===10||j===8){
    for(let r=0;r<3;r++)for(let col=0;col<2;col++){
     const x=col*16,y=r*10
     frame(x,y,16,11,'#171528',r===0?edge:'#464359',r===0?floor:'#28283a')
     box(x+2+rnd(6),y+4,5,1,'#ffffff0e')
    }
    box(0,28,32,4,'#11111e')
    if(i===0||i===10)box(i===0?29:0,0,3,32,'#11111e')
   }else{
    box(0,0,32,32,'#232436');box(1,1,31,30,edge);box(1,3,30,28,floor)
    box(2,3,29,27,['#11152514','#aaaaff08','#16112621','#2e213619'][rnd(4)])
    for(let l=0;l<9;l++)box(3+rnd(23),3+rnd(24),1+rnd(4),1,l%3?'#1b1e324d':'#a9adb928')
    if(!rnd(4)){for(let t=0;t<6;t++)box(3+t*2,1+t*2+rnd(2),3,2,'#24263b')}
    if(j===1)box(0,0,32,9,'#0d0c204d')
    if(i===1)box(0,0,6,32,'#0d0c203d')
   }
  })
  for(const [x,y] of [[1,1],[9,1],[1,7],[9,7]])offset(x*32,y*32,()=>{
   for(let t=0;t<12;t++)box(rnd(32),rnd(32),2+rnd(4),2,t%2?'#4f7561':'#304944')
   box(10,19,9,2,'#9a8e83');box(9,18,2,4,'#b2a394');box(18,18,2,4,'#b2a394')
  })
  offset(160,0,()=>{
   frame(-6,0,44,32,ink,'#908195',slate);box(0,5,32,26,ink)
   for(let i=0;i<6;i++)box(2+i*5,8,3,21,'#664337')
   for(let i=0;i<2;i++)box(0,10+12*i,32,3,'#2f2832')
   box(13,15,6,6,'#ecb855');box(15,17,2,3,ink)
  })
  for(const [x,y] of Crypt.walls(s))offset(x*32,y*32,()=>{
   box(4,5,30,29,'#08081666')
   frame(1,5,30,26,ink,edge,'#292939')
   frame(5,3,22,23,ink,'#5b5f78','#42415b')
   for(let k=0;k<4;k++)box(7+5*k,10,2,13,'#292639')
   frame(1,-2,30,19,'#1b182a','#8a8a9a','#4c5068')
   frame(4,-3,24,16,'#34334b','#747892',floor)
   box(12,2,8,5,edge);box(14,1,4,7,edge)
  })
  const shade=c.createRadialGradient(176,144,74,176,144,225)
  shade.addColorStop(0,'#120e2400');shade.addColorStop(1,'#09091eb8')
  box(0,0,W,H,shade)
  terrain=document.createElement('canvas')
  terrain.width=W;terrain.height=H;terrain.getContext('2d').drawImage(canvas,0,0)
 }
 function paint(s,hero,moves,focus,time,fx){
  environment(s);c.drawImage(terrain,0,0)
  const tick=Math.floor(time/145)
  for(const [x,y] of [[48,18],[304,18],[16,142],[336,142],[80,270],[272,270]]){
   const flame=(tick+Math.floor(x/12))%4
   glow(x,y,49+flame,'#ff942878','#fd9b2900')
   box(x-3,y,6,10,ink);box(x-5,y,10,3,'#af733b')
   box(x-4,y-8,8,9,'#ef6c26');box(x-3+flame,y-11-flame,4,7,'#ff9e2d')
   box(x-2,y-6,5,7,'#ffed78');box(x,y-4,2,4,'#fff8c9')
   box(x-3+flame,y-15,1,2,'#ffbc52')
  }
  if(s.phase==='won'){box(162,6,28,25,'#b5fadd');glow(176,20,48,'#75fff2cd','#80ffe200')}
  for(const p of moves){
   const x=p.x*32,y=p.y*32
   box(x+1,y+1,30,30,'#2fffc721');box(x+14,y+14,4,4,'#86ffdc91')
  }
  const boss=Crypt.danger(s)
  if(boss){
   for(let x=boss.x-2;x<=boss.x+2;x++)for(let y=boss.y-2;y<=boss.y+2;y++){
    const p={x,y}
    if(Crypt.blocked(s,p)||!Crypt.canHit(s,boss,p,2))continue
    box(x*32+1,y*32+1,30,30,'#ff4c365e')
    for(let i=0;i<3;i++)box(x*32+2+i*4,y*32+27,3,2,'#ff9478')
   }
  }
  const pos=u=>{
   if(fx?.unit!==u)return u
   const i=fx.t*(fx.path.length-1),a=fx.path[Math.floor(i)],b=fx.path[Math.ceil(i)],k=i%1
   return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}
  }
  const draw=(u,enemy)=>{
   const p=pos(u),x=p.x*32+16,y=p.y*32+16
   const active=enemy?u===focus:true
   if(!enemy)glow(x,y,25,'#43f8b953','#43f8b900')
   offset(x,y,()=>{
    const hit=fx?.to&&Crypt.at(u,fx.to)&&fx.t>.35&&fx.t<.62
    actor(s.job,s.race,enemy?u.type:undefined,active,hit,enemy?u.x>s.x?-1:1:focus?.x<s.x?-1:1)
    const max=enemy?u.max:hero.max,hp=enemy?u.hp:Math.max(0,max-s.hurt)
    box(-12,-19,24,4,ink);box(-11,-18,Math.ceil(22*hp/max),2,enemy?'#ff786f':'#58efae')
    if(active){box(-3,-25,7,2,enemy?'#ffb682':'#92ffcb');box(-1,-23,3,2,enemy?'#ffb682':'#92ffcb')}
   })
  }
  if(s.phase!=='lost')draw(s,false)
  Crypt.living(s).forEach(f=>draw(f,true))
  if(fx?.to){
   const x=fx.to.x*32+16,y=fx.to.y*32+15
   if(fx.from&&fx.t>.38){
    for(let i=0;i<9;i++){
     const r=(fx.t-.38)*30
     box(x+r*Math.sin(i*2.4),y+r*Math.cos(i*2.4),2,2,fx.color)
    }
   }
   if(fx.from&&fx.t<.55){
    const a=fx.from.x*32+16,b=fx.from.y*32+15
    for(let i=0;i<8;i++){
     const t=Math.max(0,Math.min(1,fx.t*2)-.04*i)
     box(a+(x-a)*t,b+(y-b)*t,4,3,i<2?'#fff':fx.color)
    }
   }
   c.font='bold 12px sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle=ink
   c.strokeText(fx.label,x,y-fx.t*26);c.fillStyle=fx.color;c.fillText(fx.label,x,y-fx.t*26)
  }
 }
 return paint
}
