import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { preview } from 'vite'

// A different port would give the same user a different localStorage and IndexedDB.
const desktopPort = 47831
const scripts = import.meta.dirname
const project = join(scripts, '..')

function installShortcut() {
  if (process.platform !== 'win32') throw new Error('Ярлык предназначен для Windows.')
  const compiler = join(process.env.SystemRoot, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe')
  const options = { cwd: scripts, stdio: 'inherit', windowsHide: true }
  execFileSync(compiler, [
    '/nologo', '/target:winexe', '/codepage:65001', '/win32icon:atlas.ico', '/out:Atlas.exe', 'Atlas.cs',
  ], options)
  execFileSync(join(scripts, 'Atlas.exe'), ['--install', process.execPath], options)
  console.log('Ярлык «Атлас» создан на рабочем столе.')
}

function findBrowser() {
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean)
  for (const path of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']) {
    const browser = roots.map(dir => join(dir, path)).find(file => existsSync(file))
    if (browser) return browser
  }
  throw new Error('Для запуска нужен Microsoft Edge или Google Chrome.')
}

// Only the local launcher adds this connection. It stays open in minimized windows
// without relying on browser timers and reconnects automatically after a reload.
function desktopSession(root, onConnect) {
  const sessionPath = '/__atlas_session'
  const script = `<script>
    (() => {
      let session
      const connect = () => { session ??= new EventSource('${sessionPath}') }
      connect()
      addEventListener('pagehide', () => { session.close(); session = null })
      addEventListener('pageshow', connect)
    })()
  </script>`
  const index = join(root, 'dist', 'index.html')
  return {
    name: 'atlas-desktop-session',
    configurePreviewServer({ middlewares, config }) {
      middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0]
        if (req.method !== 'GET') return next()
        if (path === sessionPath && req.headers.accept === 'text/event-stream') {
          onConnect(res)
          res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
          res.write('retry: 500\n\n')
          return
        }
        if (path !== config.base && path !== config.base + 'index.html') return next()
        // A rebuild changes the hashed script URLs while this launcher keeps running.
        const html = readFileSync(index, 'utf8').replace('</head>', script + '</head>')
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(html)
      })
    },
  }
}

export async function startDesktopServer(root, port = desktopPort, onConnect) {
  if (!existsSync(join(root, 'dist', 'index.html'))) {
    throw new Error('Нет сборки Атласа. Запустите npm run desktop в папке MyGameSite.')
  }
  try {
    return await preview({
      root, appType: 'mpa', logLevel: 'silent',
      plugins: onConnect ? [desktopSession(root, onConnect)] : [],
      preview: { host: '127.0.0.1', port, strictPort: true, open: false, cors: false },
    })
  } catch (error) {
    if (error.message.includes('already in use')) {
      throw new Error(`Порт ${port} занят. Закройте уже открытый Атлас и повторите запуск.`, { cause: error })
    }
    throw error
  }
}

async function openWindow(url) {
  const profile = join(process.env.LOCALAPPDATA, 'MyGameSite', 'Atlas', 'Profile')
  const app = spawn(findBrowser(), [
    '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
    '--disable-background-mode', '--app=' + url,
  ], { stdio: 'ignore' })
  // Edge may hand the window to a running browser or restart its own process.
  await once(app, 'spawn')
  app.unref()
}

export async function launchDesktop(root, open = openWindow, { port, startupMs = 45000, idleMs = 3000 } = {}) {
  const { promise: finished, resolve } = Promise.withResolvers()
  let windows = 0
  let timer
  const server = await startDesktopServer(root, port, response => {
    clearTimeout(timer)
    windows++
    response.once('close', () => {
      if (--windows === 0) timer = setTimeout(() => resolve(true), idleMs)
    })
  })
  try {
    if (!windows) timer = setTimeout(() => resolve(false), startupMs)
    await open(server.resolvedUrls.local[0])
    if (!await finished) throw new Error('Окно Атласа не подключилось вовремя. Откройте ярлык ещё раз.')
  } finally {
    await server.close()
    clearTimeout(timer)
  }
}

if (import.meta.main) {
  try {
    if (process.argv[2] === '--install') installShortcut()
    else await launchDesktop(project)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
