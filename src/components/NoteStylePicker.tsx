import { noteStyles, type DeskCard } from '../domain/study'
import { t } from '../i18n'

export function NoteStylePicker({ initial }: { initial?: DeskCard['noteStyle'] }) {
  return <fieldset className="note-style-picker"><legend>{t('Оформление заметки')}</legend><div>{noteStyles.map((style, index) => <label key={style}><input type="radio" name="note-style" value={style} defaultChecked={style === (initial ?? 'note')} /><img src={`${import.meta.env.BASE_URL}desk-elements/${style}.png`} alt="" /><span>{t(['Пергамент', 'Рамка', 'Фотокарточка', 'Бирка'][index])}</span></label>)}</div></fieldset>
}
