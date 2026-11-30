export const cabinetLandscapeStorageKey = 'arena-atlas:cabinet-landscape:v1'
export const cabinetLandscapeEvent = 'atlas-landscape'

export const cabinetLandscapes = [
  { id: 'world-portal', title: 'Долина замков', image: 'backgrounds/world-portal.png', thumbnail: 'backgrounds/world-portal.png' },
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
  { id: 'winter-fjord', title: 'Снежный фьорд', image: 'backgrounds/window-scenes/winter-fjord.jpg', thumbnail: 'backgrounds/window-scenes/winter-fjord-thumb.jpg' },
  { id: 'winter-christmas-town', title: 'Рождественский город', image: 'backgrounds/window-scenes/winter-christmas-town.jpg', thumbnail: 'backgrounds/window-scenes/winter-christmas-town-thumb.jpg' },
  { id: 'winter-polar-ice', title: 'Полярные льды', image: 'backgrounds/window-scenes/winter-polar-ice.jpg', thumbnail: 'backgrounds/window-scenes/winter-polar-ice-thumb.jpg' },
  { id: 'winter-ice-wall', title: 'Великая ледяная стена', image: 'backgrounds/window-scenes/winter-ice-wall.jpg', thumbnail: 'backgrounds/window-scenes/winter-ice-wall-thumb.jpg' },
  { id: 'winter-aurora-village', title: 'Деревня под северным сиянием', image: 'backgrounds/window-scenes/winter-aurora-village.jpg', thumbnail: 'backgrounds/window-scenes/winter-aurora-village-thumb.jpg' },
  { id: 'winter-frozen-castle', title: 'Зимняя крепость', image: 'backgrounds/window-scenes/winter-frozen-castle.jpg', thumbnail: 'backgrounds/window-scenes/winter-frozen-castle-thumb.jpg' },
  { id: 'winter-snowy-forest', title: 'Заснеженный лес', image: 'backgrounds/window-scenes/winter-snowy-forest.jpg', thumbnail: 'backgrounds/window-scenes/winter-snowy-forest-thumb.jpg' },
  { id: 'winter-glacier-valley', title: 'Долина ледников', image: 'backgrounds/window-scenes/winter-glacier-valley.jpg', thumbnail: 'backgrounds/window-scenes/winter-glacier-valley-thumb.jpg' },
  { id: 'winter-dragon-peaks', title: 'Снежные вершины драконов', image: 'backgrounds/window-scenes/winter-dragon-peaks.jpg', thumbnail: 'backgrounds/window-scenes/winter-dragon-peaks-thumb.jpg' },
  { id: 'winter-ice-palace', title: 'Ледяной дворец', image: 'backgrounds/window-scenes/winter-ice-palace.jpg', thumbnail: 'backgrounds/window-scenes/winter-ice-palace-thumb.jpg' },
] as const

export type CabinetLandscape = typeof cabinetLandscapes[number]
export type CabinetLandscapeId = CabinetLandscape['id']

/** Old backups keep their original value; the removed pale scene resolves to its replacement. */
export function isStoredCabinetLandscapeId(id: unknown): boolean {
  return id === 'constellation' || cabinetLandscapes.some(scene => scene.id === id)
}

export function cabinetLandscape(id: unknown): CabinetLandscape {
  const currentId = id === 'constellation' ? 'winter-fjord' : id
  return cabinetLandscapes.find(scene => scene.id === currentId) ?? cabinetLandscapes[0]
}

export function nextCabinetLandscape(id: string): CabinetLandscape {
  const currentId = id === 'constellation' ? 'winter-fjord' : id
  const index = cabinetLandscapes.findIndex(scene => scene.id === currentId)
  return cabinetLandscapes[(index + 1) % cabinetLandscapes.length]!
}

export function readCabinetLandscape(storage?: Pick<Storage, 'getItem'>): CabinetLandscape {
  try { return cabinetLandscape((storage ?? localStorage).getItem(cabinetLandscapeStorageKey)) }
  catch { return cabinetLandscapes[0] }
}
