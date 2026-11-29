// Original filenames remain aliases so saved class selections survive renaming.
export const classIconFiles = [
  ['1wizard.png', 'fire-mage.png', 'Маг огня'],
  ['Изображение ChatGPT 29 нояб. 2026 г., 10_37_45-7.png', 'illusionist.png', 'Иллюзионист'],
  ['Alhimik1.png', 'alchemist.png', 'Алхимик'],
  ['Barbarion1.png', 'barbarian.png', 'Варвар'],
  ['bard1.png', 'bard.png', 'Бард'],
  ['Druid1.png', 'druid.png', 'Друид'],
  ['monk1.png', 'monk.png', 'Монах'],
  ['Necroman1.png', 'necromancer.png', 'Некромант'],
  ['Paladins1.png', 'paladin.png', 'Паладин'],
  ['Prist1.png', 'priest.png', 'Жрец'],
  ['Ranjer1.png', 'ranger.png', 'Следопыт'],
  ['Roug1.png', 'rogue.png', 'Плут'],
  ['Roug2.png', 'duelist.png', 'Дуэлянт'],
  ['Shaman1.png', 'shaman.png', 'Шаман'],
  ['Sorc1.png', 'sorcerer.png', 'Чародей'],
  ['Sorc2.png', 'diviner.png', 'Провидец'],
  ['Warior1.png', 'warrior.png', 'Воин'],
  ['Wizard2.png', 'arcane-mage.png', 'Маг арканы'],
] as const
export function classIconFilename(filename: string) { return classIconFiles.find(([old]) => old === filename)?.[1] ?? filename }
export function classIconTitle(filename: string) {
  return classIconFiles.find(([, current]) => current === classIconFilename(filename))?.[2] ?? filename.replace(/\.[^.]+$/, '')
}
