import type { SkillNode } from '../data/skillTrees.ts'

export function skillLayout(nodes: SkillNode[]) {
  const groups = new Map<string, SkillNode[]>()
  for (const node of nodes) {
    if (!groups.has(node.parentId)) groups.set(node.parentId, [])
    groups.get(node.parentId)!.push(node)
  }
  // Preserve sibling order, including when the parent was created after its child.
  const rows = [groups.get('') ?? []]
  for (const row of rows) {
    const children = row.flatMap(node => groups.get(node.id) ?? [])
    if (children.length) rows.push(children)
  }
  const width = Math.max(3, ...rows.map(row => row.length)) * 150 + 64
  const height = Math.max(3, rows.length) * 128 + 46
  const points = rows.flatMap((row, depth) => row.map((node, index) => ({
    node, x: width / 2 + (index - (row.length - 1) / 2) * (row.length === 2 ? 198 : 150),
    y: height / 2 + (depth - (rows.length - 1) / 2) * 128,
  })))
  const positions = new Map(points.map(point => [point.node.id, point]))
  const paths = points.flatMap(({ node, x, y }) => {
    const parent = positions.get(node.parentId)
    if (!parent) return []
    const mid = y - 64
    const d = 'M ' + parent.x + ' ' + (parent.y + 25) + ' C ' + parent.x + ' ' + (mid + 22) + ' ' +
      x + ' ' + (mid - 22) + ' ' + x + ' ' + (y - 47)
    return [{ id: node.id, d, mid, center: (x + parent.x) / 2 }]
  })
  return { width, height, points, paths }
}

export function rangerSkills(): SkillNode[] {
  const source = [
    ['Крылья сокола', -1, 1, 1, 'Сокол поднимается над лесом и разведывает дорогу.'],
    ['Тихий шаг', 0, 2, 1, 'Лесная подстилка приглушает ваши шаги.'],
    ['Соколиный глаз', 0, 5, 2, 'Обострённое зрение позволяет замечать детали на большом расстоянии, следить за целью и находить скрытое.'],
    ['Чувство направления', 0, 2, 1, 'Вы всегда знаете, где север.'],
    ['Знание трав', 1, 4, 2, 'Вы узнаёте редкие растения в дикой природе.'],
    ['Меткость', 2, 6, 2, 'Легче пройти испытание на точность.'],
    ['Маскировка', 3, 4, 2, 'Пока вы неподвижны, вас трудно обнаружить.'],
    ['Чтение следов', 4, 7, 3, 'Вы определяете, как давно зверь прошёл по тропе.'],
    ['Друг зверей', 6, 7, 3, 'Лесные звери не боятся вашего присутствия.'],
    ['Хозяин перевала', 7, 10, 4, 'Ваш отряд не теряет время в труднопроходимой местности.'],
  ] as const
  const ids = source.map(() => crypto.randomUUID())
  return source.map(([name, parent, level, cost, description], icon) =>
    ({ id: ids[icon], parentId: ids[parent] ?? '', name, description, level, cost, icon }))
}
