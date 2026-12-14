import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  gridStep, initialView, maxZoom, minZoom, moveView, paneOffset, singlePane, splitBounds, toggleSplit, worldPoint, zoomView,
} from '../src/domain/wall.ts'

test('Перегородка не скрывает ни одну часть стены даже на узком экране', () => {
  assert.deepEqual(splitBounds(1200, 0.5), { min: 240, max: 960, position: 600 })
  assert.equal(splitBounds(1200, 0.625).position, 750)
  assert.equal(splitBounds(320, -1).position, 112)
  assert.equal(splitBounds(320, 2).position, 208)
})

test('Новое окно получает свой начальный вид, объединение сохраняет вид основной стены', () => {
  const left = { x: 250, y: -15, zoom: 2.5 }
  const both = toggleSplit({ ...singlePane, left, ratio: 0.6 })
  assert.deepEqual(both.right, initialView)
  const right = moveView(both.right, { x: 150, y: -50 })
  assert.deepEqual(toggleSplit({ ...both, right }), { ...singlePane, left, ratio: 0.6 })
  assert.deepEqual(toggleSplit({ ...both, right, active: 'right' }), { ...singlePane, left, ratio: 0.6 })
})

test('Координаты мыши и центр масштабирования учитывают положение правой части', () => {
  for (const left of [300, 600, 960]) {
    const center = { x: (1200 - left) / 2, y: 400 }
    const cursor = { x: left + center.x + 50, y: center.y - 40 }
    const offset = paneOffset(cursor, left, center)
    assert.deepEqual(offset, { x: 50, y: -40 })
    assert.deepEqual(worldPoint(zoomView(initialView, 2, offset), offset), { x: 50, y: 40 })
  }
})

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
