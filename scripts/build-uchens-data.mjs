#!/usr/bin/env node
/**
 * build-uchens-data.mjs — производная копия папки `docs/УЧЕНИЯ` для раздела
 * «Учения» итогового «Хэндбука».
 *
 * Читает вольт только на чтение и ничего в нём не перемещает: оригиналы
 * остаются в Obsidian и являются единственным источником правды. В
 * `src/data/uchens.json` попадают все файлы папки: Markdown разбирается в
 * блоки тем же парсером, что и полный канон, JSON и `.mjs` показываются
 * кодом. Порядок файлов детерминирован, время изменения в данные не входит.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROJECT_ROOT, projectFile } from '../../../project-root.mjs'
import {
  extractContent,
  headingOf,
  normalizeText,
  splitFrontmatter,
} from './lib/markdown.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE_REL = 'docs/УЧЕНИЯ'
const SOURCE_DIR = projectFile(SOURCE_REL, PROJECT_ROOT)
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'uchens.json')
const CHECK = process.argv.includes('--check')

const KIND_BY_EXT = { '.md': 'markdown', '.json': 'json', '.mjs': 'mjs' }

/** README первым, служебные папки с `_` после чисел и букв. */
function compareNames(a, b) {
  const rank = (name) => (name === 'README.md' ? 0 : name.startsWith('_') ? 2 : 1)
  const rankDiff = rank(a) - rank(b)
  if (rankDiff !== 0) return rankDiff
  return a.localeCompare(b, 'ru', { numeric: true })
}

/** Обход папки в том же порядке, в котором файлы показывает дерево. */
function walk(dir, prefix) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  entries.sort((a, b) => compareNames(a.name, b.name))
  const files = []
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolute = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walk(absolute, relative))
    } else if (entry.isFile()) {
      files.push({ relative, absolute, name: entry.name })
    }
  }
  return files
}

function labelOf(name) {
  const ext = path.extname(name)
  const base = ext ? name.slice(0, -ext.length) : name
  return base.replace(/_/gu, ' ').trim() || name
}

function makeFile(entry) {
  const ext = path.extname(entry.name).toLowerCase()
  const kind = KIND_BY_EXT[ext] ?? 'text'
  const raw = fs.readFileSync(entry.absolute, 'utf8')
  const normalized = normalizeText(raw)
  const label = labelOf(entry.name)
  let heading = label
  let language = ''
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
    sourcePath: `${SOURCE_REL}/${entry.relative}`,
    excerpt: false,
    blocks,
  }
}

function build() {
  if (!fs.existsSync(SOURCE_DIR)) {
    throw new Error(`Папка учений не найдена: ${SOURCE_DIR}`)
  }
  const entries = walk(SOURCE_DIR, '')
  const files = entries.map(makeFile)
  const ids = new Set(files.map((file) => file.id))
  if (ids.size !== files.length) {
    const seen = new Set()
    for (const file of files) {
      if (seen.has(file.id)) throw new Error(`Дубликат id файла учений: ${file.id}`)
      seen.add(file.id)
    }
  }
  const count = (kind) => files.filter((file) => file.kind === kind).length
  return {
    schemaVersion: '1.0.0',
    generatedBy: 'scripts/build-uchens-data.mjs',
    uchens: {
      files: files.length,
      markdown: count('markdown'),
      json: count('json'),
      mjs: count('mjs'),
      text: count('text'),
      note: 'Производная копия docs/УЧЕНИЯ для раздела «Учения». Канон и оригиналы остаются в Obsidian.',
    },
    files,
  }
}

const data = build()
const next = `${JSON.stringify(data, null, 2)}\n`
if (CHECK) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n?/gu, '\n') : ''
  if (current !== next) {
    console.error('uchens.json устарел: запусти pnpm build:uchens')
    process.exit(1)
  }
  console.log(`uchens.json актуален: ${data.uchens.files} файлов`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  console.log(`uchens.json собран: ${data.uchens.files} файлов`)
}
