import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { launchDesktop, startDesktopServer } from '../scripts/desktop.mjs'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'atlas-launcher-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'dist'))
  writeFileSync(join(root, 'vite.config.mjs'), 'export default { base: "/MyGameSite/" }')
  return root
}

test('Локальный запуск требует сборку, обслуживает только её и сохраняет адрес хранилища', async t => {
  const root = fixture(t)
  await assert.rejects(startDesktopServer(root, 0), /Нет сборки/)
  writeFileSync(join(root, 'dist', 'index.html'), '<main>Атлас</main>')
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

test('Передача окна запущенному Edge и перезагрузка не выключают Атлас', { timeout: 8000 }, async t => {
  const root = fixture(t)
  writeFileSync(join(root, 'dist', 'index.html'), '<head></head><main>Атлас</main>')
  const opened = Promise.withResolvers()
  // Simulate the starting process exiting before an existing browser requests the page.
  const finished = launchDesktop(root, opened.resolve, { port: 0, idleMs: 200, startupMs: 2000 })
  const url = await Promise.race([opened.promise, finished])
  const page = await fetch(url)
  assert.match(await page.text(), /new EventSource\('\/__atlas_session'\)/)
  const connect = async () => {
    const stream = await fetch(new URL('/__atlas_session', url), { headers: { Accept: 'text/event-stream' } })
    assert.equal(stream.headers.get('content-type'), 'text/event-stream')
    t.after(() => stream.body.cancel())
    return stream.body
  }
  const first = await connect()
  const second = await connect()
  writeFileSync(join(root, 'dist', 'index.html'), '<head></head><main>Новая сборка</main>')
  const updated = await fetch(url)
  assert.equal(updated.headers.get('cache-control'), 'no-store')
  assert.match(await updated.text(), /new EventSource[\s\S]+Новая сборка/)
  await first.cancel()
  await wait(300)
  assert.equal((await fetch(url)).status, 200)
  await second.cancel()
  await wait(20)
  const reloaded = await connect()
  await wait(300)
  assert.equal((await fetch(url)).status, 200)
  await reloaded.cancel()
  await finished
  await assert.rejects(fetch(url))
})

test('Если браузер не подключился, локальный порт освобождается', async t => {
  const root = fixture(t)
  writeFileSync(join(root, 'dist', 'index.html'), '<head></head>')
  let url
  await assert.rejects(launchDesktop(root, address => { url = address }, { port: 0, startupMs: 50 }), /не подключилось/)
  await assert.rejects(fetch(url))
})
