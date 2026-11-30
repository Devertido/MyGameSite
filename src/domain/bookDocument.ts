const encode = (text: string) => new TextEncoder().encode(text)
const xml = (text: string) => text.replace(/[<>&"']/g, character => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character]!)

// A DOCX is a ZIP of XML parts. Store without compression to avoid a runtime dependency.
function zip(files: Record<string, string>) {
  const parts: Uint8Array[] = []
  const directory: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const filename = encode(name), data = encode(content)
    let crc = 0xffffffff
    for (const byte of data) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
    crc = (crc ^ 0xffffffff) >>> 0
    const header = new Uint8Array(30 + filename.length)
    const view = new DataView(header.buffer)
    view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true)
    view.setUint32(14, crc, true); view.setUint32(18, data.length, true); view.setUint32(22, data.length, true)
    view.setUint16(26, filename.length, true); header.set(filename, 30)
    const central = new Uint8Array(46 + filename.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true)
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true)
    cv.setUint16(28, filename.length, true); cv.setUint32(42, offset, true); central.set(filename, 46)
    parts.push(header, data); directory.push(central); offset += header.length + data.length
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22), ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, directory.length, true); ev.setUint16(10, directory.length, true)
  ev.setUint32(12, size, true); ev.setUint32(16, offset, true)
  const bytes = new Uint8Array(offset + size + end.length)
  let position = 0
  for (const part of [...parts, ...directory, end]) { bytes.set(part, position); position += part.length }
  return bytes
}

export function downloadBookDocument(title: string, body: string, html?: string) {
  const paragraph = (text: string, heading = false) => `<w:p>${heading ? '<w:pPr><w:spacing w:after="300"/></w:pPr>' : ''}<w:r>${heading ? '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`
  let bodyXml = body.split(/\r?\n/).map(line => paragraph(line)).join('')
  if (html) {
    const content = new DOMParser().parseFromString(html, 'text/html')
    const run = (node: Node, properties = ''): string => {
      if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').split('\n').map(part => `<w:r><w:rPr>${properties}</w:rPr><w:t xml:space="preserve">${xml(part)}</w:t></w:r>`).join('<w:r><w:br/></w:r>')
      if (!(node instanceof HTMLElement)) return ''
      if (node.tagName === 'BR') return '<w:r><w:br/></w:r>'
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(node.tagName)) return ''
      const style = properties + (['B', 'STRONG'].includes(node.tagName) ? '<w:b/>' : '') + (['I', 'EM'].includes(node.tagName) ? '<w:i/>' : '') + (node.tagName === 'U' ? '<w:u w:val="single"/>' : '')
      return Array.from(node.childNodes).map(child => run(child, style)).join('')
    }
    const blocks = Array.from(content.body.querySelectorAll('p,h1,h2,h3,li,div')).filter(element => !element.querySelector('p,h1,h2,h3,li,div'))
    bodyXml = blocks.length ? blocks.map(element => {
      const heading = /^H[123]$/.test(element.tagName)
      const align = (element as HTMLElement).style.textAlign
      const justification = ['left', 'center', 'right', 'justify'].includes(align) ? `<w:jc w:val="${align === 'justify' ? 'both' : align}"/>` : ''
      const prefix = element.tagName === 'LI' ? `<w:r><w:t xml:space="preserve">${element.parentElement?.tagName === 'OL' ? `${Array.from(element.parentElement.children).indexOf(element) + 1}. ` : '• '}</w:t></w:r>` : ''
      return `<w:p><w:pPr>${heading ? `<w:pStyle w:val="Heading${element.tagName.slice(1)}"/>` : ''}${justification}</w:pPr>${prefix}${run(element, heading ? '<w:b/><w:sz w:val="32"/>' : '')}</w:p>`
    }).join('') : `<w:p>${run(content.body)}</w:p>`
  }
  const data = zip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraph(title, true)}${bodyXml}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`,
  })
  const url = URL.createObjectURL(new Blob([data.buffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
  const link = document.createElement('a')
  // Download filenames intentionally replace ASCII controls and Windows filename separators.
  // oxlint-disable-next-line no-control-regex
  link.href = url; link.download = `${title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 100) || 'Моя книга'}.docx`
  document.body.append(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
