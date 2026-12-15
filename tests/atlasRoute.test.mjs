import assert from 'node:assert/strict'
import { test } from 'node:test'
import { atlasSections, isArchiveRoute, parseAtlasRoute, referenceHref, resolveRouteWorld } from '../src/domain/atlasRoute.ts'

test('Главный адрес открывает Стену, а кабинет и прежние пространства — архив', () => {
  for (const hash of ['', '#', '#wall', '#unknown', '#bookmarks', '#?section=items']) {
    assert.equal(isArchiveRoute(hash), false, hash)
  }
  for (const hash of ['#cabinet', '#archive', '#book', '#reader', '#desk', '#reference', '#lore']) {
    assert.equal(isArchiveRoute(hash), true, hash)
  }
})

test('Ссылки на записи во всех разделах продолжают открывать архив', () => {
  for (const section of atlasSections) {
    const href = referenceHref(section, { world: 'Арена', entry: 'Запись' })
    assert.equal(isArchiveRoute(href), true, href)
    assert.equal(isArchiveRoute(href.replace('#reference', '#lore')), true, section)
    assert.equal(isArchiveRoute('#' + section + '?entry=Запись'), true, section)
  }
})

test('Старые ссылки на события и организации сохраняют выбранную запись', () => {
  assert.deepEqual(parseAtlasRoute('#events?event=first%20battle&year=0'), {
    page: 'reference', section: 'events', eventId: 'first battle', eventYear: 0, familyOpen: false,
  })
  assert.deepEqual(parseAtlasRoute('#organizations?organization=old-kingdom'), {
    page: 'reference', section: 'organizations', organizationId: 'old-kingdom', familyOpen: false,
  })
  assert.equal(parseAtlasRoute('#events?year=-500').eventYear, -500)
  for (const year of ['1.5', 'Infinity', '9007199254740992', '2abc']) assert.equal(parseAtlasRoute(`#events?year=${year}`).eventYear, undefined)
})

test('Летописи, родословная и новые адреса распознаются одинаково', () => {
  assert.deepEqual(parseAtlasRoute('#chronicles?entry=letter'), parseAtlasRoute('#reference?section=chronicles&entry=letter'))
  assert.equal(parseAtlasRoute('#chronicles?entry=letter').page, 'reference')
  assert.equal(parseAtlasRoute('#chronicles?entry=letter').entryId, 'letter')
  assert.equal(parseAtlasRoute('#characters?character=hero&family=1').familyOpen, true)
  assert.equal(parseAtlasRoute('#reference?section=abilities').section, 'abilities')
  assert.equal(parseAtlasRoute('#timeline').section, 'timeline')
  assert.deepEqual(parseAtlasRoute('#items?entry=sword'), parseAtlasRoute('#lore?section=items&entry=sword'))
})

test('Неизвестные разделы не открывают произвольную страницу; навигация сохраняет мир', () => {
  assert.deepEqual(parseAtlasRoute('#bad?section=items'), { page: 'cabinet', section: '', familyOpen: false })
  assert.deepEqual(parseAtlasRoute('#reference?section=bad'), { page: 'reference', section: '', familyOpen: false })
  const href = referenceHref('organizations', { organization: 'Союз & дом', world: 'old-world' })
  const route = parseAtlasRoute(href)
  assert.equal(route.organizationId, 'Союз & дом')
  assert.equal(route.worldId, 'old-world')
  assert.equal(referenceHref(''), '#reference')
  for (const page of ['book', 'reader', 'desk']) assert.equal(parseAtlasRoute('#' + page).page, page)
})

test('Старые ссылки находят запись в единственном подходящем мире', () => {
  const worlds = [
    { id: 'reference', timeline: {} },
    { id: 'arena', timeline: { characters: [{ id: 'hero' }], events: [{ id: 'battle' }], organizations: [{ id: 'kingdom' }],
      chronicles: [{ id: 'letter' }], items: [{ id: 'sword' }], locations: [{ id: 'capital' }] } },
  ]
  for (const hash of ['#characters?character=hero', '#events?event=battle', '#organizations?organization=kingdom',
    '#chronicles?entry=letter', '#items?entry=sword', '#locations?entry=capital']) {
    assert.equal(resolveRouteWorld(parseAtlasRoute(hash), worlds, 'reference'), 'arena', hash)
  }
  assert.equal(resolveRouteWorld(parseAtlasRoute('#events'), worlds, 'reference'), 'reference')
  assert.equal(resolveRouteWorld(parseAtlasRoute('#events?event=missing'), worlds, 'reference'), 'reference')
})

test('Явный мир и неоднозначные записи не переключаются произвольно', () => {
  const worlds = [
    { id: 'reference', timeline: {} },
    { id: 'arena', timeline: { characters: [{ id: 'hero' }] } },
    { id: 'copy', timeline: { characters: [{ id: 'hero' }] } },
  ]
  const oldLink = parseAtlasRoute('#characters?character=hero')
  assert.equal(resolveRouteWorld(oldLink, worlds, 'arena'), 'arena')
  assert.equal(resolveRouteWorld(oldLink, worlds, 'reference'), 'reference')
  assert.equal(resolveRouteWorld(parseAtlasRoute('#characters?character=hero&world=copy'), worlds, 'reference'), 'copy')
  assert.equal(resolveRouteWorld(parseAtlasRoute('#characters?character=hero&world=reference'), worlds, 'arena'), 'reference')
  assert.equal(resolveRouteWorld(parseAtlasRoute('#characters?character=hero&world=missing'), worlds, 'arena'), 'arena')
})

test('Старые ссылки на все разделы lore находят мир и сохраняют защиту от неоднозначности', () => {
  const named = ['surnames', 'races', 'dynasties', 'classes', 'spells', 'abilities']
  const identified = ['cultures', 'faiths', 'bestiary', 'backgrounds']
  const lore = Object.fromEntries([
    ...named.map(section => [section, ['Запись & имя']]),
    ...identified.map(section => [section, [{ id: 'record-id', name: 'Запись' }]]),
  ])
  const worlds = [{ id: 'reference', timeline: {} }, { id: 'arena', timeline: { lore } }]
  for (const section of [...named, ...identified]) {
    const entry = named.includes(section) ? 'Запись & имя' : 'record-id'
    const oldLink = parseAtlasRoute(`#lore?section=${section}&entry=${encodeURIComponent(entry)}`)
    assert.equal(resolveRouteWorld(oldLink, worlds, 'reference'), 'arena', section)
    assert.equal(resolveRouteWorld(parseAtlasRoute(referenceHref(section, { entry })), worlds, 'reference'), 'arena', section)
    assert.equal(resolveRouteWorld(parseAtlasRoute(referenceHref(section)), worlds, 'reference'), 'reference', section)
    assert.equal(resolveRouteWorld(oldLink, [...worlds, { id: 'copy', timeline: { lore } }], 'reference'), 'reference', section)
    assert.equal(resolveRouteWorld(oldLink, [...worlds, { id: 'copy', timeline: { lore } }], 'arena'), 'arena', section)
    assert.equal(resolveRouteWorld(parseAtlasRoute(referenceHref(section, { entry, world: 'reference' })), worlds, 'arena'), 'reference', section)
  }
})
