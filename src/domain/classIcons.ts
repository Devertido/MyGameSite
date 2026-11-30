export const classIcons = [
  ['warrior','Воин','M5 20 19 6l-1-3-3 1L4 15m1-4 8 8M3 21l4-4'],
  ['barbarian','Варвар','M5 3 19 21M10 7c2-6 7-6 11-2l-6 6M7 10C1 9 1 4 4 2l6 5'],
  ['paladin','Паладин','M12 2 3 6v7c0 5 9 9 9 9s9-4 9-9V6ZM12 6v11M8 10h8'],
  ['knight','Рыцарь','M5 14V9a7 7 0 0 1 14 0v11H5ZM5 12h14M12 12v8M8 9h1m6 0h1'],
  ['ranger','Следопыт','M5 2c15 2 15 18 0 20L9 12ZM2 12h19m-4-4 4 4-4 4'],
  ['rogue','Плут','M4 20 17 7l1-5 4 4-5 1M8 12l4 4M3 21l4-2-2-2Z'],
  ['assassin','Убийца','M3 7c6-6 12-6 18 0l-2 11-7 4-7-4ZM6 10l4 2m8-2-4 2M9 17h6'],
  ['wizard','Волшебник','M4 22 17 6M14 4l3-3 2 3 4 1-3 3 1 4-4-2-3 2 1-5-3-2Z'],
  ['sorcerer','Чародей','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 6l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z'],
  ['warlock','Колдун','M3 12s3-7 9-7 9 7 9 7-3 7-9 7-9-7-9-7ZM12 8v8M9 12h6M4 3l3 3m13-3-3 3'],
  ['cleric','Жрец','M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z'],
  ['druid','Друид','M20 3C5 1 1 12 7 18s17-1 13-15ZM4 22 17 7M8 16l-1-6m5 2 6 1'],
  ['shaman','Шаман','M12 22V3M7 4h10M4 8l4-2 4 3 4-3 4 2M5 13l7 3 7-3M8 20l4-2 4 2'],
  ['monk','Монах','M6 13V7a2 2 0 0 1 4 0v4-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v7l-5 6H9l-6-7a2 2 0 0 1 3-2l3 2'],
  ['bard','Бард','M7 3v11a5 5 0 0 0 10 0V3M7 8h10M10 5v14m4-14v14M5 3h4m6 0h4'],
  ['artificer','Изобретатель','M4 3h12v5H4ZM9 8v13h3V8M17 12l4 3-4 3-3-3ZM3 17l2 2-2 2-2-2Z'],
  ['necromancer','Некромант','M5 11a7 7 0 1 1 14 0v4l-4 2v4H9v-4l-4-2ZM8 10h2v3H8Zm6 0h2v3h-2ZM11 16h2'],
  ['pyromancer','Пиромант','M12 2C9 9 4 9 4 15a8 8 0 0 0 16 0c0-4-3-6-4-8 0 6-3 6-4-5ZM12 14c-6 6 6 9 0 0Z'],
  ['cryomancer','Криомант','M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-1-1-4m12 12-1-4 4-1M3 13l4 1-1 4m12-12-1 4 4 1'],
  ['beastmaster','Повелитель зверей','M7 14c-5 7 1 9 5 6 4 3 10 1 5-6-3-5-7-5-10 0ZM4 7a2 3 0 1 0 1 0ZM9 3a2 3 0 1 0 1 0ZM15 3a2 3 0 1 0 1 0ZM20 7a2 3 0 1 0 1 0Z'],
] as const
// Imported icon filenames intentionally exclude ASCII controls as well as path separators.
// oxlint-disable-next-line no-control-regex
export function validClassIcon(id: unknown): id is string { return typeof id === 'string' && (classIcons.some(([key]) => key === id) || /^file:[^/\\\u0000-\u001f]+\.(png|webp|jpe?g|svg|avif|gif)$/i.test(id)) }
