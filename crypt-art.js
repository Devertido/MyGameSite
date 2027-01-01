'use strict'
function drawPawn(canvas,{job,race}){
 const kind=job
 job=[0,1,2,3,0,1,3,1,0,1,2,2,3][kind]
 const c=canvas.getContext('2d'),ink='#100f21'
 c.imageSmoothingEnabled=false;c.clearRect(0,0,36,36);c.save();c.translate(18,18)
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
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

  const colors={k:ink,w:'#fff5d7',s:'#adbdce',g:'#60748c',y:'#f8bd51',c:['#edab78','#ffe3bf','#bf784d','#91c480','#cd9565','#ffe4c4','#ac8fbc','#edb386','#cb8c65','#efa881','#ebae83','#cc7446','#ebc6ac','#d8707b'][race],e:'#172233',b:'#734537',l:'#64deca',a:'#239787',d:'#264b65'}
  if(job===2)Object.assign(colors,{l:'#d4acff',a:'#8a65dd',d:'#483578',e:'#a9ffff'})
  if(kind>3){
   const color=['#ca6147','#e5589e','#6aae4f','#ff983c','#edbf59','#9685bd','#dd4974','#9463ce','#46b6cf'][kind-4]
   Object.assign(colors,{s:color,a:color,w:job===3?color:colors.w})
  }
   sprite(bodies[job],colors,-12,-13,2)
   if([2,4].includes(race)){box(-4,-1,8,4,'#be6736');box(-2,3,4,2,'#dd8a42')}
   if([1,5,6,12].includes(race)){box(-12,-4,4,2,colors.c);box(8,-4,4,2,colors.c)}
   if(race===3){box(-4,-2,2,3,'#fff4be');box(2,-2,2,3,'#fff4be')}
  if(race===11||race===13)for(const x of [-10,7]){box(x,-15,3,7,'#dfaf6a');box(x,-16,2,2,'#ffdfb4')}
  if(job===1){
   box(9,-7,1,18,'#e3deb5');box(10,-6,2,16,'#9d552e');box(12,-4,2,12,'#efb65b');box(14,-1,2,6,'#ffc875')
   box(5,1,12,1,'#f9e3b4')
  }else if(job>=2){
   box(10,-8,3,21,'#71412e');box(10,-8,1,19,'#ffc76c')
   box(8,-10,7,6,'#e69738');box(9,-12,5,7,job===2?'#9dfcff':'#ffe285')
   box(10,-11,2,4,'#fff')
   if(job===3)box(7,-9,9,2,'#ffefb7')
  }else{
   box(9,-10,5,15,ink);box(10,-9,3,11,'#7bddff');box(10,-7,1,9,'#fff')
   box(11,-11,1,3,'#fff');box(7,2,9,2,'#e6a54b');box(10,4,3,5,'#784735')
   if(job===0){
    frame(-15,0,10,10,ink,'#ffe57e','#3774af')
    box(-13,8,6,3,'#fdb556');box(-11,3,2,5,'#ffda71')
   }
  }
  c.restore()
 }

// The courtyard uses the same 36-pixel canvas and pixel grid as the hero.
function drawFoe(canvas,type){
 if(type<3)return drawPawn(canvas,{job:type,race:type===2?11:3})
 const ink='#130f20'
 const units=[
  [
   ['.....kkkkkk.....','....kwwwwwsk....','...kwwwwwwssk...','...kwkkwwkksk...','...kskrkkkrsk...','.w..ksskkssk....','.sw..kwkwkk..kk.','..swkaggagakkggk','..kgkwswswkkgwwk','..kakkswskkkgwwk','....kaaaagakkggk','....kwskkswk.kk.','....ksk..ksk....','...kwwk..kwwk...','...kkkk..kkkk...'],
   {k:ink,w:'#fff5cb',s:'#ad9888',r:'#ff5141',g:'#ffb953',a:'#773244'}
  ],[
   ['..k........k....','..kk......kk....','..kwkkkkkkwk....','..kswwwwwssk....','.ksgggggggssk..k','.kwgrkgkrgwsk..k','.kkwwgggwwkkk.kg','..kgwwkwwgssskgg','...kwwwwwggsskgk','...kkwwwgsssggk.','....kgwsgggggk..','....kwkkgk.ksk..','....kwk.kwkkwk..','....kkk.kkkkkk..'],
   {k:ink,w:'#ecf2f9',s:'#99b4cb',g:'#586680',r:'#ff923d'}
  ],[
   ['.......r........','....r..or...r...','....or.oyr.rr...','...rooyoyror....','..rroyyyyyoor...','..roykwwkyoor...','..royykkwyor....','.rrkoyyyyokkrr..','royokrrrrkooyor.','royokoywykroyor.','.rrrooyyoorrrr..','....roooor......','...roo..oor.....','..ror....ror....','...r......r.....'],
   {k:ink,w:'#fffbd1',r:'#b62b22',o:'#fc6721',y:'#ffcf41'}
  ]
 ]
 const [rows,colors]=units[type-3]
 const c=canvas.getContext('2d')
 c.clearRect(0,0,36,36)
 rows.forEach((row,y)=>[...row].forEach((key,x)=>{
  if(colors[key]){c.fillStyle=colors[key];c.fillRect(2+x*2,3+y*2,2,2)}
 }))
}

// Inventory sprites use the same hard pixel edges as the hero tokens.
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
