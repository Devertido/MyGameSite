import type { SpellComponent } from '../domain/lore'

export function SpellComponentIcon({ component }: { component: SpellComponent }) {
  const icon = component === 'Слово' ? 'word' : component === 'Реагент' ? 'reagent' : 'gesture'
  return <img className="spell-component-icon" src={`${import.meta.env.BASE_URL}icons/spell-components/${icon}.svg`} alt="" aria-hidden="true" />
}
