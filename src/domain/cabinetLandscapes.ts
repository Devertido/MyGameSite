export const cabinetLandscapeStorageKey = 'arena-atlas:cabinet-landscape:v1'
export const cabinetLandscapeEvent = 'atlas-landscape'

export const cabinetLandscapes = [
  { id: 'world-portal', title: 'Долина замков', image: 'backgrounds/world-portal.png', thumbnail: 'backgrounds/world-portal.png' },
  { id: 'constellation', title: 'Небесный мир', image: 'backgrounds/constellation.png', thumbnail: 'backgrounds/constellation.png' },
  { id: 'elven-forest', title: 'Эльфийский лес', image: 'backgrounds/window-scenes/elven-forest.jpg', thumbnail: 'backgrounds/window-scenes/elven-forest-thumb.jpg' },
  { id: 'floating-islands', title: 'Парящие острова', image: 'backgrounds/window-scenes/floating-islands.jpg', thumbnail: 'backgrounds/window-scenes/floating-islands-thumb.jpg' },
  { id: 'northern-castle', title: 'Северная крепость', image: 'backgrounds/window-scenes/northern-castle.jpg', thumbnail: 'backgrounds/window-scenes/northern-castle-thumb.jpg' },
  { id: 'dragon-valley', title: 'Долина драконов', image: 'backgrounds/window-scenes/dragon-valley.jpg', thumbnail: 'backgrounds/window-scenes/dragon-valley-thumb.jpg' },
  { id: 'moonlit-harbor', title: 'Лунная гавань', image: 'backgrounds/window-scenes/moonlit-harbor.jpg', thumbnail: 'backgrounds/window-scenes/moonlit-harbor-thumb.jpg' },
  { id: 'enchanted-waterfalls', title: 'Зачарованные водопады', image: 'backgrounds/window-scenes/enchanted-waterfalls.jpg', thumbnail: 'backgrounds/window-scenes/enchanted-waterfalls-thumb.jpg' },
  { id: 'desert-palace', title: 'Дворец среди песков', image: 'backgrounds/window-scenes/desert-palace.jpg', thumbnail: 'backgrounds/window-scenes/desert-palace-thumb.jpg' },
  { id: 'crystal-mountains', title: 'Хрустальные горы', image: 'backgrounds/window-scenes/crystal-mountains.jpg', thumbnail: 'backgrounds/window-scenes/crystal-mountains-thumb.jpg' },
  { id: 'autumn-shire', title: 'Осенняя долина', image: 'backgrounds/window-scenes/autumn-shire.jpg', thumbnail: 'backgrounds/window-scenes/autumn-shire-thumb.jpg' },
  { id: 'astral-sanctuary', title: 'Астральное святилище', image: 'backgrounds/window-scenes/astral-sanctuary.jpg', thumbnail: 'backgrounds/window-scenes/astral-sanctuary-thumb.jpg' },
] as const

export type CabinetLandscape = typeof cabinetLandscapes[number]
export type CabinetLandscapeId = CabinetLandscape['id']

export function cabinetLandscape(id: unknown): CabinetLandscape {
  return cabinetLandscapes.find(scene => scene.id === id) ?? cabinetLandscapes[0]
}

export function nextCabinetLandscape(id: string): CabinetLandscape {
  const index = cabinetLandscapes.findIndex(scene => scene.id === id)
  return cabinetLandscapes[(index + 1) % cabinetLandscapes.length]!
}

export function readCabinetLandscape(storage?: Pick<Storage, 'getItem'>): CabinetLandscape {
  try { return cabinetLandscape((storage ?? localStorage).getItem(cabinetLandscapeStorageKey)) }
  catch { return cabinetLandscapes[0] }
}
