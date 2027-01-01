'use strict'
// Artwork is in the same world units as the hex centres. No image pixels are
// used for hit tests, pathfinding or collision detection.
const BattleArt=(()=>{
 const images={}
 for(const id of ['court','forest','bridge','town','floors'])images[id]=document.getElementById('art-'+id)
 const ready=img=>img?.complete&&img.naturalWidth>0
 const floors=new Map()
 function watch(draw){
  for(const img of Object.values(images))if(!ready(img))img.addEventListener('load',draw,{once:true})
 }
 function picture(c,area,left,top,size){
  const img=images[area.art||'court']
  if(!ready(img))return false
  const [x,y,w,h]=area.art?[-768/36,-496/36,1536/36,1024/36]:[-13.85,-10,28.6,20]
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(img,left+x*size,top+y*size,w*size,h*size)
  c.fillStyle=area.art?'#10192026':'#331c120f'
  c.fillRect(left+x*size,top+y*size,w*size,h*size)
  c.restore()
  return true
 }
 function surface(side){
  const tile=document.createElement('canvas')
  tile.width=tile.height=side
  return tile.getContext('2d')
 }
 // Each atlas quadrant has a stone surround and a large central inlay. Mirror
 // the stone corner for continuous corridors, then place inlays in the rooms.
 function floor(c,tint){
  if(floors.has(tint))return floors.get(tint)
  const index=tint===4?3:tint,img=images.floors
  const side=img.naturalWidth/2,x=(index%2)*side+3,y=Math.floor(index/2)*side+3
  const paving=surface(320)
  for(const dx of [-1,1])for(const dy of [-1,1]){
   paving.setTransform(dx,0,0,dy,160,160)
   paving.drawImage(img,x,y,side*.21,side*.21,0,0,160,160)
  }
  const seal=surface(600)
  seal.drawImage(img,x,y,side-6,side-6,0,0,600,600)
  const mask=seal.createRadialGradient(300,300,244,300,300,300)
  mask.addColorStop(0,'#000');mask.addColorStop(1,'transparent')
  seal.globalCompositeOperation='destination-in'
  seal.fillStyle=mask;seal.fillRect(0,0,600,600)
  const result={paving:c.createPattern(paving.canvas,'repeat'),seal:seal.canvas}
  floors.set(tint,result)
  return result
 }
 function dungeon(c,area,left,top,size,visible,corners){
  if(!ready(images.floors))return false
  const {paving,seal}=floor(c,area.tint)
  c.save()
  c.imageSmoothingEnabled=true
  c.translate(left,top);c.scale(size,size)
  c.beginPath()
  for(const [tile] of visible){
   if(tile.wall)continue
   c.moveTo(tile.x,tile.y-1.008)
   for(let i=1;i<6;i++)c.lineTo(tile.x+corners[i][0]*1.008,tile.y+corners[i][1]*1.008)
   c.closePath()
  }
  c.clip()
  c.save()
  c.scale(1/60,1/60)
  c.fillStyle=paving;c.fill()
  c.restore()
  for(const t of area.mosaics){
   const r=t.mosaic
   c.drawImage(seal,t.x-r,t.y-r,2*r,2*r)
  }
  c.fillStyle='#0a152c45';c.fill()
  c.restore()
  return true
 }
 function thumbnail(area,canvas){
  const img=images[area.art||(area.tint===3?'court':'floors')]
  const paint=()=>{
   const ctx=canvas.getContext('2d')
   const side=img.naturalWidth/2,i=area.tint===4?3:area.tint
   if(img===images.floors)ctx.drawImage(img,i%2*side,Math.floor(i/2)*side,side,side,0,0,canvas.width,canvas.height)
   else ctx.drawImage(img,(img.naturalWidth-img.naturalHeight)/2,0,img.naturalHeight,img.naturalHeight,0,0,canvas.width,canvas.height)
  }
  if(ready(img))paint()
  else img.addEventListener('load',paint,{once:true})
 }
 return {picture,dungeon,watch,thumbnail}
})()
