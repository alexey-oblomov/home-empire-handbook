import uchensData from '../data/uchens.json'
import type { ContentBlock } from './model'

/**
 * Производная копия `docs/УЧЕНИЯ` для раздела «Учения». Собирается
 * `scripts/build-uchens-data.mjs`; оригиналы остаются в Obsidian.
 */
export type UchensFileKind = 'markdown' | 'json' | 'mjs' | 'text'

export interface UchensFile {
  id: string
  name: string
  label: string
  folder: string
  ext: string
  kind: UchensFileKind
  language: string
  size: number
  title: string
  navTitle: string
  heading: string
  sourcePath: string
  excerpt: false
  blocks: ContentBlock[]
}

export interface UchensData {
  schemaVersion: string
  generatedBy: string
  uchens: {
    files: number
    markdown: number
    json: number
    mjs: number
    text: number
    note: string
  }
  files: UchensFile[]
}

export const UCHENS = uchensData as unknown as UchensData
export const UCHENS_FILES: UchensFile[] = UCHENS.files
export const UCHENS_FILE_BY_ID: ReadonlyMap<string, UchensFile> = new Map(
  UCHENS_FILES.map((file) => [file.id, file]),
)

/** Файл, который открывается по `#/uchens` без указания конкретного файла. */
export const UCHENS_DEFAULT_FILE_ID = 'README.md'

export const UCHENS_KIND_LABELS: Record<UchensFileKind, string> = {
  markdown: 'Markdown',
  json: 'JSON',
  mjs: 'Скрипт',
  text: 'Текст',
}

export function getUchensFile(id: string | null | undefined): UchensFile | undefined {
  if (!id) return undefined
  return UCHENS_FILE_BY_ID.get(id)
}

export function mustGetUchensFile(id: string): UchensFile {
  const file = UCHENS_FILE_BY_ID.get(id)
  if (!file) throw new Error(`Файл учений не найден: ${id}`)
  return file
}

export const UCHENS_DEFAULT_FILE = mustGetUchensFile(UCHENS_DEFAULT_FILE_ID)

export interface UchensTreeFolder {
  type: 'folder'
  name: string
  path: string
  count: number
  children: UchensTreeNode[]
}

export interface UchensTreeFile {
  type: 'file'
  file: UchensFile
}

export type UchensTreeNode = UchensTreeFolder | UchensTreeFile

/** README первым, служебные папки с `_` после чисел и букв. */
function compareNames(a: string, b: string): number {
  const rank = (name: string): number =>
    name === 'README.md' ? 0 : name.startsWith('_') ? 2 : 1
  const rankDiff = rank(a) - rank(b)
  if (rankDiff !== 0) return rankDiff
  return a.localeCompare(b, 'ru', { numeric: true })
}

function nodeName(node: UchensTreeNode): string {
  return node.type === 'folder' ? node.name : node.file.name
}

const compareNodes = (a: UchensTreeNode, b: UchensTreeNode): number =>
  compareNames(nodeName(a), nodeName(b))

function countFiles(node: UchensTreeFolder): number {
  let total = 0
  for (const child of node.children) {
    total += child.type === 'folder' ? countFiles(child) : 1
  }
  node.count = total
  return total
}

/**
 * Строит дерево папок и файлов. Каждый файл попадает в дерево ровно один раз;
 * порядок — как в сгенерированных данных, README первым.
 */
export function buildUchensTree(files: readonly UchensFile[]): UchensTreeFolder {
  const root: UchensTreeFolder = { type: 'folder', name: 'Учения', path: '', count: 0, children: [] }
  const folders = new Map<string, UchensTreeFolder>([['', root]])

  const ensureFolder = (folderPath: string): UchensTreeFolder => {
    const existing = folders.get(folderPath)
    if (existing) return existing
    const slash = folderPath.lastIndexOf('/')
    const parentPath = slash === -1 ? '' : folderPath.slice(0, slash)
    const name = slash === -1 ? folderPath : folderPath.slice(slash + 1)
    const parent = ensureFolder(parentPath)
    const created: UchensTreeFolder = { type: 'folder', name, path: folderPath, count: 0, children: [] }
    parent.children.push(created)
    folders.set(folderPath, created)
    return created
  }

  for (const file of files) {
    const folder = ensureFolder(file.folder)
    folder.children.push({ type: 'file', file })
  }

  const sortFolder = (folder: UchensTreeFolder): void => {
    folder.children.sort(compareNodes)
    for (const child of folder.children) {
      if (child.type === 'folder') sortFolder(child)
    }
  }
  sortFolder(root)
  countFiles(root)
  return root
}

export const UCHENS_TREE: UchensTreeFolder = buildUchensTree(UCHENS_FILES)

function normalizeSearch(value: string): string {
  return value.toLowerCase().normalize('NFC').replace(/ё/gu, 'е')
}

/**
 * Поиск по названию: ищет подстроку в подписи, имени файла, полном пути и
 * заголовке. Пустая строка и пробелы дают пустой список — дерево остаётся.
 */
export function searchUchensFiles(files: readonly UchensFile[], query: string): UchensFile[] {
  const needle = normalizeSearch(query.trim())
  if (!needle) return []
  return files.filter((file) =>
    normalizeSearch(`${file.label}\n${file.name}\n${file.id}\n${file.heading}`).includes(needle),
  )
}
