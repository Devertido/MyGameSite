import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const html=readFileSync('index.html','utf8')
const vault=readFileSync('vault.js','utf8')
writeFileSync('dist/index.html',html.replace('<script src="./vault.js"></script>',()=>'<script>\n'+vault+'\n</script>'))
