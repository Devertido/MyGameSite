import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stampCatalog } from '../src/domain/mapCatalog.ts'
import { inks } from '../src/components/mapArt.ts'
import { drawStamp } from '../src/components/mapStamps.ts'

function render(id, ink) {
  const geometry = []
  const colors = []
  let depth = 0
  const pen = {
    save() { depth++; geometry.push('save') },
    restore() { assert.ok(depth > 0, id); depth--; geometry.push('restore') },
    translate(x, y) { geometry.push(['translate', x, y]) },
    rotate(angle) { geometry.push(['rotate', angle]) },
    scale(x, y) { geometry.push(['scale', x, y]) },
    image() { assert.fail(id + ' used a bitmap') },
    path(d, fill, stroke, width) {
      assert.match(d, /^M/, id)
      assert.doesNotMatch(d, /NaN|Infinity|undefined/, id)
      assert.ok(fill || stroke, id)
      colors.push([fill, stroke])
      geometry.push([d, width])
    },
  }
  drawStamp(pen, ink, id)
  assert.equal(depth, 0, id)
  assert.ok(colors.length > 0, id)
  return { geometry: JSON.stringify(geometry), colors }
}

test('every catalog object has distinct vector artwork with the same geometry across map styles', () => {
  const shapes = new Set()
  for (const { id } of stampCatalog) {
    const original = render(id, inks.atlas)
    assert.ok(!shapes.has(original.geometry), id)
    shapes.add(original.geometry)
    for (const ink of [inks.frost, inks.paper]) {
      const themed = render(id, ink)
      assert.equal(themed.geometry, original.geometry, id)
      assert.notDeepEqual(themed.colors, original.colors, id)
    }
  }
})

test('custom stamps still use the uploaded image in vector and bitmap exports', () => {
  const id = 'custom:boat'
  const image = { width: 160, height: 80 }
  const calls = []
  drawStamp({ image: key => calls.push(key) }, inks.atlas, id)
  drawStamp({ drawImage: (...args) => calls.push(args) }, inks.atlas, id, image)
  assert.deepEqual(calls, [id, [image, -49, -24.5, 98, 49]])
})
