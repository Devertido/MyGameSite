import type { BridgeType, MapFeature } from '../domain/cartographer.ts'
import { course } from '../domain/mapPaths.ts'
import { visibleRoadSections, roadSlice } from '../domain/mapRoads.ts'
import { ellipse, shape, type ArtContext, type Ink } from './mapArt.ts'

// Shared stroke stack for the editor, PNG, and editable SVG. Butt caps keep
// the paving joints and bridge planks square even on tightly spaced strokes.
function strokes(pen: ArtContext, points: number[], size: number) {
  const ctx = 'metrics' in pen ? pen.metrics : pen
  const path = 'M' + points.join(' ')
  if (!('metrics' in pen)) {
    ctx.beginPath()
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.lineJoin = 'round'
  }
  return (color: string, width: number, dash: number[] = [], square = false) => {
    ctx.setLineDash(dash.map(value => value * size))
    const cap = square ? 'butt' : 'round'
    if ('metrics' in pen) pen.path(path, '', color, width * size, cap)
    else {
      ctx.lineCap = cap
      ctx.strokeStyle = color
      ctx.lineWidth = width * size
      ctx.stroke()
    }
  }
}

export function drawRoad(pen: ArtContext, feature: MapFeature, ink: Ink) {
  const path = course(feature)
  for (const section of visibleRoadSections(feature)) {
    const stroke = strokes(pen, roadSlice(path, section.from, section.to), feature.size)
    const joint = section.from > 0 || section.to < 1
    const edge = feature.roadPass !== 'body'
    switch (section.surface) {
      case 'paved':
        if (edge) stroke('#443b35', 1.08, [], joint)
        if (feature.roadPass === 'edge') break
        stroke('#b8b3a3', .83, [], joint)
        stroke('#746859', .83, [.075, .53], true)
        stroke('#746859', .07)
        stroke('#fff2cf', .08, [.27, .34], true)
        break
      case 'trail':
        if (edge) stroke('#553522', .43, [.68, .79])
        if (feature.roadPass === 'edge') break
        stroke('#f6da99', .18, [.68, .79])
        break
      case 'dirt':
        if (edge) stroke('#744324', 1, [], joint)
        if (feature.roadPass === 'edge') break
        stroke('#c78b4c', .8, [], joint)
        stroke('#f1bf7b', .43, [], joint)
        stroke('#97562f', .12, [.11, .53, .36, .7])
        break
      case 'classic':
        if (edge) stroke(ink.road, 1, [], joint)
        if (feature.roadPass === 'edge') break
        stroke(ink.sand, .68, [], joint)
        stroke(ink.road, .29, [1.25, .88])
    }
  }
}

export function drawDeck(pen: ArtContext, points: number[], width: number, design: BridgeType) {
  const dx = points.at(-2)! - points[0], dy = points.at(-1)! - points[1]
  const length = Math.hypot(dx, dy) / width
  if (!length) return
  pen.save()
  pen.translate(points[0], points[1])
  pen.rotate(Math.atan2(dy, dx))
  pen.scale(width, width)
  if (design.endsWith('-broken')) {
    const breakSize = Math.min(length * .42, 1.65)
    const end = (length - breakSize) / 2
    drawSpan(pen, end, design, breakSize)
    pen.translate(length, 0)
    pen.rotate(Math.PI)
    drawSpan(pen, end, design, breakSize)
  } else drawSpan(pen, length, design)
  pen.restore()
}

// Local coordinates are in deck widths. Each broken half starts at the bank.
function drawSpan(pen: ArtContext, length: number, design: BridgeType, gap = 0) {
  const stroke = strokes(pen, [0, 0, length, 0], 1)
  const stone = design.startsWith('stone'), rope = design.startsWith('rope')
  const edge = stone ? '#494641' : '#40291b'
  const top = stone ? '#e6dfc5' : rope ? '#f5d391' : '#e2a653'
  stroke('#1a211c66', 1.38, [], true)
  stroke(edge, 1.2, [], true)
  stroke(top, 1.04, rope ? [.28, .08] : [], true)
  stroke(edge, .87, [], true)
  stroke(stone ? '#ada99b' : '#b87537', .72, [], true)
  stroke(edge, .72, [.046, stone ? .4 : .2], true)
  stroke(top, .69, [.055, stone ? .391 : .191], true)
  if (stone) stroke('#6e685c', .065, [], true)
  if (rope) stroke('#fbe8bd', .12, [.15, .22], true)
  pen.setLineDash([])
  for (const x of gap ? [0] : [0, length]) {
    for (const side of [-1, 1]) {
      ellipse(pen, x, side * .52, .16, .16, top, edge, .07)
      ellipse(pen, x, side * .52, .055, .055, edge)
    }
  }
  if (!gap) return
  pen.save()
  pen.translate(length, 0)
  pen.scale(Math.min(1, gap / 1.4), 1)
  if (stone) {
    shape(pen, 'M-.1-.57H.24L.19-.35H.05L.11-.08L-.1.04L.17.28L.1.53H-.09Z', '#938c7e', edge, .06)
    shape(pen, 'M.29.07L.44.1L.39.26L.25.19ZM.39-.32L.48-.29L.46-.17L.35-.21Z', top, edge, .045)
  } else {
    shape(pen, 'M-.06-.53L.35-.56L.17-.48L.23-.41H.01L.18-.16L-.01-.24L.06.34L-.12.39Z', '#b87537', edge, .06)
    shape(pen, 'M-.14.45L.29.36L.18.49L.26.54L-.15.56Z', top, edge, .05)
    if (rope) shape(pen, 'M0-.52Q.2-.86.55-.6M0 .49Q.31.67.45.35', '', edge, .065)
    else shape(pen, 'M.21-.23L.34-.18L.26.26L.13.22Z', top, edge, .045)
  }
  pen.restore()
}
