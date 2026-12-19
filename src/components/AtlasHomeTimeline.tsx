import App from '../App'
import type { WorldMap } from '../domain/cartographer'
import '../Study.css'

export function AtlasHomeTimeline({ id, mapYears, maps, onMapsChange, onOpen, onClose }: {
  maps: WorldMap[]; onMapsChange: (maps: WorldMap[]) => void
  mapYears?: Map<number, string[]>
  id?: string; onOpen: (id: string) => void; onClose: () => void
}) {
  return <section className="atlas-card-page atlas-home-timeline" data-linked={!!mapYears}>
    <App page="timeline" worldId={id} onWorldChange={onOpen} embeddedTimeline={{ create: !id, onClose, mapYears, maps, onMapsChange }} />
  </section>
}
