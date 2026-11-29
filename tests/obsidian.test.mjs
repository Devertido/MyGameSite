import assert from 'node:assert/strict'
import { test } from 'node:test'
import { importObsidian, obsidianLinks } from '../src/domain/obsidian.ts'
import { standardYear } from '../src/domain/calendar.ts'
import { exportTimeline, importTimeline } from '../src/data/timelineStorage.ts'

test('Markdown links preserve aliases and resolve explicit and neighbouring folder notes', () => {
  const notes = [
    { path: 'North/City.md', title: 'Город', body: '[[Castle#Ворота|Крепость]] и [[South/Port.md|Гавань]]. ![[Castle]]' },
    { path: 'North/Castle.md', title: 'Замок', body: '' },
    { path: 'South/Port.md', title: 'Порт', body: '' },
  ]
  const links = obsidianLinks(notes)
  assert.deepEqual(links.map(({ source, target, label }) => ({ source, target, label })), [
    { source: 'North/City.md', target: 'North/Castle.md', label: 'Крепость' },
    { source: 'North/City.md', target: 'South/Port.md', label: 'Гавань' },
  ])
})

test('Ambiguous, missing, embedded and self links do not create a wrong chronicle connection', () => {
  const notes = [
    { path: 'Index.md', title: 'Указатель', body: '[[Tower]] [[Missing]] ![[North/Tower]] [[Index]]' },
    { path: 'North/Tower.md', title: 'Северная башня', body: '' },
    { path: 'South/Tower.md', title: 'Южная башня', body: '' },
  ]
  assert.deepEqual(obsidianLinks(notes), [])
})

test('Only accepted links connect imported draft chronicles; originals remain unchanged', () => {
  const notes = [
    { path: 'A.md', title: 'А', body: '[[B]] [[C]] [[B|ещё раз]]' },
    { path: 'B.md', title: 'Б', body: '' },
    { path: 'C.md', title: 'В', body: '' },
  ]
  const before = structuredClone(notes)
  const accepted = obsidianLinks(notes).filter(link => link.target === 'B.md')
  const imported = importObsidian(notes, accepted)
  assert.deepEqual(imported[0].chronicleIds, [imported[1].id])
  assert.deepEqual(imported[1].chronicleIds, [])
  assert.equal(imported.every(entry => entry.status === 'draft'), true)
  assert.equal(new Set(imported.map(entry => entry.id)).size, 3)
  assert.deepEqual(notes, before)
})

test('Imported Markdown content, draft state and links survive timeline backup round trip', () => {
  const notes = [
    { path: 'History.md', title: 'История', body: '# История\n\n**Сведения** о [[Castle|крепости]].' },
    { path: 'Castle.md', title: 'Крепость', body: 'Описание\n- пункт' },
  ]
  const chronicles = importObsidian(notes, obsidianLinks(notes))
  const { daysPerYear, ...calendar } = standardYear
  const timeline = { name: 'Мир', startYear: -10, endYear: 100, daysPerYear,
    calendars: [{ ...calendar, name: 'Основной', era: { systemAnchorYear: 0, calendarAnchorYear: 0, hasYearZero: true } }], chronicles }
  assert.deepEqual(importTimeline(exportTimeline(timeline)).chronicles, chronicles)
})
