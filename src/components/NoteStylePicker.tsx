import { noteStyles, type DeskCard } from '../domain/study'

export function NoteStylePicker({ initial }: { initial?: DeskCard['noteStyle'] }) {
  return <fieldset className="note-style-picker"><legend>Оформление заметки</legend><div>{noteStyles.map((style, index) => <label key={style}><input type="radio" name="note-style" value={style} defaultChecked={style === (initial ?? 'note')} /><img src={`${import.meta.env.BASE_URL}desk-elements/${style}.png`} alt="" /><span>{['Пергамент', 'Рамка', 'Фотокарточка', 'Бирка'][index]}</span></label>)}</div></fieldset>
}
