'use strict'
// Draw once per portrait or cached map token, in a 96-unit design space.
// The same original artwork is used at every zoom, including 3x phone displays.
function drawPawn(canvas,{job=0,race=0}){
 drawToken(canvas,job,race)
}
function drawFoe(canvas,type){
 drawToken(canvas,type<3?type:0,type===2?11:3,type)
}
function drawToken(canvas,job,race,foe=-1){
 canvas.width=canvas.height=288
 const c=canvas.getContext('2d')
 c.scale(3,3)
 c.lineCap=c.lineJoin='round'
 const ink='#150f27',white='#fff8db',gold='#ffbd45',bronze='#ac4922',ice='#8cfbff'
 const themes=[
  ['#d8f6ff','#587fc5','#27305e'],['#75ffc6','#139e85','#153758'],
  ['#e7b0ff','#8651de','#41206e'],['#fffbe8','#e7cb99','#95623f'],
  ['#ffb074','#cf4739','#5d1b2b'],['#ffaddc','#d33275','#642049'],
  ['#d4ff72','#559436','#163d32'],['#ffdc64','#f57624','#982c26'],
  ['#fff4a5','#eea834','#894027'],['#d5c3ff','#7152aa','#2d1c50'],
  ['#ffb39a','#df315d','#70173f'],['#c988ff','#6330ac','#2f1655'],
  ['#9cffff','#2097be','#1e3952'],['#fc8e84','#a12242','#301630'],
  ['#95fffe','#376ee5','#322569']
 ]
 const [light,base,shade]=foe>=0?[
  ['#ffb45b','#d3442e','#681d35'],['#ff9e71','#bb323b','#431f3b'],
  ['#c4ff8c','#409679','#272347'],['#ffa069','#9c3240','#3e1938']
 ][foe]||themes[0]:themes[job]
 const skin=['#f6af75','#ffdfb3','#c8794d','#88c46b','#d58c56','#ffe1ba','#ad95d5',
  '#ffba7c','#d38b59','#ffa665','#edb684','#d87846','#efc498','#de687f'][race]
 const bone=foe===3,dwarf=race===2||race===4,hood=[1,3,6,9,11,13,14].includes(job)
 const mage=job===2||job===10,plate=[0,3,8,12].includes(job),cloak=hood||mage
 function gradient(x,y,u,v,...tones){
  const g=c.createLinearGradient(x,y,u,v)
  tones.forEach((tone,i)=>g.addColorStop(i/(tones.length-1),tone))
  return g
 }
 const cloth=gradient(26,20,58,64,light,base,shade)
 const steel=gradient(27,18,59,39,'#f6ffff','#a6c9ee','#647eaa','#383960')
 const trim=gradient(28,14,52,44,white,gold,'#d27329')
 function path(d,fill,stroke=ink,width=2.6){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
 }
 const facet=(d,color)=>path(d,color,null)
 const line=(d,color,width=1.6)=>path(d,null,color,width)
 function dot(x,y,r,color,ry=r){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,ry,0,0,2*Math.PI);c.fill()
 }
 function mirror(fn,center=43){
  fn()
  c.save();c.translate(2*center,0);c.scale(-1,1);fn();c.restore()
 }
 function jewel(x,y,r,color){
  c.save();c.translate(x,y);c.scale(r/5,r/5)
  path('M0-7 5 0 0 6-5 0Z',color,ink,1.9)
  facet('M0-6 0 0-4 0Z','#ffffffdb')
  facet('M0 0 4 0 0 5Z','#22185880')
  c.restore()
 }
 function sparkle(x,y,r){
  c.save();c.translate(x,y);c.scale(r,r)
  facet('M0 -1 .2 -.2 1 0 .2 .2 0 1 -.2 .2 -1 0 -.2 -.2Z',white)
  c.restore()
 }
 dot(45,84,34,'#120c2847',6)
 dot(44,84,23,'#0d102a66',4)
 if(foe===4)return wolf()
 if(foe===5)return flame()
 // Cloak, boots and layered armour.
 path('M28 43Q19 53 9 82L28 78 42 83 63 78 74 81Q68 49 57 43Z',shade)
 facet('M27 50 12 79 24 72 31 56Z',base)
 mirror(()=>{
  path('M27 63H41L40 86H22Q20 81 26 78Z','#603443')
  facet('M26 77 29 68H39L36 76Z','#bd7149')
  line('M25 83H35',gold,2)
  if(plate)path('M25 71 41 69 38 78 26 79Z',steel,ink,1.7)
 })
 const coat=plate?gradient(28,49,53,78,white,'#93b6d7','#474276'):gradient(29,45,54,80,light,base,shade)
 path(cloak?'M28 47H58L67 79 50 77 43 71 35 78 19 80Z':'M27 46H59L61 71 49 74 43 70 37 74 24 71Z',coat)
 facet('M42 57 55 51 61 73 51 70Z','#220e454d')
 if(cloak)line('M23 77 34 74 43 58 51 74 63 76',gold,2)
 else line('M32 56 43 61 54 56',white,2)
 path('M27 62Q43 66 59 62L60 68Q43 72 26 68Z','#532d35',ink,1.8)
 path('M38 63H48V69H38Z',gold,ink,1.6)
 line('M42 66H46',bronze)
 mirror(()=>{
  path('M22 47Q12 50 14 63L25 68 33 55Z',plate?steel:base)
  line('M17 57 21 52 27 52',plate?white:light,2.5)
  path('M15 60 24 62 26 69Q19 75 14 69Z',bone?white:skin,ink,2)
 })
 path('M22 46 62 44 59 54 43 61 26 54Z',base)
 line('M28 51 43 57 58 50',light,2)
 jewel(43,56,4.4,mage?ice:gold)
 // Face and racial features.
 if(bone)skull()
 else{
  if(hood)path('M14 43Q16 17 43 10Q69 17 72 43L62 54H24Z',cloth)
  path('M23 34Q23 17 43 17T63 34V43Q60 53 43 54T23 43Z',skin)
  facet('M24 34 25 41Q38 30 60 38L58 46 50 52Q66 49 61 30Z','#6b263d54')
  if([1,3,5,6,9,10,12].includes(race))mirror(()=>{
   path('M24 37 10 31Q14 47 25 45',skin,ink,2.3)
   facet('M21 39 14 35 21 43Z','#8b364080')
  })
  mirror(()=>{
   dot(35,41,3.3,ink,4.5)
   dot(34,39.5,1.25,foe>=0?'#ffef5f':'#fff')
   line('M30 34 38 36',ink,2.4)
   dot(30,45,2.7,'#ef535266',1.1)
  })
  line('M41 48 45 48','#702f38',1.4)
  if(dwarf||race===10){
   path('M23 40 32 46 43 44 54 46 63 40 59 54 51 53 43 62 35 53 28 54Z',race===10?'#e7ecfa':'#b54b20',ink,2)
   line('M29 46 34 50 36 48 41 54M47 52 51 48',gold,2)
  }
  if(race===3||race===11){
   line('M37 48Q43 50 49 48',ink,2.5)
   mirror(()=>path('M36 51 37 45 41 50Z',white,ink,1))
  }
  if(job===9)path('M22 43Q41 52 64 42L58 54 43 57 26 53Z',shade,ink,1.6)
  headgear()
  if(race===13||race===11)mirror(()=>{
   path('M23 31Q10 25 17 10Q17 20 30 23Z',trim,ink,2.1)
   line('M16 20 23 26',white,1.4)
  })
 }
 equipment()
 function headgear(){
  if(mage){
   path('M18 30 35 8 57 4 68 14 52 12 61 29Z',cloth)
   facet('M26 27 37 10 54 6 42 14 36 26Z',light)
   path('M22 24Q43 20 58 23L61 29H18Z',gold,ink,1.7)
   path('M8 32Q32 23 65 28L74 34 55 33Q30 31 8 38Z',base)
   line('M13 33Q26 28 43 29',light,2)
   jewel(44,26,4.3,ice)
   sparkle(43,16,3)
  }else if(hood){
   path('M14 43Q16 18 42 8Q66 15 72 43L60 37 43 26 26 37Z',cloth)
   line('M17 38 30 19 42 13',light,3)
   line('M20 37 43 23 66 37',job===3?gold:shade,2)
   jewel(43,23,3.8,job===11?'#83ffde':job===14?ice:gold)
   if(job===13)mirror(()=>line('M19 36 27 29 29 33 39 26','#ffc999',2))
   if(job===14){
    line('M30 21Q43 6 56 21M34 20Q43 12 52 20',ice,1.5)
    jewel(43,8,3,ice)
   }
   if(job===6)mirror(()=>{
    path('M31 26 18 21 15 8 21 16 25 8 25 19 34 21Z',trim,ink,1.8)
    path('M29 23Q18 21 11 24Q21 33 29 23Z',light,ink,1.5)
   })
  }else if(plate||job===4){
   path('M20 38V28Q20 10 43 10T66 28V46L57 50 56 33H30L29 50 20 46Z',job===4?base:steel)
   facet('M25 26 30 17 39 13 34 25Z','#fffadc')
   path('M20 27 43 24 66 27 66 34 52 31 43 35 34 31 20 34Z',job===12?bronze:trim,ink,2)
   if(job===12)mirror(()=>{
    dot(32,28,8,ink);dot(32,28,6,gold);dot(32,28,4,'#237792')
    line('M30 27 32 25',white,2)
   })
   else{
    path('M38 10 43 6 48 10 46 28 43 35 40 28Z',job===4?steel:trim,ink,1.6)
    jewel(43,27,3.7,foe>=0?'#ec3822':base)
   }
   if(job===4||job===8)mirror(()=>path(job===4?'M21 30Q6 24 13 6Q15 19 26 18Z':'M23 31 9 25 17 24 9 12 27 20Z',white,ink,2))
  }else{
   path('M22 42 17 26 25 27 23 17 30 19Q46 2 60 21L68 17 63 28 69 27 62 43 56 28 48 34 47 27 29 34Z',job===5?'#85422f':shade)
   path('M19 26 46 21 65 24 64 30 37 29 21 33Z',base,ink,2)
   if(job===7){dot(44,12,8,ink,6);line('M40 11Q42 8 47 10','#784043',1.5)}
   else path('M16 27Q22 7 47 12Q67 13 67 25Q42 20 16 27Z',cloth)
   jewel(43,26,3.5,gold)
   if(job===5)path('M18 28Q3 12 16 5L24 20 19 18Z',white,ink,1.8)
  }
 }
 function equipment(){
  if(bone||[0,3,8].includes(job)){
   path('M6 56 20 50 34 56 32 73 20 82 8 73Z',trim)
   path('M10 58 20 55 30 58 28 71 20 77 12 71Z',shade,ink,1.6)
   facet('M11 59 20 56V76L13 70Z',base)
   facet('M20 57 23 63 28 65 23 67 20 74 17 67 12 65 17 63Z',white)
  }
  if(mage||job===11||job===6){
   path('M10 57 22 55 27 72 14 75Z','#6f2947',ink,2.3)
   line('M13 59 21 58M16 71 24 69',gold,2)
   jewel(18,65,2.8,ice)
  }
  if(job===13){
   path('M69 60 72 31 82 12 87 29 77 62Z',steel)
   facet('M72 57 76 32 82 15 81 33Z','#f32c45')
   line('M60 51Q68 65 85 58',ink,6);line('M60 51Q68 65 85 58',gold,2.5)
   jewel(73,58,4,'#ff475e')
   line('M72 62 68 74',ink,6);dot(68,75,3,gold)
   path('M9 61 24 55 28 68 15 77Z',shade)
   jewel(18,65,4,'#ff435c')
  }else if(job===14){
   dot(77,37,15,'#66ffff29')
   path('M65 37Q76 23 89 37Q77 50 65 37Z','#604bbd',ice,1.5)
   jewel(77,37,8,ice)
   line('M68 51Q78 57 88 47M68 24Q78 17 87 26',ice,1.8)
   sparkle(88,17,4);sparkle(64,26,3)
   jewel(16,56,5,ice)
  }else if(job===1){
   path('M68 22 87 48 70 77Z',null,ink,2.5)
   line('M68 22 87 48 70 77',white,1)
   path('M67 21Q103 47 69 79L75 61Q89 48 74 36Z',gold)
   line('M77 33Q97 46 77 66',bronze,2.4)
   line('M55 53 91 47',ink,4);line('M55 53 91 47',white,2)
   path('M85 43 94 46 86 52Z',ice,ink,1.5)
  }else if(mage||[3,6,11,12].includes(job)){
   const gem=job===6||foe===2?'#99ff63':job===3?gold:job===10?'#ff6396':ice
   line('M72 83 78 33',ink,7);line('M72 83 78 33','#b4552c',3.5)
   line('M73 78 75 59',gold,1.6)
   if(job===12||job===3){
    path(job===12?'M66 16 74 13 74 23 81 26 86 18 91 24 88 34 79 39 68 33Z':'M68 35 67 19 75 12 86 16 90 30 81 39Z',trim)
    jewel(78,30,5,job===3?white:ice)
   }else{
    path('M66 25 78 34 91 25 85 41 73 42Z',trim)
    jewel(79,24,10,gem)
    line('M79 14 74 24',white,2.6)
    sparkle(89,11,4);sparkle(69,17,3)
   }
  }else if(job===4){
   line('M66 80 81 24',ink,7);line('M66 80 81 24','#a05631',3)
   path('M69 22 80 27 90 20Q96 35 86 42L78 34 68 38Z',steel)
   line('M90 24 90 33 86 39',white,2)
  }else if(job===7){
   line('M68 83 83 17',ink,7);line('M68 83 83 17',gold,3)
   path('M78 32 65 38 67 31 60 30 79 27Z','#ee4132',ink,1.7)
  }else{
   const tip=job===9?34:16
   path('M69 59 74 '+(tip+12)+' 84 '+tip+' 86 '+(tip+14)+' 77 60Z',ice)
   facet('M71 56 75 '+(tip+13)+' 83 '+(tip+4)+'Z',white)
   facet('M73 56 84 '+(tip+9)+' 76 57Z','#3484bc')
   path('M62 52 84 56 83 62 61 57Z',gold,ink,2)
   jewel(73,57,4,base)
   line('M72 61 69 73',ink,6)
   dot(69,74,3,gold)
  }
  path('M63 61 71 58 77 62 76 68 68 71 63 67Z',plate?steel:'#a55938',ink,2.3)
  line('M66 63 71 61',white,2)
 }
 function skull(){
  path('M23 38Q14 11 43 10Q70 11 63 38L59 45 55 46 55 54 31 54 30 46 24 44Z',gradient(26,22,59,46,white,'#d9c4a2','#987c80'))
  mirror(()=>{
   path('M26 30Q34 29 40 34L38 42Q23 44 26 30Z',ink,ink,1)
   dot(33,36,3,'#ff4f37');dot(33,36,1,white)
  })
  facet('M43 38 47 45H39Z',ink)
  line('M34 47 52 47 M37 48V52 M43 47V53 M49 48V52',ink,2)
  line('M48 13 45 20 50 21 47 27','#806668',1.4)
 }
 function wolf(){
  const fur=gradient(27,20,64,68,'#e6f8ff','#90aac5','#425078','#2d234e')
  path('M62 56Q76 59 80 43L83 46 90 33Q98 69 62 72Z',fur)
  path('M19 51Q47 37 70 50L78 65 74 84H62L61 70 41 74 37 86H25L25 73 14 85H6L14 65Z',fur)
  facet('M61 56 71 62 67 74 64 65 37 75Z','#282640')
  path('M17 53 24 26 54 32 70 52 61 51 66 64 58 60 55 74 48 69 39 86 29 86 29 77 37 69 26 72Z',fur)
  facet('M21 50 53 44 51 57 45 54 39 70 36 63 32 66Z','#dcecf7')
  path('M13 35 10 10 27 23 41 21 57 7 55 35 64 46 55 45 58 54 42 54 30 65 18 57 9 56 12 48 4 47Z',fur)
  facet('M14 18 22 26 16 30ZM44 26 54 15 51 31Z','#644465')
  facet('M11 45 22 46 29 39 34 46 51 40 46 50 50 51 30 62 15 53 19 51Z','#f8f5e7')
  facet('M26 24 42 25 29 30 26 43 21 33Z','#e0f6ff')
  path('M14 34 24 39 23 43 16 42Z M32 39 47 32 42 42 34 43Z','#ffc039',ink,2)
  path('M22 47 34 47 29 53 25 53Z',ink,ink,1)
  line('M21 55 27 57 36 53',ink,2)
  facet('M31 55 36 53 34 60Z',white)
  line('M33 82 39 81M65 81 71 81M10 82 14 81',white,2)
 }
 function flame(){
  const fire=gradient(40,8,45,82,'#fffc91','#ff9936','#ee4020','#971734')
  path('M45 85Q33 85 24 68L17 72 8 63 12 51 9 40 23 46Q11 29 29 15L31 30Q44 22 43 4Q60 14 57 33L68 17Q75 34 66 47L82 36 78 52Q91 72 62 71L60 79 55 77Z',fire)
  facet('M34 67Q18 58 25 34L35 41Q35 27 48 14L52 40 64 31Q64 46 56 59L59 70 46 82Z','#ffd42d')
  path('M28 46 37 48 43 42 53 46 61 43 55 58 45 64 34 59Z','#812340')
  facet('M31 48 41 51 40 56 35 54Z M48 51 57 48 54 54 48 56Z',white)
  path('M12 60 18 51 28 57 26 68 16 68ZM66 52 77 56 78 64 70 69 62 62Z','#f26026',ink,2.2)
  line('M15 60 19 56 25 59 M66 59 69 56 75 59','#ffed7a',2.5)
  facet('M39 68 45 64 52 68 45 77Z',white)
  sparkle(42,35,6);sparkle(16,23,4);sparkle(80,29,4)
 }
}

// Inventory sprites keep their original hard pixel edges.
function drawItem(canvas,type){
 const c=canvas.getContext('2d')
 canvas.width=canvas.height=16
 const colors={k:'#120f21',b:'#62353a',o:'#b46032',t:'#ea9853',y:'#ffcd60',w:'#fff4be',
  r:'#f34a42',p:'#ff8892',d:'#992346',a:'#73ffe6',u:'#338bba',g:'#6662c6',v:'#b99bff',
  i:'#c4d9ff',s:'#7285aa',n:'#334368'}
 const shapes={
  bag:[
   '.....kkkkkk','....ktyyookk','...kkbkkkbokk','..ktyttttttobk',
   '..kttttoooookk','.kktooooooobkkk','ktoookkkkooobotk','kobbbkyykbbbbbok',
   'ktkkbkwwkbkkbbok','ktkkokyykokkbokk','kobkkkkkkkkbbobk','kbkttoooooobkbbk',
   'kkktyttyytbbkkkk','..ktoookyookbk','..kbboooooobbk','...kkkkkkkkkk'],
  torch:[
   '........y','.......oy...t','......orot..o','....t.royorr',
   '....ooryyyroo','....roywwwyro','.....oywwyro','....kikyrok',
   '....ksiskk','....kbsik','...kotkk','..kotbk',
   '.kotbk','kttbk','kobk','.kk'],
  potion:[
   '.....kkkkkk','.....kttobk','....ksyyysik','....kikkkksk',
   '.....kinnsk','....kinkknsk','...kiinnnnnsk','..kiipprrdddnk',
   '..kipwprrrrdnk','..kiwprrrrrdnk','..kiprrrrrddnk','..ksrrrrrdddnk',
   '...ksrdddddnk','....ksipppnk','.....kkkkkk'],
  shard:[
   '.......w','......wiv','.....wivvv','....wivvvvg','...wivvvvvgk',
   '...wivvvvggk','...wivvvgggk','...ivvvgggnk','...ggggggnnk',
   '....vvgggnk','....ivgggnk','.....vggnk','......vgnk','.......gn','.......g'],
  sword:[
   '............iwwk','...........iwwsk','..........iwwssk','.........iwwssk',
   '........iwwssk','.......iwwssk','......iwwssk','..kk.iwwssk',
   '..kykiwssk','..ktykssk','...ktayk','...kbktykk',
   '..kotkktkk','.kybk..kk','kyyk','.kk'],
  magic:[
   '......i','.....ivv......a','..a..ivvg....a','....wivggg',
   '...iwivvvgg','...aiwwivvg..a','..aaiwwiiggga','..auuaiwvggaa',
   '...uuuaivvgu','....guauuug','....nngggn','...guik',
   '..iugk','..ugn','.vgk','.gk'],
  ammo:[
   '......iw......i','...iw.ii....iiw','..iwi..o....sis','..si...o..ito','...to..o.ito',
   '....to.oito','...kyyyyyyyk','...kywyyyyok','....kotbbok','....ktyybok',
   '....ktoyybk','....ktobyyk','....ktobbok','....ktyyyok','.....kkkkk'],
  bow:[
   '...yyo......iww','....ktyyk..iiww','....s.ktyyiisk','....s...iiyyk',
   '....s..iiktyok','....s.iik.kyok','....siik...kok','....iik....ktk',
   '...iik......to','..iiisssssssto','.aiik.......tk','aaik........ok',
   'auk.........ok','u...........k']
 }
 const sprite=shapes[type]||shapes.shard
 sprite.forEach((row,y)=>[...row].forEach((ch,x)=>{
  if(colors[ch]){c.fillStyle=colors[ch];c.fillRect(x,y,1,1)}
 }))
}
