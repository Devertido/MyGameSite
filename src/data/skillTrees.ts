export type SkillNode = {
  id: string
  name: string
  parentId: string
  description: string
  level: number
  cost: number
  links?: string[]
  scene?: 'scene' | 'choice' | 'outcome'
}

export type SkillTree = { id: string; name: string; nodes: SkillNode[]; kind?: 'story' }

export const skillTreesKey = 'arena-atlas:home:skill-trees:v1'

function predecessors(node: SkillNode) {
  return node.links ?? (node.parentId ? [node.parentId] : [])
}

function childrenById(nodes: SkillNode[]) {
  const children = new Map(nodes.map(node => [node.id, [] as string[]]))
  for (const node of nodes) {
    for (const id of predecessors(node)) {
      const branch = children.get(id)
      if (!branch) throw new Error('Связь указывает на отсутствующий узел.')
      branch.push(node.id)
    }
  }
  return children
}

export function prerequisiteOptions(nodes: SkillNode[], id: string) {
  const children = childrenById(nodes)
  const excluded = new Set([id])
  for (const current of excluded) {
    for (const child of children.get(current) ?? []) excluded.add(child)
  }
  return nodes.filter(node => !excluded.has(node.id))
}

// A node can be positioned once all its incoming branches have been visited.
export function graphDepths(nodes: SkillNode[]) {
  const children = childrenById(nodes)
  const remaining = new Map(nodes.map(node => [node.id, predecessors(node).length]))
  const depths = new Map(nodes.map(node => [node.id, 0]))
  const ready = nodes.filter(node => remaining.get(node.id) === 0).map(node => node.id)
  for (const id of ready) {
    for (const child of children.get(id)!) {
      depths.set(child, Math.max(depths.get(child)!, depths.get(id)! + 1))
      const count = remaining.get(child)! - 1
      remaining.set(child, count)
      if (!count) ready.push(child)
    }
  }
  if (ready.length !== nodes.length) throw new Error('Эта связь создаёт цикл.')
  return depths
}

export function readSkillTrees(): SkillTree[] {
  return parseSkillTrees(localStorage.getItem(skillTreesKey) ?? '[]')
}

function validNode(node: SkillNode, story: boolean) {
  if (!node || typeof node.id !== 'string' || !node.id || typeof node.name !== 'string'
    || typeof node.description !== 'string' || typeof node.parentId !== 'string'
    || !Number.isSafeInteger(node.level) || node.level < 1 || !Number.isSafeInteger(node.cost) || node.cost < 0) return false
  if (!story) return node.links === undefined && node.scene === undefined
  return !node.parentId && (node.scene === undefined || ['scene', 'choice', 'outcome'].includes(node.scene))
    && (node.links === undefined || Array.isArray(node.links) && node.links.every(id => typeof id === 'string')
      && new Set(node.links).size === node.links.length)
}

function validateTree(tree: SkillTree) {
  if (!tree || typeof tree.id !== 'string' || !tree.id || typeof tree.name !== 'string'
    || (tree.kind !== undefined && tree.kind !== 'story') || !Array.isArray(tree.nodes)
    || !tree.nodes.every(node => validNode(node, tree.kind === 'story'))
    || new Set(tree.nodes.map(node => node.id)).size !== tree.nodes.length) {
    throw new Error('Не удалось прочитать схему.')
  }
  graphDepths(tree.nodes)
}

export function parseSkillTrees(raw: string): SkillTree[] {
  const trees = JSON.parse(raw) as SkillTree[]
  if (!Array.isArray(trees)) throw new Error('Не удалось прочитать схемы.')
  trees.forEach(validateTree)
  if (new Set(trees.map(tree => tree.id)).size !== trees.length) throw new Error('Повторяются идентификаторы схем.')
  return trees
}

export function saveSkillTree(tree: SkillTree, original?: SkillTree) {
  const trees = readSkillTrees()
  const previous = trees.find(item => item.id === tree.id)
  if (JSON.stringify(previous) !== JSON.stringify(original)) throw new Error('Схема изменилась. Обновите страницу.')
  validateTree(tree)
  const next = previous ? trees.map(item => item.id === tree.id ? tree : item) : [...trees, tree]
  localStorage.setItem(skillTreesKey, JSON.stringify(next))
  return next
}
