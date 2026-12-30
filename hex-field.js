'use strict'
const HexField=(()=>{
 const radius=9,root3=Math.sqrt(3),dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]]
 const key=(q,r)=>q+','+r
 const tiles=new Map()
 const stones=[[-4,0],[4,0],[0,-5],[0,5],[-3,3],[3,-3],[-1,-2],[1,2],[-5,4],[5,-4],[-6,3],[6,-3],[2,-6],[-2,6],[-7,5],[7,-5],[-3,-3],[3,3],[5,2],[-5,-2]]
 const portals=[[-6,1],[5,1],[1,-6]]
 for(let r=-radius;r<=radius;r++)for(let q=-radius;q<=radius;q++){
  const ring=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
  if(ring>radius)continue
  const id=key(q,r),seed=(q+12)*967+(r+9)*313
  const relic=portals.findIndex(([x,y])=>x===q&&y===r)
  const wall=stones.some(([x,y])=>x===q&&y===r)
  const gate=q===0&&r===-9
  tiles.set(id,{id,q,r,ring,x:root3*(q+r/2),y:r*1.5,wall,seed,relic,gate,torch:!wall&&!gate&&relic<0&&(ring===9&&seed%3===0||ring===3&&seed%4===0)})
 }
 const start=tiles.get('0,0')
 function route(from,to){
  if(!from||!to||to.wall)return []
  const queue=[from],via=new Map([[from,null]])
  for(const n of queue){
   if(n===to){
    const path=[]
    for(let t=n;t!==from;t=via.get(t))path.push(t)
    return path.reverse()
   }
   for(const [q,r] of dirs){
    const t=tiles.get(key(n.q+q,n.r+r))
    if(t&&!t.wall&&!via.has(t)){via.set(t,n);queue.push(t)}
   }
  }
  return []
 }
 function view(canvas,info){
  const c=canvas.getContext('2d'),avatar=document.createElement('canvas')
  avatar.width=avatar.height=36
  let hero,store,place=start,seen=0,zoom=1,cx=0,cy=0,w=0,h=0,size=0,focus=true
  let path=[],begin=0,frame=0,drag=null,hover=null
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const screen=t=>[w/2+(t.x-cx)*size,h/2+(t.y-cy)*size]
  const clamp=(value,limit)=>Math.max(-limit,Math.min(value,limit))
  const fit=()=>Math.min(w/34,h/30)
  function resize(){
   if(!hero||!canvas.clientWidth)return
   const dpr=Math.min(devicePixelRatio||1,2)
   w=canvas.clientWidth;h=canvas.clientHeight
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
   c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=false
   draw()
  }
  function poly(points,fill,stroke,width=1){
   c.beginPath()
   points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
   c.closePath()
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  const corners=dirs.map((_,i)=>[Math.cos(i*Math.PI/3-Math.PI/2),Math.sin(i*Math.PI/3-Math.PI/2)])
  function hex(x,y,r,fill,stroke,width){
   poly(corners.map(([a,b])=>[x+a*r,y+b*r]),fill,stroke,width)
  }
  function glow(x,y,r,color){
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,color);g.addColorStop(1,'transparent')
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function crystal(x,y,u,lit){
   const top=[x,y-u],bottom=[x,y+u*.5],mid=[x,y-u*.12],left=[x-u*.41,y-u*.3],right=[x+u*.41,y-u*.3]
   glow(x,y,u*2,lit?'#62ffcd99':'#a16aff99')
   poly([top,left,mid],lit?'#c5ffef':'#e7d6ff')
   poly([top,mid,right],lit?'#61f2df':'#b899ff')
   poly([left,mid,bottom],lit?'#0db1aa':'#8463eb')
   poly([mid,right,bottom],lit?'#117c94':'#5639b3')
  }
  function draw(time=0){
   if(!hero||!w||!h)return
   size=Math.max(23,Math.min(w/13,h/13))*zoom
   if(zoom===0)size=fit()
   const dest=path[0]||place,t=path.length?Math.max(0,Math.min(1,(time-begin)/125)):0
   const position={x:place.x+(dest.x-place.x)*t,y:place.y+(dest.y-place.y)*t}
   if(focus){cx=position.x;cy=position.y}
   if(!zoom){cx=0;cy=0}
   cx=clamp(cx,Math.max(0,17-w/(2*size)));cy=clamp(cy,Math.max(0,15-h/(2*size)))
   const [px,py]=screen(position)
   c.fillStyle='#090e20';c.fillRect(0,0,w,h)
   glow(w*.44,h*.44,Math.max(w,h)*.75,'#30537377')
   for(let i=0;i<140;i++){
    c.fillStyle=i%3?'#99c6fa44':'#9e79ff77';c.fillRect((i*593)%w,(i*i*373)%h,1.5,1.5)
   }
   const visible=[]
   for(const tile of tiles.values()){
    const [x,y]=screen(tile)
    if(x< -2*size||x>w+size*2||y< -size*2||y>h+size*2)continue
    visible.push([tile,x,y])
    const near=dirs.some(([a,b])=>place.q+a===tile.q&&place.r+b===tile.r)
    const floor=['#222d46','#26334d','#2a3753','#27324b','#303950'][tile.seed%5]
    hex(x,y+size*.16,size*.98,'#101627')
    hex(x,y,size*.97,tile.wall?'#171e31':near?'#254857':tile.ring===9?'#21263d':floor,near?'#428781':'#414e68',.9)
    if(tile.seed%4===1)poly([[x-size*.42,y+size*.16],[x-size*.13,y+size*.15],[x+size*.04,y+size*.04],[x-size*.1,y+size*.21]],'#151c304f')
    if(tile.seed%6===1){
     c.fillStyle='#69889077'
     for(let k=0;k<4;k++)c.fillRect(x+size*.55*Math.cos(tile.seed+k*.4),y+size*.35*Math.sin(tile.seed+k),size*.08,size*.06)
    }
    if(path.includes(tile)||tile===hover&&!tile.wall)hex(x,y,size*.87,'#47d9bd25','#6be8d1',1.5)
    if(tile.relic>=0||tile.gate)hex(x,y,size*.77,'#151c35',tile.gate?'#ecba65':'#b594fd',1.8)
   }
   glow(px,py,size*3,'#33bda535')
   for(const [tile,x,y] of visible){
    c.save();c.translate(x,y);c.scale(size,size)
    if(tile.wall){
     hex(0,.1,.84,'#0d1525')
     hex(0,.02,.72,'#464960','#766f82',.03)
     for(const a of [-.45,-.15,.15,.45]){
      c.fillStyle=a<0?'#34364e':'#282c41';c.fillRect(a-.13,-.87,.26,1.03)
     }
     hex(0,-.58,.78,'#1a2035')
     hex(0,-.76,.78,'#545b73','#797e98',.038)
     hex(0,-.76,.52,'#353f58','#9493ab',.025)
     if(tile.seed%3===0)hex(0,-.76,.19,'#79bdcc')
    }else if(tile.torch){
     glow(0,-.18,1.75,'#ff974277')
     hex(0,.08,.39,'#1c1826','#ba8254',.05)
     poly([[-.18,0],[-.3,-.38],[-.1,-.77],[0,-.47],[.23,-.97],[.32,-.33],[.13,0]],'#ffa338')
     poly([[-.1,0],[.09,-.53],[.15,0]],'#fff5ad')
    }else if(tile.relic>=0)crystal(0,0,.95,seen&(1<<tile.relic))
    else if(tile.gate){
     const lit=seen===7
     glow(0,0,1.6,lit?'#ffdb6899':'#8665e199')
     for(let i=0;i<3;i++)hex(0,-.14*i,.72-i*.12,'#172038',lit?'#ffe698':'#9176c8',.06)
     if(lit)crystal(0,-.1,.58,true)
    }
    c.restore()
   }
   const u=size*1.45
   hex(px,py,size*.92,'#418c8a4d','#94f9d8',2)
   c.drawImage(avatar,px-u*.5,py-u*.61-Math.sin(t*Math.PI)*size*.12,u,u)
  }
  function note(message){
   const n=seen.toString(2).split('1').length-1
   info(n,message||(place.gate&&seen===7?'Врата зажглись. Храм исследован!':seen===7?'Вернитесь к золотым вратам на севере.':'Коснитесь клетки. Найдите три кристалла.'))
  }
  function arrive(){
   place=path.shift()
   if(place.relic>=0)seen|=1<<place.relic
   try{localStorage.setItem(store,JSON.stringify([place.id,seen]))}catch{note('Не удалось сохранить позицию.');return}
   note()
  }
  function tick(time){
   if(!hero)return
   if(time-begin>=125&&path.length){arrive();begin=time}
   draw(time)
   frame=path.length?requestAnimationFrame(tick):0
  }
  function go(t){
   if(!hero||!t)return
   if(t.wall){note('Здесь колонна. Выберите другую клетку.');return}
   path=route(place,t)
   focus=true;hover=null;begin=performance.now()
   cancelAnimationFrame(frame)
   if(reduced.matches)while(path.length)arrive()
   tick(begin)
  }
  function locate(e){
   const b=canvas.getBoundingClientRect()
   let best=size*size,node=null
   for(const tile of tiles.values()){
    const [x,y]=screen(tile),d=(x-e.clientX+b.left)**2+(y-e.clientY+b.top)**2
    if(d<best){best=d;node=tile}
   }
   return node
  }
  canvas.onpointerdown=e=>{
   if(!e.isPrimary)return
   canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,cx,cy,moved:false}
  }
  canvas.onpointermove=e=>{
   if(!e.isPrimary)return
   if(!drag){
    if(e.pointerType==='mouse'){hover=locate(e);draw(performance.now())}
    return
   }
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>6)drag.moved=true
   if(drag.moved&&zoom){
    focus=false;cx=drag.cx-dx/size;cy=drag.cy-dy/size;draw(performance.now())
   }
  }
  canvas.onpointerup=e=>{
   if(!drag||!e.isPrimary)return
   if(!drag.moved)go(locate(e))
   drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onpointerleave=()=>{hover=null;draw(performance.now())}
  new ResizeObserver(resize).observe(canvas)
  return {
   open(id,h){
    hero=h;store='ritm-map-'+id;place=start;seen=0;zoom=1;focus=true;path=[];hover=null
    try{
     const [loc,n]=JSON.parse(localStorage.getItem(store)||'[]')
     if(tiles.has(loc)&&!tiles.get(loc).wall)place=tiles.get(loc)
     if(Number.isInteger(n)&&n>=0&&n<=7)seen=n
    }catch{}
    drawPawn(avatar,h)
    resize();note()
   },
   close(){hero=null;cancelAnimationFrame(frame);path=[];drag=null;c.clearRect(0,0,w,h)},
   scale(d){zoom=d===0?0:Math.min(2,Math.max(.55,(zoom||.55)+d));draw(performance.now())},
   center(){focus=true;zoom=1;draw(performance.now())},
   move(i){const [a,b]=dirs[i];go(tiles.get(key(place.q+a,place.r+b)))}
  }
 }
 return {view,route,tiles,start}
})()
