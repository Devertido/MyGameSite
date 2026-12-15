import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { iconGroups, powerIcons, searchPowerIcons } from '../src/domain/powerIcons.ts'
import { taskProgress } from '../src/data/taskLists.ts'
import { isWallObject, parseWallObjects } from '../src/domain/wallObjects.ts'

test('В библиотеке 100 разных иконок на четырёх квадратных листах', () => {
  assert.equal(powerIcons.length, 100)
  assert.equal(new Set(powerIcons.map(item => item.title)).size, 100)
  for (const group of Object.keys(iconGroups)) {
    const data = readFileSync(new URL('../src/assets/atlas/powers/' + group + '.png', import.meta.url))
    assert.equal(data.readUInt32BE(16), data.readUInt32BE(20))
    assert.ok(data.readUInt32BE(16) >= 960)
    const icons = searchPowerIcons('', group)
    assert.equal(icons.length, 25)
    assert.equal(new Set(icons.map(item => item.row * 5 + item.column)).size, 25)
  }
})

test('Поиск по названию, словам, разделу и вариантам написания', () => {
  const search = (query, group = '') => searchPowerIcons(query, group).map(item => item.title)
  assert.deepEqual(search('  ФАЕРБОЛ '), ['Огненный шар'])
  assert.deepEqual(search('огонь феникс'), ['Феникс'])
  assert.deepEqual(search('веревка'), ['Верёвка'])
  assert.deepEqual(search('молния', 'craft'), [])
  assert.equal(search('молния', 'elements').length, 2)
})

test('Индикатор учитывает изменения задач и пустой список', () => {
  const list = { tasks: [] }
  assert.deepEqual(taskProgress(list), { done: 0, total: 0, percent: 0 })
  list.tasks = [true, false, true].map(done => ({ done }))
  assert.deepEqual(taskProgress(list), { done: 2, total: 3, percent: 67 })
  list.tasks[1].done = true
  assert.deepEqual(taskProgress(list), { done: 3, total: 3, percent: 100 })
  assert.equal(taskProgress({ tasks: Array.from({ length: 500 }, (_, i) => ({ done: i > 0 })) }).percent, 99)
})

test('Старая ссылка и обе диаграммы одного списка сохраняются на одной стене', () => {
  const item = { kind: 'link', id: 'a', x: 2, y: -10, link: { key: 'tasks:42', name: 'Этап', summary: '' } }
  const objects = [item, ...['bar','ring'].map(chart => ({ ...item, id: chart, link: { ...item.link, chart } }))]
  assert.deepEqual(parseWallObjects(JSON.stringify({ version: 1, objects })), objects)
  assert.equal(isWallObject({ ...item, link: { ...item.link, chart: 'pie' } }), false)
  assert.equal(isWallObject({ ...item, link: { ...item.link, key: 'card:1', chart: 'bar' } }), false)
})
