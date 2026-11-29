import { useRef, useState, type FormEvent } from 'react'
import { cleanBookHtml, plainBookHtml } from '../domain/bookRichText'
import { downloadBookDocument } from '../domain/bookDocument'
import type { StudyBook } from '../domain/study'
import { t } from '../i18n'

export function BookEditor({ book, save, cancel }: { book: StudyBook; save: (text: string, html: string) => void; cancel: () => void }) {
  const editor = useRef<HTMLDivElement>(null)
  const [initial] = useState(() => cleanBookHtml(book.bodyHtml ?? plainBookHtml(book.body)))
  function command(name: string, value?: string) { editor.current?.focus(); document.execCommand(name, false, value) }
  function submit(event: FormEvent) { event.preventDefault(); if (editor.current) save(editor.current.innerText, cleanBookHtml(editor.current.innerHTML)) }
  return <form className="study-book-edit" onSubmit={submit}>
    <div className="book-word-toolbar" role="toolbar" aria-label={t('Форматирование текста')}>
      {[['bold', 'B', 'Полужирный'], ['italic', 'I', 'Курсив'], ['underline', 'U', 'Подчёркнутый'], ['insertUnorderedList', '• ≡', 'Маркированный список'], ['insertOrderedList', '1. ≡', 'Нумерованный список'], ['justifyLeft', '≡←', 'По левому краю'], ['justifyCenter', '≡', 'По центру'], ['justifyRight', '→≡', 'По правому краю'], ['undo', '↶', 'Отменить действие'], ['redo', '↷', 'Повторить действие']].map(([name, label, title]) => <button key={name} type="button" data-command={name} title={t(title)} aria-label={t(title)} onMouseDown={e => e.preventDefault()} onClick={() => command(name)}>{label}</button>)}
      <select aria-label={t('Стиль абзаца')} defaultValue="p" onChange={e => command('formatBlock', e.target.value)}><option value="p">{t('Обычный текст')}</option><option value="h1">{t('Заголовок 1')}</option><option value="h2">{t('Заголовок 2')}</option><option value="h3">{t('Заголовок 3')}</option></select>
    </div>
    <div ref={editor} className="book-word-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label={t('Текст книги')} aria-multiline="true" dangerouslySetInnerHTML={{ __html: initial }} onPaste={event => { event.preventDefault(); document.execCommand('insertText', false, event.clipboardData.getData('text/plain')) }} />
    <div className="book-editor-actions"><button type="submit" className="study-primary-button">{t('Сохранить')}</button><button type="button" onClick={() => { if (editor.current) downloadBookDocument(book.title, editor.current.innerText, cleanBookHtml(editor.current.innerHTML)) }}>{t('Скачать Word (.docx)')}</button><button type="button" onClick={cancel}>{t('Отмена')}</button></div>
  </form>
}
