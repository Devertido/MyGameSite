import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stampCatalog, biomes, catalogGroups } from '../src/domain/mapCatalog.ts'
import { appendEdit, createWorldMap, validWorldMap, mapFeatures, mapRegions } from '../src/domain/cartographer.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'
import { joinedRiver } from '../src/components/mapLandscape.ts'
import { layoutRegions, regionCenters } from '../src/components/mapHeraldry.ts'

const blank = () => createWorldMap('Край', 1000, 600, true)
const country = { kind: 'region', key: 'r1', name: 'Край', color: '#ef0001', crest: 'star', parent: '' }
const province = { ...country, key: 'r2', name: 'Холмы', parent: country.key }
const area = { kind: 'territory', region: province.key, size: 130, outline: true, points: [10,20,130,240,120,20] }
const spot = { kind: 'stamp', size: 48, points: [123,456] }
const restore = map => parseWorldMaps(JSON.stringify([map]))[0]

test('catalog symbols are unique, resolvable and individually rotatable; custom data stays in one copy', () => {
  assert.equal(stampCatalog.length, 100)
  assert.equal(new Set(stampCatalog.map(e => e.id)).size, 100)
  assert.equal(new Set(stampCatalog.map(e => e.name)).size, 100)
  assert.equal(catalogGroups.length, 10)
  const asset = { id: 'custom:42', name: 'Башня', src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' }
  let map = { ...blank(), assets: [asset] }
  for (const { id } of [...stampCatalog, asset, asset]) map = appendEdit(map, { ...spot, stamp: id })
  map = appendEdit(map, { kind: 'adjust', target: 102, angle: 345, x: 500, y: 500, size: 100 })
  const saved = restore(map)
  assert.equal(saved.assets.length, 1)
  assert.deepEqual(mapFeatures(saved).at(-1), { ...spot, stamp: asset.id, angle: 345, size: 100, id: 102, points: [500,500] })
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
    assert.deepEqual(points, [187,200,370,200,800,200])
    const inland = [390,270,600,310]
    assert.deepEqual(joinedRiver(inland, 5, map, size, land), inland)
    assert.deepEqual(joinedRiver(points, 9, map, size, land.fill(1)), points)
  }
})
