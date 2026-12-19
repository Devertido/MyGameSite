import test from 'node:test'
import assert from 'node:assert/strict'
import { appendEdit, createWorldMap, mapFeatures, validWorldMap } from '../src/domain/cartographer.ts'
import { parseWorldMaps } from '../src/data/cartographer.ts'
import { fromMountains, heightChange, heightCoast, heightField, heightSize, plainLevel, sculpt, validHeightEdit } from '../src/domain/mapHeight.ts'
import { drawHeights, reliefPainter } from '../src/components/mapRelief.ts'

const brush = { mode: 'raise', amount: 25, target: 120, diameter: 8, softness: 80, preserve: true }
const flat = (width = 33, height = 21) => ({
  width, height, levels: new Uint8Array(width * height).fill(plainLevel),
})

test('elevation uses the preview grid and older maps get the relief layer without losing visibility settings', () => {
  assert.deepEqual(heightSize({ width: 8192, height: 5120 }), { width: 1600, height: 1000 })
  assert.deepEqual(heightSize({ width: 256, height: 8192 }), { width: 50, height: 1600 })
  const map = createWorldMap('Карта', 256, 300)
  delete map.layers.relief
  map.layers.mountain = false
  const [loaded] = parseWorldMaps(JSON.stringify([map]))
  assert.equal(loaded.layers.relief, true)
  assert.equal(loaded.layers.mountain, false)
  assert.deepEqual(heightSize(loaded), { width: 256, height: 300 })
})

test('sparse height edits survive save, undo and redo, including byte 255 and runs over 65535', () => {
  const map = createWorldMap('Карта', 300, 300, false, 'location')
  const initial = heightField(map).levels
  const high = initial.slice().fill(255)
  const peaks = heightChange(initial, high)
  assert.ok(peaks.data.length < 32)
  assert.equal(peaks.coast, undefined)
  assert.equal(heightChange(high, high.slice()), undefined)
  const lower = high.slice()
  lower.set([1, 2, 3, 255, 4, 254], 10000)
  lower[89999] = 1
  const both = appendEdit(appendEdit(map, peaks), heightChange(high, lower))
  const [saved] = parseWorldMaps(JSON.stringify([both]))
  assert.deepEqual(heightField(saved).levels, lower)
  assert.deepEqual(heightField({ ...saved, cursor: 2 }).levels, high)
  assert.deepEqual(heightField({ ...saved, cursor: 1 }).levels, initial)
  assert.ok(validWorldMap(saved))
})

test('only changes across sea level affect the coastline, with no stale mountain under new water', () => {
  const before = Uint8Array.of(0, 0, 134, 100, 255, 5)
  const after = Uint8Array.of(0, 10, 0, 10, 255, 0)
  const edit = heightChange(before, after)
  const map = { width: 3, height: 2, cursor: 1, edits: [edit] }
  assert.ok(validHeightEdit(map, edit))
  assert.deepEqual([...heightCoast(map, edit.coast).changes], [0, 1, 2, 0, 0, 2])
  const first = heightChange(new Uint8Array(6), before)
  const updated = { ...map, cursor: 2, edits: [first, edit] }
  assert.deepEqual(heightField(updated, after).levels, after)
  assert.equal(heightField(updated).levels[2], plainLevel)
})

test('height validation rejects broken data, truncated and oversized runs and invalid shoreline flags', () => {
  const size = { width: 1, height: 1 }
  const encode = (...bytes) => btoa(String.fromCharCode(...bytes))
  for (const data of [null, '', '!!!', encode(255), encode(255, 0, 0, 1), encode(255, 0, 2, 1), encode(1, 2)]) {
    assert.equal(validHeightEdit(size, { kind: 'heightmap', data }), false)
  }
  assert.equal(validHeightEdit(size, { kind: 'heightmap', data: encode(1), coast: encode(3) }), false)
  assert.equal(validWorldMap(appendEdit(createWorldMap('Карта', 256, 256), { kind: 'heightmap', data: encode(1) })), false)
})

test('sweeps cover the whole path without accumulating height at repeated pointer events', () => {
  const a = { x: 3, y: 7 }, b = { x: 29, y: 7 }, mid = { x: 14, y: 7 }
  const first = flat(), second = flat(), start = first.levels.slice()
  sculpt(first, start, a, b, brush)
  sculpt(second, start, a, mid, brush)
  sculpt(second, start, mid, mid, brush)
  sculpt(second, start, mid, b, brush)
  assert.deepEqual(first.levels, second.levels)
  assert.equal(first.levels[7 * first.width + 14], plainLevel + brush.amount)
  assert.ok(first.levels[9 * first.width + 14] < plainLevel + brush.amount)
  assert.deepEqual(start, flat().levels)
})

test('protecting coasts keeps water and land fixed through lowering, flattening and smoothing', () => {
  const field = flat(5, 5)
  const p = { x: 2, y: 2 }
  field.levels[0] = 0
  field.levels[12] = 245
  const paint = options => sculpt(field, field.levels.slice(), p, p, { ...brush, softness: 0, ...options })
  paint({ mode: 'smooth' })
  assert.equal(field.levels[12], 15)
  assert.equal(field.levels[0], 0)
  paint({ mode: 'level' })
  assert.equal(field.levels[12], 120)
  assert.equal(field.levels[0], 0)
  paint({ mode: 'lower', amount: 240 })
  assert.equal(field.levels[12], 1)
  paint({ mode: 'lower', preserve: false })
  assert.ok(field.levels.every(v => v === 0))
  paint({ mode: 'raise', amount: 255, preserve: false })
  paint({ mode: 'raise' })
  assert.ok(field.levels.every(v => v === 255))
})

test('derived relief follows visible mountain splines without changing water or lowering existing peaks', () => {
  const map = appendEdit(createWorldMap('Остров', 256, 256), { kind: 'mountain', size: 40, mountain: 'snow',
    points: [25, 150, 128, 60, 240, 140], spline: true, ridgeWidths: [70, 120, 80] })
  const field = flat(256, 256)
  field.levels[61 * 256 + 128] = 0
  field.levels[150 * 256 + 25] = 255
  const generated = fromMountains(field, map, mapFeatures(map))
  assert.ok(generated[60 * 256 + 128] > plainLevel)
  assert.equal(generated[61 * 256 + 128], 0)
  assert.equal(generated[150 * 256 + 25], 255)
  assert.equal(generated[0], plainLevel)
  assert.deepEqual(generated, fromMountains({ ...field, levels: generated }, map, mapFeatures(map)))
  assert.deepEqual(fromMountains(field, map, []), field.levels)
})

test('PNG grayscale contains exact samples with no shading, contour lines or transparency', () => {
  const field = { width: 4, height: 1, levels: Uint8Array.of(0, 5, 126, 255) }
  let pixels
  drawHeights({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: image => { pixels = [...image.data] },
  }, field, true, true)
  assert.deepEqual(pixels, [0, 0, 0, 255, 5, 5, 5, 255, 126, 126, 126, 255, 255, 255, 255, 255])
})

test('relief is visible only for applied elevations on visible land', () => {
  const map = createWorldMap('План', 256, 256, false, 'location')
  const initial = heightField(map).levels
  assert.equal(reliefPainter(map, 256, 256), undefined)
  const next = appendEdit(map, heightChange(initial, initial.slice().fill(200)))
  const pixels = Uint8ClampedArray.of(100, 100, 100, 255)
  reliefPainter(next, 512, 512)(pixels, 0, 511 * 512 + 511)
  assert.notEqual(pixels[0], 100)
  assert.equal(pixels[3], 255)
  next.layers.relief = false
  assert.equal(reliefPainter(next, 256, 256), undefined)
})

test('larger exports interpolate elevation shading between adjacent grid cells', () => {
  const map = createWorldMap('Рельеф', 256, 256)
  const before = heightField(map).levels
  const next = appendEdit(map, heightChange(before, before.slice().fill(255, 128 * 256)))
  const paint = reliefPainter(next, 1024, 1024)
  function sample(row) {
    const rgba = Uint8ClampedArray.of(80, 80, 80, 255)
    paint(rgba, 0, row * 1024)
    return rgba[0]
  }
  assert.ok(sample(510) < sample(511))
  assert.ok(sample(512) < sample(513))
})
