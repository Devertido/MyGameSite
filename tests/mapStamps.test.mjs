import assert from 'node:assert/strict'
import { test } from 'node:test'
import { roofByStamp, stampById, stampCatalog, towerRoofs, towers, towerStamp } from '../src/domain/mapCatalog.ts'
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

test('each miniature and engraving has usable light and shadow gradients in all themes', () => {
  for (const group of ['miniature', 'engraving']) {
    const stamps = stampCatalog.filter(stamp => stamp.group === group)
    assert.equal(stamps.length, 5)
    for (const { id } of stamps) {
      for (const ink of [inks.atlas, inks.frost, inks.paper]) {
        const washes = render(id, ink).colors.map(([fill]) => fill).filter(fill => fill && typeof fill === 'object')
        assert.ok(washes.length, id)
        for (const { x1, y1, x2, y2, colors } of washes) {
          assert.ok([x1, y1, x2, y2].every(Number.isFinite), id)
          assert.ok(x1 !== x2 || y1 !== y2, id)
          assert.ok(new Set(colors).size > 1, id)
        }
      }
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

test('wooden and stone towers have open and roofed forms in both styles and keep their roof colours', () => {
  const designs = new Set()
  for (const [index, tower] of towers.entries()) {
    designs.add([tower.wood, tower.round, tower.engraved, tower.covered].join('/'))
    const base = render(towerStamp(index, towerRoofs[0]), inks.atlas)
    const variants = new Set()
    for (const roof of towerRoofs) {
      const id = towerStamp(index, roof)
      assert.equal(stampById.get(id).index, index)
      assert.equal(roofByStamp.get(id), tower.covered ? roof : undefined)
      const { geometry, colors } = render(id, inks.atlas)
      assert.equal(geometry, base.geometry)
      variants.add(JSON.stringify(colors))
    }
    assert.equal(variants.size, tower.covered ? 6 : 1)
  }
  assert.equal(designs.size, 16)
})
