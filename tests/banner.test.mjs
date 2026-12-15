import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bannerPatterns, bannerShapes, bannerSymbols, defaultBanner, isBanner, randomBanner } from '../src/domain/banner.ts'
import { bannerSvg, bannerUrl } from '../src/domain/bannerArt.ts'
import { readReference, writeReference } from '../src/data/referenceStorage.ts'
import { exportTimeline, importTimeline } from '../src/data/timelineStorage.ts'
import { referenceCards } from '../src/domain/referenceCards.ts'
import { renameReferenceCard } from '../src/domain/renameCard.ts'

const org = { id: 'forest', type: 'Государство', name: 'Лесной край', startYear: 125, memberIds: [] }
const timeline = { ...readReference({ getItem: () => null }), organizations: [org] }

test('Знамя можно редактировать после перезагрузки, переименования и восстановления резервной копии', () => {
  const draft = { ...timeline, organizations: [{ ...org, banner: defaultBanner }] }
  const data = new Map()
  writeReference(draft, { setItem: (key, value) => data.set(key, value) })
  const restored = readReference({ getItem: key => data.get(key) })
  const [card] = referenceCards(restored)
  assert.equal(card.image, bannerUrl(defaultBanner))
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
  assert.deepEqual(saved.organizations[0].banner, defaultBanner)
})

test('Произвольную разметку, некорректные цвета и значения нельзя импортировать в знамя', () => {
  for (const banner of [null, [], {}, ...[
    { ink: '#fff" onclick="bad' }, { field: 'url(#x)' }, { accent: 'none' }, { shape: 'constructor' },
    { symbol: '__proto__' }, { pattern: ['split'] }, { trim: 'invalid' }, { scale: 29 }, { scale: 83 },
    { scale: '68' }, { scale: 40.5 }, { fabric: 1 },
  ].map(changes => ({ ...defaultBanner, ...changes }))]) {
    assert.equal(isBanner(banner), false)
    assert.throws(() => bannerSvg(banner))
    assert.throws(() => importTimeline(exportTimeline({ ...timeline, organizations: [{ ...org, banner }] })))
  }
})

test('Каждый силуэт, узор и символ меняет векторный рисунок', () => {
  for (const [field, choices] of Object.entries({ shape: bannerShapes, pattern: bannerPatterns, symbol: bannerSymbols })) {
    const images = Object.keys(choices).map(value => bannerSvg({ ...defaultBanner, [field]: value }))
    assert.equal(new Set(images).size, images.length)
    for (const image of images) {
      assert.match(image, /^<svg .*<\/svg>$/s)
      assert.doesNotMatch(image, /undefined|NaN|<script|<image/)
    }
  }
  assert.match(bannerSvg({ ...defaultBanner, shape: 'flag' }), /viewBox="0 0 450 300"/)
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
