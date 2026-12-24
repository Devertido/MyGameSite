import type { MapFeature, MapSize, WorldMap } from './cartographer.ts'
import { course, hitPath, ridgeWidthAt, sampleRange } from './mapPaths.ts'

// One sample is one grey level in the exported PNG. Zero is sea level.
export const heightStep = 20
export const plainLevel = 5
export type HeightEdit = { kind: 'heightmap'; data: string; coast?: string }
export type HeightField = MapSize & { levels: Uint8Array }
export type HeightBrush = {
  mode: 'raise' | 'lower' | 'level' | 'smooth'
  diameter: number; amount: number; target: number; softness: number; preserve: boolean
}

// The grid has a stable resolution independent of zoom and export resolution.
export function heightSize(map: MapSize) {
  const scale = Math.min(1, 1600 / Math.max(map.width, map.height))
  return { width: Math.round(map.width * scale), height: Math.round(map.height * scale) }
}

// Encode sparse changes, not the whole document or the imported file.
// FF + 16-bit count + value denotes a repeated byte. Other bytes are literal.
function pack(values: Uint8Array) {
  const output = new Uint8Array(values.length * 4)
  let length = 0
  for (let i = 0; i < values.length;) {
    const value = values[i]
    let end = i + 1
    while (end < values.length && end - i < 65535 && values[end] === value) end++
    const count = end - i
    if (count >= 4 || value === 255) {
      output[length++] = 255
      output[length++] = count >> 8
      output[length++] = count & 255
      output[length++] = value
    } else for (let j = i; j < end; j++) output[length++] = value
    i = end
  }
  let binary = ''
  for (let i = 0; i < length; i += 8192) binary += String.fromCharCode(...output.subarray(i, Math.min(i + 8192, length)))
  return btoa(binary)
}

// Validation uses the same bounded decoder without allocating an output grid.
function unpack(data: string, size: number, levels?: Uint8Array, max = 255) {
  if (typeof data !== 'string' || data.length > Math.ceil(size * 4 / 3) * 4) return false
  let raw: string
  try { raw = atob(data) } catch { return false }
  let offset = 0
  for (let i = 0; i < raw.length;) {
    let value = raw.charCodeAt(i++), count = 1
    if (value === 255) {
      if (i + 3 > raw.length) return false
      count = raw.charCodeAt(i++) * 256 + raw.charCodeAt(i++)
      value = raw.charCodeAt(i++)
    }
    if (!count || offset + count > size || value > max) return false
    if (levels && value) {
      if (count === 1) levels[offset] = value
      else levels.fill(value, offset, offset + count)
    }
    offset += count
  }
  return offset === size
}

export function validHeightEdit(map: MapSize, edit: HeightEdit) {
  const { width, height } = heightSize(map)
  return unpack(edit.data, width * height) && (edit.coast === undefined || unpack(edit.coast, width * height, undefined, 2))
}

export function heightChange(before: Uint8Array, after: Uint8Array): HeightEdit | undefined {
  const data = new Uint8Array(before.length)
  let coast: Uint8Array | undefined
  let changed = false
  for (let i = 0; i < before.length; i++) {
    if (before[i] === after[i]) continue
    changed = true
    data[i] = after[i] || plainLevel
    if (!before[i] || !after[i]) {
      coast ??= new Uint8Array(before.length)
      coast[i] = after[i] ? 1 : 2
    }
  }
  if (changed) return { kind: 'heightmap', data: pack(data), ...(coast && { coast: pack(coast) }) }
}

export function heightCoast(map: MapSize, data: string) {
  const { width, height } = heightSize(map)
  const changes = new Uint8Array(width * height)
  unpack(data, changes.length, changes, 2)
  return { width, height, changes }
}

export function heightField(map: WorldMap, land?: Uint8Array): HeightField {
  const { width, height } = heightSize(map)
  const levels = new Uint8Array(width * height).fill(plainLevel)
  for (let i = 0; i < map.cursor; i++) {
    const edit = map.edits[i]
    if (edit.kind === 'heightmap') unpack(edit.data, levels.length, levels)
  }
  if (land) for (let i = 0; i < levels.length; i++) if (!land[i]) levels[i] = 0
  return { width, height, levels }
}

export type GridPoint = { x: number; y: number }

export function hasHeights(map: WorldMap) {
  return map.edits.some((edit, i) => i < map.cursor && edit.kind === 'heightmap')
}

// Compare each sweep with its starting surface. A single drag has the same
// strength regardless of pointer event frequency or pauses along the line.
export function sculpt(field: HeightField, start: Uint8Array, a: GridPoint, b: GridPoint, brush: HeightBrush) {
  const { width, height, levels } = field
  const radius = Math.max(1, brush.diameter / 2)
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius))
  const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + radius))
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius))
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + radius))
  const dx = b.x - a.x, dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  const smoothStep = Math.max(1, Math.round(radius / 10))
  const soft = Math.max(.00001, brush.softness / 100)
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const i = y * width + x
      if (brush.preserve && !start[i]) continue
      const along = length2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / length2)) : 0
      const u = x - a.x - along * dx, v = y - a.y - along * dy
      const distance = Math.sqrt(u * u + v * v) / radius
      if (distance > 1) continue
      const t = Math.min(1, (1 - distance) / soft)
      const weight = t * t * (3 - 2 * t)
      let target = brush.target
      if (brush.mode === 'raise') target = start[i] + brush.amount
      if (brush.mode === 'lower') target = start[i] - brush.amount
      if (brush.mode === 'smooth') {
        let count = 0, sum = 0
        for (let sy = y - 2 * smoothStep; sy <= y + 2 * smoothStep; sy += smoothStep) {
          if (sy < 0 || sy >= height) continue
          for (let sx = x - 2 * smoothStep; sx <= x + 2 * smoothStep; sx += smoothStep) {
            if (sx < 0 || sx >= width) continue
            const value = start[sy * width + sx]
            if (!brush.preserve || value) { sum += value; count++ }
          }
        }
        target = sum / count
      }
      const value = Math.max(brush.preserve ? 1 : 0, Math.min(255, Math.round(start[i] + (target - start[i]) * weight)))
      if (value !== start[i]) levels[i] = value > start[i] ? Math.max(levels[i], value) : Math.min(levels[i], value)
    }
  }
  return { left, right, top, bottom }
}

// Interpolate between fixed lattice values so rebuilding a ridge gives the
// same summits and spurs even after reopening or changing the zoom.
function variation(x: number, y: number) {
  const a = Math.floor(x), b = Math.floor(y)
  const u = x - a, v = y - b
  const f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v)
  function at(i: number, j: number) {
    let n = Math.imul(i, 73856093) ^ Math.imul(j, 19349663)
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
    return n / 2147483648
  }
  return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) +
    (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g
}

export function fromMountains(field: HeightField, map: MapSize, mountains: MapFeature[]) {
  const base = new Uint8Array(field.levels.length).fill(plainLevel)
  const result = { ...field, levels: base.slice() }
  const scale = field.width / map.width
  for (const mountain of mountains) {
    const peak = mountain.mountain === 'hills' ? 25 : mountain.mountain === 'green' ? 70 : mountain.mountain === 'mesa' ? 95 : 180
    const path = sampleRange(hitPath(mountain), mountain.size)
    if (!path.length) path.push({ x: mountain.points[0], y: mountain.points[1] })
    const total = mountain.reshaped ? course(mountain).at(-1)!.distance : 0
    for (let i = 0; i < path.length; i++) {
      const sample = path[i]
      const point = { x: sample.x * scale, y: sample.y * field.height / map.height }
      const local = ridgeWidthAt(mountain, total * i / Math.max(1, path.length - 1))
      const diameter = local * scale * (1.4 + .3 * variation(sample.x / 62, sample.y / 62))
      sculpt(result, base, point, point, { mode: 'level', diameter, amount: 0, target: peak, softness: 100, preserve: false })
    }
  }
  // Apply noise only to the suggested uplift. Preserve water and hand-painted peaks.
  for (let i = 0; i < result.levels.length; i++) {
    const rise = result.levels[i] - plainLevel
    const before = field.levels[i]
    if (!before || !rise) { result.levels[i] = before; continue }
    const x = i % field.width, y = Math.floor(i / field.width)
    const factor = .87 + .32 * variation(x / 44, y / 44) + .18 * variation(x / 17, y / 17) +
      .08 * variation(x / 7, y / 7) + .035 * variation(x / 3, y / 3)
    result.levels[i] = Math.max(before, Math.min(255, plainLevel + Math.round(rise * factor)))
  }
  return result.levels
}
