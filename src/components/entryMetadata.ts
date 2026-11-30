import { createContext, useContext } from 'react'
import type { EntryMetadata, EntryStatus } from '../domain/timeline'

export const StatusFilter = createContext<EntryStatus | 'all'>('all')

export function useStatusMatch() {
  const filter = useContext(StatusFilter)
  return (entry: EntryMetadata) => filter === 'all' || (entry.status ?? 'canon') === filter
}

export function readEntryMetadata(fields: FormData): EntryMetadata {
  const gallery = fields.getAll('gallery-row').flatMap((row) => {
    const image = String(fields.get('gallery-image-' + row) ?? '')
    const caption = String(fields.get('gallery-caption-' + row) ?? '').trim()
    return image ? [{ image, caption }] : []
  })
  return { status: fields.get('entry-status') === 'draft' ? 'draft' : 'canon', gallery }
}
