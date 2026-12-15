import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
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

export async function startDesktopServer(root, port = desktopPort) {
  if (!existsSync(join(root, 'dist', 'index.html'))) {
    throw new Error('Нет сборки Атласа. Запустите npm run desktop в папке MyGameSite.')
  }
  try {
    return await preview({
      root, appType: 'mpa', logLevel: 'silent',
      preview: { host: '127.0.0.1', port, strictPort: true, open: false, cors: false },
    })
  } catch (error) {
    if (error.message.includes('already in use')) {
      throw new Error(`Порт ${port} занят. Закройте уже открытый Атлас и повторите запуск.`, { cause: error })
    }
    throw error
  }
}

export async function launchDesktop(root, browser, profile) {
  const server = await startDesktopServer(root)
  try {
    const app = spawn(browser, [
      '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
      '--disable-background-mode', '--app=' + server.resolvedUrls.local[0],
    ], { stdio: 'ignore' })
    const [code] = await once(app, 'exit')
    if (code !== 0) throw new Error('Браузер завершил работу с ошибкой. Код ' + code)
  } finally {
    await server.close()
  }
}

if (import.meta.main) {
  try {
    if (process.argv[2] === '--install') installShortcut()
    else await launchDesktop(project, findBrowser(), join(process.env.LOCALAPPDATA, 'MyGameSite', 'Atlas', 'Profile'))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
