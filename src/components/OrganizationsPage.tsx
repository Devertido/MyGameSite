import { WikiText } from './WikiText'
import { t } from '../i18n.ts'
import { LoreLinks } from './LoreLinks'
import { EntryFields, EntryGallery, EntryStatusLabel } from './EntryMedia'
import { readEntryMetadata, useStatusMatch } from './entryMetadata'
import { CreationDialog } from './CreationDialog'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'
import { ImageField } from './ImageField'
import { lazy, Suspense, useState, type FormEvent } from 'react'
import type { Banner } from '../domain/banner'
import { bannerUrl } from '../domain/bannerArt'
import { StudyIcon } from './StudyIcon'
import { displayOrganizationType, organizationTypes as types, defaultOrganizationColor, validateOrganization, type Organization, type Timeline } from '../domain/timeline'
import '../Organizations.css'


const BannerStudio = lazy(() => import('./BannerStudio'))

export function OrganizationsPage({ timeline, save, organizationId, onCancelCreate, navigate, startWithBanner }: {
  timeline: Timeline
  startWithBanner?: boolean
  organizationId?: string
  onCancelCreate?: () => void
  navigate?: (hash: string) => void
  save: (organizations: Organization[]) => void
}) {
  const organizations = timeline.organizations ?? []
  const matchesStatus = useStatusMatch()
  const selected = organizationId === undefined ? organizations.find(matchesStatus) : organizations.find(({ id }) => id === organizationId)
  const [draft, setDraft] = useState<Organization | 'new' | null>(onCancelCreate && !startWithBanner ? 'new' : null)
  const [studio, setStudio] = useState<'launcher' | 'draft' | 'card' | null>(startWithBanner ? 'launcher' : null)
  const [banner, setBanner] = useState<Banner>()
  const [newType, setNewType] = useState('')
  const [deleting, setDeleting] = useState<Organization | null>(null)
  const [error, setError] = useState('')
  const original = draft === 'new' ? null : draft

  function startDraft(item: Organization | 'new', design?: Banner, type = '') {
    setBanner(item === 'new' ? design : item.banner)
    setNewType(type)
    setDraft(item)
  }

  function applyBanner(design: Banner, target?: Organization, type?: string) {
    if (studio === 'draft') setBanner(design)
    else if (studio === 'launcher' && !target) startDraft('new', design, type)
    else {
      const owner = target ?? selected
      if (!owner) throw new Error(t('Организация не найдена.'))
      save(organizations.map(item => item.id === owner.id ? { ...item, banner: design } : item))
      if (studio === 'launcher') navigate?.('#organizations?organization=' + encodeURIComponent(owner.id))
    }
    setStudio(null)
  }

  function cancelDraft() {
    setDraft(null)
    setError('')
    if (draft === 'new') onCancelCreate?.()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const end = String(fields.get('endYear') ?? '')
    const type = String(fields.get('type') ?? '').trim()
    const organization = {
      ...readEntryMetadata(fields),
      id: original?.id ?? crypto.randomUUID(),
      name: String(fields.get('name') ?? '').trim(),
      type: types.find((preset) => t(preset) === type) ?? type,
      startYear: Number(fields.get('startYear')),
      ...(end ? { endYear: Number(end) } : {}),
      ...(fields.get('emblem') ? { emblem: String(fields.get('emblem')) } : {}),
      ...(banner ? { banner } : {}),
      description: String(fields.get('description') ?? '').trim(),
      locationIds: fields.getAll('locations').map(String),
      onTimeline: fields.has('onTimeline'),
      color: String(fields.get('color') ?? defaultOrganizationColor),
      memberIds: fields.getAll('members').map(String),
    }
    const issue = validateOrganization(organization, timeline)
    if (issue) {
      setError(issue)
      return
    }

    try {
      save(original ? organizations.map((item) => item.id === original.id ? organization : item)
        : [...organizations, organization])
      setDraft(null)
      setError('')
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Не удалось сохранить организацию.'))
    }
  }

  return (
    <main className="section-page organizations-page">
      <h1>{t("Фракции и организации")}</h1>
      <p>{timeline.name}</p>
      {studio && <Suspense fallback={<p role="status">{t('Открываю страницу…')}</p>}>
        <BannerStudio organizations={studio === 'launcher' ? organizations : undefined}
          inForm={studio === 'draft'} initial={studio === 'draft' ? banner : studio === 'card' ? selected?.banner : undefined}
          name={studio === 'card' ? selected?.name : original?.name}
          onApply={applyBanner} onClose={() => {
            setStudio(null)
            if (studio === 'launcher') onCancelCreate?.()
          }} />
      </Suspense>}
      {draft !== null && (
        <CreationDialog onCancel={cancelDraft}>
          <form onSubmit={submit} onInput={() => setError('')}>
            <h2 id="creation-dialog-title">{original ? t('Редактировать организацию') : t('Новая организация')}</h2>
            <p><label>{t("Название ")}<input name="name" defaultValue={original?.name} required /></label></p>
            <p>
              <label>{t("Тип организации ")}<input name="type" list="organization-types" defaultValue={displayOrganizationType(original?.type ?? newType)} required /></label>
              <datalist id="organization-types">{types.map((type) => <option key={type} value={t(type)} />)}</datalist>
            </p>
            <fieldset className="organization-banner-field">
              <legend>{t('Знамя')}</legend>
              <div className="organization-banner-tools">
                {banner && <img src={bannerUrl(banner)} alt={t('Предпросмотр знамени')} />}
                <button type="button" onClick={() => setStudio('draft')}><StudyIcon name="flag" />
                  {t(banner ? 'Изменить знамя' : 'Создать знамя')}</button>
                {banner && <button type="button" onClick={() => setBanner(undefined)}>{t('Убрать знамя')}</button>}
              </div>
            </fieldset>
            <ImageField name="emblem" label={t("Эмблема")} initial={original?.emblem} />
            <p><label>{t("Описание")}<br /><textarea name="description" rows={4} defaultValue={original?.description} /></label></p>
            <p><label>{t("Системный год основания ")}<input name="startYear" type="number" step="1" defaultValue={original?.startYear} required /></label></p>
            <p><label>{t("Системный год окончания ")}<input name="endYear" type="number" step="1" defaultValue={original?.endYear} /></label></p>
            <p>{t("Оставьте год окончания пустым, если организация существует или дата её окончания неизвестна.")}</p>
            <p><label>{t("Цвет фракции на таймлайне ")}<input type="color" name="color"
              defaultValue={original?.color ?? defaultOrganizationColor} /></label></p>
            <p><label><input type="checkbox" name="onTimeline" defaultChecked={original?.onTimeline} />{t(" Показать годы существования под таймлайном")}</label></p>
            <fieldset>
              <legend>{t("Локации фракции")}</legend>
              {timeline.locations?.length ? timeline.locations.map(({ id, title }) => (
                <label className="event-participant" key={id}>
                  <input type="checkbox" name="locations" value={id} defaultChecked={original?.locationIds?.includes(id)} /> {title}
                </label>
              )) : <p>{t("Добавьте записи во вкладке «Локации».")}</p>}
            </fieldset>
            <fieldset>
              <legend>{t("Члены организации")}</legend>
              {timeline.characters?.length ? timeline.characters.map(({ id, name }) => (
                <label className="event-participant" key={id}>
                  <input type="checkbox" name="members" value={id} defaultChecked={original?.memberIds.includes(id)} /> {name}
                </label>
              )) : <p>{t("Добавьте персонажей во вкладке «Персонажи».")}</p>}
            </fieldset>
            <EntryFields entry={original} />
            {error && <p role="alert">{error}</p>}
            <button type="submit">{t("Сохранить")}</button>{' '}
            <button type="button" onClick={cancelDraft}>{t("Отмена")}</button>
          </form>
        </CreationDialog>
      )}
      <div className="directory-layout">
        <section className="organization-details-pane" aria-label={t("Выбранная организация")}>
          {selected && (
            <article className="directory-card organization-card">
              {selected.banner && <img className="organization-banner" src={bannerUrl(selected.banner)}
                alt={t('Знамя') + ' · ' + selected.name} />}
              {selected.emblem && <img className="atlas-entry-image organization-emblem" src={selected.emblem} alt={t('Эмблема · ') + selected.name} />}
              <h2><span className="atlas-color" style={{ backgroundColor: selected.color ?? defaultOrganizationColor }} aria-hidden="true" />{selected.name}</h2>
              <p className="organization-dates">{displayOrganizationType(selected.type)} · {selected.startYear} — {selected.endYear ?? t('год окончания не указан')}</p>
              <div className="organization-banner-tools">
                <button type="button" onClick={() => setStudio('card')}><StudyIcon name="flag" />
                  {t(selected.banner ? 'Изменить знамя' : 'Создать знамя')}</button>
              </div>
              {selected.description && <p><WikiText text={selected.description} /></p>}
              <EntryStatusLabel entry={selected} />
              <EntryGallery key={selected.id} entry={selected} />
              <LoreLinks timeline={timeline} kind="organizations" id={selected.id} />
              {!!selected.locationIds?.length && (
                <section>
                  <h3>{t("Локации фракции")}</h3>
                  <ul>{timeline.locations?.filter(({ id }) => selected.locationIds?.includes(id)).map(({ id, title }) => (
                    <li key={id}><a href={'#lore?section=locations&entry=' + encodeURIComponent(id)}>{title}</a></li>
                  ))}</ul>
                </section>
              )}
              {selected.memberIds.length > 0 && (
                <ul>
                  {timeline.characters?.filter(({ id }) => selected.memberIds.includes(id)).map(({ id, name }) => (
                    <li key={id}><a href={`#characters?character=${encodeURIComponent(id)}`}>{name}</a></li>
                  ))}
                </ul>
              )}
              {timeline.events?.some(({ sides }) => sides?.some((side) => side.organizationId === selected.id)) && (
                <section>
                  <h3>{t("Участие в событиях")}</h3>
                  <ul>{(timeline.events ?? []).filter((event) =>
                    event.sides?.some((side) => side.organizationId === selected.id)
                  ).sort((left, right) => left.year - right.year).map(({ id, year, title }) => (
                    <li key={id}><a href={'#events?event=' + encodeURIComponent(id)}>{year} · {title}</a></li>
                  ))}</ul>
                </section>
              )}
              <button type="button" disabled={draft !== null} onClick={() => startDraft(selected)} aria-label={t("Редактировать")} title={t("Редактировать")}><EditIcon /></button>{' '}
              <button type="button" disabled={draft !== null} aria-label={t("Удалить организацию")} title={t("Удалить организацию")}
                onClick={() => { setError(''); setDeleting(selected) }}><TrashIcon /></button>
            </article>
          )}
          {!selected && (
            <div className="organization-empty-state">
              <h2>{t("Фракции и организации")}</h2>
              <p>{organizationId !== undefined
                ? t("Организация не найдена.")
                : organizations.length === 0
                  ? t("В этом таймлайне пока нет организаций.")
                  : t("Нет организаций, соответствующих фильтру.")}</p>
            </div>
          )}
        </section>
        <section className="directory-table" aria-labelledby="organization-directory-title">
          <div className="directory-actions">
          {!deleting && <button type="button" onClick={() => startDraft('new')}>{t("Создать организацию")}</button>}
          </div>
          <h2 id="organization-directory-title">{t("Все организации")}</h2>
          <div className="directory-table-scroll">
            <table>
              <thead>
                <tr><th scope="col">{t("Название")}</th><th scope="col">{t("Тип")}</th><th scope="col">{t("Годы существования")}</th></tr>
              </thead>
              <tbody>
                {organizations.filter(matchesStatus).map(({ id, name, type, startYear, endYear, color }) => (
                  <tr key={id} data-selected={id === selected?.id}>
                    <td>
                      <span className="atlas-color" style={{ backgroundColor: color ?? defaultOrganizationColor }} aria-hidden="true" />
                      <a href={'#organizations?organization=' + encodeURIComponent(id)}
                        aria-current={id === selected?.id ? 'true' : undefined}>{name}</a>
                    </td>
                    <td>{displayOrganizationType(type)}</td>
                    <td>{startYear} — {endYear ?? '…'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {deleting && (
        <dialog open className="card-delete-dialog" aria-labelledby="card-delete-title">
          <h2 id="card-delete-title">{t("Удалить организацию «")}{deleting.name}»?</h2>
          <p>{t("Запись будет удалена из текущего таймлайна.")}</p>
          {error && <p role="alert">{error}</p>}
          <button type="button" autoFocus onClick={() => { setDeleting(null); setError('') }}>{t("Отмена")}</button>{' '}
          <button type="button" onClick={() => {
            try {
              save(organizations.filter(({ id }) => id !== deleting.id))
              setDeleting(null)
              if (!navigate) window.location.hash = 'organizations'
            } catch (error) {
              setError(error instanceof Error ? error.message : t('Не удалось удалить запись.'))
            }
          }}>{t("Удалить")}</button>
        </dialog>
      )}
    </main>
  )
}
