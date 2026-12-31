/**
 * Runtime-проверка сгенерированных JSON «Хэндбука».
 *
 * TypeScript не защищает от дрейфа данных: вместо слепого приведения каждый
 * JSON проходит форму `unknown → T` с понятным путём ошибки. Проверяются
 * schemaVersion, страницы/файлы и каждый блок, включая неизвестный тип.
 */
import {
  CANON_FULL_SCHEMA_VERSION,
  CANON_SAMPLE_SCHEMA_VERSION,
  UCHENS_SCHEMA_VERSION,
} from './constants'
import type {
  ArtItem,
  CanonFull,
  CanonSample,
  ContentBlock,
  Page,
  PageGroup,
  PageKind,
  UchensData,
  UchensFile,
  UchensFileKind,
} from './types'

type UnknownRecord = Record<string, unknown>

const PAGE_KINDS: ReadonlySet<string> = new Set<PageKind>([
  'overview',
  'volume',
  'section',
  'role',
  'protocol',
  'scenario',
  'glossary',
  'process',
  'succession',
  'reference',
  'process-model',
])
const PAGE_GROUPS: ReadonlySet<string> = new Set<PageGroup>(['volumes', 'helpers', 'processes'])
const UCHENS_KINDS: ReadonlySet<string> = new Set<UchensFileKind>([
  'markdown',
  'json',
  'mjs',
  'text',
])

function fail(path: string, message: string): never {
  throw new Error(`Данные «Хэндбука» повреждены: ${path}: ${message}`)
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function record(value: unknown, path: string): UnknownRecord {
  if (!isRecord(value)) fail(path, 'ожидался объект')
  return value
}

function stringField(source: UnknownRecord, key: string, path: string): string {
  const value = source[key]
  if (typeof value !== 'string') fail(`${path}.${key}`, 'ожидалась строка')
  return value
}

function nullableStringField(source: UnknownRecord, key: string, path: string): string | null {
  const value = source[key]
  if (value === null) return null
  if (typeof value !== 'string') fail(`${path}.${key}`, 'ожидалась строка или null')
  return value
}

function nullableNumberField(source: UnknownRecord, key: string, path: string): number | null {
  const value = source[key]
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`${path}.${key}`, 'ожидалось число или null')
  }
  return value
}

function booleanField(source: UnknownRecord, key: string, path: string): boolean {
  const value = source[key]
  if (typeof value !== 'boolean') fail(`${path}.${key}`, 'ожидалось boolean')
  return value
}

function stringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) fail(path, 'ожидался массив строк')
  return value.map((item, index) => {
    if (typeof item !== 'string') fail(`${path}[${index}]`, 'ожидалась строка')
    return item
  })
}

function validateBlock(value: unknown, path: string): ContentBlock {
  const block = record(value, path)
  const type = stringField(block, 'type', path)
  if (type === 'heading') {
    const level = block['level']
    if (level !== 2 && level !== 3 && level !== 4) {
      fail(`${path}.level`, 'ожидалось 2, 3 или 4')
    }
    const text = stringField(block, 'text', path)
    if (text.length === 0) fail(`${path}.text`, 'пустой заголовок')
    return { type: 'heading', level, text }
  }
  if (type === 'paragraph') {
    const text = stringField(block, 'text', path)
    if (text.length === 0) fail(`${path}.text`, 'пустой абзац')
    return { type: 'paragraph', text }
  }
  if (type === 'quote') {
    const text = stringField(block, 'text', path)
    if (text.length === 0) fail(`${path}.text`, 'пустая цитата')
    return { type: 'quote', text }
  }
  if (type === 'list') {
    const ordered = booleanField(block, 'ordered', path)
    const truncated = booleanField(block, 'truncated', path)
    const items = stringArray(block['items'], `${path}.items`)
    if (items.length === 0) fail(`${path}.items`, 'пустой список')
    return { type: 'list', ordered, items, truncated }
  }
  if (type === 'table') {
    const truncated = booleanField(block, 'truncated', path)
    const head = stringArray(block['head'], `${path}.head`)
    if (head.length === 0) fail(`${path}.head`, 'пустая шапка таблицы')
    const rawRows = block['rows']
    if (!Array.isArray(rawRows)) fail(`${path}.rows`, 'ожидался массив строк')
    const rows = rawRows.map((row, rowIndex) => {
      const cells = stringArray(row, `${path}.rows[${rowIndex}]`)
      if (cells.length !== head.length) {
        fail(`${path}.rows[${rowIndex}]`, `ширина ${cells.length} не совпадает с шапкой ${head.length}`)
      }
      return cells
    })
    return { type: 'table', head, rows, truncated }
  }
  if (type === 'code') {
    const text = stringField(block, 'text', path)
    const language = stringField(block, 'language', path)
    return { type: 'code', language, text }
  }
  // Неизвестный тип блока не валит весь корпус: BlockView покажет заметку.
  return { type: 'unknown', originalType: type }
}

function validateBlocks(value: unknown, path: string): ContentBlock[] {
  if (!Array.isArray(value)) fail(path, 'ожидался массив блоков')
  return value.map((block, index) => validateBlock(block, `${path}[${index}]`))
}

function validatePage(value: unknown, path: string): Page {
  const page = record(value, path)
  const kind = stringField(page, 'kind', path)
  if (!PAGE_KINDS.has(kind)) fail(`${path}.kind`, `неизвестный вид страницы «${kind}»`)
  const group = stringField(page, 'group', path)
  if (!PAGE_GROUPS.has(group)) fail(`${path}.group`, `неизвестная группа «${group}»`)
  const order = page['order']
  if (typeof order !== 'number' || !Number.isFinite(order)) fail(`${path}.order`, 'ожидалось число')
  const excerpt = booleanField(page, 'excerpt', path)
  const result: Page = {
    id: stringField(page, 'id', path),
    kind: kind as PageKind,
    group: group as PageGroup,
    subgroup: nullableStringField(page, 'subgroup', path),
    parentId: nullableStringField(page, 'parentId', path),
    title: stringField(page, 'title', path),
    navTitle: stringField(page, 'navTitle', path),
    heading: stringField(page, 'heading', path),
    code: stringField(page, 'code', path),
    order,
    owner: nullableStringField(page, 'owner', path),
    updated: nullableStringField(page, 'updated', path),
    people: nullableNumberField(page, 'people', path),
    sourcePath: stringField(page, 'sourcePath', path),
    excerpt,
    blocks: validateBlocks(page['blocks'], `${path}.blocks`),
  }
  if ('tome' in page) {
    const tome = page['tome']
    if (tome !== null && (typeof tome !== 'number' || !Number.isInteger(tome))) {
      fail(`${path}.tome`, 'ожидалось целое число или null')
    }
    result.tome = tome
  }
  return result
}

function validatePages(
  value: unknown,
  path: string,
  options: { excerptExpected?: boolean } = {},
): Page[] {
  if (!Array.isArray(value)) fail(path, 'ожидался массив страниц')
  const pages = value.map((page, index) => validatePage(page, `${path}[${index}]`))
  const ids = new Set<string>()
  for (const [index, page] of pages.entries()) {
    if (ids.has(page.id)) fail(`${path}[${index}].id`, `дубликат id «${page.id}»`)
    ids.add(page.id)
  }
  for (const [index, page] of pages.entries()) {
    if (page.parentId !== null && !ids.has(page.parentId)) {
      fail(`${path}[${index}].parentId`, `родитель «${page.parentId}» не найден`)
    }
    if (options.excerptExpected !== undefined && page.excerpt !== options.excerptExpected) {
      fail(`${path}[${index}].excerpt`, `ожидалось ${String(options.excerptExpected)}`)
    }
  }
  return pages
}

function validateVolumeTotals(pages: readonly Page[], peopleTotal: number | null, path: string): void {
  const volumes = pages.filter((page) => page.kind === 'volume')
  const numbers = volumes.map((page) => page.people)
  if (numbers.some((value) => value === null)) return
  if (peopleTotal === null) return
  const sum = numbers.reduce<number>((total, value) => total + (value ?? 0), 0)
  if (sum !== peopleTotal) {
    fail(path, `сумма численности томов ${sum} не совпадает с peopleTotal ${peopleTotal}`)
  }
}

function validateArt(value: unknown, path: string): Record<string, ArtItem> {
  const source = record(value, path)
  const result: Record<string, ArtItem> = {}
  for (const [key, raw] of Object.entries(source)) {
    const item = record(raw, `${path}.${key}`)
    const art: ArtItem = {
      src: stringField(item, 'src', `${path}.${key}`),
      source: stringField(item, 'source', `${path}.${key}`),
      caption: stringField(item, 'caption', `${path}.${key}`),
    }
    for (const sizeKey of ['width', 'height'] as const) {
      if (sizeKey in item) {
        const size = item[sizeKey]
        if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
          fail(`${path}.${key}.${sizeKey}`, 'ожидалось положительное целое')
        }
        art[sizeKey] = size
      }
    }
    result[key] = art
  }
  return result
}

function expectSchemaVersion(source: UnknownRecord, expected: string): void {
  const version = source['schemaVersion']
  if (version !== expected) {
    fail('schemaVersion', `ожидалось «${expected}», получено «${String(version)}»`)
  }
}

export function parseCanonSample(raw: unknown): CanonSample {
  const source = record(raw, 'canon-sample')
  expectSchemaVersion(source, CANON_SAMPLE_SCHEMA_VERSION)
  const sample = record(source['sample'], 'canon-sample.sample')
  const result: CanonSample = {
    schemaVersion: CANON_SAMPLE_SCHEMA_VERSION,
    generatedBy: stringField(source, 'generatedBy', 'canon-sample'),
    sample: {
      pages: nullableNumberField(sample, 'pages', 'canon-sample.sample') ?? 0,
      volumes: nullableNumberField(sample, 'volumes', 'canon-sample.sample') ?? 0,
      updatedThrough: nullableStringField(sample, 'updatedThrough', 'canon-sample.sample'),
      peopleTotal: nullableNumberField(sample, 'peopleTotal', 'canon-sample.sample'),
      note: stringField(sample, 'note', 'canon-sample.sample'),
    },
    art: validateArt(source['art'], 'canon-sample.art'),
    pages: validatePages(source['pages'], 'canon-sample.pages', { excerptExpected: true }),
  }
  if (result.sample.pages !== result.pages.length) {
    fail('canon-sample.sample.pages', 'счётчик не совпадает с числом страниц')
  }
  const volumeCount = result.pages.filter((page) => page.kind === 'volume').length
  if (result.sample.volumes !== volumeCount) {
    fail('canon-sample.sample.volumes', 'счётчик не совпадает с числом томов')
  }
  validateVolumeTotals(result.pages, result.sample.peopleTotal, 'canon-sample.sample.peopleTotal')
  return result
}

export function parseCanonFull(raw: unknown): CanonFull {
  const source = record(raw, 'canon-full')
  expectSchemaVersion(source, CANON_FULL_SCHEMA_VERSION)
  const full = record(source['full'], 'canon-full.full')
  const numericKeys = [
    'pages',
    'overview',
    'volumes',
    'sections',
    'roles',
    'protocols',
    'scenarios',
    'successions',
    'references',
    'processModels',
    'processes',
  ] as const
  const counts = Object.fromEntries(
    numericKeys.map((key) => {
      const value = nullableNumberField(full, key, 'canon-full.full')
      if (value === null) fail(`canon-full.full.${key}`, 'ожидалось число')
      return [key, value]
    }),
  ) as Record<(typeof numericKeys)[number], number>
  const result: CanonFull = {
    schemaVersion: CANON_FULL_SCHEMA_VERSION,
    generatedBy: stringField(source, 'generatedBy', 'canon-full'),
    full: {
      ...counts,
      updatedThrough: nullableStringField(full, 'updatedThrough', 'canon-full.full'),
      peopleTotal: nullableNumberField(full, 'peopleTotal', 'canon-full.full'),
      note: stringField(full, 'note', 'canon-full.full'),
    },
    art: record(source['art'], 'canon-full.art'),
    pages: validatePages(source['pages'], 'canon-full.pages', { excerptExpected: false }),
  }
  if (result.full.pages !== result.pages.length) {
    fail('canon-full.full.pages', 'счётчик не совпадает с числом страниц')
  }
  const kindByCounter: Record<string, PageKind> = {
    overview: 'overview',
    volumes: 'volume',
    sections: 'section',
    roles: 'role',
    protocols: 'protocol',
    scenarios: 'scenario',
    successions: 'succession',
    references: 'reference',
    processModels: 'process-model',
    processes: 'process',
  }
  for (const [key, kind] of Object.entries(kindByCounter)) {
    const actual = result.pages.filter((page) => page.kind === kind).length
    const declared = counts[key as keyof typeof counts]
    if (declared !== actual) {
      fail(
        `canon-full.full.${key}`,
        `счётчик ${String(declared)} не совпадает с числом страниц вида ${kind} (${actual})`,
      )
    }
  }
  validateVolumeTotals(result.pages, result.full.peopleTotal, 'canon-full.full.peopleTotal')
  return result
}

function validateUchensFile(value: unknown, path: string): UchensFile {
  const file = record(value, path)
  const kind = stringField(file, 'kind', path)
  if (!UCHENS_KINDS.has(kind)) fail(`${path}.kind`, `неизвестный вид файла «${kind}»`)
  const size = file['size']
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) {
    fail(`${path}.size`, 'ожидалось неотрицательное число')
  }
  const excerpt = file['excerpt']
  if (excerpt !== false) fail(`${path}.excerpt`, 'ожидалось false')
  return {
    id: stringField(file, 'id', path),
    name: stringField(file, 'name', path),
    label: stringField(file, 'label', path),
    folder: stringField(file, 'folder', path),
    ext: stringField(file, 'ext', path),
    kind: kind as UchensFileKind,
    language: stringField(file, 'language', path),
    size,
    title: stringField(file, 'title', path),
    navTitle: stringField(file, 'navTitle', path),
    heading: stringField(file, 'heading', path),
    sourcePath: stringField(file, 'sourcePath', path),
    excerpt: false,
    blocks: validateBlocks(file['blocks'], `${path}.blocks`),
  }
}

export function parseUchensData(raw: unknown): UchensData {
  const source = record(raw, 'uchens')
  expectSchemaVersion(source, UCHENS_SCHEMA_VERSION)
  const meta = record(source['uchens'], 'uchens.uchens')
  const filesRaw = source['files']
  if (!Array.isArray(filesRaw)) fail('uchens.files', 'ожидался массив файлов')
  const files = filesRaw.map((file, index) =>
    validateUchensFile(file, `uchens.files[${index}]`),
  )
  const result: UchensData = {
    schemaVersion: UCHENS_SCHEMA_VERSION,
    generatedBy: stringField(source, 'generatedBy', 'uchens'),
    uchens: {
      files: nullableNumberField(meta, 'files', 'uchens.uchens') ?? 0,
      markdown: nullableNumberField(meta, 'markdown', 'uchens.uchens') ?? 0,
      json: nullableNumberField(meta, 'json', 'uchens.uchens') ?? 0,
      mjs: nullableNumberField(meta, 'mjs', 'uchens.uchens') ?? 0,
      text: nullableNumberField(meta, 'text', 'uchens.uchens') ?? 0,
      note: stringField(meta, 'note', 'uchens.uchens'),
    },
    files,
  }
  const ids = new Set<string>()
  for (const [index, file] of result.files.entries()) {
    if (ids.has(file.id)) fail(`uchens.files[${index}].id`, `дубликат id «${file.id}»`)
    ids.add(file.id)
  }
  if (result.uchens.files !== result.files.length) {
    fail('uchens.uchens.files', 'счётчик не совпадает с числом файлов')
  }
  for (const kind of ['markdown', 'json', 'mjs', 'text'] as const) {
    const actual = result.files.filter((file) => file.kind === kind).length
    if (result.uchens[kind] !== actual) {
      fail(`uchens.uchens.${kind}`, `счётчик ${result.uchens[kind]} не совпадает с числом файлов вида ${kind} (${actual})`)
    }
  }
  return result
}
