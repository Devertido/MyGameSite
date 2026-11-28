import { createContext, Fragment, useContext, useMemo, type ReactNode } from 'react'
import type { Timeline } from '../domain/timeline'
import { shortWikiDescription, wikiIndex, wikiParts } from '../domain/wikiLinks'
import { ClassIcon } from './ClassIcon'
import { WikiCardPreview } from './WikiCardPreview'

const WikiIndex = createContext({ index: wikiIndex(), descriptions: new Map<string, string>(), classBadges: new Map<string, string>() })

export function WikiLinksProvider({ timeline, children }: { timeline?: Timeline; children: ReactNode }) {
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
    return { index, descriptions, classBadges }
  }, [timeline])
  const entries = useMemo(() => new Map([...wiki.index.values()].flat().map(entry => [entry.href, entry])), [wiki.index])
  return <WikiIndex.Provider value={wiki}><WikiCardPreview entries={entries}>{children}</WikiCardPreview></WikiIndex.Provider>
}

export function EntryLink({ href, children }: { href: string; children: ReactNode }) {
  const { descriptions, classBadges } = useContext(WikiIndex)
  return <a href={href} title={descriptions.get(href)}><ClassIcon id={classBadges.get(href)} />{children}</a>
}

export function WikiText({ text }: { text?: string }) {
  const { index, classBadges } = useContext(WikiIndex)
  if (!text?.includes('[[')) return <>{text}</>
  return <>{wikiParts(text, index).map((part, position) => part.href
    ? <a key={position} href={part.href} title={part.preview}><ClassIcon id={classBadges.get(part.href)} />{part.text}</a>
    : <Fragment key={position}>{part.text}</Fragment>)}</>
}
