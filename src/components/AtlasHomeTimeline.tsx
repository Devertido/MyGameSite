import App from '../App'
import '../Study.css'

export function AtlasHomeTimeline({ id, onOpen, onClose }: {
  id?: string; onOpen: (id: string) => void; onClose: () => void
}) {
  return <section className="atlas-card-page atlas-home-timeline">
    <App page="timeline" worldId={id} onWorldChange={onOpen} embeddedTimeline={{ create: !id, onClose }} />
  </section>
}
