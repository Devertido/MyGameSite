import { shortWikiDescription } from '../domain/wikiLinks'
import { WikiText } from './WikiText'
import { ChronicleArticle } from './ChronicleArticle'
import '../AtlasArticles.css'
import { itemMaterials, itemTypes, parseDamageFormula } from '../domain/itemDamage'
import { appliedAbilityEffects, characterRace } from '../domain/lore'
import { ItemReferenceCard } from './ItemReferenceCard'
import { LocationMapZoom } from './LocationMapZoom'
import { validLocationMapPlan } from '../domain/locationMapPlan'
import { t } from '../i18n.ts'
import { ObsidianImport } from './ObsidianImport'
import { LoreLinks } from './LoreLinks'
import { EntryFields, EntryGallery, EntryStatusLabel } from './EntryMedia'
import { readEntryMetadata, useStatusMatch } from './entryMetadata'
import { CreationDialog } from './CreationDialog'
import { EditIcon } from './EditIcon'
import { TrashIcon } from './TrashIcon'
import { DirectoryImage } from './DirectoryImage'
import { RelativePicker } from './RelativePicker'
import { ImageField } from './ImageField'
import { LocationNameField } from './LocationNameField'
import { LocationPopulation } from './LocationPopulation'
import { readTrade } from '../domain/trade'
import { TradeFields, TradeSummary } from './TradeGoods'
import { validPopulation } from '../domain/population'
import type { LocationLink, LocationLinks } from '../domain/locationLinks'
import { cardKey } from '../domain/referenceCards'
import { useState, type CSSProperties, type FormEvent } from 'react'
import type { ArchiveEntry, Timeline } from '../domain/timeline'

function readPopulation(fields: FormData) {
  const counts = fields.getAll('populationCount')
  const creatures = fields.getAll('populationCreature')
  const rows = fields.getAll('populationRace').map((name, i) => ({
    ...(creatures[i] ? { creatureId: String(creatures[i]) } : {}),
    race: String(name), count: counts[i] ? Number(counts[i]) : NaN,
  }))
  if (!validPopulation(rows)) throw new Error(t('Проверьте численность населения.'))
  return rows.length ? rows : undefined
}

const inhabited = ['Ферма', 'Деревня', 'Город', 'Метрополия', 'Мегаполис', 'Фактория', 'Поселение', 'Государство', 'Провинция']
const locationTypes = [...inhabited, 'Пещера', 'Лес', 'Луг', 'Холм', 'Переправа']

const rarities = ['Обычный', 'Необычный', 'Редкий', 'Эпический', 'Легендарный']

export function ArchivePage({ kind, entries, entryId, timeline, save, embedded = false, onCancelCreate, navigate, mapLocations }: {
  kind: 'chronicles' | 'items' | 'goods' | 'locations'
  entries: ArchiveEntry[]
  timeline: Timeline
  entryId?: string
  save: (entries: ArchiveEntry[], link?: LocationLink) => void
  mapLocations?: LocationLinks['index']
  embedded?: boolean
  onCancelCreate?: () => void
  navigate?: (hash: string) => void
}) {
  const chronicle = kind === 'chronicles'
  const product = kind === 'goods'
  const location = kind === 'locations'
  const route = chronicle ? kind : 'lore?section=' + kind
  const entryRoute = route + (chronicle ? '?entry=' : '&entry=')
  const Wrapper = embedded ? 'section' : 'main'
  const title = product ? t('Товары') : location ? t('Локации') : chronicle ? t('Летописи') : t('Предметы')
  const matchesStatus = useStatusMatch()
  const [importing, setImporting] = useState(false)
  const [draft, setDraft] = useState<ArchiveEntry | 'new' | null>(onCancelCreate ? 'new' : null)
  const [itemType, setItemType] = useState<string>('Прочее')
  const [locationType, setLocationType] = useState('')
  const [deleting, setDeleting] = useState<ArchiveEntry | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [nameDescending, setNameDescending] = useState(false)
  const original = draft === 'new' ? null : draft
  const linkedMaps = location && original ? mapLocations?.linked.get(cardKey('location', original.id)) : undefined
  const selected = entryId === undefined ? entries.find(matchesStatus) : entries.find(({ id }) => id === entryId)
  const owner = selected?.ownerId ? timeline.characters?.find(({ id }) => id === selected.ownerId) : undefined
  const ownerRace = characterRace(timeline.lore, owner)
  const ownerStrength = appliedAbilityEffects(timeline.lore, owner?.abilityNames, owner?.abilities, ownerRace).scores.strength
  const matches = entries.filter(matchesStatus).filter(entry => (kind === 'items' ? `${entry.title} ${entry.type ?? ''} ${entry.rarity ?? ''}` : entry.title).toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')))
  if (kind === 'items') matches.sort((left, right) => (nameDescending ? -1 : 1) * left.title.localeCompare(right.title, 'ru', { sensitivity: 'base' }))

  function cancelDraft() {
    setDraft(null)
    setError('')
    if (draft === 'new') onCancelCreate?.()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const read = (name: string) => String(fields.get(name) ?? '').trim()
    const title = read('title')
    if (!title) {
      setError(t('Введите название.'))
      return
    }

    try {
      if (product && entries.some(item => item.id !== original?.id &&
        item.title.toLocaleLowerCase('ru') === title.toLocaleLowerCase('ru'))) {
        throw new Error(t('Такое значение уже есть в справочнике.'))
      }
      const damageFormula = kind === 'items' && read('type') === 'Оружие' ? read('damageFormula') : ''
      if (damageFormula && !parseDamageFormula(damageFormula)) {
        throw new Error(t('Проверьте формулу урона. Пример: 1d8 + СИЛ + 5'))
      }
      const mapImage = location ? read('mapImage') : ''
      const planText = location ? read('mapPlan') : ''
      const mapPlan: unknown = planText ? JSON.parse(planText) : undefined
      if (mapPlan !== undefined && !validLocationMapPlan(mapPlan)) throw new Error(t('Не удалось сохранить запись.'))
      const entry = {
        ...readEntryMetadata(fields),
        id: original?.id ?? crypto.randomUUID(),
        title,
        summary: read('summary'),
        body: read('body'),
        ...(chronicle
          ? { chronicleIds: original?.chronicleIds, eventIds: fields.getAll('events').map(String), characterIds: fields.getAll('characters').map(String) }
          : product ? { type: read('type'), image: read('image') || undefined }
          : location ? { type: read('type'), image: read('image') || undefined, mapImage: mapImage || undefined,
            mapPlan: mapImage ? mapPlan : undefined, population: readPopulation(fields), trade: readTrade(fields) }
          : { type: read('type'), rarity: read('rarity'), ownerId: read('ownerId') || undefined, image: read('image') || undefined,
            material: itemMaterials.find((material) => material === read('material')),
            massKg: read('massKg') ? Number(read('massKg').replace(',', '.')) : undefined,
            requiredSkill: read('requiredSkill') || undefined, damageFormula: damageFormula || undefined }),
      }
      const choice = location && read('mapPlace')
      const pin = choice && mapLocations?.free.find(place => place.id === choice)
      if (choice && !pin) throw new Error(t('Связь с локацией изменилась. Обновите страницу.'))
      save(original ? entries.map((item) => item.id === original.id ? entry : item) : [...entries, entry],
        pin ? { mapId: pin.mapId, placeKey: pin.placeKey, entryId: entry.id } : undefined)
      setDraft(null)
      setError('')
      const hash = '#' + entryRoute + encodeURIComponent(entry.id)
      if (navigate) navigate(hash)
      else window.location.hash = hash
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Не удалось сохранить запись.'))
    }
  }

  return (
    <Wrapper className={[embedded ? '' : 'section-page', kind + '-page'].filter(Boolean).join(' ')}>
      {kind === 'items' ? <header className="items-page-header"><h1>{title}</h1><p>{t('Важные вещи мира: оружие, артефакты, реликвии и иные значимые предметы.')}</p></header> : embedded ? <h2>{title}</h2> : <h1>{title}</h1>}
      {entryId !== undefined && kind !== 'items' && <p><a href={'#' + route}>{!location && <span aria-hidden="true">← </span>}
        {product ? t('Все товары') : location ? t('Все локации') : chronicle ? t('Назад к летописям') : t('Назад к предметам')}
      </a></p>}
      {importing && <ObsidianImport onClose={() => setImporting(false)}
        onImport={(imported) => {
          save([...entries, ...imported])
          if (imported[0]) window.location.hash = 'chronicles?entry=' + encodeURIComponent(imported[0].id)
        }} />}
      {draft !== null && (
        <CreationDialog wide={location} onCancel={cancelDraft}>
          <form className={chronicle ? 'archive-form parchment' : 'archive-form'} onSubmit={submit} onInput={() => setError('')}>
            <h2 id="creation-dialog-title">{original ? t('Редактировать') : product ? t('Новый товар') : location ? t('Новая локация') : chronicle ? t('Новая летопись') : t('Новый предмет')}</h2>
            {location && mapLocations && !linkedMaps
              ? <LocationNameField initial={original?.title} suggestions={mapLocations.free} />
              : <label>{t("Название")}<input name="title" defaultValue={original?.title} required />
                {linkedMaps && <small>{t('Метка на карте')} · {linkedMaps.join(', ')}</small>}
              </label>}
            {location && <label>{t('Тип')}<select name="type" defaultValue={original?.type ?? ''} required
              onChange={e => setLocationType(e.target.value)}>
              <option value="" disabled>{t('Выберите тип локации')}</option>
              {locationTypes.map((type) => <option key={type} value={type}>{t(type)}</option>)}
              {original?.type && !locationTypes.some((type) => type === original.type) && <option value={original.type}>{original.type}</option>}
            </select></label>}
            {product && <label>{t('Тип товара')}<input name="type" defaultValue={original?.type} /></label>}
            {location && <LocationPopulation timeline={timeline} initial={original?.population} editing />}
            {location && (inhabited.includes(locationType) || original?.trade) &&
              <TradeFields initial={original?.trade} timeline={timeline} />}
            {!chronicle && (
              <>
                <ImageField name="image" label={product ? t('Изображение товара') : location ? t("Изображение локации") : t("Изображение предмета")} initial={original?.image} />
                {location && <ImageField name="mapImage" label={t("Карта локации")} initial={original?.mapImage} initialMapPlan={original?.mapPlan} mapLocations={entries.filter(({ id }) => id !== original?.id)} />}
                {kind === 'items' &&
                  <>
                    <label>{t('Тип')}<select name="type" value={itemType} onChange={(event) => setItemType(event.currentTarget.value)}>
                      {itemTypes.map((type) => <option key={type} value={type}>{t(type)}</option>)}
                      {original?.type && !itemTypes.some((type) => type === original.type) && <option value={original.type}>{original.type}</option>}
                    </select></label>
                    <label>{t('Материал')}<select name="material" defaultValue={original?.material ?? ''}>
                      <option value="">{t('Не указан')}</option>
                      {itemMaterials.map((material) => <option key={material} value={material}>{t(material)}</option>)}
                    </select></label>
                    <label>{t('Масса (кг)')}<input name="massKg" type="number" min={0} step="any" required defaultValue={original?.massKg} /></label>
                    <label>{t('Требуемый навык')}<input name="requiredSkill" maxLength={120} placeholder={t('Не требуется')} defaultValue={original?.requiredSkill} /></label>
                    {itemType === 'Оружие' && <label>{t('Формула урона')} <span>(1d8 + СИЛ + 5)</span>
                      <input name="damageFormula" maxLength={120} required defaultValue={original?.damageFormula} />
                    </label>}
                  </>}
                {!location && <label>{t("Редкость")}<select name="rarity" defaultValue={original?.rarity ?? rarities[0]}>
                  {rarities.map((rarity) => <option key={rarity} value={rarity}>{t(rarity)}</option>)}
                </select></label>}
              </>
            )}
            <label>{chronicle ? t('Краткая справка') : t('Краткое описание')}<textarea name="summary" rows={3} defaultValue={original?.summary} /></label>
            {chronicle ? <ChronicleBodyEditor key={original?.id ?? 'new'} initial={original?.body ?? ''} /> : <label>{location ? t('История локации') : t('Свойства и история')}<textarea name="body" rows={8} defaultValue={original?.body} /></label>}
            {chronicle ? (
              <>
                <RelativePicker name="events" label={t('Связанные события')} optionsLabel="Выбрать события"
                  searchLabel="Поиск по названию или году" emptyLabel="В таймлайне пока нет событий."
                  candidates={(timeline.events ?? []).map(({ id, title, year }) => ({ id, name: year + ' · ' + title }))}
                  initialIds={original?.eventIds ?? []} />
                <RelativePicker name="characters" label={t('Связанные персонажи')}
                  candidates={timeline.characters ?? []} initialIds={original?.characterIds ?? []} />
              </>
            ) : kind === 'items' && (
              <label>{t("Владелец")}<select name="ownerId" defaultValue={original?.ownerId ?? ''}>
                <option value="">{t("Не указан")}</option>
                {(timeline.characters ?? []).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select></label>
            )}
            <EntryFields entry={original} />
            {error && <p role="alert">{error}</p>}
            <div><button type="submit">{t("Сохранить")}</button>{' '}
              <button type="button" onClick={cancelDraft}>{t("Отмена")}</button></div>
          </form>
        </CreationDialog>
      )}
      <div className="directory-layout archive-directory">
        <section aria-label={t("Карточка записи")}>
          {selected && (kind === 'items' ? <ItemReferenceCard item={selected} owner={owner} ownerStrength={ownerStrength} accent={itemAccent(selected)}
            edit={() => { setItemType(selected.type || 'Прочее'); setDraft(selected) }} remove={() => { setError(''); setDeleting(selected) }} /> : (
            <article className={chronicle ? 'archive-card parchment' : 'archive-card item-card item-tooltip'} style={chronicle ? undefined : itemAccent(selected)}>
              {!chronicle && <ItemImage entry={selected} />}
              <h2>{selected.title}</h2>
              {(location || product) && <p className="item-rarity">{[selected.type && t(selected.type), selected.rarity && t(selected.rarity)].filter(Boolean).join(' · ')}</p>}
              {location && <LocationPopulation timeline={timeline} initial={selected.population} navigate={navigate} />}
              {location && <TradeSummary trade={selected.trade} timeline={timeline} />}
              {selected.summary && <p className="archive-copy"><WikiText text={selected.summary} /></p>}
              {location && <LoreLinks timeline={timeline} kind="locations" id={selected.id} />}
              {location && selected.mapImage && <section>
                <h3>{t('Карта локации')}</h3>
                <img className="location-map-image" src={selected.mapImage} alt={t('Карта локации') + ' · ' + selected.title} />
                <LocationMapZoom image={selected.mapImage} name={selected.title} markers={selected.mapPlan?.markers} />
              </section>}
              <EntryStatusLabel entry={selected} />
              <EntryGallery key={selected.id} entry={selected} />
              {!!selected.chronicleIds?.length && (
                <section>
                  <h3>{t("Связанные летописи")}</h3>
                  <ul>{entries.filter(({ id }) => selected.chronicleIds?.includes(id)).map(({ id, title }) => (
                    <li key={id}><a href={'#chronicles?entry=' + encodeURIComponent(id)}>{title}</a></li>
                  ))}</ul>
                </section>
              )}
              {selected.body && (
                <section className="archive-body">
                  <h3>{location ? t('История локации') : chronicle ? t('Хроника') : t('Свойства и история')}</h3>
                  {chronicle ? <ChronicleArticle text={selected.body} /> : <p className="archive-copy"><WikiText text={selected.body} /></p>}
                </section>
              )}
              {selected.eventIds?.length ? (
                <section>
                  <h3>{t("Связанные события")}</h3>
                  <ul>{timeline.events?.filter(({ id }) => selected.eventIds?.includes(id)).map(({ id, title, year }) => (
                    <li key={id}><a href={'#events?event=' + encodeURIComponent(id)}>{year} · {title}</a></li>
                  ))}</ul>
                </section>
              ) : null}
              {selected.characterIds?.length || selected.ownerId ? (
                <section>
                  <h3>{chronicle ? t('Связанные персонажи') : t('Владелец')}</h3>
                  <ul>{timeline.characters?.filter(({ id }) => chronicle
                    ? selected.characterIds?.includes(id) : selected.ownerId === id).map(({ id, name }) => (
                    <li key={id}><a href={'#characters?character=' + encodeURIComponent(id)}>{name}</a></li>
                  ))}</ul>
                </section>
              ) : null}
              <button type="button" onClick={() => { setItemType(selected.type || 'Прочее'); setLocationType(selected.type ?? ''); setDraft(selected) }} aria-label={t("Редактировать")} title={t("Редактировать")}><EditIcon /></button>{' '}
              <button type="button" aria-label={t("Удалить запись")} title={t("Удалить запись")}
                onClick={() => { setError(''); setDeleting(selected) }}><TrashIcon /></button>
            </article>
          ))}
          {entryId !== undefined && !selected && <p>{t("Запись не найдена в выбранном таймлайне.")}</p>}
          {entries.length === 0 && <p>{product ? t('Здесь пока нет товаров.') : location ? t('Здесь пока нет локаций.') : chronicle ? t('Здесь пока нет летописей.') : t('Здесь пока нет предметов.')}</p>}
        </section>
        <section className={`directory-table${kind === 'items' ? ' items-directory-panel' : ''}`} aria-label={title}>
          <div className={kind === 'items' ? 'items-list-heading' : 'directory-actions'}>
            {kind === 'items' && <h2>{t('Список предметов')}</h2>}
            <button type="button" onClick={() => { setItemType('Прочее'); setLocationType(''); setDraft('new') }}>{product ? t('Добавить товар') : location ? t('Добавить локацию') : chronicle ? t('Создать летопись') : t('Добавить предмет')}</button>
            {chronicle && <button type="button" onClick={() => setImporting(true)}>{t("Импорт из Obsidian")}</button>}
          </div>
          {kind === 'items' ? <label className="items-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6" /></svg><input type="search" aria-label={t('Поиск предмета')} placeholder={t('Найти предмет…')} value={query} onChange={event => setQuery(event.currentTarget.value)} /></label> : entries.length > 0 && <label>{t("Поиск ")}<input type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} /></label>}
          {matches.length ? (
            <div className="directory-table-scroll">
              <table>
                <thead>
                  <tr>
                    {kind === 'items' && <th className="directory-image-cell" scope="col">{t('Изображение')}</th>}
                    <th scope="col" aria-sort={kind === 'items' ? nameDescending ? 'descending' : 'ascending' : undefined}>{kind === 'items' ? <button type="button" onClick={() => setNameDescending(!nameDescending)}>{t('Название')} <span aria-hidden="true">{nameDescending ? '▼' : '▲'}</span></button> : t('Название')}</th>
                    {!chronicle && <th scope="col">{t("Тип")}</th>}
                    {kind === 'items' && <th scope="col">{t("Редкость")}</th>}
                    {kind !== 'items' && <th scope="col">{t("Краткое описание")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {matches.map((entry) => (
                    <tr key={entry.id} data-selected={entry.id === selected?.id}>
                      {kind === 'items' && <DirectoryImage src={entry.image} />}
                      <td><a href={'#' + entryRoute + encodeURIComponent(entry.id)}
                        title={kind === 'items' ? shortWikiDescription(entry.summary || entry.body) : undefined}
                        aria-current={entry.id === selected?.id ? 'true' : undefined}
                        onClick={() => { setDeleting(null); setError('') }}>{entry.title}</a></td>
                      {!chronicle && <td>{entry.type ? t(entry.type) : '—'}</td>}
                      {kind === 'items' && <td className="item-list-rarity" style={itemAccent(entry)}>{entry.rarity ? t(entry.rarity) : '—'}</td>}
                      {kind !== 'items' && <td><WikiText text={entry.summary || '—'} /></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className={kind === 'items' ? 'items-list-empty' : undefined}>{entries.length > 0 ? t('По этому запросу ничего не найдено.') : kind === 'items' ? t('Добавьте первый предмет — он появится в этом списке.') : ''}</p>}
        </section>
      </div>
      {deleting && (
        <dialog open className="card-delete-dialog" aria-labelledby="card-delete-title">
          <h2 id="card-delete-title">{t("Удалить запись «")}{deleting.title}»?</h2>
          <p>{t("Запись будет удалена из текущего таймлайна.")}</p>
          {error && <p role="alert">{error}</p>}
          <button type="button" autoFocus onClick={() => { setDeleting(null); setError('') }}>{t("Отмена")}</button>{' '}
          <button type="button" onClick={() => {
            try {
              save(entries.filter(({ id }) => id !== deleting.id))
              setDeleting(null)
              if (!navigate) window.location.hash = kind
            } catch (error) {
              setError(error instanceof Error ? error.message : t('Не удалось удалить запись.'))
            }
          }}>{t("Удалить")}</button>
        </dialog>
      )}
    </Wrapper>
  )
}

function ItemImage({ entry }: { entry: ArchiveEntry }) {
  return (
    <div className="item-image-frame" style={itemAccent(entry)}>
      {entry.image && <img className="atlas-entry-image" src={entry.image} alt={entry.title} />}
    </div>
  )
}

function ChronicleBodyEditor({ initial }: { initial: string }) {
  const [body, setBody] = useState(initial)
  return <div className="chronicle-editor-grid">
    <label>{t('Текст летописи')}<textarea name="body" rows={14} value={body} onChange={event => setBody(event.currentTarget.value)} /></label>
    <section className="chronicle-editor-preview" aria-label={t('Предпросмотр летописи')}>
      <h3>{t('Предпросмотр')}</h3>
      {body.trim() ? <ChronicleArticle text={body} /> : <p>{t('Здесь появится текст вашей летописи.')}</p>}
    </section>
  </div>
}

function itemAccent(entry: ArchiveEntry): CSSProperties {
  const colors = ['#acb8bc', '#68bd76', '#68b7ef', '#ba83ef', '#edbb59']
  const color = colors[rarities.indexOf(entry.rarity ?? '')] ?? colors[0]
  return { '--item-accent': color } as CSSProperties
}
