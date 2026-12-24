import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stampCatalog, biomes, catalogGroups } from '../src/domain/mapCatalog.ts'
import { appendEdit, createWorldMap, fillRegion, validWorldMap, mapFeatures, mapRegions, regionLabelPositions } from '../src/domain/cartographer.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'
import { joinedRiver } from '../src/components/mapLandscape.ts'
import { hitRegion, layoutRegions, regionAt, regionBoxes, regionCenters, regionPosition } from '../src/components/mapHeraldry.ts'

const blank = () => createWorldMap('Край', 1000, 600, true)
const country = { kind: 'region', key: 'r1', name: 'Край', color: '#ef0001', crest: 'star', parent: '' }
const province = { ...country, key: 'r2', name: 'Холмы', parent: country.key }
const area = { kind: 'territory', region: province.key, size: 130, outline: true, points: [10,20,130,240,120,20] }
const spot = { kind: 'stamp', size: 48, points: [123,456] }
const restore = map => parseWorldMaps(JSON.stringify([map]))[0]

test('a country keeps its own title even if all land is occupied by provinces', () => {
  const map = [country, province, area].reduce(appendEdit, blank())
  const ctx = { save() {}, restore() {}, measureText: () => ({ width: 110 }) }
  for (const split of [3000, 6000]) {
    const layout = { width: 100, regions: [country, province],
      grid: new Uint16Array(6000).fill(1).fill(2, 0, split), countryGrid: new Uint16Array(6000).fill(1) }
    const boxes = regionBoxes(ctx, map, layout)
    const state = boxes.find(box => box.region.key === country.key)
    const district = boxes.find(box => box.region.key === province.key)
    assert.ok(Math.abs(state.y - district.y) > Math.max(state.size, district.size))
    assert.equal(regionAt(layout, map, { x: 500, y: 100 }).parent, country.key)
  }
})

test('territorial goods and curved name settings persist with the owner after a transfer', () => {
  const second = { ...country, key: 'r3', name: 'Юг' }
  const trade = { exports: ['Лес'], imports: ['Мёд'], production: ['Зерно'] }
  const district = { ...province, trade, labelAngle: 24, labelBend: 10, labelSpan: 90, showShield: false }
  const map = [country, second, district, area].reduce(appendEdit, blank())
  const next = restore(fillRegion(map, province.key, { color: second.color, owner: second.key }))
  assert.deepEqual(mapRegions(next).find(r => r.key === province.key), { ...district, parent: second.key })
  assert.equal(validWorldMap(appendEdit(next, { ...district, trade: { ...trade, imports: [null] } })), false)
})

test('catalog symbols are unique, resolvable and individually rotatable; custom data stays in one copy', () => {
  assert.equal(stampCatalog.length, 126)
  assert.equal(new Set(stampCatalog.map(e => e.id)).size, stampCatalog.length)
  assert.equal(new Set(stampCatalog.map(e => e.name)).size, stampCatalog.length)
  assert.equal(catalogGroups.length, 13)
  const asset = { id: 'custom:42', name: 'Башня', src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' }
  let map = { ...blank(), assets: [asset] }
  for (const { id } of [...stampCatalog, asset, asset]) map = appendEdit(map, { ...spot, stamp: id })
  const target = map.cursor - 1
  map = appendEdit(map, { kind: 'adjust', target, angle: 345, x: 500, y: 500, size: 100 })
  const saved = restore(map)
  assert.equal(saved.assets.length, 1)
  assert.deepEqual(mapFeatures(saved).at(-1), { ...spot, stamp: asset.id, angle: 345, size: 100, id: target, points: [500,500] })
  assert.equal(mapFeatures({ ...saved, layers: { ...saved.layers, stamp: false } }).length, 0)
  assert.throws(() => restore({ ...saved, assets: [] }))
  assert.throws(() => restore({ ...saved, assets: [{ ...asset, src: 'external' }] }))
  assert.throws(() => restore(appendEdit(saved, { ...spot, stamp: 'old' })))
})

test('biomes, countries, provinces, masks and heraldry persist, undo and branch independently', () => {
  let map = blank()
  for (const [biome] of biomes) map = appendEdit(map, { kind: 'biome', biome, size: 110, points: [55,275] })
  map = appendEdit(map, { kind: 'biome', biome: '', size: 47, points: [55,275] })
  const painted = [country, province, area, { ...area, region: '' }].reduce(appendEdit, { ...map, political: true })
  assert.deepEqual(restore(painted), painted)
  const renamed = appendEdit(painted, { ...province, name: 'Горы', crest: 'moon' })
  const removed = appendEdit(renamed, { kind: 'retire', key: country.key })
  assert.deepEqual(mapRegions(restore(removed)), [])
  assert.equal(mapRegions({ ...removed, cursor: renamed.cursor })[1].name, 'Горы')
  assert.deepEqual(mapRegions({ ...removed, cursor: painted.cursor }), [country, province])
  const branched = appendEdit({ ...removed, cursor: painted.cursor }, { ...country, name: 'Леса' })
  assert.equal(mapRegions(restore(branched))[1].name, province.name)
  assert.equal(mapRegions(restore({ ...branched, political: false })).length, 2)
  for (const edit of [{ ...area, points: [10,40,11,100] }, { ...area, region: 'missing' },
    { ...country, parent: 'r2' }, { ...country, color: 'red' }, { ...province, crest: 'bad' },
    { ...province, key: 'r3', parent: 'r2' }, { ...area, kind: 'biome', biome: 'unknown' }]) {
    assert.equal(validWorldMap(appendEdit(painted, edit)), false)
  }
})

test('a standalone province can be recolored or assigned in one edit without rewriting its islands', () => {
  const free = { ...province, province: true, parent: '', showShield: false }
  const twoIslands = [free, area, { ...area, points: [405,20,530,240,520,20] }, country].reduce(appendEdit, blank())
  const paint = { color: '#7a8023' }
  const colored = restore(fillRegion(twoIslands, free.key, paint))
  assert.deepEqual(colored.edits.slice(0, -1), twoIslands.edits)
  assert.deepEqual(mapRegions(colored)[0], { ...free, ...paint })
  assert.equal(fillRegion(colored, free.key, paint), colored)
  const assigned = restore(fillRegion(colored, free.key, { ...paint, owner: country.key }))
  assert.deepEqual(mapRegions(assigned)[0], { ...free, parent: country.key, color: country.color })
  assert.deepEqual(mapRegions({ ...assigned, cursor: colored.cursor }), mapRegions(colored))
  assert.equal(fillRegion(assigned, country.key, { ...paint, owner: free.key }), assigned)
  assert.equal(fillRegion(assigned, free.key, { ...paint, owner: 'missing' }), assigned)
  assert.equal(validWorldMap(appendEdit(assigned, { ...country, province: true })), false)
  assert.equal(validWorldMap(appendEdit(assigned, { ...area, region: '', layer: 'land' })), false)
  assert.equal(validWorldMap(appendEdit(assigned, { ...area, region: '', layer: 'provinces' })), true)
})

test('clicks resolve the visible side of a border even inside one coarse label cell', () => {
  const map = blank()
  const coarse = { grid: Uint16Array.of(1, 0), width: 2, regions: [country, province] }
  const layout = { ...coarse, hitGrid: { grid: Uint16Array.of(1, 2, 0, 0), width: 4 } }
  const point = { x: 251, y: 215 }
  assert.equal(regionAt(coarse, map, point), country)
  assert.equal(regionAt(layout, map, point), province)
  assert.equal(regionAt(layout, map, { x: 249, y: 215 }), country)
  assert.equal(regionAt(layout, map, { x: 500, y: 215 }), undefined)
  assert.equal(regionAt(layout, map, { x: -1, y: 215 }), undefined)
  assert.equal(regionAt(undefined, map, point), undefined)
})

test('state label size, shield visibility and linked artwork survive saving and change hit areas', () => {
  const region = { ...country, fontSize: 32, showShield: false, organization: 'reference:organization:test' }
  const map = restore(appendEdit(blank(), region))
  const layout = { grid: new Uint16Array(100).fill(1), width: 10, regions: mapRegions(map) }
  const ctx = { save() {}, restore() {}, measureText: () => ({ width: 110 }) }
  const [box] = regionBoxes(ctx, map, layout)
  assert.equal(box.size, 32)
  assert.deepEqual(box.region, region)
  assert.equal(hitRegion([box], { x: box.x, y: box.y }, 0), box)
  assert.equal(hitRegion([box], { x: box.x, y: box.y - 32 }, 0), undefined)
  assert.deepEqual(regionBoxes(ctx, map, undefined), [])
  for (const edit of [{ fontSize: -1 }, { showShield: 1 }, { organization: 'reference:location:x' }]) {
    assert.equal(validWorldMap(appendEdit(map, { ...region, ...edit })), false)
  }
})

test('card links follow a moved symbol and can be removed and restored', () => {
  const link = { kind: 'featureCard', target: 1, card: 'reference:organization:x' }
  const map = restore([{ ...spot, stamp: 'town-0' }, link,
    { kind: 'adjust', target: 1, x: 300, y: 400, size: 100 }].reduce(appendEdit, blank()))
  assert.equal(mapFeatures(map)[0].card, link.card)
  const unlinked = restore(appendEdit(map, { ...link, card: null }))
  assert.equal(mapFeatures(unlinked)[0].card, undefined)
  assert.equal(mapFeatures({ ...unlinked, cursor: map.cursor })[0].card, link.card)
  assert.equal(validWorldMap(appendEdit(map, { ...link, target: 0 })), false)
})

test('labels remain inside the largest interior of fragmented and concave territories', () => {
  const grid = new Uint16Array(100)
  grid[2] = 1
  for (let y = 2; y < 9; y++) for (let x = 2; x < 10; x++) grid[y * 10 + x] = x < 7 ? 1 : 2
  const centers = regionCenters(grid, 10, [country, province], { width: 100, height: 100 })
  assert.equal(centers.length, 2)
  for (const { region, x, y } of centers) {
    assert.equal(grid[Math.floor(y / 10) * 10 + Math.floor(x / 10)], region === country ? 1 : 2)
    assert.ok(y > 25)
  }
})

test('labels move away from stamps and pins as they are placed', () => {
  const map = appendEdit(blank(), { ...spot, stamp: 'town-0', size: 240, points: [500, 300] })
  const grid = new Uint16Array(100 * 60).fill(1)
  const layout = { grid, width: 100, regions: [country] }
  const [label] = layoutRegions(map, layout)
  assert.ok(Math.abs(label.x - 500) > 120)
  const pinned = appendEdit(map, { kind: 'place', key: 'reference:location:port', name: 'Порт', x: label.x, y: label.y })
  const [moved] = layoutRegions(pinned, layout)
  assert.notEqual(moved.x, label.x)
  assert.ok(grid.every(id => id === 1))
})

test('country and province names follow their own anchors across redraws, undo and automatic placement', () => {
  const base = [country, province, area].reduce(appendEdit, blank())
  const position = (key, point) => ({ kind: 'regionLabel', key, position: point })
  const fixed = restore([position(country.key, { x: 106, y: 530 }), position(province.key, { x: 710, y: 100 })]
    .reduce(appendEdit, base))
  const layout = { regions: [country, province], grid: new Uint16Array(6000).fill(1).fill(2, 3000), width: 100 }
  const ctx = { save() {}, restore() {}, measureText: () => ({ width: 110 }) }
  const boxes = regionBoxes(ctx, fixed, layout)
  assert.equal(hitRegion(boxes, { x: 106, y: 548 }, 0).region.key, country.key)
  assert.equal(hitRegion(boxes, { x: 710, y: 92 }, 0).region.key, province.key)
  assert.equal(hitRegion(boxes, { x: 405, y: 445 }, 0), undefined)
  const edge = regionPosition(base, boxes[0], { x: -10, y: 625 })
  assert.ok(edge.x >= boxes[0].width / 2 && edge.y < base.height)
  const reset = restore(appendEdit(fixed, position(country.key, null)))
  assert.equal(regionLabelPositions(reset).has(country.key), false)
  assert.equal(regionLabelPositions(reset).get(province.key).x, 710)
  assert.equal(regionLabelPositions({ ...reset, cursor: fixed.cursor }).get(country.key).y, 530)
  assert.deepEqual(mapRegions(reset), mapRegions(base))
  assert.equal(validWorldMap(appendEdit(base, position('missing', { x: 30, y: 40 }))), false)
  assert.equal(validWorldMap(appendEdit(base, position(country.key, { x: 20, y: 610 }))), false)
})

test('river endpoints meet both lakes and open water without modifying history or distant streams', () => {
  const map = { width: 1000, height: 600 }
  for (const zoom of [1, 3]) {
    const size = { width: map.width * zoom, height: map.height * zoom }
    const land = new Uint8Array(size.width * size.height)
    for (let y = 0; y < size.height; y++) {
      land.fill(1, y * size.width, y * size.width + 810 * zoom)
      if (y > 160 * zoom && y < 270 * zoom) land.fill(0, y * size.width + 110 * zoom, y * size.width + 180 * zoom)
    }
    const points = [187,200,370,200,800,200]
    const joined = joinedRiver(points, 9, map, size, land)
    assert.ok(joined[0] < 180 && joined.at(-2) > 810)
    const heights = { ...map, levels: new Uint8Array(map.width * map.height).fill(5) }
    heights.levels[200 * map.width + 187] = 104
    const downhill = joinedRiver(points, 9, map, size, land, heights)
    assert.equal(downhill[0], 187)
    assert.ok(downhill.at(-2) > 810)
    const reversed = joinedRiver([800, 200, 370, 200, 187, 200], 9, map, size, land, heights)
    assert.equal(reversed.at(-2), 187)
    assert.ok(reversed[0] > 810)
    assert.deepEqual(points, [187,200,370,200,800,200])
    const inland = [390,270,600,310]
    assert.deepEqual(joinedRiver(inland, 5, map, size, land), inland)
    assert.deepEqual(joinedRiver(points, 9, map, size, land.fill(1)), points)
  }
})
