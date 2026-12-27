import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const {version}=JSON.parse(readFileSync('package.json','utf8'))
const html=readFileSync('index.html','utf8').replace('__RITM_VERSION__',version.split('.',2).join('.'))
const vault=readFileSync('vault.js','utf8')
writeFileSync('dist/index.html',html.replace('<script src="./vault.js"></script>',()=>'<script>\n'+vault+'\n</script>'))
