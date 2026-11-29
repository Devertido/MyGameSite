import assert from 'node:assert/strict'
import { test } from 'node:test'
import { referenceGroup, referenceGroups } from '../src/domain/referenceGroups.ts'
import { parseAtlasRoute, referenceHref } from '../src/domain/atlasRoute.ts'

test('Парные вкладки выделяют один пункт меню для каждого вида записи', () => {
  for (const group of referenceGroups) {
    assert.equal(group.sections.length, 2)
    for (const member of group.sections) assert.equal(referenceGroup(member.id), group)
  }
  assert.equal(referenceGroup('races').id, 'bestiary')
  assert.equal(referenceGroup('faiths').id, 'cultures')
  assert.equal(referenceGroup('abilities').id, 'spells')
  assert.equal(referenceGroup('characters'), undefined)
  assert.equal(referenceGroup(''), undefined)
})

test('Вкладки сохраняют отдельные адреса записей и старые ссылки', () => {
  for (const group of referenceGroups) {
    for (const member of group.sections) {
      const route = parseAtlasRoute(referenceHref(member.id, { entry: 'record', world: 'world' }))
      assert.equal(route.section, member.id)
      assert.equal(route.entryId, 'record')
      assert.equal(route.worldId, 'world')
      assert.equal(referenceGroup(parseAtlasRoute(`#lore?section=${member.id}&entry=record`).section).id, group.id)
    }
  }
})
