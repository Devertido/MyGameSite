import type { MapAsset } from '../domain/mapCatalog.ts'
import { featureLayer, mapFeatures, mapLayers, type MapFeature, type MapSize, type Place, type WorldMap } from '../domain/cartographer.ts'
import { mapLabels, visibleLabels, type MapLabel } from '../domain/mapLabels.ts'
import { t } from '../i18n.ts'
import { drawRegionLabels, type LabelLayout } from './mapHeraldry.ts'
import { drawMapLabels } from './mapLettering.ts'
import { drawPlaces } from './mapSurface.ts'
import { drawFeature } from './mapSymbols.ts'

export function svgElement<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  return node
}

// SVG and the PNG worker share the same artwork. Only the coordinate transform and font
// metrics use a canvas here. The actual paths and labels remain editable SVG elements.
export class SvgPen {
  root: SVGGElement
  metrics: CanvasRenderingContext2D
  assets: MapAsset[]
  constructor(root: SVGGElement, metrics: CanvasRenderingContext2D, assets: MapAsset[] = []) {
    this.root = root
    this.metrics = metrics
    this.assets = assets
  }
  save() { this.metrics.save() }
  restore() { this.metrics.restore() }
  translate(x: number, y: number) { this.metrics.translate(x, y) }
  scale(x: number, y: number) { this.metrics.scale(x, y) }
  rotate(angle: number) { this.metrics.rotate(angle) }
  setLineDash(values: number[]) { this.metrics.setLineDash(values) }

  private append(node: SVGElement) {
    const matrix = this.metrics.getTransform()
    if (!matrix.isIdentity) node.setAttribute('transform', matrix.toString())
    this.root.appendChild(node)
  }
  path(d: string, fill: string, line?: string, width = 1) {
    const path = svgElement('path', { d, fill: fill || 'none' })
    if (line) {
      path.setAttribute('stroke', line)
      path.setAttribute('stroke-width', String(width))
      const dash = this.metrics.getLineDash()
      if (dash.length) path.setAttribute('stroke-dasharray', dash.join(' '))
    }
    this.append(path)
  }
  image(id: string) {
    const asset = this.assets.find(item => item.id === id)
    if (asset) this.append(svgElement('image', { href: asset.src, x: -49, y: -49, width: 98, height: 98 }))
  }
  text(value: string, x: number, y: number, maxWidth?: number) {
    const ctx = this.metrics
    const label = svgElement('text', { x, y, 'text-anchor': 'middle', 'paint-order': 'stroke fill',
      fill: String(ctx.fillStyle), stroke: String(ctx.strokeStyle), 'stroke-width': ctx.lineWidth })
    label.style.font = ctx.font
    if (ctx.letterSpacing) label.style.letterSpacing = ctx.letterSpacing
    if (ctx.textBaseline === 'middle') label.setAttribute('dominant-baseline', 'central')
    if (maxWidth && ctx.measureText(value).width > maxWidth) {
      label.setAttribute('textLength', String(maxWidth))
      label.setAttribute('lengthAdjust', 'spacingAndGlyphs')
    }
    label.textContent = value
    this.append(label)
  }
}

export function gridPath({ width, height }: MapSize) {
  let path = ''
  for (let x = 100; x < width; x += 100) path += 'M' + x + ' 0V' + height
  for (let y = 100; y < height; y += 100) path += 'M0 ' + y + 'H' + width
  return path
}

const inkscape = 'http://www.inkscape.org/namespaces/inkscape'

// Render from saved map data, never from the live editor with its draft labels and handles.
// Ordinary SVG readers see groups. Editors that understand layers also get their display names.
export async function exportSvg(map: WorldMap, places: Place[], ground: { routes: MapFeature[]; labels?: LabelLayout },
  background?: Promise<Blob>) {
  const { width, height } = map
  const svg = svgElement('svg', { width, height, viewBox: '0 0 ' + width + ' ' + height,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  svg.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:inkscape', inkscape)
  const title = svgElement('title')
  title.textContent = map.name
  svg.append(title)
  const metrics = document.createElement('canvas').getContext('2d')!
  const groups = new Map<string, SVGGElement>()
  function layer(id: string, name?: string) {
    let node = groups.get(id)
    if (!node) {
      node = svgElement('g', { 'data-layer': id })
      node.setAttributeNS(inkscape, 'inkscape:groupmode', 'layer')
      node.setAttributeNS(inkscape, 'inkscape:label', name ?? t(mapLayers.find(([key]) => id === key)?.[1] ?? id))
      svg.append(node)
      groups.set(id, node)
    }
    return node
  }
  function object(feature: MapFeature) {
    const group = svgElement('g', { 'data-kind': feature.kind, 'data-feature': feature.id })
    drawFeature(new SvgPen(group, metrics, map.assets), feature, map.style)
    layer(featureLayer(feature.kind)).append(group)
  }
  // The full map blends rivers with the shore. The transparent version keeps their
  // joined paths as individual objects so the user can edit each river separately.
  if (background) {
    const base = await background
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = reject
      reader.readAsDataURL(base)
    })
    layer('terrain', t('Фон карты')).append(svgElement('image', { width, height, href: data }))
  } else if (map.layers.land) {
    for (const river of ground.routes) object(river)
  }
  if (map.layers.grid) layer('grid').append(svgElement('path', { d: gridPath(map), fill: 'none', stroke: '#f5ecd955' }))
  for (const feature of mapFeatures(map)) if (feature.kind !== 'river') object(feature)
  if (ground.labels) drawRegionLabels(new SvgPen(layer('regions', t('Территории')), metrics), map, ground.labels)
  const names = mapLabels(map, t('Основной'))
  const labels = new Map<string, MapLabel[]>()
  for (const label of visibleLabels(names)) {
    const group = labels.get(label.layer)
    if (group) group.push(label)
    else labels.set(label.layer, [label])
  }
  for (const [key, group] of labels) {
    const target = layer('labels-' + key, names.layers.get(key)!.name)
    drawMapLabels(new SvgPen(target, metrics), map, group)
  }
  if (map.layers.places && places.length) drawPlaces(new SvgPen(layer('places'), metrics), map, places)
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' })
}
