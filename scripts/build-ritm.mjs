import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const {version}=JSON.parse(readFileSync('package.json','utf8'))
const html=readFileSync('index.html','utf8').replace('__RITM_VERSION__',version.split('.',2).join('.'))
const styled=html.replace(/<link rel="stylesheet" href="\.\/(themes|mobile)\.css">/g,(_,name)=>'<style>\n'+readFileSync(name+'.css','utf8')+'\n</style>')
const built=styled.replace(/<script src="\.\/(vault|theme-art|journey|extras|abilities|talents|levels|heroes|yard|duel|class-combat|path-combat|hex-field|crypt-art|adventure)\.js"><\/script>/g,
  (_,name)=>'<script>\n'+readFileSync(name+'.js','utf8')+'\n</script>')
writeFileSync('dist/index.html',built)

for(const name of ['app.webmanifest','ritm-180.png','ritm-192.png','ritm-512.png'])copyFileSync('pwa/'+name,'dist/'+name)
writeFileSync('dist/sw.js',readFileSync('pwa/sw.js','utf8').replace('__VERSION__',version))
