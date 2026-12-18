import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import type { FeatureStroke, MapFeature, MapSize, MapStyle, WorldMap } from '../domain/cartographer'
import type { MapAsset } from '../domain/mapCatalog'
import { drawFeature } from './mapSymbols'
import { roadLayers } from '../domain/mapRoads'
import type { ForestTerrain } from './mapForests'
import { gridPath, SvgPen } from './mapVector'

// Share a measurement context within a map, but keep each object's SVG group independent.
const SymbolGroup = memo(function SymbolGroup({ feature, theme, metrics, assets, terrain }: {
  terrain?: ForestTerrain
  feature: MapFeature; theme: MapStyle; metrics: CanvasRenderingContext2D; assets?: MapAsset[]
}) {
  const element = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const group = element.current!
    group.replaceChildren()
    drawFeature(new SvgPen(group, metrics, assets), feature, theme, undefined, terrain)
  }, [feature, theme, metrics, assets, terrain])
  return <g ref={element} data-kind={feature.kind} data-feature={feature.id} />
})

export const MapObjects = memo(function MapObjects({ map, metrics, features, dragged, terrain }: {
  terrain: ForestTerrain
  map: WorldMap; metrics: CanvasRenderingContext2D; features: MapFeature[]; dragged?: MapFeature
}) {
  const symbol = (feature: MapFeature) =>
    <SymbolGroup key={feature.id + (feature.roadPass ?? '')} feature={feature.id === dragged?.id ? { ...dragged, roadPass: feature.roadPass } : feature}
      theme={map.style} metrics={metrics} assets={map.assets} terrain={feature.kind === 'forest' || feature.kind === 'river' ? terrain : undefined} />
  return <g data-layer="objects">
    {dragged?.kind === 'river' && symbol(dragged)}
    <g data-layer="forest" opacity={map.political && map.layers.borders ? .5 : 1}>
      {features.filter(f => f.kind === 'forest').map(symbol)}
    </g>
    {roadLayers(features).filter(f => f.kind !== 'forest' && f.kind !== 'river').map(symbol)}
  </g>
})

// Forests follow the terrain. Other symbols can reuse their artwork during pointer movement.
export function PlacementPreview({ map, stroke, metrics, terrain }: {
  terrain: ForestTerrain
  map: WorldMap; stroke: FeatureStroke; metrics: CanvasRenderingContext2D
}) {
  const { kind, size, stamp, mountain, angle, points } = stroke
  const feature = useMemo(() => ({ kind, size, stamp, mountain, angle, id: map.cursor, points: [0, 0] }),
    [kind, size, stamp, mountain, angle, map.cursor])
  if (kind === 'mountain' && stroke.spline) return <g data-layer="placement-preview" opacity=".88">
    <SymbolGroup feature={{ ...feature, points, reshaped: true }} theme={map.style} metrics={metrics} />
  </g>
  if (kind === 'forest') return <g data-layer="placement-preview">
    <g opacity={map.political && map.layers.borders ? .5 : .82}>
      <SymbolGroup feature={{ ...stroke, id: map.cursor }} theme={map.style} metrics={metrics} terrain={terrain} />
    </g>
    <circle cx={points[0]} cy={points[1]} r={size / 2} fill="none" stroke="#ffedac" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
  </g>
  return <g data-layer="placement-preview" opacity=".82" transform={`translate(${points[0]} ${points[1]})`}>
    <SymbolGroup feature={feature} theme={map.style} metrics={metrics} assets={map.assets} />
  </g>
}

export function MapGrid(size: MapSize) {
  return <path data-layer="grid" d={gridPath(size)} fill="none" stroke="#f5ecd955" />
}
