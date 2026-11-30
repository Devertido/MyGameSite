import assert from 'node:assert/strict'
import { test } from 'node:test'
import { centerChronicleWindow, chronicleLabelSide, chroniclePosition, chronicleRows, chronicleScaleWindow, chronicleYearTicks, initialChronicleWindow, nearestChronicleEvent } from '../src/domain/chronicle.ts'

test('Scale presets keep ten intervals around the focus and preserve safe world bounds', () => {
  const bounds = { startYear: -500, endYear: 500 }
  assert.deepEqual(chronicleScaleWindow(bounds, 0, 100), bounds)
  assert.deepEqual(chronicleScaleWindow(bounds, 275, 50), { startYear: 0, endYear: 500 })
  assert.deepEqual(chronicleScaleWindow(bounds, -490, 10), { startYear: -500, endYear: -400 })
  assert.deepEqual(chronicleScaleWindow({ startYear: 7, endYear: 7 }, 7, 10), { startYear: 7, endYear: 7 })
  const extreme = { startYear: -Number.MAX_SAFE_INTEGER, endYear: Number.MAX_SAFE_INTEGER }
  assert.deepEqual(chronicleScaleWindow(extreme, extreme.endYear, 50), { startYear: extreme.endYear - 500, endYear: extreme.endYear })
})

test('Chronicle ticks use round divisions across zero without growing with the date range', () => {
  assert.deepEqual(chronicleYearTicks({ startYear: -500, endYear: 500 }), [-500n, -400n, -300n, -200n, -100n, 0n, 100n, 200n, 300n, 400n, 500n])
  assert.deepEqual(chronicleYearTicks({ startYear: -127, endYear: -23 }), [-120n, -100n, -80n, -60n, -40n])
  assert.deepEqual(chronicleYearTicks({ startYear: -1, endYear: 1 }), [-1n, 0n, 1n])
  assert.deepEqual(chronicleYearTicks({ startYear: 7, endYear: 7 }), [7n])
  assert.deepEqual(chronicleYearTicks({ startYear: -25, endYear: 25 }, 10, 100), [0n])
  assert.deepEqual(chronicleYearTicks({ startYear: -25, endYear: -20 }, 10, 50), [-25n])
  const ticks = chronicleYearTicks({ startYear: -Number.MAX_SAFE_INTEGER, endYear: Number.MAX_SAFE_INTEGER })
  assert.ok(ticks.length <= 11)
  assert.ok(ticks.includes(0n))
  assert.ok(ticks.every(year => year >= -BigInt(Number.MAX_SAFE_INTEGER) && year <= BigInt(Number.MAX_SAFE_INTEGER)))
  assert.ok(chronicleYearTicks({ startYear: -Number.MAX_SAFE_INTEGER, endYear: Number.MAX_SAFE_INTEGER }, 10, 10).length <= 11)
})

test('Timeline coordinates include the final day and stay inside extreme year bounds', () => {
  const bounds = { startYear: -500, endYear: 500, daysPerYear: 365 }
  assert.equal(chroniclePosition(bounds, -500n), 0)
  assert.equal(chroniclePosition(bounds, 500n, 365), 100)
  assert.equal(chroniclePosition(bounds, -501n), 0)
  assert.equal(chroniclePosition(bounds, 501n), 100)
  const extreme = { startYear: -Number.MAX_SAFE_INTEGER, endYear: Number.MAX_SAFE_INTEGER, daysPerYear: 366 }
  const zero = chroniclePosition(extreme, 0n)
  assert.ok(Math.abs(zero - 50) < 1e-10)
  assert.equal(chroniclePosition(extreme, BigInt(extreme.endYear), 366), 100)
  assert.equal(chroniclePosition({ startYear: -1, endYear: -1, daysPerYear: 1 }, -1n, 1), 100)
})

test('The selected year finds a real nearest event, including zero and stable date ties', () => {
  const events = [
    { id: 'future', year: 100, title: 'Future', description: '' },
    { id: 'past', year: -100, title: 'Past', description: '' },
    { id: 'late', year: 0, title: 'Late', description: '', date: { first: 20, last: 20 } },
    { id: 'early', year: 0, title: 'Early', description: '', date: { first: 2, last: 2 } },
  ]
  assert.equal(nearestChronicleEvent(events, 0).id, 'early')
  assert.equal(nearestChronicleEvent(events.slice(0, 2), 0).id, 'past')
  assert.equal(nearestChronicleEvent(events, 99).id, 'future')
  assert.equal(nearestChronicleEvent([], 0), undefined)
  assert.equal(nearestChronicleEvent([{ id: 'era', year: -200, end: { year: 200 }, title: 'Era', description: '' }, ...events], 50).id, 'era')
  assert.deepEqual(events.map(event => event.id), ['future', 'past', 'late', 'early'])
})

test('Large worlds focus on authored dates while normal and negative worlds keep real bounds', () => {
  const bounds = { startYear: -1_000_000, endYear: 1_000_000 }
  assert.deepEqual(initialChronicleWindow(bounds, [25]), { startYear: -25, endYear: 75 })
  assert.deepEqual(initialChronicleWindow(bounds, []), { startYear: -500, endYear: 500 })
  assert.deepEqual(initialChronicleWindow({ startYear: -20, endYear: -1 }, [-10]), { startYear: -20, endYear: -1 })
  assert.deepEqual(initialChronicleWindow({ startYear: 5, endYear: 5 }, [5]), { startYear: 5, endYear: 5 })
  assert.deepEqual(bounds, { startYear: -1_000_000, endYear: 1_000_000 })
})

test('Jumping beyond the displayed years preserves the window size and clamps to world ends', () => {
  const bounds = { startYear: -1_000_000, endYear: 1_000_000 }
  const initial = { startYear: -25, endYear: 75 }
  assert.equal(centerChronicleWindow(bounds, initial, 25), initial)
  assert.deepEqual(centerChronicleWindow(bounds, initial, 1000), { startYear: 950, endYear: 1050 })
  assert.deepEqual(centerChronicleWindow(bounds, initial, bounds.endYear), { startYear: 999_900, endYear: 1_000_000 })
  assert.deepEqual(centerChronicleWindow(bounds, initial, bounds.startYear), { startYear: -1_000_000, endYear: -999_900 })
  const extreme = { startYear: -Number.MAX_SAFE_INTEGER, endYear: Number.MAX_SAFE_INTEGER }
  assert.deepEqual(centerChronicleWindow(extreme, { startYear: -10, endYear: 10 }, extreme.endYear), { startYear: extreme.endYear - 20, endYear: extreme.endYear })
})

test('Overlapping timeline labels get separate lanes while later labels reuse free space', () => {
  const input = [{ id: 'a', position: 10, width: 0 }, { id: 'b', position: 11, width: 0 }, { id: 'c', position: 70, width: 0 }]
  const packed = chronicleRows(input, 30, 9, true)
  assert.deepEqual(packed.map(({ id, row }) => [id, row]), [['a', 0], ['b', 1], ['c', 0]])
  assert.ok(input.every(entry => !('row' in entry)))
  const periods = chronicleRows([{ position: 0, width: 60 }, { position: 40, width: 40 }, { position: 90, width: 2 }], 100, 2)
  assert.deepEqual(periods.map(entry => entry.row), [0, 1, 0])
})

test('Adjacent inclusive eras share a single band while genuinely overlapping eras stay separate', () => {
  const bounds = { startYear: -500, endYear: 500, daysPerYear: 365 }
  const intervals = [[-500, -301], [-300, 99], [100, 500]]
  const bands = intervals.map(([first, last]) => {
    const position = chroniclePosition(bounds, BigInt(first))
    return { position, width: chroniclePosition(bounds, BigInt(last), 365) - position }
  })
  for (const axisWidth of [32, 74, 3000]) {
    assert.deepEqual(chronicleRows(bands, axisWidth, 0, false, 0, 0).map(entry => entry.row), [0, 0, 0])
  }
  const overlap = chroniclePosition(bounds, 100n, 365) - bands[1].position
  assert.deepEqual(chronicleRows([bands[0], { ...bands[1], width: overlap }, bands[2]], 32, 0, false, 0, 0).map(entry => entry.row), [0, 0, 1])
})

test('Edge-flipped event labels are packed by their actual occupied side of the date', () => {
  const entries = [
    { id: 'first', position: 0, width: 0, labelSide: 'right' },
    { id: 'near-end', position: 80, width: 0, labelSide: 'right' },
    { id: 'end', position: 90, width: 0, labelSide: 'left' },
  ]
  const packed = chronicleRows(entries, 100, 9, false, .6)
  assert.deepEqual(packed.map(({ id, row }) => [id, row]), [['first', 0], ['near-end', 0], ['end', 1]])
  const exactEdges = chronicleRows([
    { position: 0, width: 0, labelSide: 'right' },
    { position: 100, width: 0, labelSide: 'left' },
  ], 30, 9, false, .6)
  assert.deepEqual(exactEdges.map(entry => entry.row), [0, 0])
})

test('Labels turn inward before reaching the edge, according to the actual zoom width', () => {
  assert.equal(chronicleLabelSide(75, 32, 9, .6), 'left')
  assert.equal(chronicleLabelSide(73, 32, 9, .6), 'right')
  assert.equal(chronicleLabelSide(75, 74, 9, .6), 'right')
  assert.equal(chronicleLabelSide(100, 32, 11), 'left')
  assert.equal(chronicleLabelSide(0, 32, 11), 'right')
})

test('Character lane packing includes both a flipped portrait label and its unflipped life bar', () => {
  const packed = chronicleRows([
    { position: 75, width: 20, labelSide: 'left' },
    { position: 90, width: 0, labelSide: 'left' },
  ], 100, 11)
  assert.deepEqual(packed.map(entry => entry.row), [0, 1])
})
