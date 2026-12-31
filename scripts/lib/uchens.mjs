/**
 * Производная копия `docs/УЧЕНИЯ` для раздела «Учения».
 *
 * Публикуются только разрешённые расширения (Markdown, JSON, .mjs);
 * остальные файлы явно пропускаются. Содержимое включённых файлов
 * проверяется на высокосигнальные шаблоны секретов до записи.
 */
import fs from 'node:fs'
import path from 'node:path'
import { extractContent, headingOf, normalizeText, splitFrontmatter } from './markdown.mjs'
import { assertNoSecrets, findSecrets } from './secrets.mjs'

export const ALLOWED_UCHENS_EXTENSIONS = new Set(['.md', '.json', '.mjs'])

/** @typedef {'markdown' | 'json' | 'mjs' | 'text'} UchensKind */

/** @type {Record<string, UchensKind | undefined>} */
const KIND_BY_EXT = { '.md': 'markdown', '.json': 'json', '.mjs': 'mjs' }

/** @typedef {{ relative: string, absolute: string, name: string }} WalkEntry */

/**
 * @typedef {Object} UchensFile
 * @property {string} id
 * @property {string} name
 * @property {string} label
 * @property {string} folder
 * @property {string} ext
 * @property {UchensKind} kind
 * @property {string} language
 * @property {number} size
 * @property {string} title
 * @property {string} navTitle
 * @property {string} heading
 * @property {string} sourcePath
 * @property {false} excerpt
 * @property {import('./markdown.mjs').Block[]} blocks
 */

/**
 * @typedef {Object} UchensData
 * @property {string} schemaVersion
 * @property {string} generatedBy
 * @property {{ files: number, markdown: number, json: number, mjs: number, text: number, note: string }} uchens
 * @property {UchensFile[]} files
 */

/**
 * README первым, служебные папки с `_` после чисел и букв.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareNames(a, b) {
  /** @param {string} name @returns {number} */
  const rank = (name) => (name === 'README.md' ? 0 : name.startsWith('_') ? 2 : 1)
  const rankDiff = rank(a) - rank(b)
  if (rankDiff !== 0) return rankDiff
  return a.localeCompare(b, 'ru', { numeric: true })
}

/** @param {string} name @returns {boolean} */
export function isAllowedUchensFile(name) {
  return ALLOWED_UCHENS_EXTENSIONS.has(path.extname(name).toLowerCase())
}

/**
 * Обход папки в том же порядке, в котором файлы показывает дерево.
 * @param {string} dir
 * @param {string} [prefix]
 * @returns {WalkEntry[]}
 */
export function walkUchens(dir, prefix = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  entries.sort((a, b) => compareNames(a.name, b.name))
  /** @type {WalkEntry[]} */
  const files = []
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolute = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walkUchens(absolute, relative))
    } else if (entry.isFile()) {
      files.push({ relative, absolute, name: entry.name })
    }
  }
  return files
}

/** @param {string} name @returns {string} */
export function labelOf(name) {
  const ext = path.extname(name)
  const base = ext ? name.slice(0, -ext.length) : name
  return base.replace(/_/gu, ' ').trim() || name
}

/**
 * Собирает один файл учений. Бросает ошибку при найденном секрете.
 * @param {WalkEntry} entry
 * @returns {UchensFile}
 */
export function makeUchensFile(entry) {
  const ext = path.extname(entry.name).toLowerCase()
  const kind = KIND_BY_EXT[ext] ?? 'text'
  const raw = fs.readFileSync(entry.absolute, 'utf8')
  assertNoSecrets(raw, `файле учений ${entry.relative}`)
  const normalized = normalizeText(raw)
  const label = labelOf(entry.name)
  let heading = label
  let language = ''
  /** @type {import('./markdown.mjs').Block[]} */
  let blocks

  if (kind === 'markdown') {
    const { body } = splitFrontmatter(raw)
    heading = headingOf(body) ?? label
    language = 'markdown'
    blocks = extractContent(body)
  } else if (kind === 'json') {
    language = 'json'
    let text = normalized
    try {
      text = JSON.stringify(JSON.parse(normalized.replace(/^\uFEFF/u, '')), null, 2)
    } catch {
      // Битый JSON показываем как есть, чтобы не терять содержимое.
    }
    blocks = [{ type: 'code', language, text }]
  } else {
    language = ext === '.mjs' ? 'javascript' : ext.replace(/^\./u, '') || 'text'
    blocks = [{ type: 'code', language, text: normalized }]
  }

  const slash = entry.relative.lastIndexOf('/')
  const folder = slash === -1 ? '' : entry.relative.slice(0, slash)

  return {
    id: entry.relative,
    name: entry.name,
    label,
    folder,
    ext: ext.replace(/^\./u, ''),
    kind,
    language,
    size: Buffer.byteLength(raw, 'utf8'),
    title: label,
    navTitle: label,
    heading,
    sourcePath: `docs/УЧЕНИЯ/${entry.relative}`,
    excerpt: false,
    blocks,
  }
}

/**
 * Собирает данные раздела. Файлы вне allowlist пропускаются и возвращаются
 * в `skipped`, чтобы генератор мог предупредить о них.
 * @param {string} sourceDir
 * @param {string} [sourceRel]
 * @returns {{ data: UchensData, skipped: string[] }}
 */
export function buildUchensData(sourceDir, sourceRel = 'docs/УЧЕНИЯ') {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Папка учений не найдена: ${sourceDir}`)
  }
  const entries = walkUchens(sourceDir, '')
  /** @type {string[]} */
  const skipped = []
  /** @type {UchensFile[]} */
  const files = []
  for (const entry of entries) {
    if (!isAllowedUchensFile(entry.name)) {
      skipped.push(entry.relative)
      continue
    }
    files.push(makeUchensFile(entry))
  }
  const ids = new Set(files.map((file) => file.id))
  if (ids.size !== files.length) {
    const seen = new Set()
    for (const file of files) {
      if (seen.has(file.id)) throw new Error(`Дубликат id файла учений: ${file.id}`)
      seen.add(file.id)
    }
  }
  /** @param {UchensKind} kind @returns {number} */
  const count = (kind) => files.filter((file) => file.kind === kind).length
  return {
    data: {
      schemaVersion: '1.0.0',
      generatedBy: 'scripts/build-uchens-data.mjs',
      uchens: {
        files: files.length,
        markdown: count('markdown'),
        json: count('json'),
        mjs: count('mjs'),
        text: count('text'),
        note: `Производная копия ${sourceRel} для раздела «Учения». Канон и оригиналы остаются в Obsidian.`,
      },
      files,
    },
    skipped,
  }
}

/**
 * Проверка уже собранного публикуемого JSON на шаблоны секретов.
 * @param {string} jsonText
 * @returns {import('./secrets.mjs').SecretHit[]}
 */
export function scanUchensJson(jsonText) {
  return findSecrets(jsonText)
}
