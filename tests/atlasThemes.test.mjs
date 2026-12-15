import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAppearance, themePresets } from '../src/domain/homeAppearance.ts'
import { parseSkillTrees, skillThemes } from '../src/data/skillTrees.ts'
import { rangerSkills, skillLayout } from '../src/domain/skillLayout.ts'
import { bridgeScenes, changeWire, storyLayout, outputY, sceneWidth, inputY, fitStory } from '../src/domain/storyGraph.ts'

test('Прежнее оформление, новые темы и выбор вида справочника сохраняются независимо', () => {
  assert.deepEqual(parseAppearance('{}'), { background: 'light', panels: 'glass', wallTheme: 'light' })
  for (const [background] of themePresets) for (const [panels] of themePresets) {
    const choice = { background, panels, wallTheme: 'dark', catalogView: 'list' }
    assert.deepEqual(parseAppearance(JSON.stringify(choice)), choice)
  }
  assert.throws(() => parseAppearance('{"catalogView":"other"}'))
})

function roundTrip(tree) {
  return parseSkillTrees(JSON.stringify([{ name: 'Пример', id: '1', ...tree }]))[0]
}

test('Для каждого фона дерева сохраняются значки и отношения навыков', () => {
  const nodes = rangerSkills()
  for (const theme of Object.keys(skillThemes)) {
    const saved = roundTrip({ nodes, theme })
    assert.equal(saved.theme, theme)
    assert.deepEqual(saved.nodes, nodes)
  }
  const { points, paths, width, height } = skillLayout([...nodes].reverse())
  assert.equal(points.length, nodes.length)
  assert.equal(paths.length, nodes.length - 1)
  const byId = new Map(points.map(point => [point.node.id, point]))
  for (const { node, x, y } of points) {
    assert.ok(x > 50 && y > 50 && x + 50 < width && y + 50 < height)
    if (node.parentId) assert.ok(byId.get(node.parentId).y < y)
  }
  assert.throws(() => roundTrip({ nodes, theme: 'unknown' }))
  assert.throws(() => roundTrip({ nodes: [{ ...nodes[0], icon: 16 }] }))
  assert.throws(() => roundTrip({ nodes: [{ ...nodes[0], image: 'external-url' }] }))
})

test('Иллюстрации, подписи вариантов, участники, метки и реплики выдерживают перезагрузку', () => {
  const nodes = bridgeScenes()
  const restored = roundTrip({ kind: 'story', nodes })
  assert.deepEqual(restored.nodes, nodes)
  const layout = storyLayout(restored.nodes)
  const choice = layout.get(nodes[1].id)
  assert.deepEqual(choice.children.map(node => node.id), choice.node.choices.map(item => item.target))
  assert.ok(inputY(choice.node) < choice.height)
  assert.ok(outputY(choice.node, choice.children.length) < choice.height)
  const size = { x: 720, y: 400 }
  const view = fitStory(layout, size)
  for (const { node, position, height } of layout.values()) {
    assert.ok(view.x + position.x * view.zoom >= 0 && view.y + position.y * view.zoom >= 0)
    assert.ok(view.x + (position.x + sceneWidth(node)) * view.zoom <= size.x)
    assert.ok(view.y + (position.y + height) * view.zoom <= size.y - 58)
  }
  const cut = changeWire(nodes, { from: choice.node.id, to: choice.children[0].id }, true)
  assert.deepEqual(cut[1].choices, [choice.node.choices[1]])
  assert.throws(() => roundTrip({ kind: 'story', nodes: [{ ...nodes[0], tags: [1] }] }))
  assert.throws(() => roundTrip({ kind: 'story', nodes: [{ ...nodes[0], art: -1 }] }))
})
