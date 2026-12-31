'use strict'
const Yard=(()=>{
 function board(){
  const tiles=new Map()
  const posts=[[2,0,12],[-3,-2,10],[4,-3,15],[-4,3,13],[3,3,16]]
  for(let r=-5;r<=5;r++)for(let col=-7;col<=7;col++){
   const q=col-Math.floor(r/2),id=q+','+r
   const ac=posts.find(([x,y])=>x===col&&y===r)?.[2]
   tiles.set(id,{q,r,id,x:Math.sqrt(3)*(q+r/2),y:r*1.5,seed:1000+col*41+r*13,
    wall:Math.abs(r)===5||Math.abs(col)===7||!!ac,ac,relic:-1})
  }
  return tiles
 }
 function weapon(hero,mods,feet){
  const [str,dex,,int]=mods
  const [name,die,mod,reach]=[
   ['Длинный меч',8,str,5],
   feet===5?['Короткий меч',6,Math.max(str,dex),5]:['Длинный лук',8,dex,150],
   ['Огненный снаряд',10,int,120],
   ['Булава',6,str,5]
  ][hero.job]
  return {name,die,reach,bonus:2+mod,damage:hero.job===2?0:mod,savage:hero.race===3&&reach===5}
 }
 function attack(w,ac,roll=n=>1+Math.floor(Math.random()*n)){
  const d20=roll(20),total=d20+w.bonus,crit=d20===20
  const hit=crit||(d20!==1&&total>=ac)
  const dice=Array.from({length:hit?(crit?(w.savage?3:2):1):0},()=>roll(w.die))
  return {d20,total,hit,crit,dice,damage:hit?Math.max(0,dice.reduce((a,b)=>a+b,w.damage)):0}
 }
 // Paint once in world coordinates. The hex overlay and pieces stay sharp at any zoom.
 function terrain(){
  const canvas=document.createElement('canvas'),k=64
  canvas.width=28*k;canvas.height=20*k
  const c=canvas.getContext('2d')
  c.scale(k,k);c.translate(14,10)
  let seed=321
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  const sage=['#58693f','#718348','#94a958','#afad66']
  rect(-12,-8,24,16,'#403d3b')
  const sand=c.createRadialGradient(0,0,2,0,0,13)
  sand.addColorStop(0,'#e2c58b');sand.addColorStop(.62,'#c4a26d');sand.addColorStop(1,'#847457')
  rect(-11.55,-6.85,23.95,13.7,sand)
  for(let i=0;i<6300;i++){
   const x=rand()*24-11.55,y=rand()*13.7-6.85
   const border=Math.min(11.9-Math.abs(x-.4),6.8-Math.abs(y))
   if(border<rand()**3*1.3)rect(x,y,.06+rand()*.15,.04+rand()*.14,sage[i%4])
   else rect(x,y,.02+rand()*.1,.02+rand()*.04,i%2?'#fff3b62e':'#553f3128')
  }
  for(const r of [2.7,2.82,5.85]){
   c.strokeStyle='#fff1bd59';c.lineWidth=.04;c.beginPath();c.arc(0,0,r,0,7);c.stroke()
  }
  for(const side of [-1,1]){
   for(let i=0;i<23;i++)for(let j=0;j<4;j++){
    const y=side*(5.65+j*.35)
    rect(i-11.5+j%2*.5,y,.96,.32,['#948673','#ac9c84','#827764'][Math.floor(rand()*3)])
   }
  }
  function wall(length){
   rect(-length/2,-.9,length,1.85,'#39343a')
   rect(-length/2,.94,length,.48,'#281d234d')
   for(let j=0;j<4;j++)for(let i=0;i<length;i++){
    const x=i-length/2+j%2*.47,y=j*.42-.85
    rect(x,y,.95,.38,['#686773','#777579','#858382','#706e70'][Math.floor(rand()*4)])
    rect(x,y,.95,.055,'#bcb1a0')
   }
   for(let x=-length/2;x<length/2;x+=1.5){
    rect(x,-.59,.91,.96,'#32313a');rect(x,-.68,.9,.8,'#aba59b');rect(x+.07,-.6,.76,.65,'#817e79')
   }
  }
  for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);c.translate(0,i%2?-12:-7.7);wall(i%2?17:26);c.restore()}
  for(const side of [-1,1]){
   c.save();if(side===1)c.rotate(Math.PI)
   rect(-1.9,-8.65,3.8,2.1,'#292633')
   for(let i=0;i<10;i++)rect(-1.74+i*.35,-8.4,.32,1.7,i%2?'#875235':'#77442b')
   for(const y of [-8.2,-7.1])rect(-1.8,y,3.6,.14,'#39353a')
   rect(-.05,-8.55,.1,1.9,'#221d22')
   for(const x of [-7,-3,3,7]){
    rect(x-.58,-7.93,1.16,2.17,'#4c313055')
    rect(x-.48,-7.96,.96,2,'#842934')
    rect(x-.34,-7.96,.68,1.86,'#b73b41')
    rect(x-.68,-7.94,1.36,.11,'#ebbc6a')
    c.save();c.translate(x,-6.91);c.rotate(.785);rect(-.22,-.22,.44,.44,'#ffd77c');c.restore()
   }
   c.restore()
  }
  return canvas
 }
 function dummy(c){
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  function disk(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
  disk(.09,.27,.59,'#33212855')
  box(-.46,.39,.92,.21,'#49291c');box(-.12,-.82,.24,1.34,'#613a24')
  box(-.78,-.48,1.56,.25,'#49281b');box(-.74,-.45,1.48,.11,'#bf854d')
  disk(0,-.8,.34,'#513320');disk(0,-.83,.28,'#edba5e')
  box(-.18,-.89,.07,.08,'#472a21');box(.11,-.89,.07,.08,'#472a21')
  box(-.27,-.65,.54,.13,'#ad2e29')
  for(const [r,col] of [[.5,'#4e281f'],[.44,'#f4ca73'],[.36,'#ac3125'],[.26,'#fff0bd'],[.14,'#bc3520']])disk(0,-.09,r,col)
 }
 return {board,weapon,attack,terrain,dummy}
})()
