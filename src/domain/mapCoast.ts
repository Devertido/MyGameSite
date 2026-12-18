// Store only horizontal land spans in source coordinates. No source image is saved.
export type Coastline = {
  kind: 'coastline'
  width: number
  height: number
  stretch: boolean
  runs: number[] // pairs of linear pixel offset and length within that row
}
export type CoastSource = Pick<ImageData, 'data' | 'width' | 'height'>
export type Sample = [number, number, number, number]
export const coastLimit = 8192
const maxRuns = 120000

export function validCoastline(edit: Coastline) {
  const { width, height, runs } = edit
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= coastLimit) ||
      typeof edit.stretch !== 'boolean' || !Array.isArray(runs) ||
      !runs.length || runs.length % 2 || runs.length > maxRuns * 2) return false
  let previous = 0
  for (let i = 0; i < runs.length; i += 2) {
    const start = runs[i], length = runs[i + 1]
    if (!Number.isInteger(start) || start < previous || start >= width * height ||
        !Number.isInteger(length) || length <= 0 || start % width + length > width) return false
    previous = start + length
  }
  return true
}

export function samplePixel(source: CoastSource, x: number, y: number): Sample {
  const i = (y * source.width + x) * 4
  return [source.data[i], source.data[i + 1], source.data[i + 2], source.data[i + 3]]
}

// For line drawings, keep only background connected to the edges as water.
// Mark a full scanline span on discovery, avoiding a per-pixel recursion stack.
function fillEnclosed(mask: Uint8Array, width: number) {
  const stack: number[] = []
  function visit(i: number) {
    if (mask[i] !== 0) return
    let left = i, right = i
    while (left % width && !mask[left - 1]) left--
    while ((right + 1) % width && !mask[right + 1]) right++
    mask.fill(2, left, right + 1)
    stack.push(left, right)
  }
  for (let x = 0; x < width; x++) {
    visit(x)
    visit(mask.length - width + x)
  }
  for (let i = 0; i < mask.length; i += width) {
    visit(i)
    visit(i + width - 1)
  }
  while (stack.length) {
    const right = stack.pop()!
    for (let i = stack.pop()!; i <= right; i++) {
      visit(i - width)
      visit(i + width)
    }
  }
  for (let i = 0; i < mask.length; i++) mask[i] = mask[i] === 2 ? 0 : 1
}

export function traceCoast(source: CoastSource, sample: Sample, tolerance: number, selectLand: boolean, enclosed: boolean) {
  const { data, width, height } = source
  const mask = new Uint8Array(width * height)
  const [r, g, b, alpha] = sample
  for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
    const transparent = data[j + 3] < 128
    const match = alpha < 128 ? transparent : !transparent &&
      Math.abs(data[j] - r) <= tolerance && Math.abs(data[j + 1] - g) <= tolerance && Math.abs(data[j + 2] - b) <= tolerance
    mask[i] = Number(selectLand ? match : !match && !transparent)
  }
  if (enclosed) fillEnclosed(mask, width)
  const runs: number[] = []
  let area = 0
  for (let row = 0; row < mask.length; row += width) {
    for (let i = row; i < row + width;) {
      if (!mask[i]) { i++; continue }
      const start = i++
      while (i < row + width && mask[i]) i++
      if (runs.length >= maxRuns * 2) throw new Error('Слишком много мелких участков. Измените допуск или упростите изображение.')
      runs.push(start, i - start)
      area += i - start
    }
  }
  if (!area || area === mask.length) throw new Error('Не удалось разделить сушу и воду. Выберите другой цвет или измените допуск.')
  return { kind: 'coastline', width, height, runs, stretch: false } satisfies Coastline
}

// Sampling pixel centres keeps the preview, canvas and high-resolution export aligned.
export function paintCoast(land: Uint8Array, width: number, edit: Coastline) {
  const height = land.length / width
  const { width: w, height: h, runs, stretch } = edit
  const scale = Math.min(width / w, height / h)
  const sx = stretch ? width / w : scale, sy = stretch ? height / h : scale
  const dx = (width - w * sx) / 2 - .5, dy = (height - h * sy) / 2 - .5
  for (let i = 0; i < runs.length; i += 2) {
    const x = runs[i] % w, y = Math.floor(runs[i] / w)
    const left = Math.ceil(x * sx + dx), right = Math.ceil((x + runs[i + 1]) * sx + dx)
    const end = Math.ceil((y + 1) * sy + dy)
    for (let row = Math.ceil(y * sy + dy); row < end; row++) {
      land.fill(1, row * width + left, row * width + right)
    }
  }
}
