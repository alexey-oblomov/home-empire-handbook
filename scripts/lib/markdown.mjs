/**
 * Общий разбор Markdown для генераторов «Хэндбука».
 *
 * Правила едины для среза прототипов, полного канона и копии учений:
 * frontmatter и H1 отбрасываются, тело разбирается на блоки; fenced code
 * сохраняется как `code`; Obsidian-вставки и ссылки остаются видимым текстом.
 * Срез дополнительно ограничивает число разделов/блоков/строк через опции
 * `extractContent`, но разбор текста при этом не дублируется.
 */

/**
 * @typedef {Object} Block
 * @property {string} type
 * @property {string} [text]
 * @property {number} [level]
 * @property {boolean} [ordered]
 * @property {string[]} [items]
 * @property {boolean} [truncated]
 * @property {string[]} [head]
 * @property {string[][]} [rows]
 * @property {string} [language]
 */

/**
 * @typedef {Object} ParseOptions
 * @property {number} [maxListItems]
 * @property {number} [maxTableRows]
 * @property {boolean} [includeCode]
 */

/**
 * @typedef {ParseOptions & { maxSections?: number, maxBlocks?: number }} ExtractOptions
 */

/**
 * @typedef {Object} Frontmatter
 * @property {Record<string, string>} meta
 * @property {string} body
 */

/** @param {string} text @returns {string} */
export function normalizeText(text) {
  return text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n')
}

/** @param {string} text @returns {Frontmatter} */
export function splitFrontmatter(text) {
  const normalized = normalizeText(text)
  const lines = normalized.split('\n')
  /** @type {Record<string, string>} */
  const meta = {}
  if (lines[0]?.trim() !== '---') return { meta, body: normalized }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
  if (end === -1) return { meta, body: normalized }
  for (const line of lines.slice(1, end)) {
    const match = /^([A-Za-z0-9_]+):\s*(.*)$/u.exec(line)
    if (!match) continue
    const key = match[1]
    if (!key) continue
    const value = /** @type {string} */ (match[2]).trim()
    if (!value) continue
    meta[key] = value.replace(/^["']|["']$/gu, '')
  }
  return { meta, body: lines.slice(end + 1).join('\n') }
}

/** @param {string} body @returns {string | null} */
export function headingOf(body) {
  const match = /^#\s+(.+)$/mu.exec(normalizeText(body))
  return match?.[1]?.trim() ?? null
}

/** @param {string} raw @returns {string} */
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

/**
 * Делит строку таблицы на ячейки. Экранированная `\|` не разделяет
 * ячейки, а в готовом тексте превращается в обычный `|`.
 * @param {string} line
 * @returns {string[]}
 */
export function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/u, '').replace(/(?<!\\)\|$/u, '')
  return trimmed
    .split(/(?<!\\)\|/u)
    .map((cell) => cleanInline(cell.replace(/\\\|/gu, '|')))
}

/** @param {string} line @returns {boolean} */
export function isTableSeparator(line) {
  return /^\s*\|?[\s:|-]+\|?\s*$/u.test(line) && line.includes('-')
}

/** @param {unknown} value @param {number} fallback @returns {number} */
function limitOf(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

/**
 * Полный парсер блоков. По умолчанию ничего не обрезает; срез передаёт
 * лимиты, чтобы получить компактные блоки с честным `truncated`.
 * @param {string} body
 * @param {ParseOptions} [options]
 * @returns {Block[]}
 */
export function parseBlocks(body, options = {}) {
  const maxListItems = limitOf(options.maxListItems, Number.POSITIVE_INFINITY)
  const maxTableRows = limitOf(options.maxTableRows, Number.POSITIVE_INFINITY)
  const includeCode = options.includeCode !== false
  const lines = normalizeText(body)
    .replace(/<!--[\s\S]*?-->/gu, '')
    .split('\n')
  /** @type {Block[]} */
  const blocks = []
  /** @type {string[]} */
  let paragraph = []
  /** @type {{ ordered: boolean, items: string[] } | null} */
  let list = null
  /** @type {string[]} */
  let quote = []

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const text = cleanInline(paragraph.join(' '))
    if (text) blocks.push({ type: 'paragraph', text })
    paragraph = []
  }
  const flushList = () => {
    if (!list || list.items.length === 0) return
    blocks.push({
      type: 'list',
      ordered: list.ordered,
      items: list.items.slice(0, maxListItems),
      truncated: list.items.length > maxListItems,
    })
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
    blocks.push(...parseBlocks(stripped.join('\n'), options))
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

    if (trimmed.startsWith('```')) {
      flushAll()
      const language = trimmed.replace(/^```/u, '').trim()
      const codeLines = []
      index += 1
      while (index < lines.length && !(lines[index] ?? '').trim().startsWith('```')) {
        codeLines.push(lines[index] ?? '')
        index += 1
      }
      if (includeCode) blocks.push({ type: 'code', language, text: codeLines.join('\n') })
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
      /** @type {string[][]} */
      const rows = []
      let rowIndex = index + 2
      while (rowIndex < lines.length && (lines[rowIndex] ?? '').trim().startsWith('|')) {
        const row = splitTableRow(lines[rowIndex] ?? '')
        if (row.some((cell) => cell !== '')) {
          if (row.length > head.length) {
            throw new Error(
              `Таблица (строка ${rowIndex + 1}): строка шире шапки (${row.length} > ${head.length}); ` +
                'экранируй «|» как «\\|» или убери лишние ячейки',
            )
          }
          while (row.length < head.length) row.push('')
          rows.push(row)
        }
        rowIndex += 1
      }
      blocks.push({
        type: 'table',
        head,
        rows: rows.slice(0, maxTableRows),
        truncated: rows.length > maxTableRows,
      })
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
      const ordered = /^\d+\.$/u.test(/** @type {string} */ (listMatch[2]))
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      const text = cleanInline(/** @type {string} */ (listMatch[3]))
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

/**
 * Убирает H1 (остаётся заголовком страницы) и парсит тело.
 *
 * Без `maxSections`/`maxBlocks` возвращает все блоки. С ними применяет
 * правила среза: первые `maxSections` разделов верхнего уровня, без цитат
 * до первого заголовка, затем не более `maxBlocks` блоков.
 * @param {string} body
 * @param {ExtractOptions} [options]
 * @returns {Block[]}
 */
export function extractContent(body, options = {}) {
  const { maxSections, maxBlocks, ...parseOptions } = options
  const withoutH1 = normalizeText(body).replace(/^#\s+.+$/mu, '')
  const blocks = parseBlocks(withoutH1, parseOptions)
  if (maxSections === undefined && maxBlocks === undefined) return blocks

  /** @param {Block[]} selected @returns {Block[]} */
  const trim = (selected) =>
    typeof maxBlocks === 'number' ? selected.slice(0, maxBlocks) : selected
  const headings = blocks.filter((block) => block.type === 'heading')
  if (headings.length === 0) {
    return trim(blocks.filter((block) => block.type !== 'quote'))
  }
  const majorLevel = Math.min(...headings.map((block) => block.level ?? 2))
  const firstHeading = blocks.findIndex((block) => block.type === 'heading')
  const before = blocks
    .slice(0, firstHeading)
    .filter((block) => block.type !== 'quote')
  const selected = [...before]
  const sectionLimit = typeof maxSections === 'number' ? maxSections : Number.POSITIVE_INFINITY
  let majorSeen = 0
  for (const block of blocks.slice(firstHeading)) {
    if (block.type === 'heading' && (block.level ?? 2) === majorLevel) {
      if (majorSeen >= sectionLimit) break
      majorSeen += 1
    }
    selected.push(block)
  }
  return trim(selected)
}
