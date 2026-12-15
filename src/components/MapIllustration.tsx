import { memo, useLayoutEffect, useRef } from 'react'
import type { MapFeature, MapSize, MapStyle, WorldMap } from '../domain/cartographer'
import type { MapAsset } from '../domain/mapCatalog'
import { drawFeature } from './mapSymbols'
import { gridPath, SvgPen } from './mapVector'

// Share a measurement context within a map, but keep each object's SVG group independent.
const SymbolGroup = memo(function SymbolGroup({ feature, theme, metrics, assets }: {
  feature: MapFeature; theme: MapStyle; metrics: CanvasRenderingContext2D; assets?: MapAsset[]
}) {
  const element = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const group = element.current!
    group.replaceChildren()
    drawFeature(new SvgPen(group, metrics, assets), feature, theme)
  }, [feature, theme, metrics, assets])
  return <g ref={element} data-kind={feature.kind} data-feature={feature.id} />
})

export const MapObjects = memo(function MapObjects({ map, metrics, features, dragged }: {
  map: WorldMap; metrics: CanvasRenderingContext2D; features: MapFeature[]; dragged?: MapFeature
}) {
  return <g data-layer="objects">
    {features.map(feature => feature.kind !== 'river' || feature.id === dragged?.id
      ? <SymbolGroup key={feature.id} feature={feature.id === dragged?.id ? dragged : feature}
        theme={map.style} metrics={metrics} assets={map.assets} /> : null)}
  </g>
})

export function MapGrid(size: MapSize) {
  return <path data-layer="grid" d={gridPath(size)} fill="none" stroke="#f5ecd955" />
}
