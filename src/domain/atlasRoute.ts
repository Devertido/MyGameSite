import type { SavedTimeline } from '../data/timelineStorage.ts'

export const archiveWorkspaceHash = '#archive-workspace'
export const archiveWorkspaceVersion = '0.1.158'
export const archiveCabinetVersion = '0.1.143'

export const atlasSections = [
  'timeline', 'characters', 'backgrounds', 'events', 'organizations', 'chronicles', 'surnames', 'races',
  'dynasties', 'classes', 'spells', 'abilities', 'cultures', 'faiths', 'bestiary', 'items', 'goods', 'locations',
] as const
export type AtlasSection = typeof atlasSections[number]
export type AtlasRoute = {
  page: 'cabinet' | 'book' | 'reader' | 'desk' | 'reference'
  section: AtlasSection | ''
  characterId?: string
  organizationId?: string
  eventId?: string
  eventYear?: number
  entryId?: string
  worldId?: string
  familyOpen: boolean
}

function sectionName(value: string | null | undefined): AtlasSection | '' {
  return atlasSections.find(section => section === value) ?? ''
}

// The cabinet is also the legacy parser's fallback for an empty or unknown URL.
export function isArchiveRoute(hash: string) {
  const path = hash.replace(/^#/, '').split('?', 1)[0]
  return path === 'cabinet' || path === 'archive' || parseAtlasRoute(hash).page !== 'cabinet'
}

/** Both old bookmark routes and the new reference menu open the same records. */
export function parseAtlasRoute(hash: string): AtlasRoute {
  const raw = hash.replace(/^#/, '')
  const question = raw.indexOf('?')
  const path = question < 0 ? raw : raw.slice(0, question)
  const params = new URLSearchParams(question < 0 ? '' : raw.slice(question + 1))
  const simplePage = path === 'book' || path === 'reader' || path === 'desk' ? path : undefined
  const section = path === 'reference' || path === 'lore' ? sectionName(params.get('section')) : sectionName(path)
  const reference = path === 'reference' || path === 'lore' || Boolean(section)
  const result: AtlasRoute = { page: simplePage ?? (reference ? 'reference' : 'cabinet'), section, familyOpen: false }
  if (!reference) return result
  const world = params.get('world')
  if (world) result.worldId = world
  if (section === 'characters') {
    const character = params.get('character')
    if (character) result.characterId = character
    result.familyOpen = params.get('family') === '1'
  }
  if (section === 'organizations') {
    const organization = params.get('organization')
    if (organization) result.organizationId = organization
  }
  if (section === 'events') {
    const event = params.get('event')
    if (event) result.eventId = event
    const rawYear = params.get('year')
    if (rawYear && /^-?\d+$/.test(rawYear)) {
      const year = Number(rawYear)
      if (Number.isSafeInteger(year)) result.eventYear = year
    }
  }
  if (section && section !== 'timeline' && section !== 'characters' && section !== 'events' && section !== 'organizations') {
    const entry = params.get('entry')
    if (entry) result.entryId = entry
  }
  return result
}

export function referenceHref(section: AtlasSection | '', params: Record<string, string | number | boolean | undefined> = {}) {
  const query = new URLSearchParams()
  if (section) query.set('section', section)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== false && value !== '') query.set(key, value === true ? '1' : String(value))
  }
  return '#reference' + (query.size ? `?${query}` : '')
}

/** Old links did not carry a world. Select another world only for an unambiguous record. */
export function resolveRouteWorld(route: AtlasRoute, entries: SavedTimeline[], currentId: string): string {
  if (route.worldId) return entries.some(world => world.id === route.worldId) ? route.worldId : currentId
  function contains(world: SavedTimeline) {
    switch (route.section) {
      case 'characters': return Boolean(route.characterId && world.timeline.characters?.some(entry => entry.id === route.characterId))
      case 'events': return Boolean(route.eventId && world.timeline.events?.some(entry => entry.id === route.eventId))
      case 'organizations': return Boolean(route.organizationId && world.timeline.organizations?.some(entry => entry.id === route.organizationId))
      case 'chronicles': case 'items': case 'goods': case 'locations':
        return Boolean(route.entryId && world.timeline[route.section]?.some(entry => entry.id === route.entryId))
      case 'surnames': case 'races': case 'dynasties': case 'classes': case 'spells': case 'abilities':
        return Boolean(route.entryId && world.timeline.lore?.[route.section]?.includes(route.entryId))
      case 'cultures': case 'faiths': case 'bestiary': case 'backgrounds':
        return Boolean(route.entryId && world.timeline.lore?.[route.section]?.some(entry => entry.id === route.entryId))
      default: return false
    }
  }
  const matches = entries.filter(contains)
  if (matches.some(world => world.id === currentId)) return currentId
  return matches.length === 1 ? matches[0].id : currentId
}
