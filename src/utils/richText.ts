const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'mark',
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
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
])

const HTML_TAG_REGEX =
  /<\/?(?:p|br|strong|b|em|i|u|s|mark|ul|ol|li|a|code|pre|blockquote|h[1-6]|div|span|font|table|thead|tbody|tr|th|td)\b[^>]*>/i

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

  const styleBgColor = style.match(/(?:^|;)\s*background-color\s*:\s*([^;]+)/i)?.[1]?.trim()
  const safeBgColor =
    styleBgColor && SAFE_COLOR_REGEX.test(styleBgColor) ? styleBgColor : null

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
  if (safeColor || safeBgColor) {
    const span =
      current.nodeType === Node.ELEMENT_NODE && current.nodeName.toLowerCase() === 'span'
        ? (current as HTMLElement)
        : doc.createElement('span')
    if (safeColor) span.style.color = safeColor
    if (safeBgColor) {
      span.style.backgroundColor = safeBgColor
      span.style.borderRadius = '2px'
      span.style.padding = '0 2px'
    }
    if (span !== current) {
      span.appendChild(current)
      current = span
    }
  }
  return current
}

const URL_SPLIT_REGEX = /(https?:\/\/[^\s<]+)/g

function createTextOrLinkFragment(text: string, doc: Document): Node {
  if (!/(https?:\/\/[^\s<]+)/.test(text)) {
    return doc.createTextNode(text)
  }

  const fragment = doc.createDocumentFragment()
  let lastIndex = 0
  for (const match of text.matchAll(URL_SPLIT_REGEX)) {
    const idx = match.index ?? 0
    if (idx > lastIndex) {
      fragment.appendChild(doc.createTextNode(text.slice(lastIndex, idx)))
    }
    const rawUrl = match[0]
    const cleanUrl = rawUrl.replace(/[.,;:!?)]+$/, '')
    const trailing = rawUrl.slice(cleanUrl.length)

    if (/^https?:\/\//i.test(cleanUrl)) {
      const a = doc.createElement('a')
      a.setAttribute('href', cleanUrl)
      a.setAttribute('target', '_blank')
      a.setAttribute('rel', 'noopener noreferrer')
      a.textContent = cleanUrl
      fragment.appendChild(a)
    } else {
      fragment.appendChild(doc.createTextNode(cleanUrl))
    }

    if (trailing) {
      fragment.appendChild(doc.createTextNode(trailing))
    }
    lastIndex = idx + rawUrl.length
  }

  if (lastIndex < text.length) {
    fragment.appendChild(doc.createTextNode(text.slice(lastIndex)))
  }
  return fragment
}

function sanitizeNode(node: Node, doc: Document, skipAutoLink = false): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    return skipAutoLink ? doc.createTextNode(text) : createTextOrLinkFragment(text, doc)
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null
  }

  const el = node as Element
  const tag = el.tagName.toLowerCase()

  if (tag === 'script' || tag === 'style') {
    return null
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment()
    for (const child of Array.from(el.childNodes)) {
      const cleanChild = sanitizeNode(child, doc, skipAutoLink)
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

  const childSkipAutoLink = skipAutoLink || tag === 'a' || tag === 'code' || tag === 'pre'
  for (const child of Array.from(el.childNodes)) {
    const cleanChild = sanitizeNode(child, doc, childSkipAutoLink)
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function highlightSearchInHtml(html: string, query?: string): string {
  const trimmed = query?.trim() ?? ''
  if (!html || !trimmed) return html

  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi')
  const lower = trimmed.toLowerCase()

  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  let current = walker.nextNode()
  while (current) {
    if (
      current.nodeType === Node.TEXT_NODE &&
      current.parentElement?.tagName.toLowerCase() !== 'mark'
    ) {
      textNodes.push(current as Text)
    }
    current = walker.nextNode()
  }

  for (const textNode of textNodes) {
    const text = textNode.nodeValue ?? ''
    if (!text) continue
    const parts = text.split(regex)
    if (parts.length <= 1) continue

    const fragment = doc.createDocumentFragment()
    for (const part of parts) {
      if (!part) continue
      if (part.toLowerCase() === lower) {
        const mark = doc.createElement('mark')
        mark.className = 'rounded-xs bg-amber-400/40 px-0.5 text-foreground'
        mark.textContent = part
        fragment.appendChild(mark)
      } else {
        fragment.appendChild(doc.createTextNode(part))
      }
    }
    textNode.replaceWith(fragment)
  }

  return doc.body.innerHTML
}
