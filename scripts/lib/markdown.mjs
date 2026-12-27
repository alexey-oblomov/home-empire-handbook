/**
 * Общий разбор Markdown для генераторов «Хэндбука».
 *
 * Правила те же, что были в `build-full-data.mjs`: frontmatter и H1
 * отбрасываются, тело разбирается на блоки без обрезки; fenced code
 * сохраняется как `code`; Obsidian-вставки и ссылки остаются видимым текстом.
 */

export function normalizeText(text) {
  return text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n')
}

export function splitFrontmatter(text) {
  const normalized = normalizeText(text)
  const lines = normalized.split('\n')
  const meta = {}
  if (lines[0]?.trim() !== '---') return { meta, body: normalized }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
  if (end === -1) return { meta, body: normalized }
  for (const line of lines.slice(1, end)) {
    const match = /^([A-Za-z0-9_]+):\s*(.*)$/u.exec(line)
    if (!match) continue
    const key = match[1]
    if (!key) continue
    const value = match[2]?.trim() ?? ''
    if (!value) continue
    meta[key] = value.replace(/^["']|["']$/gu, '')
  }
  return { meta, body: lines.slice(end + 1).join('\n') }
}

export function headingOf(body) {
  const match = /^#\s+(.+)$/mu.exec(normalizeText(body))
  return match?.[1]?.trim() ?? null
}

/** Оставляет в тексте видимую разметку, которую умеет показать сборка. */
export function cleanInline(raw) {
  return raw
    .replace(/!\[\[([^\]|]+)\|([^\]]+)\]\]/gu, '$2')
    .replace(/!\[\[([^\]]+)\]\]/gu, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/\[([^\]]+)\]\((?:<[^>]+>|[^)]+)\)/gu, '$1')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/gu, '$2')
    .replace(/\[\[([^\]]+)\]\]/gu, '$1')
    .replace(/<[^>]+>/gu, '')
    .replace(/\s+\^[A-Za-z0-9_-]+\s*$/u, '')
    .replace(/[ \t]+/gu, ' ')
    .trim()
}

export function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/u, '').replace(/\|$/u, '')
  return trimmed.split('|').map((cell) => cleanInline(cell))
}

export function isTableSeparator(line) {
  return /^\s*\|?[\s:|-]+\|?\s*$/u.test(line) && line.includes('-')
}

/** Полный парсер блоков: без обрезки, fenced code сохраняется как `code`. */
export function parseBlocks(body) {
  const lines = normalizeText(body)
    .replace(/<!--[\s\S]*?-->/gu, '')
    .split('\n')
  const blocks = []
  let paragraph = []
  let list = null
  let quote = []

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const text = cleanInline(paragraph.join(' '))
    if (text) blocks.push({ type: 'paragraph', text })
    paragraph = []
  }
  const flushList = () => {
    if (!list || list.items.length === 0) return
    blocks.push({ type: 'list', ordered: list.ordered, items: list.items, truncated: false })
    list = null
  }
  const flushQuote = () => {
    if (quote.length === 0) return
    const stripped = quote.map((line) => line.replace(/^>\s?/u, ''))
    const nonEmpty = stripped.map((line) => line.trim()).filter((line) => line.length > 0)
    if (nonEmpty.length === 1) {
      const only = nonEmpty[0] ?? ''
      if (!/^(?:>|#{2,}\s|[-*]\s|\d+\.\s|\|)/u.test(only)) {
        const text = cleanInline(only)
        if (text) blocks.push({ type: 'quote', text })
        quote = []
        return
      }
    }
    blocks.push(...parseBlocks(stripped.join('\n')))
    quote = []
  }
  const flushAll = () => {
    flushParagraph()
    flushList()
    flushQuote()
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    const trimmed = line.trim()

    if (!trimmed) {
      flushAll()
      continue
    }

    if (/^```/u.test(trimmed)) {
      flushAll()
      const language = trimmed.replace(/^```/u, '').trim()
      const codeLines = []
      index += 1
      while (index < lines.length && !/^```/u.test((lines[index] ?? '').trim())) {
        codeLines.push(lines[index] ?? '')
        index += 1
      }
      blocks.push({ type: 'code', language, text: codeLines.join('\n') })
      continue
    }

    if (/^#{2,}\s+/u.test(trimmed)) {
      flushAll()
      const match = /^(#{2,6})\s+(.+)$/u.exec(trimmed)
      const hashes = match?.[1]?.length ?? 2
      const level = Math.min(Math.max(hashes, 2), 4)
      const text = cleanInline(match?.[2] ?? '')
      if (text) blocks.push({ type: 'heading', level, text })
      continue
    }

    if (/^-{3,}\s*$/u.test(trimmed)) {
      flushAll()
      continue
    }

    if (trimmed.startsWith('|') && isTableSeparator(lines[index + 1] ?? '')) {
      flushAll()
      const head = splitTableRow(trimmed)
      const rows = []
      let rowIndex = index + 2
      while (rowIndex < lines.length && (lines[rowIndex] ?? '').trim().startsWith('|')) {
        const row = splitTableRow(lines[rowIndex] ?? '')
        if (row.some((cell) => cell !== '')) {
          while (row.length < head.length) row.push('')
          rows.push(row)
        }
        rowIndex += 1
      }
      blocks.push({ type: 'table', head, rows, truncated: false })
      index = rowIndex - 1
      continue
    }

    if (trimmed.startsWith('>')) {
      flushParagraph()
      flushList()
      quote.push(trimmed)
      continue
    }

    const listMatch = /^(\s*)([-*]|\d+\.)\s+(.*)$/u.exec(line)
    if (listMatch) {
      flushParagraph()
      flushQuote()
      const ordered = /^\d+\.$/u.test(listMatch[2] ?? '')
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      const text = cleanInline(listMatch[3] ?? '')
      if (text) list.items.push(text)
      continue
    }

    flushList()
    flushQuote()
    if (paragraph.length > 0 && /^\*\*[^*\n]+:\*\*/u.test(trimmed)) flushParagraph()
    paragraph.push(trimmed)
  }
  flushAll()
  return blocks
}

/** Убирает H1 (остаётся заголовком страницы) и парсит тело без обрезки. */
export function extractContent(body) {
  const withoutH1 = normalizeText(body).replace(/^#\s+.+$/mu, '')
  return parseBlocks(withoutH1)
}
