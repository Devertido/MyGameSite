const allowed = new Set(['P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE'])
export function cleanBookHtml(html: string): string {
  const input = new DOMParser().parseFromString(html, 'text/html')
  const output = document.createElement('div')
  function copy(node: Node, parent: HTMLElement) {
    if (node.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(node.textContent ?? '')); return }
    if (!(node instanceof Element) || ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'MATH'].includes(node.tagName)) return
    const next = allowed.has(node.tagName) ? document.createElement(node.tagName.toLowerCase()) : parent
    if (next !== parent) {
      const align = (node as HTMLElement).style?.textAlign
      if (['left', 'center', 'right', 'justify'].includes(align)) next.style.textAlign = align
      parent.append(next)
    }
    node.childNodes.forEach(child => copy(child, next))
  }
  input.body.childNodes.forEach(node => copy(node, output))
  return output.innerHTML
}
export function plainBookHtml(text: string) {
  return text.split(/\r?\n/).map(line => { const p = document.createElement('p'); p.textContent = line; return p.outerHTML }).join('')
}

export async function readBookDocument(file: File): Promise<{ html: string; text: string }> {
  if (!/\.docx$/i.test(file.name)) throw new Error('Сохраните старый файл .doc в Word как .docx и загрузите его здесь.')
  if (file.size > 25 * 1024 * 1024) throw new Error('Максимальный размер файла — 25 МБ.')
  const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer), view = new DataView(buffer)
  let end = bytes.length - 22
  for (; end >= Math.max(0, bytes.length - 65557); end--) if (view.getUint32(end, true) === 0x06054b50) break
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new Error('Не удалось прочитать документ Word.')
  const count = view.getUint16(end + 10, true)
  let position = view.getUint32(end + 16, true), documentXml = ''
  for (let index = 0; index < count; index++) {
    if (view.getUint32(position, true) !== 0x02014b50) throw new Error('Повреждённый документ Word.')
    const nameLength = view.getUint16(position + 28, true), extra = view.getUint16(position + 30, true), comment = view.getUint16(position + 32, true)
    const name = new TextDecoder().decode(bytes.subarray(position + 46, position + 46 + nameLength))
    if (name === 'word/document.xml') {
      const compressedSize = view.getUint32(position + 20, true), size = view.getUint32(position + 24, true)
      if (size > 8 * 1024 * 1024 || (view.getUint16(position + 8, true) & 1)) throw new Error('Документ слишком большой или защищён паролем.')
      const offset = view.getUint32(position + 42, true)
      if (view.getUint32(offset, true) !== 0x04034b50) throw new Error('Повреждённый документ Word.')
      const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true)
      const data = bytes.slice(start, start + compressedSize), method = view.getUint16(position + 10, true)
      if (method === 0) documentXml = new TextDecoder().decode(data)
      else if (method === 8) {
        const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
        const chunks: Uint8Array[] = []; let length = 0
        while (true) { const result = await reader.read(); if (result.done) break; length += result.value.length; if (length > 8 * 1024 * 1024) { await reader.cancel(); throw new Error('Слишком большой текст документа.') } chunks.push(result.value) }
        const unpacked = new Uint8Array(length); let target = 0
        for (const chunk of chunks) { unpacked.set(chunk, target); target += chunk.length }
        documentXml = new TextDecoder().decode(unpacked)
      } else throw new Error('Этот способ сжатия документа не поддерживается.')
      break
    }
    position += 46 + nameLength + extra + comment
  }
  if (!documentXml) throw new Error('В файле не найден текст документа Word.')
  const doc = new DOMParser().parseFromString(documentXml, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('Повреждённый текст документа Word.')
  const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
  const out = document.createElement('div'), lines: string[] = []
  for (const paragraph of Array.from(doc.getElementsByTagNameNS(ns, 'p'))) {
    const style = paragraph.getElementsByTagNameNS(ns, 'pStyle')[0]?.getAttributeNS(ns, 'val') ?? ''
    const p = document.createElement(/^Heading[123]$/i.test(style) ? `h${style.slice(-1)}` : 'p')
    const align = paragraph.getElementsByTagNameNS(ns, 'jc')[0]?.getAttributeNS(ns, 'val')
    if (align && ['left', 'center', 'right', 'both'].includes(align)) p.style.textAlign = align === 'both' ? 'justify' : align
    for (const run of Array.from(paragraph.getElementsByTagNameNS(ns, 'r'))) {
      let text = ''
      for (const node of Array.from(run.children)) { if (node.localName === 't') text += node.textContent; if (node.localName === 'tab') text += '\t'; if (node.localName === 'br') text += '\n' }
      let element: HTMLElement = document.createElement('span'); element.textContent = text
      for (const [property, tag] of [['b', 'strong'], ['i', 'em'], ['u', 'u']]) {
        const setting = run.getElementsByTagNameNS(ns, property)[0]
        if (setting && !['0', 'false', 'none'].includes(setting.getAttributeNS(ns, 'val') ?? '')) { const wrapper = document.createElement(tag); wrapper.append(element); element = wrapper }
      }
      p.append(element)
    }
    lines.push(p.textContent ?? ''); out.append(p)
  }
  return { html: cleanBookHtml(out.innerHTML), text: lines.join('\n') }
}
