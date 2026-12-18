import assert from 'node:assert/strict'
import test from 'node:test'
import { appendEdit, createWorldMap, mapFeatures, validWorldMap } from '../src/domain/cartographer.ts'
import { paintCoast, samplePixel, traceCoast, validCoastline } from '../src/domain/mapCoast.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'
import { drawGroundCover, vegetationPatches } from '../src/components/mapGroundCover.ts'
import { biomes } from '../src/domain/mapCatalog.ts'

function source(...rows) {
  const colors = { '.': [0, 148, 255, 255], '~': [1, 133, 235, 255], '#': [60, 110, 0, 255], '-': [0, 0, 0, 0] }
  return { width: rows[0].length, height: rows.length, data: new Uint8ClampedArray([...rows.join('')].flatMap(key => colors[key])) }
}
function pixels(edit, width = edit.width, height = edit.height) {
  const land = new Uint8Array(width * height)
  paintCoast(land, width, edit)
  return Array.from({ length: height }, (_, i) => land.subarray(i * width, (i + 1) * width).join(''))
}

test('import keeps lake holes, disconnected islands and similar water colors, filling closed outlines only by request', () => {
  const image = source('......', '.###..', '.#~#.#', '.###..', '......')
  const water = samplePixel(image, 0, 0)
  const edit = traceCoast(image, water, 20, false, false)
  assert.ok(validCoastline(edit))
  assert.deepEqual(pixels(edit), ['000000', '011100', '010101', '011100', '000000'])
  assert.deepEqual(edit, traceCoast(image, samplePixel(image, 1, 1), 0, true, false))
  assert.equal(pixels(traceCoast(image, water, 20, false, true))[2], '011101')
  const open = source('.#.#.', '.#.#.', '.###.')
  assert.equal(pixels(traceCoast(open, water, 0, false, true))[1], '01010')
  assert.throws(() => traceCoast(source('..'), water, 0, false, false))
})

test('transparent backgrounds, centred fitting and stretch use the same spans at every resolution', () => {
  const edit = traceCoast(source('-#'), [0, 0, 0, 0], 0, false, false)
  assert.deepEqual(pixels(edit, 4, 4), ['0000', '0011', '0011', '0000'])
  assert.deepEqual(pixels({ ...edit, stretch: true }, 4, 4), Array(4).fill('0011'))
  assert.deepEqual(pixels(edit, 6, 1), ['000100'])
  for (const runs of [[], [0], [-1, 1], [0, 1.1], [1, 2], [0, 0], [2, 1], [1, 1, 0, 1]]) {
    assert.equal(validCoastline({ ...edit, runs }), false)
  }
})

test('plain plans keep houses when importing terrain, undoing and reopening', () => {
  let map = createWorldMap('План', 600, 400, false, 'location')
  assert.equal(map.layers.grid, true)
  assert.equal(map.edits[0].kind, 'plain')
  map = appendEdit(map, { kind: 'stamp', stamp: 'plan-house', size: 55, points: [330, 130] })
  const coast = traceCoast(source('..##'), [0, 148, 255, 255], 0, false, false)
  const [saved] = parseWorldMaps(JSON.stringify([appendEdit(map, coast)]))
  assert.deepEqual(saved.edits.at(-1), coast)
  assert.deepEqual(mapFeatures(saved), mapFeatures(map))
  assert.deepEqual(mapFeatures({ ...saved, cursor: saved.cursor - 1 }), mapFeatures(map))
  assert.equal(validWorldMap(appendEdit(map, { ...coast, runs: [10, 3] })), false)
  assert.equal(createWorldMap('Регион', 600, 400, true, 'region').edits[0].kind, 'islands')
})

test('vegetation requires explicit painting, preserves underlying biome and erases independently', () => {
  const map = appendEdit(createWorldMap('Луг', 500, 500), { kind: 'biome', biome: 'marsh', points: [250, 250], size: 300 })
  assert.equal(vegetationPatches(map, 25).size, 0)
  const stroke = { kind: 'vegetation', plant: 'grass', size: 4, points: [243, 218] }
  const painted = appendEdit(appendEdit(map, stroke), { ...stroke, plant: 'reeds', points: [280, 125, 280, 330] })
  const [restored] = parseWorldMaps(JSON.stringify([painted]))
  const plants = vegetationPatches(restored, 25)
  assert.ok(plants.size > 2)
  assert.deepEqual([...plants.values()][0], { x: 243, y: 218, plant: 'grass' })
  const erased = appendEdit(restored, { ...stroke, plant: '' })
  assert.equal(vegetationPatches(erased, 25).size, plants.size - 1)
  assert.deepEqual(vegetationPatches({ ...erased, cursor: restored.cursor }, 25), plants)
  assert.equal(vegetationPatches({ ...restored, layers: { ...restored.layers, vegetation: false } }, 25).size, 0)
  assert.equal(erased.edits[0].biome, 'marsh')
  assert.equal(validWorldMap(appendEdit(map, { ...stroke, plant: 'no' })), false)
})

test('Ground cover keeps the same vector paths at different resolutions and respects water and layers', () => {
  const map = appendEdit(createWorldMap('Берег', 500, 500), {
    kind: 'vegetation', plant: 'reeds', size: 150, points: [180, 250, 320, 250],
  })
  function artwork(width, layers = {}, wet = false, hills = false) {
    const paths = []
    const pen = {
      save() {}, restore() {}, scale(x, y) { this.transform = [x, y] },
      path(d, fill, stroke) { paths.push([this.transform, d, fill, stroke]) },
    }
    const dry = new Uint8Array(width * width).fill(wet ? 0 : 1)
    const biomeGrid = hills ? { width: 1, height: 1, cells: [biomes.findIndex(([id]) => id === 'hills') + 1] } : undefined
    drawGroundCover(pen, { ...map, layers: { ...map.layers, ...layers } }, { width, height: width, dry, biomeGrid })
    return paths
  }
  const reeds = artwork(100)
  assert.ok(reeds.length && reeds.some(([, d]) => d.includes('Z')))
  assert.deepEqual(artwork(1000), reeds)
  assert.deepEqual(artwork(100, {}, true), [])
  assert.deepEqual(artwork(100, { land: false }), [])
  assert.deepEqual(artwork(100, { vegetation: false }), [])
  assert.ok(artwork(100, { vegetation: false }, false, true).length)
  assert.deepEqual(artwork(100, { biomes: false }, false, true), reeds)
})
