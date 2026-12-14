import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gridStep, initialView, maxZoom, minZoom, moveView, worldPoint, zoomView } from '../src/domain/wall.ts'

test('Стена открывается в начале координат, X растёт вправо, Y вверх', () => {
  assert.deepEqual(initialView, { x: 0, y: 0, zoom: 1 })
  const view = { x: -15, y: 7, zoom: 2 }
  assert.deepEqual(worldPoint(view, { x: 60, y: -20 }), { x: 15, y: 17 })
})

test('Перетаскивание учитывает масштаб и позволяет вернуться издалека', () => {
  const start = Object.freeze({ x: 50, y: -90, zoom: 0.25 })
  const far = moveView(start, { x: 500000, y: 300000 })
  assert.deepEqual(far, { x: -1999950, y: 1199910, zoom: 0.25 })
  assert.deepEqual(moveView(far, { x: -500000, y: -300000 }), start)
})

test('При смене масштаба точка под курсором остаётся на месте даже на границах', () => {
  const view = Object.freeze({ x: 210, y: -70, zoom: 1.5 })
  const cursor = { x: -123, y: 97 }
  const anchor = worldPoint(view, cursor)
  for (const [requested, expected] of [[0, minZoom], [2.3, 2.3], [100, maxZoom]]) {
    const next = zoomView(view, requested, cursor)
    assert.equal(next.zoom, expected)
    const point = worldPoint(next, cursor)
    assert.ok(Math.abs(point.x - anchor.x) < 1e-8)
    assert.ok(Math.abs(point.y - anchor.y) < 1e-8)
  }
  assert.deepEqual(zoomView(view, 4), { x: 210, y: -70, zoom: 4 })
})

test('Точки сетки остаются различимыми по всему диапазону масштаба', () => {
  assert.equal(gridStep(1), 20)
  for (const zoom of [minZoom, 0.05, 0.125, 0.3, 0.5, 1, 1.4, 2, 5, 8, maxZoom]) {
    const pixels = gridStep(zoom) * zoom
    assert.ok(pixels >= 10 && pixels <= 40, `Шаг ${pixels} пикселей при масштабе ${zoom}`)
  }
})
