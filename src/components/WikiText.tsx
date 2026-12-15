import { createContext, Fragment, useContext, useMemo, type ReactNode } from 'react'
import type { Timeline } from '../domain/timeline'
import { shortWikiDescription, wikiIndex, wikiParts } from '../domain/wikiLinks'
import { ClassIcon } from './ClassIcon'
import { WikiCardPreview } from './WikiCardPreview'
import { cardSections, characterMiniCard, referenceCards, type MiniCardPreview } from '../domain/referenceCards'

const WikiIndex = createContext({ index: wikiIndex(), descriptions: new Map<string, string>(), classBadges: new Map<string, string>(), miniCards: false })

export function WikiLinksProvider({ timeline, miniCards = false, children }: { timeline?: Timeline; miniCards?: boolean; children: ReactNode }) {
  const wiki = useMemo(() => {
    const index = wikiIndex(timeline)
    const descriptions = new Map<string, string>()
    for (const entries of index.values()) {
      for (const entry of entries) {
        if (descriptions.has(entry.href)) continue
        const description = shortWikiDescription(entry.description)
        if (description) descriptions.set(entry.href, description)
      }
    }
    const classBadges = new Map((timeline?.lore?.classBadges ?? []).map(entry => ['#lore?section=classes&entry=' + encodeURIComponent(entry.name), entry.icon]))
    return { index, descriptions, classBadges, miniCards }
  }, [timeline, miniCards])
  const entries = useMemo(() => new Map([...wiki.index.values()].flat().map(entry => [entry.href, entry])), [wiki.index])
  const previews = useMemo(() => {
    if (!miniCards) return undefined
    const result = new Map<string, MiniCardPreview>()
    for (const character of timeline?.characters ?? []) {
      result.set('#characters?character=' + encodeURIComponent(character.id), characterMiniCard(character))
    }
    for (const card of referenceCards(timeline ?? null)) {
      const route = card.type === 'event' ? '#events?event=' : card.type === 'organization' ? '#organizations?organization='
        : '#lore?section=' + cardSections[card.type] + '&entry='
      result.set(route + encodeURIComponent(card.entryId), card)
    }
    return result
  }, [timeline, miniCards])
  return <WikiIndex.Provider value={wiki}><WikiCardPreview entries={entries} previews={previews}>{children}</WikiCardPreview></WikiIndex.Provider>
}

export function EntryLink({ href, children }: { href: string; children: ReactNode }) {
  const { descriptions, classBadges, miniCards } = useContext(WikiIndex)
  return <a href={href} title={miniCards ? undefined : descriptions.get(href)}><ClassIcon id={classBadges.get(href)} />{children}</a>
}

export function WikiText({ text }: { text?: string }) {
  const { index, classBadges, miniCards } = useContext(WikiIndex)
  if (!text?.includes('[[')) return <>{text}</>
  return <>{wikiParts(text, index).map((part, position) => part.href
    ? <a key={position} href={part.href} title={miniCards ? undefined : part.preview}><ClassIcon id={classBadges.get(part.href)} />{part.text}</a>
    : <Fragment key={position}>{part.text}</Fragment>)}</>
}
