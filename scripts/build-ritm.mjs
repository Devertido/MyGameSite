import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const {version}=JSON.parse(readFileSync('package.json','utf8'))
const html=readFileSync('index.html','utf8').replace('__RITM_VERSION__',version.split('.',2).join('.'))
const built=html.replace(/<script src="\.\/(vault|journey)\.js"><\/script>/g,
  (_,name)=>'<script>\n'+readFileSync(name+'.js','utf8')+'\n</script>')
writeFileSync('dist/index.html',built)
