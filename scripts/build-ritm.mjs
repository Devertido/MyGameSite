import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const {version}=JSON.parse(readFileSync('package.json','utf8'))
const html=readFileSync('index.html','utf8').replace('__RITM_VERSION__',version.split('.',2).join('.'))
// Inline the maps and sound bank so both the standalone file and the cached PWA work offline.
const illustrated=html.replace(/src="\.\/battlefields\/([a-z]+\.webp)"/g,(_,file)=>
  'src="data:image/webp;base64,'+readFileSync('battlefields/'+file).toString('base64')+'"')
const withSound=illustrated.replace('./battlefields/effects.wav',()=>
  'data:audio/wav;base64,'+readFileSync('battlefields/effects.wav').toString('base64'))
const styled=withSound.replace(/<link rel="stylesheet" href="\.\/(themes|mobile)\.css">/g,(_,name)=>'<style>\n'+readFileSync(name+'.css','utf8')+'\n</style>')
const built=styled.replace(/<script src="\.\/(vault|theme-art|journey|extras|abilities|talents|levels|heroes|spell-data|grimoire|spell-combat|spell-picker|yard|duel|class-combat|path-combat|hex-field|settlement|game-audio|combat-effects|battle-art|crypt-art|adventure)\.js"><\/script>/g,
  (_,name)=>'<script>\n'+readFileSync(name+'.js','utf8')+'\n</script>')
writeFileSync('dist/index.html',built)

for(const name of ['app.webmanifest','ritm-180.png','ritm-192.png','ritm-512.png'])copyFileSync('pwa/'+name,'dist/'+name)
writeFileSync('dist/sw.js',readFileSync('pwa/sw.js','utf8').replace('__VERSION__',version))
