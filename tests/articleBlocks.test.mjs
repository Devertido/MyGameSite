import assert from 'node:assert/strict'
import { test } from 'node:test'
import { articleBlocks } from '../src/domain/articleBlocks.ts'

test('Летопись разделяет главы, списки и цитаты, сохраняя wiki-ссылки и переносы', () => {
  assert.deepEqual(articleBlocks('# Север\r\n\r\nНарод [[Северяне|долин]].\r\nВторая строка.\r\n\r\n- Первый\r\n- Второй\r\n\r\n> Слова\r\n> хрониста'), [
    { kind: 'heading', level: 2, text: 'Север' },
    { kind: 'paragraph', text: 'Народ [[Северяне|долин]].\nВторая строка.' },
    { kind: 'list', ordered: false, items: ['Первый', 'Второй'] },
    { kind: 'quote', text: 'Слова\nхрониста' },
  ])
})

test('Нумерованные и обычные списки не смешиваются; код и HTML остаются текстом', () => {
  assert.deepEqual(articleBlocks('1. Один\n2. Два\n- Три\n\n```html\n# Заголовок\n<script>text</script>\n```\n---'), [
    { kind: 'list', ordered: true, start: 1, items: ['Один', 'Два'] },
    { kind: 'list', ordered: false, items: ['Три'] },
    { kind: 'code', text: '# Заголовок\n<script>text</script>' },
    { kind: 'rule' },
  ])
  assert.deepEqual(articleBlocks('<b>Текст автора</b>'), [{ kind: 'paragraph', text: '<b>Текст автора</b>' }])
  assert.deepEqual(articleBlocks('12. Север\n13. Юг'), [{ kind: 'list', ordered: true, start: 12, items: ['Север', 'Юг'] }])
  assert.deepEqual(articleBlocks('9007199254740993. Авторский номер'), [{ kind: 'paragraph', text: '9007199254740993. Авторский номер' }])
})

test('Пустой текст, закрывающие заголовки и незакрытый блок кода отображаются без потери текста', () => {
  assert.deepEqual(articleBlocks(' \n\n'), [])
  assert.deepEqual(articleBlocks('### Глава ###\n~~~\n# всё ещё код'), [
    { kind: 'heading', level: 4, text: 'Глава' }, { kind: 'code', text: '# всё ещё код' },
  ])
})
