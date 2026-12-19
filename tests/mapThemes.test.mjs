import assert from 'node:assert/strict'
import test from 'node:test'
import { appendEdit, createWorldMap, mapPlaces, mapRegions, validWorldMap } from '../src/domain/cartographer.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'
import { changeYears, mapAtYear, mapDocument } from '../src/domain/mapHistory.ts'
import { focusColor, themeData, unknownColor } from '../src/domain/mapThemes.ts'
import { mapThemes, pairId } from '../src/domain/mapRelations.ts'

const a = { kind: 'region', name: 'Север', key: 'a', parent: '', color: '#134e34', crest: 'star' }
const b = { ...a, name: 'Юг', key: 'b', color: '#934413', organization: 'reference:organization:king' }
const c = { ...a, name: 'Восток', key: 'c' }
const province = { ...a, name: 'Лес', key: 'p', parent: 'a', province: true }
const area = (region, x, w) => ({ kind: 'territory', region, size: 10, outline: true, points: [x, 0, x + w, 0, x + w, 700, x, 700] })
const port = { kind: 'place', key: 'reference:location:port', name: 'Порт', x: 200, y: 300 }
const city = { ...port, key: 'reference:location:city', name: 'Город', x: 720 }
const map = [{ kind: 'plain' }, a, b, c, province, area('a', 0, 500), area('p', 150, 120), area('b', 500, 500), port, city]
  .reduce(appendEdit, { ...createWorldMap('Земли', 1000, 700), political: true, timelineId: 'main' })
const reference = {
  locations: [
    { id: 'port', title: 'Порт', population: [{ race: 'Люди', count: 1000 }, { race: 'Эльфы', count: 200 }] },
    { id: 'city', title: 'Город', population: [{ race: 'Эльфы', count: 500 }] },
    { id: 'elsewhere', title: 'Другой остров', population: [{ race: 'Эльфы', count: 8000 }] },
  ],
  lore: {
    cultures: [{ id: 'coast', name: 'Берег', links: [] }, { id: 'hill', name: 'Холмы', links: [{ kind: 'locations', id: 'city' }] }],
    faiths: [{ id: 'sun', name: 'Солнце', links: [{ kind: 'organizations', id: 'king' }] }, { id: 'moon', name: 'Луна', links: [] }],
    raceDetails: [{ name: 'Люди', cultureIds: ['coast'] }],
  },
}
const at = (map, year, edit) => mapDocument(appendEdit(mapAtYear(map, year), edit))
const data = (theme, doc = map, year = 0, focus = 'a', filter = '') => {
  const view = mapAtYear({ ...doc, theme }, year)
  return themeData(view, mapRegions(view), mapPlaces(view), reference, focus, filter)
}
const relation = (from, to, status, score) => ({ kind: 'relation', from, to, status, score })
const route = (from, to, goods) => ({ kind: 'tradeRoute', from: from.key, to: to.key, goods })

test('all thematic modes survive storage without changing normal political colours', () => {
  for (const [theme] of mapThemes) {
    const [stored] = parseWorldMaps(JSON.stringify([{ ...map, theme }]))
    assert.equal(stored.theme, theme)
    assert.equal(mapRegions(stored)[0].color, a.color)
    assert.equal(data(theme).overlay.colors.size, 4)
  }
  assert.equal(validWorldMap({ ...map, theme: 'bad' }), false)
})

test('population counts placed locations once and follows the province across a transfer', () => {
  const extra = appendEdit(map, { ...port, key: 'map-location:extra' })
  const transferred = at(extra, 20, { ...province, parent: b.key })
  assert.equal(data('population', transferred, 19).totals.get('a'), 1200)
  const next = data('population', transferred, 20)
  assert.equal(next.totals.get('p'), 1200)
  assert.equal(next.totals.get('b'), 1700)
  assert.equal(next.overlay.colors.get('a'), unknownColor)
  assert.equal(next.overlay.dots.length, 2)
  assert.equal(data('races', extra).legend.get('race:Эльфы').count, 700)
  assert.equal(data('races').territoryText.get('p'), 'Люди')
  assert.equal(data('races', map, 0, '', 'race:Эльфы').territoryText.get('p'), 'Эльфы · 200')
})

test('culture and faith use linked cards and allow historical overrides and reset', () => {
  assert.equal(data('cultures').territoryText.get('a'), 'Берег')
  assert.equal(data('cultures').territoryText.get('b'), 'Холмы')
  let next = at(map, 10, { ...b, faithId: 'moon' })
  next = at(next, 11, b)
  const [saved] = parseWorldMaps(JSON.stringify([next]))
  assert.deepEqual([9, 10, 11].map(y => data('faiths', saved, y).territoryText.get('b')), ['Солнце', 'Луна', 'Солнце'])
})

test('diplomacy stores one relation per pair, with directional vassals, dates and undo', () => {
  let next = at(map, 10, relation('a', 'b', 'alliance', 60))
  next = at(next, 30, relation('a', 'b', 'vassal', -10))
  next = at(next, 20, relation('b', 'a', 'war', -100))
  next = at(next, 50, relation('b', 'a', null))
  const [saved] = parseWorldMaps(JSON.stringify([next]))
  assert.deepEqual(changeYears(saved), [10, 20, 30, 50])
  const states = [9, 10, 20, 30, 50].map(year => data('diplomacy', saved, year))
  assert.deepEqual(states.map(d => d.diplomacy.get(pairId('a', 'b'))?.status), [undefined, 'alliance', 'war', 'vassal', undefined])
  assert.equal(states[1].overlay.colors.get('p'), focusColor)
  assert.equal(states[3].territoryText.get('b'), 'Сюзерен · -10')
  assert.equal(data('diplomacy', saved, 31, 'b').territoryText.get('a'), 'Вассал · -10')
  assert.equal(data('diplomacy', { ...saved, cursor: saved.cursor - 1 }, 50).diplomacy.size, 1)
})

test('invalid, circular and conflicting relations are rejected, including retroactive ones', () => {
  const vassal = at(map, 30, relation('a', 'b', 'vassal'))
  const chain = at(vassal, 20, relation('b', 'c', 'vassal'))
  assert.ok(validWorldMap(chain))
  for (const item of [relation('a', 'a', 'war'), relation('b', 'p', 'alliance'), relation('a', 'missing', 'war'),
    relation('a', 'b', 'bad'), relation('a', 'b', 'war', 120), relation('a', 'c', 'vassal'), relation('c', 'a', 'vassal')]) {
    assert.equal(validWorldMap(at(chain, 10, item)), false)
  }
  const retired = at(chain, 40, { kind: 'retire', key: 'b' })
  assert.equal(data('diplomacy', retired, 40).diplomacy.size, 0)
})

test('trade routes follow pins, support reverse goods, filtering, deletion and conversion to a linked card', () => {
  const loose = { ...port, key: 'map-location:loose', name: 'Маяк' }
  let doc = appendEdit(map, loose)
  doc = at(doc, 1, route(loose, city, ['Рыба', 'Соль']))
  const linked = { ...loose, key: 'reference:location:lighthouse', replaces: loose.key, x: 90 }
  doc = appendEdit(doc, linked)
  doc = at(doc, 2, route(city, linked, ['Доски']))
  doc = at(doc, 3, route(linked, city, null))
  const [saved] = parseWorldMaps(JSON.stringify([doc]))
  assert.deepEqual([0, 1, 2, 3].map(y => data('trade', saved, y).overlay.lines.length), [0, 1, 2, 1])
  const filtered = data('trade', saved, 2, '', 'Соль')
  assert.equal(filtered.overlay.lines[0].from.x, 90)
  assert.equal(filtered.overlay.lines[0].label, 'Соль')
  assert.equal(filtered.overlay.lines.length, 1)
  assert.equal(validWorldMap(at(doc, 4, route(city, city, ['Камень']))), false)
  assert.equal(validWorldMap(at(doc, 4, route(port, city, [' ']))), false)
})
