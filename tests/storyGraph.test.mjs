import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSkillTrees } from '../src/data/skillTrees.ts'
import { changeWire, fitStory, graphPoint, nodeWidth, outputY, placeScene, positionScenes, sceneForSave, storyLayout, storySaveError, wirePath, zoomAt } from '../src/domain/storyGraph.ts'

function scene(id, links = [], type = 'scene') {
  return { id, name: id, description: '', links, scene: type, parentId: '', level: 1, cost: 0 }
}
function restore(nodes) {
  return parseSkillTrees(JSON.stringify([{ id: 'test', name: 'Развилка', kind: 'story', nodes }]))[0].nodes
}

test('При сохранении сцены ввод участника и метки учитывается даже без нажатия галочек', () => {
  const start = scene('start')
  const original = { ...scene('bridge', ['start']), participants: ['Страж'], tags: ['Мост'] }
  const draft = { ...original, name: ' У моста ', description: ' На рассвете ', lines: [' Стой! ', '', ' Кто идёт?'] }
  const editor = { draft, participant: ' Ингвар ', tag: ' Туман ' }
  const layout = storyLayout([start, original])
  const saved = sceneForSave(editor, layout)
  const [, loaded] = restore([start, saved])
  assert.deepEqual(loaded, {
    ...original, name: 'У моста', description: 'На рассвете', lines: ['Стой!', 'Кто идёт?'],
    participants: ['Страж', 'Ингвар'], tags: ['Мост', 'Туман'], position: layout.get('bridge').position,
  })
  assert.deepEqual(draft.tags, ['Мост'])
  assert.deepEqual(draft.participants, ['Страж'])
  assert.deepEqual(sceneForSave({ draft: saved, participant: ' Ингвар ', tag: '  ' }, layout), saved)
})

test('Новая сцена с одной меткой и участником сохраняется без предварительного списка', () => {
  const saved = sceneForSave({ draft: scene('a'), tag: 'Река', participant: 'Элира' }, storyLayout([]))
  const [loaded] = restore([saved])
  assert.deepEqual(loaded.tags, ['Река'])
  assert.deepEqual(loaded.participants, ['Элира'])
  assert.ok(loaded.position)
})

test('Подсказка о сбое объясняет причину и сохраняет сообщения проверки связей', () => {
  assert.match(storySaveError(new DOMException('Storage full', 'QuotaExceededError')), /не хватает места/)
  assert.match(storySaveError(new DOMException('Access denied', 'SecurityError')), /Разрешите сайту/)
  assert.match(storySaveError(new SyntaxError('invalid JSON')), /резервной копии/)
  assert.equal(storySaveError(new Error('Эта связь создаёт цикл.')), 'Эта связь создаёт цикл.')
  assert.match(storySaveError(undefined), /повторите попытку/)
})

test('Старая схема открывается без координат, у развилки есть отдельные выходы', () => {
  const nodes = restore([scene('a', [], 'choice'), scene('b', ['a']), scene('c', ['a'])])
  const layout = storyLayout(nodes)
  const root = layout.get('a')
  assert.equal(root.children.length, 2)
  assert.ok(root.position.x + nodeWidth < layout.get('b').position.x)
  assert.ok(outputY(root.node, 0) < outputY(root.node, 1))
  assert.ok(outputY(root.node, 2) < root.height)
  assert.ok(placeScene(layout, ['a'], { x: 0, y: 0 }).y > layout.get('c').position.y)
  assert.equal(nodes[0].position, undefined)
})

test('Перемещение сохраняется после загрузки, автокомпоновка сбрасывает координаты', () => {
  const layout = storyLayout([scene('a'), scene('b', ['a'])])
  const moved = positionScenes(layout)
  moved[0].position = { x: -245, y: 821 }
  const saved = restore(moved)
  assert.deepEqual(storyLayout(saved).get('a').position, moved[0].position)
  assert.deepEqual(storyLayout(saved, true).get('a').position, layout.get('a').position)
  assert.throws(() => restore([{ ...moved[0], position: { x: NaN, y: 1 } }]))
})

test('Связи объединяют ветки, исключают циклы, допускают разрыв без удаления сцены', () => {
  const nodes = [scene('a'), scene('b', ['a']), scene('c', ['a'])]
  const edge = { from: 'b', to: 'c' }
  const linked = changeWire(nodes, edge)
  assert.deepEqual(restore(linked)[2].links, ['a', 'b'])
  assert.equal(changeWire(linked, edge), linked)
  assert.throws(() => changeWire(linked, { from: 'c', to: 'a' }), /цикл/)
  assert.throws(() => changeWire(linked, { from: 'a', to: 'a' }), /цикл/)
  assert.throws(() => changeWire(linked, { from: 'a', to: 'd' }))
  assert.deepEqual(changeWire(linked, edge, true), nodes)
})

test('Масштабирование оставляет точку под курсором на месте', () => {
  const view = fitStory(storyLayout([scene('a'), scene('b', ['a'])]), { x: 940, y: 430 })
  const mouse = { x: 370, y: 186 }
  assert.deepEqual(graphPoint(mouse, view), graphPoint(mouse, zoomAt(view, mouse, 2)))
})

test('Прямой переход через развилку огибает её карточку', () => {
  const a = { x: 240, y: 0 }, b = { x: 704, y: 0 }
  const choice = { position: { x: 352, y: -88 }, height: 176 }
  const path = wirePath(a, b, [choice])
  assert.match(path, / -112 H /)
  assert.doesNotMatch(wirePath(a, b, []), / H /)
})
