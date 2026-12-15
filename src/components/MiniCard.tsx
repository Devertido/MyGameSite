import type { ReactNode } from 'react'
import type { MiniCardPreview } from '../domain/referenceCards'
import { t } from '../i18n'
import { ClassIcon } from './ClassIcon'
import { BannerImage } from './BannerImage'
import './Wall.css'

export function MiniCard({ preview, compact, selected, controls, variant = 'mini' }: {
  preview: MiniCardPreview; compact?: boolean; selected?: boolean; controls?: ReactNode
  variant?: 'mini' | 'link' | 'character'
}) {
  const { title, image, summary, classIcon } = preview
  const facts = preview.facts?.filter(([, value]) => value != null && value !== '') ?? []
  const mini = variant === 'mini'
  const fullText = [title, ...facts.map(([label, value]) => t(label) + ': ' + (typeof value === 'string' ? t(value) : value)), summary].filter(Boolean).join('\n')
  return <div className={`wall-character-card${variant === 'link' ? ' wall-link-card' : ''}`}
    data-compact={compact} data-selected={selected} data-facts={mini} title={fullText}>
    {mini && <strong>{title}</strong>}
    {variant !== 'link' && <div className="wall-character-avatar" aria-hidden="true">
      {classIcon ? <ClassIcon id={classIcon} /> : <span>{title[0]?.toLocaleUpperCase()}</span>}
      {image && <img key={image} src={image} alt="" draggable={false} onError={event => { event.currentTarget.hidden = true }} />}
      {preview.banner && <BannerImage banner={preview.banner} alt="" />}
    </div>}
    {!mini && <strong>{title}</strong>}
    {facts.length > 0 && <dl>{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>
      {typeof value === 'string' ? t(value) : value}
    </dd></div>)}</dl>}
    {facts.length === 0 && summary && <p className="wall-card-summary">{summary}</p>}
    {controls}
  </div>
}
