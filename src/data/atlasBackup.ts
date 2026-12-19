import { importTimeline, timelineYearPrefix } from './timelineStorage.ts'
import { readReference, referenceId, referenceKey } from './referenceStorage.ts'
import { parseStudy, studyStorageKey } from '../domain/study.ts'
import { parseWallObjects, wallObjectsKey } from '../domain/wallObjects.ts'
import { markdownPagesKey, parseMarkdownPages } from './markdownPages.ts'
import { parseWallFolders, wallFoldersKey } from './wallFolders.ts'
import { parseWallVaults, wallVaultsKey } from './wallVaults.ts'
import { appearanceKey, parseAppearance } from '../domain/homeAppearance.ts'
import { foldersKey, parseHomeFolders } from '../domain/homeFolders.ts'
import { referenceCards } from '../domain/referenceCards.ts'
import { atlasCardsKey, parseAtlasCards } from '../domain/atlasCards.ts'
import { parseSkillTrees, skillTreesKey } from './skillTrees.ts'
import { parseTaskLists, taskListsKey } from './taskLists.ts'
import { cartographerKey, parseWorldMaps } from './cartographer.ts'
import { activeWallProjectKey, isWallProjectKey, parseWallProject, wallProjectKey } from './wallProjects.ts'
import { checkedModulesKey, moduleNamesKey, parseCheckedModules, parseModuleNames } from '../domain/wallModules.ts'
import { interfaceThemeKey, isInterfaceTheme } from '../domain/interfaceThemes.ts'
import { parseNameLibrary } from '../domain/nameLibrary.ts'
import { isStoredCabinetLandscapeId, cabinetLandscapeStorageKey } from '../domain/cabinetLandscapes.ts'
import type { Timeline } from '../domain/timeline.ts'
import { t } from '../i18n.ts'

const timelinePrefix = 'arena-atlas:timeline:v1:'
const namesKey = 'arena-atlas:names:v1'
const activeKey = 'arena-atlas:active-world:v1'
const selectionKey = 'arena-atlas:selection:v1'
const toggleKeys = new Set([
  'arena-atlas:ui:large-text', 'arena-atlas:ui:music-animation',
  'arena-atlas:ui:wall-grid', 'arena-atlas:ui:wall-axes',
])
const fixedKeys = new Set([
  appearanceKey, foldersKey, atlasCardsKey, skillTreesKey, taskListsKey, cartographerKey,
  referenceKey, studyStorageKey, wallObjectsKey, activeWallProjectKey, namesKey, activeKey, selectionKey, cabinetLandscapeStorageKey, markdownPagesKey,
  'arena-atlas:ui:language', checkedModulesKey, moduleNamesKey, interfaceThemeKey, wallFoldersKey, wallVaultsKey, ...toggleKeys,
  'arena-atlas:music-volume', 'arena-atlas:ui:music-volume',
])

export const fullAtlasBackupByteLimit = 64 * 1024 * 1024
export const fullAtlasStorageByteLimit = 25 * 1024 * 1024
export const fullAtlasMusicByteLimit = 20 * 1024 * 1024

type StoredValue = { key: string; value: string }
type StoredMusic = { name: string; type: string; lastModified: number; size: number; base64: string }
export type FullAtlasBackup = {
  kind: 'arena-atlas-full'; version: 1; createdAt: string
  storage: StoredValue[]; music: StoredMusic | null
}
export type FullAtlasBackupPreview = {
  createdAt: string
  worlds: { id: string; name: string; calendars: number; characters: number; events: number }[]
  referenceName: string | null
  books: number; cards: number; links: number; names: number; projects: number; settings: number
  folders: number; homeCards: number; skills: number; stories: number; taskLists: number; worldMaps: number
  music: { name: string; size: number } | null
}
export type AtlasBackupStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'length' | 'key'>
/** The music transaction must abort if applyStorage throws, including after a put succeeds. */
export type AtlasBackupMusic = {
  load: () => Promise<File | undefined>
  replaceAtomically: (track: File | null, applyStorage: () => void) => Promise<void>
}
export type AtlasBackupEnvironment = { storage: AtlasBackupStorage; music: AtlasBackupMusic }

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const byteLength = (value: string) => new TextEncoder().encode(value).byteLength
function requireKeys(value: Record<string, unknown>, keys: string[]) {
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) {
    throw new Error(t('Структура общей копии не поддерживается. Исходные данные не изменены.'))
  }
}
function requireOnlyKeys(value: Record<string, unknown>, keys: string[]) {
  if (Object.keys(value).some(key => !keys.includes(key))) throw new Error(t('В записи есть неподдерживаемые поля.'))
}
function allowedKey(key: string) {
  return fixedKeys.has(key) || isWallProjectKey(key) || [timelinePrefix, timelineYearPrefix].some(prefix =>
    key.startsWith(prefix) && Boolean(key.slice(prefix.length).trim()) && key.slice(prefix.length) !== referenceId && key.length <= 1024)
}
function assertNoDroppedFields(source: unknown, parsed: unknown) {
  if (Array.isArray(source) && Array.isArray(parsed)) {
    source.forEach((item, index) => assertNoDroppedFields(item, parsed[index]))
  } else if (record(source) && record(parsed)) {
    for (const key of Object.keys(source)) {
      if (!Object.hasOwn(parsed, key)) throw new Error(t('В записи есть неподдерживаемые поля.'))
      assertNoDroppedFields(source[key], parsed[key])
    }
  }
}
function readTimeline(json: string, wrapped: boolean): Timeline {
  const source: unknown = JSON.parse(json)
  if (wrapped) {
    if (!record(source)) throw new Error(t('Некорректный справочник.'))
    requireKeys(source, ['version', 'timeline'])
  }
  const original = wrapped && record(source) ? source.timeline : source
  const timeline = importTimeline(wrapped ? json : JSON.stringify({ version: 1, timeline: source }))
  // The old single-calendar format remains readable; raw values are retained in the backup.
  const comparable = record(original) && !('calendars' in original) && record(original.calendar)
    ? { ...original, calendar: undefined, calendars: [{ ...original.calendar, name: 'Основной календарь' }] }
    : original
  if (record(comparable) && comparable.calendar === undefined) delete comparable.calendar
  assertNoDroppedFields(comparable, timeline)
  return timeline
}

function validateStorage(entries: StoredValue[]): FullAtlasBackupPreview {
  const values = new Map<string, string>()
  let bytes = 0
  const worlds = new Map<string, Timeline>()
  let selectedProjectKey: string | undefined
  let reference: Timeline | null = null
  let books = 0, cards = 0, links = 0, names = 0, projects = 0, settings = 0
  let folders = 0, homeCards = 0, skills = 0, stories = 0, taskLists = 0, worldMaps = 0
  for (const entry of entries) {
    if (!record(entry)) throw new Error(t('Некорректная запись хранилища.'))
    requireKeys(entry, ['key', 'value'])
    if (typeof entry.key !== 'string' || typeof entry.value !== 'string' || !allowedKey(entry.key) || values.has(entry.key)) {
      throw new Error(t('В копии есть посторонний, повторяющийся или неподдерживаемый ключ.'))
    }
    bytes += byteLength(entry.key) + byteLength(entry.value)
    if (bytes > fullAtlasStorageByteLimit) throw new Error(t('Данные Атласа превышают 25 МБ.'))
    values.set(entry.key, entry.value)
    try {
      if (entry.key.startsWith(timelinePrefix)) worlds.set(entry.key.slice(timelinePrefix.length), readTimeline(entry.value, false))
      else if (entry.key === referenceKey) reference = readTimeline(entry.value, true)
      else if (entry.key === wallObjectsKey) { parseWallObjects(entry.value); projects++ }
      else if (entry.key === markdownPagesKey) parseMarkdownPages(entry.value)
      else if (entry.key === wallFoldersKey) parseWallFolders(entry.value)
      else if (entry.key === wallVaultsKey) parseWallVaults(entry.value)
      else if (entry.key === foldersKey) folders = parseHomeFolders(entry.value).length
      else if (entry.key === atlasCardsKey) homeCards = parseAtlasCards(entry.value).length
      else if (entry.key === taskListsKey) taskLists = parseTaskLists(entry.value).length
      else if (entry.key === cartographerKey) worldMaps = parseWorldMaps(entry.value).length
      else if (entry.key === skillTreesKey) {
        const trees = parseSkillTrees(entry.value)
        stories = trees.filter(tree => tree.kind === 'story').length
        skills = trees.length - stories
      }
      else if (isWallProjectKey(entry.key)) { parseWallProject(entry.value); projects++ }
      else if (entry.key === studyStorageKey) {
        const study = parseStudy(entry.value)
        requireKeys(study as unknown as Record<string, unknown>, ['version', 'books', 'cards', 'links'])
        study.books.forEach(book => requireOnlyKeys(book, ['id', 'title', 'description', 'category', 'cover', 'body', 'bodyHtml', 'author', 'collection', 'kind', 'source', 'updated']))
        study.cards.forEach(card => requireOnlyKeys(card, ['id', 'title', 'text', 'x', 'y', 'image', 'noteStyle']))
        study.links.forEach(link => requireOnlyKeys(link, ['id', 'from', 'to', 'label']))
        books = study.books.length; cards = study.cards.length; links = study.links.length
      } else if (entry.key === namesKey) {
        const raw: unknown = JSON.parse(entry.value)
        if (!record(raw)) throw new Error(t('Некорректная база имён.'))
        requireKeys(raw, raw.version === 1 ? ['version', 'names'] : ['version', 'entries'])
        const library = parseNameLibrary(entry.value)
        const originalEntries = raw.version === 1 ? raw.names : raw.entries
        if (!Array.isArray(originalEntries) || originalEntries.length !== library.entries.length) throw new Error(t('В базе имён есть повторы.'))
        names = library.entries.length
      } else {
        settings++
        if (entry.key.startsWith(timelineYearPrefix) &&
          (!Number.isSafeInteger(Number(entry.value)) || String(Number(entry.value)) !== entry.value)) throw new Error(t('Некорректный год.'))
        if (entry.key === appearanceKey) parseAppearance(entry.value)
        if (entry.key === activeWallProjectKey) selectedProjectKey = wallProjectKey(entry.value)
        if (entry.key === 'arena-atlas:ui:language' && !['ru', 'en'].includes(entry.value)) throw new Error(t('Некорректный язык.'))
        if (entry.key === checkedModulesKey && parseCheckedModules(entry.value) === null) throw new Error(t('Некорректная настройка интерфейса.'))
        if (entry.key === moduleNamesKey && parseModuleNames(entry.value) === null || entry.key === interfaceThemeKey && !isInterfaceTheme(entry.value)) {
          throw new Error(t('Некорректная настройка интерфейса.'))
        }
        if (toggleKeys.has(entry.key) && !['true', 'false'].includes(entry.value)) throw new Error(t('Некорректная настройка интерфейса.'))
        if (['arena-atlas:music-volume', 'arena-atlas:ui:music-volume'].includes(entry.key) &&
          (!entry.value.trim() || !Number.isFinite(Number(entry.value)) || Number(entry.value) < 0 || Number(entry.value) > 100)) throw new Error(t('Некорректная громкость.'))
        if (entry.key === cabinetLandscapeStorageKey && !isStoredCabinetLandscapeId(entry.value)) throw new Error(t('Неподдерживаемый пейзаж.'))
      }
    } catch (issue) {
      throw new Error(`${t('Не удалось проверить запись')} «${entry.key}». ${issue instanceof Error ? t(issue.message) : t('Данные повреждены.')}`)
    }
  }
  if (selectedProjectKey !== undefined && !values.has(selectedProjectKey)) {
    throw new Error(t('Выбранный проект отсутствует в общей копии.'))
  }
  const active = values.get(activeKey)
  if (active !== undefined && active !== '' && active !== referenceId && !worlds.has(active)) throw new Error(t('Выбранный мир отсутствует в общей копии.'))
  const selection = values.get(selectionKey)
  if (selection !== undefined) {
    const value: unknown = JSON.parse(selection)
    if (!record(value)) throw new Error(t('Некорректный выбор календаря.'))
    requireKeys(value, ['id', 'calendarIndex'])
    const world = value.id === referenceId
      ? reference ?? readReference({ getItem: () => null })
      : typeof value.id === 'string' ? worlds.get(value.id) : undefined
    if (!(value.id === '' && worlds.size === 0 && value.calendarIndex === 0) &&
      (!world || !Number.isInteger(value.calendarIndex) || (value.calendarIndex as number) < 0 || (value.calendarIndex as number) >= world.calendars.length)) {
      throw new Error(t('Выбранный календарь ссылается на отсутствующий мир или календарь.'))
    }
  }
  return {
    createdAt: '', worlds: [...worlds].map(([id, world]) => ({ id, name: world.name, calendars: world.calendars.length,
      characters: world.characters?.length ?? 0, events: world.events?.length ?? 0 })),
    referenceName: reference?.name ?? null, books, cards, links, names, projects, settings, music: null,
    folders, homeCards: homeCards + (reference?.characters?.length ?? 0) + referenceCards(reference).length,
    skills, stories, taskLists, worldMaps,
  }
}

function validMusicMetadata(music: Omit<StoredMusic, 'base64'>) {
  return typeof music.name === 'string' && music.name.length <= 1024 && /\.mp3$/i.test(music.name) &&
    ['', 'audio/mpeg', 'audio/mp3'].includes(music.type) && Number.isSafeInteger(music.lastModified) && music.lastModified >= 0 &&
    Number.isSafeInteger(music.size) && music.size > 0 && music.size <= fullAtlasMusicByteLimit
}
function validateMusic(music: unknown): asserts music is StoredMusic | null {
  if (music === null) return
  if (!record(music)) throw new Error(t('Некорректная музыка в копии.'))
  requireKeys(music, ['name', 'type', 'lastModified', 'size', 'base64'])
  if (!validMusicMetadata(music as StoredMusic) || typeof music.base64 !== 'string' ||
    music.base64.length !== 4 * Math.ceil((music.size as number) / 3) ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(music.base64)) {
    throw new Error(t('Музыка повреждена или превышает 20 МБ.'))
  }
  const decoded = atob(music.base64)
  if (decoded.length !== music.size || btoa(decoded) !== music.base64) throw new Error(t('Размер или кодировка музыки не совпадают.'))
}
function parseBackup(json: string): { backup: FullAtlasBackup; preview: FullAtlasBackupPreview } {
  if (json.length > fullAtlasBackupByteLimit || byteLength(json) > fullAtlasBackupByteLimit) throw new Error(t('Общая копия превышает 64 МБ.'))
  let value: unknown
  try { value = JSON.parse(json.replace(/^\uFEFF/u, '')) }
  catch { throw new Error(t('Не удалось прочитать общую копию. Проверьте JSON-файл.')) }
  if (!record(value)) throw new Error(t('Файл не содержит общую копию Атласа.'))
  requireKeys(value, ['kind', 'version', 'createdAt', 'storage', 'music'])
  if (value.kind !== 'arena-atlas-full' || value.version !== 1 || typeof value.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(value.createdAt)) || new Date(value.createdAt).toISOString() !== value.createdAt ||
    !Array.isArray(value.storage) || value.storage.length > 10_000) {
    throw new Error(t('Формат или версия общей копии Атласа не поддерживается.'))
  }
  const preview = validateStorage(value.storage)
  validateMusic(value.music)
  return { backup: value as FullAtlasBackup, preview: { ...preview, createdAt: value.createdAt,
    music: value.music ? { name: value.music.name, size: value.music.size } : null } }
}
export function previewFullAtlasBackup(json: string): FullAtlasBackupPreview {
  return parseBackup(json).preview
}

function snapshotStorage(storage: AtlasBackupStorage): StoredValue[] {
  const result: StoredValue[] = []
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (key === null) throw new Error(t('Хранилище изменилось во время чтения. Повторите действие.'))
    if (!key.startsWith('arena-atlas:')) continue
    if (!allowedKey(key)) throw new Error(`${t('Неподдерживаемый ключ')} «${key}». ${t('Исходные данные не изменены.')}`)
    const value = storage.getItem(key)
    if (value === null) throw new Error(t('Хранилище изменилось во время чтения. Повторите действие.'))
    result.push({ key, value })
  }
  result.sort((left, right) => left.key.localeCompare(right.key))
  return result
}
function assertUnchanged(storage: AtlasBackupStorage, snapshot: StoredValue[]) {
  if (JSON.stringify(snapshotStorage(storage)) !== JSON.stringify(snapshot)) throw new Error(t('Данные Атласа изменились. Повторите действие.'))
}
async function encodeMusic(track: File | undefined): Promise<StoredMusic | null> {
  if (track === undefined) return null
  if (!(track instanceof File) || !validMusicMetadata(track)) throw new Error(t('Сохранённая музыка повреждена или не поддерживается. Исходные данные не изменены.'))
  const bytes = new Uint8Array(await track.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768))
  return { name: track.name, type: track.type, lastModified: track.lastModified, size: track.size, base64: btoa(binary) }
}
function decodeMusic(music: StoredMusic | null): File | null {
  if (music === null) return null
  const binary = atob(music.base64)
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
  return new File([bytes], music.name, { type: music.type, lastModified: music.lastModified })
}
function makeBackup(storage: StoredValue[], music: StoredMusic | null): FullAtlasBackup {
  return { kind: 'arena-atlas-full', version: 1, createdAt: new Date().toISOString(), storage, music }
}

async function openMusicDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('arena-atlas-audio', 1)
    let settled = false
    const timer = setTimeout(() => { settled = true; reject(new Error(t('Музыкальное хранилище занято. Закройте другие вкладки Атласа и повторите действие.'))) }, 10_000)
    request.onupgradeneeded = event => {
      if ((event as IDBVersionChangeEvent).oldVersion === 0) request.result.createObjectStore('music')
    }
    request.onerror = () => { clearTimeout(timer); settled = true; reject(request.error ?? new Error(t('Не удалось открыть музыкальное хранилище.'))) }
    request.onsuccess = () => {
      clearTimeout(timer)
      if (settled) { request.result.close(); return }
      settled = true
      if (!request.result.objectStoreNames.contains('music')) {
        request.result.close(); reject(new Error(t('Формат музыкального хранилища не поддерживается.'))); return
      }
      resolve(request.result)
    }
  })
}
const browserMusic: AtlasBackupMusic = {
  async load() {
    const database = await openMusicDatabase()
    try {
      return await new Promise<File | undefined>((resolve, reject) => {
        const transaction = database.transaction('music', 'readonly')
        const request = transaction.objectStore('music').get('background')
        transaction.oncomplete = () => resolve(request.result as File | undefined)
        transaction.onabort = () => reject(transaction.error ?? new Error(t('Не удалось прочитать музыку.')))
      })
    } finally { database.close() }
  },
  async replaceAtomically(track, applyStorage) {
    const database = await openMusicDatabase()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('music', 'readwrite')
        let failure: unknown
        const store = transaction.objectStore('music')
        const request = track === null ? store.delete('background') : store.put(track, 'background')
        request.onsuccess = () => {
          try { applyStorage() }
          catch (issue) { failure = issue; transaction.abort() }
        }
        transaction.oncomplete = () => resolve()
        transaction.onabort = () => reject(failure ?? transaction.error ?? new Error(t('Не удалось восстановить музыку.')))
      })
    } finally { database.close() }
  },
}
function environment(options?: Partial<AtlasBackupEnvironment>): AtlasBackupEnvironment {
  return { storage: options?.storage ?? globalThis.localStorage, music: options?.music ?? browserMusic }
}
let restoring = false
export async function exportFullAtlasBackup(options?: Partial<AtlasBackupEnvironment>): Promise<string> {
  const { storage, music } = environment(options)
  const snapshot = snapshotStorage(storage)
  validateStorage(snapshot)
  const encoded = await encodeMusic(await music.load())
  assertUnchanged(storage, snapshot)
  const json = JSON.stringify(makeBackup(snapshot, encoded), null, 2)
  parseBackup(json)
  return json
}

/** Contains a complete pre-restore copy if the browser also prevents compensating writes. */
export class AtlasBackupRestoreError extends Error {
  recoveryJson: string
  constructor(recoveryJson: string) {
    super(t('Браузер не позволил завершить откат. Скачайте исходную копию для восстановления и обновите страницу.'))
    this.name = 'AtlasBackupRestoreError'
    this.recoveryJson = recoveryJson
  }
}
function replaceStorage(storage: AtlasBackupStorage, from: StoredValue[], to: StoredValue[]) {
  // Removing only known Atlas keys first also frees enough room for a quota-error rollback.
  const target = new Map(to.map(entry => [entry.key, entry.value]))
  for (const entry of from) if (storage.getItem(entry.key) !== null) storage.removeItem(entry.key)
  for (const [key, value] of target) storage.setItem(key, value)
}
export async function restoreFullAtlasBackup(json: string, options?: Partial<AtlasBackupEnvironment>): Promise<void> {
  if (restoring) throw new Error(t('Восстановление уже выполняется.'))
  const { backup } = parseBackup(json)
  const { storage, music } = environment(options)
  restoring = true
  try {
    const original = snapshotStorage(storage)
    validateStorage(original)
    const originalMusic = await encodeMusic(await music.load())
    const recoveryJson = JSON.stringify(makeBackup(original, originalMusic), null, 2)
    parseBackup(recoveryJson)
    const track = decodeMusic(backup.music)
    assertUnchanged(storage, original)
    let touched = false
    try {
      await music.replaceAtomically(track, () => {
        assertUnchanged(storage, original)
        touched = true
        replaceStorage(storage, original, backup.storage)
      })
      if (!touched) throw new Error(t('Музыкальное хранилище не подтвердило восстановление.'))
    } catch (issue) {
      if (touched) {
        try {
          // This union includes keys added before a failed write; unrelated keys never enter it.
          replaceStorage(storage, [...original, ...backup.storage], original)
          assertUnchanged(storage, original)
        } catch { throw new AtlasBackupRestoreError(recoveryJson) }
      }
      throw new Error(`${t('Не удалось восстановить Атлас. Исходные данные сохранены.')} ${issue instanceof Error ? issue.message : ''}`)
    }
  } finally { restoring = false }
}
