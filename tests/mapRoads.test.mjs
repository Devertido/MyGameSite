import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendEdit, createWorldMap, hitFeature, mapFeatures, mapPlaces, validWorldMap } from '../src/domain/cartographer.ts'
import { course } from '../src/domain/mapPaths.ts'
import { roadLayers, roadSections, roadSlice, snapRoad, visibleRoadSections, withBridges } from '../src/domain/mapRoads.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'

const world = createWorldMap('Переправа', 500, 500)
const road = { kind: 'road', size: 10, points: [0, 250, 500, 250] }
const route = appendEdit(world, road)
const reload = map => parseWorldMaps(JSON.stringify([map]))[0]

// Coastline cut with the sea brush at x=100..150, inland river at x=350..400.
const land = new Uint8Array(10000).fill(1)
const dry = land.slice()
for (let y = 0; y < 10000; y += 100) {
  land.fill(0, y + 20, y + 30)
  dry.fill(0, y + 20, y + 30)
  dry.fill(0, y + 70, y + 80)
}
const mask = { width: 100, height: 100, land, dry }
const bridges = map => withBridges(map, mapFeatures(map), mask).filter(f => f.kind === 'bridge')
const change = (map, at, design) => appendEdit(map, { kind: 'bridgeStyle', target: 0, at, design })

test('roads snap to the curve or its ends, excluding bridges and the road being edited', () => {
  const network = withBridges(route, mapFeatures(route), mask)
  assert.deepEqual(snapRoad(network, { x: 55, y: 262 }, 8), { x: 55, y: 250 })
  assert.deepEqual(snapRoad(network, { x: -4, y: 249 }, 8), { x: 0, y: 250 })
  assert.equal(snapRoad(network, { x: 55, y: 265 }, 8), undefined)
  assert.equal(snapRoad(network, { x: 55, y: 252 }, 8, 0), undefined)
  assert.equal(snapRoad(network, { x: 125, y: 251 }, 8), undefined)
  const doc = reload(appendEdit(route, { ...road, points: [55, 250, 200, 70, 380, 160], spline: true }))
  const list = mapFeatures(doc)
  assert.equal(list[1].reshaped, true)
  assert.deepEqual(snapRoad(list, { x: 200, y: 70 }, 1), { x: 200, y: 70 })
  assert.deepEqual(roadLayers(list).map(f => f.roadPass), ['edge', 'edge', 'body', 'body'])
})

test('straight decks replace the curved road, even for a destroyed crossing and a paved section', () => {
  const curve = appendEdit(world, { ...road, points: [0, 250, 110, 110, 190, 255, 500, 250] })
  const paved = appendEdit(curve, { kind: 'paving', target: 0, from: .1, to: .7, surface: 'paved' })
  const [first, second] = bridges(paved)
  assert.equal(first.points.length, 4)
  for (const design of ['timber-broken', 'stone-broken', 'rope-broken']) {
    const edit = { kind: 'bridgeStyle', target: 0, at: first.crossing.at, design, scale: 160 }
    const doc = reload(appendEdit(paved, edit))
    const [deck, next] = bridges(doc)
    assert.equal(deck.design, design)
    assert.equal(deck.size, first.size * 1.6)
    assert.deepEqual(next, second)
    const sections = visibleRoadSections(withBridges(doc, mapFeatures(doc), mask)[0])
    for (const { from, to } of sections) assert.ok(to < edit.at || from > edit.at)
    assert.ok(sections.some(s => s.surface === 'paved'))
    assert.deepEqual(bridges({ ...doc, cursor: doc.cursor - 1 })[0], first)
    assert.equal(validWorldMap(appendEdit(paved, { ...edit, scale: 999 })), false)
  }
})

test('a bridge spans each bank-to-bank crossing and follows edits to the route', () => {
  const [first, second] = bridges(route)
  assert.ok(first.points[0] < 100 && first.points.at(-2) > 150)
  assert.ok(second.points[0] < 350 && second.points.at(-2) > 400)
  assert.equal(hitFeature([first, second], { x: 375, y: 250 }, 0), second)
  const shifted = appendEdit(route, { kind: 'adjust', target: 0, x: 0, y: 180, size: 12 })
  assert.equal(bridges(shifted)[0].points[1], 180)
  const pier = appendEdit(world, { ...road, points: [0, 250, 120, 250] })
  assert.equal(bridges(pier).length, 0)
  assert.equal(bridges(appendEdit(world, { ...road, points: [120, 250, 370, 250] })).length, 0)
  assert.equal(bridges(appendEdit(route, { kind: 'erase', target: 0 })).length, 0)
  for (const layer of ['road', 'bridge']) {
    assert.equal(bridges({ ...route, layers: { ...route.layers, [layer]: false } }).length, 0)
  }
})

test('bridge designs stay independent across save, hide, restore and undo', () => {
  const map = reload(change(change(route, .25, 'stone'), .75, 'rope'))
  const hidden = change(map, .25, 'none')
  const designs = doc => bridges(doc).map(f => f.design)
  assert.deepEqual(designs(hidden), ['rope'])
  assert.deepEqual(designs({ ...hidden, cursor: hidden.cursor - 1 }), ['stone', 'rope'])
  assert.deepEqual(designs(reload(change(hidden, 0, 'reset'))), ['stone', 'rope'])
  assert.equal(validWorldMap(change(map, 2, 'stone')), false)
  assert.equal(validWorldMap(change(map, .5, 'unknown')), false)
})

test('one eraser sweep can hide two spans without erasing the road', () => {
  const edit = { kind: 'eraseGroup', targets: [], crossings: bridges(route).map(f => f.crossing) }
  const result = reload(appendEdit(route, edit))
  assert.equal(bridges(result).length, 0)
  assert.equal(mapFeatures(result)[0].kind, 'road')
  assert.equal(bridges({ ...result, cursor: result.cursor - 1 }).length, 2)
  assert.equal(validWorldMap(appendEdit(route, { ...edit, crossings: [{ road: -1, at: .25 }] })), false)
})

test('manually placed bridges take priority over auto placement', () => {
  const manual = appendEdit(route, { kind: 'bridge', size: 90, points: [125, 250] })
  const marked = appendEdit(manual, { kind: 'bridgeStyle', at: 0, target: 1, design: 'stone' })
  assert.equal(bridges(reload(marked)).length, 2)
  assert.equal(bridges(marked).find(f => !f.crossing).design, 'stone')
})

test('overlapping surface edits keep the rest of the road and merge adjacent sections', () => {
  const pave = (map, from, to, surface) => appendEdit(map, { kind: 'paving', target: 0, from, to, surface })
  const mixed = reload(pave(pave(route, .2, .6, 'paved'), .4, .9, 'dirt'))
  const sections = map => roadSections(mapFeatures(map)[0])
  assert.deepEqual(sections(mixed), [
    { from: 0, to: .2, surface: 'classic' },
    { from: .2, to: .4, surface: 'paved' },
    { from: .4, to: .9, surface: 'dirt' },
    { from: .9, to: 1, surface: 'classic' },
  ])
  assert.equal(sections(pave(mixed, .1, .5, 'dirt')).length, 3)
  assert.deepEqual(sections(pave(mixed, 0, 1, 'trail')), [{ from: 0, to: 1, surface: 'trail' }])
  assert.equal(validWorldMap(pave(route, .8, .3, 'paved')), false)
  assert.equal(validWorldMap(pave(route, .2, 1, 'unknown')), false)
})

test('the growing road preview measures the latest pointer samples', () => {
  const live = { points: [0, 0, 10, 0] }
  assert.equal(course(live).at(-1).distance, 10)
  live.points.push(100, 0)
  const part = roadSlice(course(live), .25, .75)
  assert.equal(part[0], 25)
  assert.equal(part.at(-2), 75)
})

test('legacy pins and visibility flags load alongside illustrated locations', () => {
  const old = appendEdit(world, { kind: 'place', name: 'Застава', key: 'reference:location:gate', x: 100, y: 200 })
  const legacy = structuredClone(old)
  delete legacy.layers.borders
  delete legacy.layers.provinces
  const map = reload(legacy)
  assert.ok(map.layers.borders && map.layers.provinces)
  const town = { kind: 'place', key: 'map-location:port', x: 300, y: 200, size: 60, name: 'Гавань', stamp: 'town-1' }
  const updated = reload(appendEdit({ ...map, layers: { ...map.layers, borders: false } }, town))
  assert.deepEqual(mapPlaces(updated), [old.edits[0], town])
  assert.equal(updated.layers.borders, false)
  assert.equal(updated.layers.provinces, true)
  assert.equal(validWorldMap(appendEdit(map, { ...town, stamp: 'unknown' })), false)
})
