export type TaskList = { id: string; name: string; tasks: { id: string; text: string; done: boolean }[] }
export const taskListsKey = 'arena-atlas:home:task-lists:v1'

export function taskProgress(list: TaskList) {
  const total = list.tasks.length
  const done = list.tasks.filter(task => task.done).length
  const percent = !total ? 0 : done === total ? 100 : Math.min(99, Math.round(done * 100 / total))
  return { done, total, percent }
}

export function readTaskLists(): TaskList[] {
  return parseTaskLists(localStorage.getItem(taskListsKey) ?? '[]')
}

export function parseTaskLists(raw: string): TaskList[] {
  const lists = JSON.parse(raw) as TaskList[]
  if (!Array.isArray(lists) || !lists.every(list => list && typeof list.id === 'string' && typeof list.name === 'string'
    && Array.isArray(list.tasks) && list.tasks.every(task => task && typeof task.id === 'string'
      && typeof task.text === 'string' && typeof task.done === 'boolean')
    && new Set(list.tasks.map(task => task.id)).size === list.tasks.length)
    || new Set(lists.map(list => list.id)).size !== lists.length) throw new Error('Не удалось прочитать списки задач.')
  return lists
}

export function saveTaskList(list: TaskList, original?: TaskList) {
  const lists = readTaskLists()
  const previous = lists.find(item => item.id === list.id)
  if (JSON.stringify(previous) !== JSON.stringify(original)) throw new Error('Список задач изменился. Обновите страницу.')
  const next = previous ? lists.map(item => item.id === list.id ? list : item) : [...lists, list]
  localStorage.setItem(taskListsKey, JSON.stringify(next))
  return next
}
