'use strict'
// Short, deterministic canvas effects in map coordinates. Visuals never roll dice.
const CombatFX=(()=>{
 const pi=Math.PI,tau=pi*2,clamp=x=>Math.max(0,Math.min(1,x))
 const hues={огонь:'#ff772c',холод:'#5be5ff',электричество:'#95bfff',силовой:'#ae80ff',
  психический:'#f184ff',некротический:'#cf75ff',излучение:'#ffe080',яд:'#9ce557',кислота:'#c3ff58',звук:'#70edee'}
 function plan(action,cells){
  const self=action.source!=='foe'&&action.target!=='foe'&&action.target!=='dummy'
  const magic=action.spell||action.ranged&&!action.projectile&&hues[action.kind]
  const style=self?'aura':action.kind==='электричество'?'lightning':magic?'spell':
   action.ranged?action.projectile||'arrow':'slash'
  const color=action.heal?'#5df7ae':hues[action.kind]||(style==='spell'||self?'#ab96ff':action.source==='foe'?'#ff7355':'#ffce72')
  const impact=style==='slash'?205:self?240:Math.min(535,220+cells*36)
  return {...action,style,color,impact,duration:impact+175}
 }
 function pose(fx,ms,screen,u){
  const [a,b]=screen(fx.from),[x,y]=screen(fx.to)
  const dx=x-a,dy=y-b,len=Math.hypot(dx,dy)||1
  const t=clamp(ms/fx.impact),p=clamp((ms-fx.impact)/(fx.duration-fx.impact))
  const reach=Math.min(len*.32,u*.41)
  const thrust=fx.style==='slash'?reach*(t<.28?-Math.sin(t*pi/.56)*.27:
   (.5-.5*Math.cos((t-.28)*pi/.72))*(1-p)**2):0
  const recoil=fx.miss||!fx.amount||fx.heal?0:Math.sin(p*pi)*(1-p)*u*(fx.crit ? .34:.19)
  const hero=fx.source==='foe'?recoil:thrust,foe=fx.source==='foe'?thrust:recoil
  return {fx,t,p,u,len,angle:Math.atan2(dy,dx),a,b:b-u*.13,x,y:y-u*.13,
   hx:hero*dx/len,hy:hero*dy/len,ex:foe*dx/len,ey:foe*dy/len}
 }
 function paint(c,{fx,t,p,u,len,angle,a,b,x,y}){
  const {style,color,miss}=fx
  const scale=Math.max(25,Math.min(78,u))
  const disk=(x,y,r,fill)=>{
   c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  const glow=(x,y,r)=>{
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,'#fffffff2');g.addColorStop(.25,color+'db');g.addColorStop(1,color+'00')
   disk(x,y,r,g)
  }
  function line(points,stroke,width){
   c.beginPath()
   for(const [x,y] of points)c.lineTo(x,y)
   c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
  }
  function polygon(points,fill){
   c.beginPath()
   for(const [x,y] of points)c.lineTo(x,y)
   c.closePath();c.fillStyle=fill;c.fill()
  }
  function seal(x,y,r,rotation,opacity){
   c.save();c.translate(x,y);c.rotate(rotation);c.globalAlpha=opacity
   c.lineWidth=1.4;c.strokeStyle=color
   c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
   for(let i=0;i<6;i++){
    c.rotate(tau/6)
    line([[r,0],[r*.4,-r*.69],[r*.5,-r*.866]],'#fff6df',1)
    disk(r,0,1.9,color)
   }
   c.restore()
  }
  c.save()
  c.lineJoin=c.lineCap='round'
  if(style==='aura'){
   seal(x,y,scale*(.42+.21*t+.17*p),t*.75+p*.35,1-p)
   glow(x,y,scale*(.15+.34*t)*(1-.95*p))
  }else if(style==='slash'){
   const reach=Math.min(scale*.89,len*.73)
   const swing=clamp((t-.17)/.83),spin=swing*2.12-1.29+.67*p
   c.save();c.translate(x-Math.cos(angle)*reach*.63,y-Math.sin(angle)*reach*.63)
   c.rotate(angle+spin);c.globalAlpha=(1-p)*clamp(t*3)
   // A tapered blade trail swept around the attacker's hand.
   for(const [r,w,fill] of [[1,.27,color+'bd'],[.96,.09,'#fffceb']]){
    const arc=[]
    for(let i=0;i<=18;i++){
     const z=i/18,v=(z-1)*1.95*swing
     arc.push([Math.cos(v)*r*reach,Math.sin(v)*r*reach])
    }
    for(let i=18;i>=0;i--){
     const z=i/18,v=(z-1)*1.95*swing,d=reach*(r-w*z)
     arc.push([Math.cos(v)*d,Math.sin(v)*d])
    }
    polygon(arc,fill)
   }
   line([[0,0],[reach,0]],'#533126',4)
   line([[0,0],[reach,0]],'#fffbea',2)
   glow(reach,0,scale*.14)
   c.restore()
  }else{
   const magic=style==='spell'||style==='lightning'
   const f=clamp((t-.17)/.83),flight=miss?f+p*.32:f
   const rise=Math.min(scale*.75,len*.145)*(magic ? .55:1)
   const drift=miss?Math.min(scale*.54,len*.33):0
   const shots=fx.shots||1
   const fanOffset=i=>(i-(shots-1)/2)*Math.min(scale*.46,scale*3/shots,len*.9/shots)
   const center=Math.floor(shots/2)
   const point=(q,fan=fanOffset(center))=>{
    const arc=4*q*(1-q),offset=q*drift+fan*arc
    return [a+(x-a)*q-Math.sin(angle)*offset,b+(y-b)*q+Math.cos(angle)*offset-rise*arc]
   }
   const [tx,ty]=point(flight)
   if(magic)seal(a,b,scale*(.2+.2*clamp(t*4)),t*1.5,(1-p)*.92)
   c.save();c.globalAlpha=(1-p)*clamp(t*5)
   if(style==='lightning'){
    const bolt=[[a,b]]
    for(let i=1;i<13;i++){
     const jitter=Math.sin(i*17+Math.floor(t*9))*scale*.115
     bolt.push([a+(tx-a)*i/13-Math.sin(angle)*jitter,b+(ty-b)*i/13+Math.cos(angle)*jitter])
    }
    bolt.push([tx,ty])
    line(bolt,color+'75',7);line(bolt,'#eaffff',2.3);glow(tx,ty,scale*.26)
   }else{
    const tail=Math.min(.88,scale*1.75/len)
    // One simultaneous volley, with one shared damage number.
    for(let i=0;i<shots;i++){
     if(i===center)continue
     const fan=fanOffset(i)
     const [sx,sy]=point(flight,fan)
     for(let j=0;j<6;j++){
      const q=Math.max(0,flight-tail*j/9)
      line([point(q,fan),point(Math.max(0,q-tail/9),fan)],color,scale*(.1-j*.015))
     }
     glow(sx,sy,scale*.24)
     disk(sx,sy,scale*.05,'#fff')
    }
    if(magic){
     const curve=Array.from({length:9},(_,i)=>point(Math.max(0,flight-tail*i/10)))
     line(curve,'#33104480',scale*.21)
    }
    for(let i=1;i<=12;i++){
     const q=Math.max(0,flight-tail*i/12)
     const [sx,sy]=point(q)
     c.globalAlpha=(1-p)*(1-i/13)*clamp(t*5)
     line([[sx,sy],point(Math.max(0,flight-tail*(i-1)/12))],magic?color:'#fff0b5',magic?scale*(.19-i*.013):2.4)
     if(magic)disk(sx+Math.sin(i*9+t*4)*scale*.13,sy+Math.cos(i*4+t*6)*scale*.13,1.5,'#fffeec')
    }
    c.globalAlpha=(1-p)*clamp(t*5)
    if(magic){
     glow(tx,ty,scale*.48)
     disk(tx,ty,scale*.084,'#fffce5')
    }else{
     const [bx,by]=point(flight-.03)
     c.translate(tx,ty);c.rotate(Math.atan2(ty-by,tx-bx))
     c.scale(scale/40,scale/40)
     if(style==='axe'){
      c.rotate(flight*tau*1.6)
      line([[-12,0],[9,0]],'#44271f',5);line([[-12,0],[10,0]],'#db9b56',2)
      polygon([[4,-5],[14,-9],[16,2],[12,10],[4,6]],'#273758')
      polygon([[5,-4],[13,-7],[14,2],[12,8],[5,5]],'#e1faff')
     }else{
      const length=style==='javelin'?43:style==='dagger'?17:32
      line([[-length,0],[0,0]],'#21172a',5.4);line([[-length,0],[0,0]],'#f5c776',2)
      if(style==='arrow'||style==='dart')for(const sign of [-1,1])
       polygon([[-length,0],[-length-4,sign*4],[-length+4,sign*4],[-length+9,0]],'#eb5931')
      polygon([[4,0],[-10,6],[-7,0],[-10,-6]],'#17263e')
      polygon([[2,0],[-8,4],[-5,0],[-8,-4]],'#f8ffff')
     }
    }
   }
   c.restore()
  }
  if(p>0&&!miss){
   c.save();c.translate(x,y);c.globalAlpha=1-p
   const r=scale*(fx.crit ? .92:.67)
   glow(0,0,r*(1-p*.89))
   c.beginPath();c.arc(0,0,r*Math.sqrt(p),0,tau)
   c.lineWidth=2.6*(1-p);c.strokeStyle=color;c.stroke()
   for(let i=0;i<(fx.crit?16:10);i++){
    c.rotate(2.4)
    const d=r*(.25+Math.sqrt(p)*(.68+i%4*.18))
    line([[d*.64,0],[d,0]],i%2?'#ffffe3':color,2.3)
   }
   c.restore()
  }
  c.restore()
 }
 function caption(fx){
  if(fx.amount==null)return null
  const label=fx.miss?'Промах':fx.heal?'+'+fx.amount:!fx.amount?'Блок':(fx.crit?'Крит! ':'')+'−'+fx.amount
  const text=(fx.target==='ally'?'Союзник ':'')+label
  const color=fx.miss?'#f2f5ff':fx.heal?'#78ffb5':!fx.amount?'#95eaff':fx.crit?'#ffe579':fx.target==='foe'||fx.target==='dummy'?'#fff3ce':'#ff9785'
  return {text,color,crit:fx.crit&&fx.amount>0,tile:fx.to,target:fx.target}
 }
 function labels(c,items,anchor,u,w,h,time,reduced){
  c.save()
  c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
  const placed=[]
  for(let i=items.length-1;i>=0;i--){
   const item=items[i],age=clamp((time-item.time)/900)
   if(age>=1)continue
   const [x,y]=anchor(item)
   if(x<0||x>w||y<0||y>h)continue
   const pop=reduced?1:1+.2*Math.sin(pi*clamp(age*5))
   const font=Math.round((item.crit?21:item.text.length>5?15:19)*pop)
   c.font='900 '+font+'px "Segoe UI",Arial,sans-serif'
   const half=c.measureText(item.text).width/2+5
   const left=Math.max(half+2,Math.min(w-half-2,x))
   const head=y-u*(item.target==='dummy' ? .79 : .61)
   const lift=reduced?0:age*32
   let top=head-34-lift
   if(head<48)top=y+u*.55+14+lift
   const margin=font*.6+3
   top=Math.max(margin,Math.min(h-margin,top))
   // Stack simultaneous hits, trying the other side near the canvas edge.
   const offsets=[0]
   for(let j=1;j<=placed.length;j++)offsets.push(-j*(font+5),j*(font+5))
   const offset=offsets.find(d=>top+d>=margin&&top+d<=h-margin&&placed.every(b=>
    Math.abs(left-b.x)>=half+b.half||Math.abs(top+d-b.y)>=(font+b.font)/2+2))
   if(offset==null)continue
   top+=offset
   placed.push({x:left,y:top,half,font})
   c.globalAlpha=reduced?1:clamp((1-age)*4)
   c.strokeStyle='#0b1021';c.lineWidth=4.5;c.strokeText(item.text,left,top)
   c.fillStyle=item.color;c.fillText(item.text,left,top)
  }
  c.restore()
 }
 return {plan,pose,paint,caption,labels}
})()
