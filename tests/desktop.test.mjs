import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startDesktopServer } from '../scripts/desktop.mjs'

test('Локальный запуск требует сборку, обслуживает только её и сохраняет адрес хранилища', async t => {
  const root = mkdtempSync(join(tmpdir(), 'atlas-launcher-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  await assert.rejects(startDesktopServer(root, 0), /Нет сборки/)
  mkdirSync(join(root, 'dist'))
  writeFileSync(join(root, 'dist', 'index.html'), '<main>Атлас</main>')
  writeFileSync(join(root, 'vite.config.mjs'), 'export default { base: "/MyGameSite/" }')
  writeFileSync(join(root, 'outside.txt'), 'outside')

  const server = await startDesktopServer(root, 0)
  const { address, port } = server.httpServer.address()
  const url = `http://127.0.0.1:${port}/MyGameSite/`
  try {
    assert.equal(address, '127.0.0.1')
    assert.deepEqual(server.resolvedUrls.local, [url])
    assert.deepEqual(server.resolvedUrls.network, [])
    const page = await fetch(url)
    assert.match(await page.text(), /Атлас/)
    assert.equal((await fetch(url + 'outside.txt')).status, 404)
    await assert.rejects(startDesktopServer(root, port), /Порт .* занят/)
  } finally {
    await server.close()
  }
  const restarted = await startDesktopServer(root, port)
  try {
    assert.deepEqual(restarted.resolvedUrls.local, [url])
  } finally {
    await restarted.close()
  }
})
