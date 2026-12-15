const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'ul',
  'ol',
  'li',
  'a',
  'code',
  'pre',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'div',
  'span',
])

const HTML_TAG_REGEX =
  /<\/?(?:p|br|strong|b|em|i|u|s|ul|ol|li|a|code|pre|blockquote|h[1-6]|div|span|font)\b[^>]*>/i

const SAFE_COLOR_REGEX =
  /^(#[0-9a-f]{3,6}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/i

function isHtmlContent(value: string): boolean {
  return HTML_TAG_REGEX.test(value)
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function wrapWithFormatting(node: Node, el: Element, doc: Document): Node {
  const style = el.getAttribute('style') ?? ''
  const lowerStyle = style.toLowerCase()
  let current: Node = node

  const isBold =
    /font-weight\s*:\s*(bold|[6-9]00)/.test(lowerStyle) &&
    !/font-weight\s*:\s*(normal|400)/.test(lowerStyle)
  const isItalic = /font-style\s*:\s*italic/.test(lowerStyle)
  const isUnderline = /text-decoration[^;]*underline/.test(lowerStyle)

  const fontAttrColor =
    el.tagName.toLowerCase() === 'font' ? el.getAttribute('color')?.trim() : undefined
  const styleColor = style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i)?.[1]?.trim()
  const rawColor = fontAttrColor || styleColor
  const safeColor = rawColor && SAFE_COLOR_REGEX.test(rawColor) ? rawColor : null

  if (isBold) {
    const strong = doc.createElement('strong')
    strong.appendChild(current)
    current = strong
  }
  if (isItalic) {
    const em = doc.createElement('em')
    em.appendChild(current)
    current = em
  }
  if (isUnderline) {
    const u = doc.createElement('u')
    u.appendChild(current)
    current = u
  }
  if (safeColor) {
    if (current.nodeType === Node.ELEMENT_NODE && current.nodeName.toLowerCase() === 'span') {
      ;(current as HTMLElement).style.color = safeColor
    } else {
      const span = doc.createElement('span')
      span.style.color = safeColor
      span.appendChild(current)
      current = span
    }
  }
  return current
}

function sanitizeNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent ?? '')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null
  }

  const el = node as Element
  const tag = el.tagName.toLowerCase()

  if (tag === 'script' || tag === 'style') {
    return null
  }

  // Convert Google Sheets / Excel table rows into paragraphs so rows stay separated
  if (tag === 'tr') {
    const p = doc.createElement('p')
    const cells = Array.from(el.children)
    cells.forEach((cell, idx) => {
      if (idx > 0) p.appendChild(doc.createTextNode(' '))
      const cellFragment = doc.createDocumentFragment()
      for (const child of Array.from(cell.childNodes)) {
        const cleanChild = sanitizeNode(child, doc)
        if (cleanChild) cellFragment.appendChild(cleanChild)
      }
      p.appendChild(wrapWithFormatting(cellFragment, cell, doc))
    })
    return wrapWithFormatting(p, el, doc)
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment()
    for (const child of Array.from(el.childNodes)) {
      const cleanChild = sanitizeNode(child, doc)
      if (cleanChild) fragment.appendChild(cleanChild)
    }
    return wrapWithFormatting(fragment, el, doc)
  }

  const cleanEl = doc.createElement(tag)
  if (tag === 'a') {
    const href = el.getAttribute('href') ?? ''
    if (/^https?:\/\//i.test(href)) {
      cleanEl.setAttribute('href', href)
      cleanEl.setAttribute('target', '_blank')
      cleanEl.setAttribute('rel', 'noopener noreferrer')
    }
  }

  for (const child of Array.from(el.childNodes)) {
    const cleanChild = sanitizeNode(child, doc)
    if (cleanChild) cleanEl.appendChild(cleanChild)
  }

  return wrapWithFormatting(cleanEl, el, doc)
}

export function sanitizeRichHtml(html: string): string {
  const parser = new DOMParser()
  const parsed = parser.parseFromString(html, 'text/html')
  const outDoc = document.implementation.createHTMLDocument('')
  const container = outDoc.createElement('div')

  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = sanitizeNode(child, outDoc)
    if (clean) container.appendChild(clean)
  }

  return container.innerHTML
}

function formatInlineMarkdown(line: string): string {
  const escaped = escapeHtml(line)
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>',
    )
}

export function toEditorHtml(value: string): string {
  if (!value.trim()) return ''
  if (isHtmlContent(value)) {
    return sanitizeRichHtml(value)
  }

  const lines = value.replace(/&nbsp;/gi, ' ').split(/\r?\n/)
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    if (/^\s*[-*]\s+/.test(lines[i])) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${formatInlineMarkdown(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>`)
        i += 1
      }
      out.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    if (/^\s*\d+\.\s+/.test(lines[i])) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${formatInlineMarkdown(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`)
        i += 1
      }
      out.push(`<ol>${items.join('')}</ol>`)
      continue
    }

    if (lines[i].trim() === '') {
      out.push('<p><br></p>')
    } else {
      out.push(`<p>${formatInlineMarkdown(lines[i])}</p>`)
    }
    i += 1
  }

  return out.join('')
}

export function htmlToPlainText(value: string): string {
  if (!value) return ''
  if (!isHtmlContent(value)) return value
  const parser = new DOMParser()
  const doc = parser.parseFromString(value, 'text/html')
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function compactRichText(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (!isHtmlContent(trimmed)) return trimmed

  const cleaned = sanitizeRichHtml(trimmed)
    .replace(/<(p|div)>\s*(?:<br\s*\/?>|&nbsp;|\s)*<\/\1>/gi, '')
    .replace(/\u00A0/g, ' ')
    .trim()

  const plain = htmlToPlainText(cleaned)
  return plain ? cleaned : null
}
