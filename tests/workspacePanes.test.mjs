import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeDocumentTabs, currentPaneItem, findPane, makePane, openPaneItem, parsePaneLayout,
  splitPaneLayout, changePane } from '../src/domain/workspacePanes.ts'

test('deleting a card closes all of its tabs without closing an unrelated tab or split pane', () => {
  const card = { kind: 'lore', id: 'record' }
  const wall = { kind: 'wall', id: 'record' }
  const main = openPaneItem(makePane('main', { id: 'keep', item: wall }), card, 'first', true)
  const split = splitPaneLayout(main, 'main', 'right', 'group', 'right')
  const layout = changePane(split, 'right', pane => openPaneItem(pane, card, 'second'))
  const result = closeDocumentTabs(layout, card)
  assert.deepEqual(currentPaneItem(findPane(result, 'main')), wall)
  assert.deepEqual(findPane(result, 'right'), makePane('right'))
  assert.deepEqual(parsePaneLayout(JSON.stringify(result)), result)
  assert.deepEqual(currentPaneItem(findPane(layout, 'right')), card)
})
