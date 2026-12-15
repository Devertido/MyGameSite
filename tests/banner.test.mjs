import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  bannerColors, bannerPatterns, bannerShapes, bannerSymbols, collectionFor, defaultBanner,
  embroideryCollections, isBanner, randomBanner, symbolCollections, symbolFinish, symbolOrigins, symbolsByCollection,
} from '../src/domain/banner.ts'
import { bannerSize, bannerSvg, bannerUrl } from '../src/domain/bannerArt.ts'
import { tintPixels } from '../src/domain/bannerBitmap.ts'
import { divisions } from '../src/domain/bannerFields.ts'
import { readReference, writeReference } from '../src/data/referenceStorage.ts'
import { exportTimeline, importTimeline } from '../src/data/timelineStorage.ts'
import { referenceCards } from '../src/domain/referenceCards.ts'
import { renameReferenceCard } from '../src/domain/renameCard.ts'

const org = { id: 'forest', type: 'Государство', name: 'Лесной край', startYear: 125, memberIds: [] }
const timeline = { ...readReference({ getItem: () => null }), organizations: [org] }
const bitmap = id => readFileSync(new URL('../public/banner-symbols/' + id + '.png', import.meta.url))
const embed = id => id === 'none' ? '' : 'data:image/png;base64,' + bitmap(id).toString('base64')

test('Знамя можно редактировать после перезагрузки, переименования и восстановления резервной копии', () => {
  const draft = { ...timeline, organizations: [{ ...org, banner: defaultBanner }] }
  const data = new Map()
  writeReference(draft, { setItem: (key, value) => data.set(key, value) })
  const restored = readReference({ getItem: key => data.get(key) })
  const [card] = referenceCards(restored)
  assert.deepEqual(card.banner, defaultBanner)
  assert.equal(card.image, undefined)
  const renamed = renameReferenceCard(restored, card, 'Зелёная долина')
  const [item] = importTimeline(exportTimeline(renamed)).organizations
  assert.deepEqual(item.banner, defaultBanner)
  assert.equal(item.name, 'Зелёная долина')
  assert.ok(!exportTimeline(renamed).includes('data:image'))
})

test('Старые организации без знамени загружаются, эмблема остаётся отдельным изображением', () => {
  assert.deepEqual(importTimeline(exportTimeline(timeline)).organizations, [org])
  const emblem = 'data:image/png;base64,AA=='
  const both = { ...timeline, organizations: [{ ...org, emblem, banner: defaultBanner }] }
  const saved = importTimeline(exportTimeline(both))
  assert.equal(saved.organizations[0].emblem, emblem)
  assert.equal(referenceCards(saved)[0].image, emblem)
  assert.equal(referenceCards(saved)[0].banner, undefined)
  assert.deepEqual(saved.organizations[0].banner, defaultBanner)
})

test('Произвольную разметку, некорректные цвета и значения нельзя импортировать в знамя', () => {
  for (const banner of [null, [], {}, ...[
    { ink: '#fff" onclick="bad' }, { field: 'url(#x)' }, { accent: 'none' }, { shape: 'constructor' },
    { symbol: '__proto__' }, { pattern: ['split'] }, { trim: 'invalid' }, { scale: 29 }, { scale: 83 },
    { scale: '68' }, { scale: 40.5 }, { fabric: 1 },
    { third: 'red' }, { fourth: null }, { border: '#123456" onclick="bad' },
  ].map(changes => ({ ...defaultBanner, ...changes }))]) {
    assert.equal(isBanner(banner), false)
    assert.throws(() => bannerSvg(banner))
    assert.throws(() => importTimeline(exportTimeline({ ...timeline, organizations: [{ ...org, banner }] })))
  }
})

test('Каждый силуэт, узор и символ меняет рисунок, PNG встраивается без внешних ссылок', () => {
  for (const [field, choices] of Object.entries({ shape: bannerShapes, pattern: bannerPatterns, symbol: bannerSymbols })) {
    const images = Object.keys(choices).map(value => {
      const banner = { ...defaultBanner, [field]: value }
      return bannerSvg(banner, embed(banner.symbol))
    })
    assert.equal(new Set(images).size, images.length)
    for (const image of images) {
      assert.match(image, /^<svg .*<\/svg>$/s)
      assert.doesNotMatch(image, /<script|href="(?!data:image\/png;base64,)/)
    }
  }
  const png = embed(defaultBanner.symbol)
  const flag = { ...defaultBanner, shape: 'flag' }
  const svg = bannerSvg(flag, png)
  assert.match(svg, /viewBox="0 0 450 300"/)
  assert.ok(svg.includes(png))
  assert.equal(decodeURIComponent(bannerUrl(flag, png).split(',')[1]), svg)
  for (const value of ['', 'https://example.org/image.png', png + '" onerror="alert(1)', 'data:image/svg+xml;base64,AAAA']) {
    assert.throws(() => bannerSvg(flag, value))
  }
  assert.doesNotMatch(bannerSvg({ ...flag, symbol: 'none' }, png), /<image/)
})

test('Все 206 символов доступны в виде прозрачных PNG, случайный выбор сохраняет набор', () => {
  const ids = Object.values(symbolsByCollection).flat()
  assert.equal(ids.length, 206)
  assert.equal(ids.filter(id => symbolFinish(id) === 'thread').length, 124)
  assert.equal(Object.keys(embroideryCollections).length, 14)
  assert.deepEqual(ids.sort(), Object.keys(bannerSymbols).filter(id => id !== 'none').sort())
  assert.equal(Object.keys(symbolOrigins).length, 18)
  for (const key of Object.keys(symbolCollections)) {
    assert.ok(symbolsByCollection[key].length >= 6)
    for (const symbol of symbolsByCollection[key]) {
      assert.equal(collectionFor(symbol), key)
      const finish = Object.hasOwn(embroideryCollections, key) ? 'thread' : key === 'classic' ? 'flat' : 'relief'
      assert.equal(symbolFinish(symbol), finish)
      const next = randomBanner({ ...defaultBanner, symbol }, key)
      assert.notEqual(next.symbol, symbol)
      assert.equal(collectionFor(next.symbol), key)
      const file = bitmap(symbol)
      assert.equal(file.readUInt32BE(0), 0x89504e47)
      assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [512, 512])
      assert.ok([4, 6].includes(file[25]))
    }
  }
})

test('Генератор использует только результаты поиска, включая единственное совпадение', () => {
  const current = { ...defaultBanner, symbol: 'bison' }
  assert.equal(randomBanner(current, ['bison', 'lynx']).symbol, 'lynx')
  assert.equal(randomBanner(current, ['lynx']).symbol, 'lynx')
  assert.equal(randomBanner(current, ['bison']).symbol, 'bison')
  assert.equal(randomBanner(current, []).symbol, 'bison')
})

test('Перекраска сохраняет альфа-канал, тени и блики, классические маски остаются однотонными', () => {
  const pixels = new Uint8ClampedArray([0,0,0,0, 45,45,45,100, 180,180,180,255, 250,250,250,218])
  for (const ink of ['#000000', '#ffffff', '#1177cc']) {
    const result = pixels.slice()
    tintPixels(result, ink, 'relief')
    assert.deepEqual([...result.filter((_,i) => i % 4 === 3)], [0,100,255,218])
    assert.ok(result[4] < result[12])
    assert.equal(Buffer.from(result.slice(8,11)).toString('hex'), ink.slice(1))
  }
  tintPixels(pixels, '#112233', 'flat')
  assert.deepEqual([...pixels], [17,34,51,0, 17,34,51,100, 17,34,51,255, 17,34,51,218])
})

test('Цвет нити сохраняет рисунок стежков, прозрачность и выбранный оттенок при восстановлении', () => {
  const banner = { ...defaultBanner, symbol: 'wyvern', ink: '#d54448', fabric: false }
  const saved = importTimeline(exportTimeline({ ...timeline, organizations: [{ ...org, banner }] }))
  assert.deepEqual(saved.organizations[0].banner, banner)
  const thread = new Uint8ClampedArray([90,90,90,138, 208,208,208,255, 255,255,255,0])
  const metal = thread.slice()
  tintPixels(metal, banner.ink, 'relief')
  tintPixels(thread, banner.ink, symbolFinish(banner.symbol))
  assert.deepEqual([...thread.slice(4,8)], [213,68,72,255])
  assert.ok(thread[0] < thread[4] && thread[4] < thread[8] && thread[8] < metal[8])
  assert.deepEqual([thread[3], thread[11]], [138,0])
})

test('Генератор меняет символ и сохраняет настройку фактуры', () => {
  let current = { ...defaultBanner, fabric: false }
  for (let i = 0; i < 50; i++) {
    const next = randomBanner(current)
    assert.ok(isBanner(next))
    assert.notEqual(next.symbol, current.symbol)
    assert.notEqual(next.symbol, 'none')
    assert.equal(next.fabric, false)
    current = next
  }
})

test('Знамя старого образца сохраняет чередование четвертей и цвет каймы', () => {
  const legacy = {
    shape: 'shield', pattern: 'quartered', symbol: 'stag', trim: 'ornate', scale: 68, fabric: false,
    field: '#123456', accent: '#345678', ink: '#abcdef',
  }
  const record = { ...timeline, organizations: [{ ...org, banner: legacy }] }
  const saved = importTimeline(exportTimeline(record)).organizations[0].banner
  assert.deepEqual(saved, legacy)
  const expanded = { ...legacy, third: legacy.accent, fourth: legacy.field, border: legacy.ink }
  assert.equal(bannerSvg(saved, embed('stag')), bannerSvg(expanded, embed('stag')))
})

test('Все шесть цветов сохраняются независимо, в том числе при смене символа', () => {
  const banner = { ...defaultBanner, shape: 'triple', pattern: 'waves', symbol: 'dragon',
    third: '#123456', fourth: '#543210', border: '#c0ffee' }
  const record = { ...timeline, organizations: [{ ...org, banner }] }
  const saved = importTimeline(exportTimeline(record)).organizations[0].banner
  assert.deepEqual(saved, banner)
  const colors = Object.values(bannerColors(saved))
  assert.equal(new Set(colors).size, 6)
  assert.deepEqual(bannerColors(saved), bannerColors(banner))
  const svg = bannerSvg(saved, embed(saved.symbol))
  for (const color of colors.filter(c => c !== saved.ink)) assert.ok(svg.includes(color))
  const plain = bannerSvg({ ...saved, pattern: 'plain', symbol: 'none' })
  assert.ok(plain.includes(saved.border))
  for (const color of [saved.accent, saved.third, saved.fourth, saved.ink]) assert.ok(!plain.includes(color))
})

test('Все деления поля используют свои цвета на каждой форме знамени', () => {
  for (const shape of Object.keys(bannerShapes)) {
    const { width, height } = bannerSize(shape)
    for (const pattern of Object.keys(bannerPatterns)) {
      const banner = { ...defaultBanner, shape, pattern, trim: 'none', symbol: 'none' }
      const svg = bannerSvg(banner)
      assert.ok(svg.includes(`viewBox="0 0 ${width} ${height}"`))
      const colors = [banner.field, banner.accent, banner.third, banner.fourth]
      colors.forEach((color, i) => assert.equal(svg.includes(color), i <= divisions[pattern].length))
    }
  }
})
