import { graphDepths, type SkillNode } from '../data/skillTrees.ts'

export type Point = { x: number; y: number }
export type Camera = Point & { zoom: number }
export type Port = { id: string; side: 'in' | 'out' }
export type Wire = { from: string; to: string }
export const sceneTypes = { scene: 'Сцена', choice: 'Выбор', outcome: 'Последствие' } as const
export const nodeWidth = 300
export const nodeHeight = 254
export const portY = nodeHeight / 2
export const rowHeight = 46
export const choiceHeader = 88
const columnStep = nodeWidth + 78
const rowGap = 36

export function sceneWidth(node: SkillNode) {
  return node.scene === 'choice' ? 240 : nodeWidth
}

export function sceneHeight(node: SkillNode, outputs: number) {
  return node.scene === 'choice' ? choiceHeader + (outputs + 1) * rowHeight : nodeHeight
}

export function inputY(node: SkillNode) {
  return node.scene === 'choice' ? choiceHeader + rowHeight / 2 : portY
}

export function outputY(node: SkillNode, index: number) {
  return node.scene === 'choice' ? choiceHeader + rowHeight * (index + .5) : portY
}

// Center each column on the same horizontal axis, including the extra rows on choices.
// Use this layout for older records and for the explicit auto-layout action.
export function storyLayout(nodes: SkillNode[], arrange = false) {
  const depths = graphDepths(nodes)
  const outputs = new Map(nodes.map(node => [node.id, [] as SkillNode[]]))
  for (const node of nodes) for (const id of node.links ?? []) outputs.get(id)!.push(node)
  const heights = new Map<number, number>()
  for (const node of nodes) {
    const level = depths.get(node.id)!
    const height = sceneHeight(node, outputs.get(node.id)!.length)
    heights.set(level, (heights.get(level) ?? -rowGap) + height + rowGap)
  }
  const offsets = new Map<number, number>()
  return new Map(nodes.map(node => {
    const level = depths.get(node.id)!
    const children = outputs.get(node.id)!
    const y = offsets.get(level) ?? -heights.get(level)! / 2
    const height = sceneHeight(node, children.length)
    offsets.set(level, y + height + rowGap)
    const position = (!arrange && node.position) || { x: level * columnStep, y }
    return [node.id, { node, children, height, position }]
  }))
}

export type StoryLayout = ReturnType<typeof storyLayout>

export type SceneDraft = { draft: SkillNode; participant?: string; tag?: string }

export function appendEntry(items: string[] | undefined, input?: string) {
  const value = input?.trim()
  return value && !items?.includes(value) ? [...(items ?? []), value] : items
}

export function sceneForSave({ draft, participant, tag }: SceneDraft, layout: StoryLayout): SkillNode {
  const position = layout.get(draft.id)?.position ?? draft.position ?? placeScene(layout, draft.links ?? [], { x: nodeWidth / 2, y: 0 })
  return {
    ...draft, position, name: draft.name.trim(), description: draft.description.trim(),
    lines: draft.lines?.map(line => line.trim()).filter(Boolean),
    participants: appendEntry(draft.participants, participant),
    tags: appendEntry(draft.tags, tag),
  }
}

export function storySaveError(issue: unknown) {
  if (issue instanceof Error) {
    if (issue.name === 'QuotaExceededError' || issue.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      return 'В браузере не хватает места. Выберите встроенную иллюстрацию или освободите место и повторите сохранение.'
    }
    if (issue.name === 'SecurityError') return 'Браузер запретил сохранение. Разрешите сайту хранить данные.'
    if (issue instanceof SyntaxError) return 'Не удалось прочитать сохранённые схемы. Скопируйте правки перед восстановлением из резервной копии.'
    if (issue.message) return issue.message
  }
  return 'Не удалось сохранить схему. Скопируйте правки и повторите попытку.'
}

export function positionScenes(layout: StoryLayout): SkillNode[] {
  return Array.from(layout.values(), ({ node, position }) => node.position === position ? node : { ...node, position })
}

export function placeScene(layout: StoryLayout, links: string[], center: Point) {
  const parents = links.flatMap(id => layout.get(id) ?? [])
  const x = parents.length ? Math.max(...parents.map(item => item.position.x)) + columnStep : center.x - nodeWidth / 2
  let y = parents.length ? parents[0].position.y : center.y - nodeHeight / 2
  const column = [...layout.values()].filter(item => Math.abs(x - item.position.x) < nodeWidth + 24)
  for (const item of column.sort((a, b) => a.position.y - b.position.y)) {
    if (y + nodeHeight + rowGap > item.position.y && y < item.position.y + item.height + rowGap) {
      y = item.position.y + item.height + rowGap
    }
  }
  return { x: Math.round(x), y: Math.round(y) }
}

export function changeWire(nodes: SkillNode[], { from, to }: Wire, remove = false) {
  const target = nodes.find(node => node.id === to)
  if (!target || !nodes.some(node => node.id === from)) throw new Error('Связь указывает на отсутствующий узел.')
  const links = target.links ?? []
  if (links.includes(from) !== remove) return nodes
  const next = nodes.map(node => {
    if (node === target) return { ...node, links: remove ? links.filter(id => id !== from) : [...links, from] }
    if (remove && node.id === from && node.choices) {
      return { ...node, choices: node.choices.filter(choice => choice.target !== to) }
    }
    return node
  })
  if (!remove) graphDepths(next)
  return next
}

export function fitStory(layout: StoryLayout, size: Point): Camera {
  if (!layout.size) return { x: size.x / 2, y: size.y / 2, zoom: 1 }
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const { position: { x, y }, height, node } of layout.values()) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x + sceneWidth(node))
    bottom = Math.max(bottom, y + height)
  }
  // Keep space under the last row for the floating tool and zoom controls.
  const available = size.y - 48
  const zoom = Math.max(.1, Math.min(1, (size.x - 56) / (right - left), (available - 40) / (bottom - top)))
  return { zoom, x: (size.x - (left + right) * zoom) / 2, y: (available - (top + bottom) * zoom) / 2 }
}

export function graphPoint(point: Point, view: Camera): Point {
  return { x: (point.x - view.x) / view.zoom, y: (point.y - view.y) / view.zoom }
}

export function zoomAt(view: Camera, point: Point, scale: number): Camera {
  const focus = graphPoint(point, view)
  const zoom = Math.max(.1, Math.min(2.5, scale))
  return { x: point.x - focus.x * zoom, y: point.y - focus.y * zoom, zoom }
}

type NodeBox = { position: Point; height: number }

// A shortcut across multiple columns should stay visible and selectable between the nodes.
function clearLane(a: Point, b: Point, boxes: NodeBox[]) {
  const middle = (a.y + b.y) / 2
  const rows = boxes.filter(({ position }) => position.x > a.x && position.x + nodeWidth < b.x)
    .map(({ position, height }) => [position.y - 24, position.y + height + 24])
    .sort(([a], [b]) => a - b)
  if (!rows.some(([top, bottom]) => top < Math.max(a.y, b.y) && bottom > Math.min(a.y, b.y))) return
  let above = middle, below = middle
  for (const [top, bottom] of rows) if (below > top && below < bottom) below = bottom
  for (const [top, bottom] of rows.reverse()) if (above > top && above < bottom) above = top
  return middle - above <= below - middle ? above : below
}

export function wirePath(a: Point, b: Point, boxes: NodeBox[] = []) {
  const bend = Math.max(44, (b.x - a.x) * .48)
  const start = 'M ' + a.x + ' ' + a.y
  if (b.x - a.x > nodeWidth) {
    const y = clearLane(a, b, boxes)
    if (y !== undefined) {
      return start + ' C ' + [a.x + 60, a.y, a.x + 40, y, a.x + 90, y].join(' ')
        + ' H ' + (b.x - 90) + ' C ' + [b.x - 40, y, b.x - 60, b.y, b.x, b.y].join(' ')
    }
  }
  if (a.x > b.x) {
    const y = Math.abs(a.y - b.y) < 130 ? Math.max(a.y, b.y) + 100 : (a.y + b.y) / 2
    return start + ' C ' + [a.x + 72, a.y, a.x + 72, y, a.x, y].join(' ')
      + ' H ' + b.x + ' C ' + [b.x - 72, y, b.x - 72, b.y, b.x, b.y].join(' ')
  }
  return start + ' C ' + [a.x + bend, a.y, b.x - bend, b.y, b.x, b.y].join(' ')
}

export function bridgeScenes(): SkillNode[] {
  const [bridge, decision, gate, toll] = Array.from({ length: 4 }, () => crypto.randomUUID())
  const common = { parentId: '', level: 1, cost: 0 }
  return [
    { ...common, id: bridge, scene: 'scene', name: 'У моста', links: [], art: 0,
      description: 'Отряд Ингвара достигает моста к Вельгарду. Стража требует пропуск или пошлину.',
      participants: ['Ингвар Фильдир', 'Капитан стражи', 'Стражники Вельгарда'],
      tags: ['Вельгард', 'Стража', 'Переход'],
      lines: ['Капитан: Стойте! Кто идёт?', 'Ингвар: Мы везём письмо королю.', 'Капитан: Покажите печать или платите пошлину.', 'Ингвар: Одну минуту.'] },
    { ...common, id: decision, scene: 'choice', name: 'Решение', links: [bridge],
      description: 'Как пройти в город?', choices: [{ target: gate, label: 'Печать' }, { target: toll, label: 'Монета' }] },
    { ...common, id: gate, scene: 'outcome', name: 'Ворота открыты', links: [decision], art: 1,
      description: 'Стража признаёт королевскую печать и пропускает отряд в Вельгард.',
      participants: ['Ингвар Фильдир', 'Капитан стражи'], tags: ['Вельгард'],
      lines: ['Ингвар: Вот знак короля.', 'Капитан: Пропустите гонцов!', 'Ингвар: Благодарю.'] },
    { ...common, id: toll, scene: 'outcome', name: 'Пошлина', links: [decision], art: 2,
      description: 'Стража взимает пошлину. Отряд теряет часть серебра, но проходит в город.',
      participants: ['Ингвар Фильдир', 'Капитан стражи'], tags: ['Пошлина'],
      lines: ['Ингвар: Возьмите серебро.', 'Капитан: Проезжайте.'] },
  ]
}
