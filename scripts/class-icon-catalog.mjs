import { readdir, writeFile, mkdir } from 'node:fs/promises'

const folder = new URL('../public/iconclass/', import.meta.url)
await mkdir(folder, { recursive: true })
const entries = await readdir(folder, { withFileTypes: true })
const icons = entries.filter(entry => entry.isFile() && /\.(png|webp|jpe?g|svg|avif|gif)$/i.test(entry.name))
  .map(entry => entry.name).sort((a, b) => a.localeCompare(b, 'ru'))
await writeFile(new URL('icons.json', folder), JSON.stringify(icons, null, 2) + '\n', 'utf8')
