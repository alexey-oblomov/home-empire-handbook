import canonicalSample from '../data/canon-sample.json'

export type PageKind =
  | 'overview'
  | 'volume'
  | 'section'
  | 'role'
  | 'protocol'
  | 'scenario'
  | 'glossary'
  | 'process'
  | 'succession'
  | 'reference'
  | 'process-model'

export type PageGroup = 'volumes' | 'helpers' | 'processes'

export interface HeadingBlock {
  type: 'heading'
  level: 2 | 3 | 4
  text: string
}

export interface ParagraphBlock {
  type: 'paragraph'
  text: string
}

export interface ListBlock {
  type: 'list'
  ordered: boolean
  items: string[]
  truncated: boolean
}

export interface TableBlock {
  type: 'table'
  head: string[]
  rows: string[][]
  truncated: boolean
}

export interface QuoteBlock {
  type: 'quote'
  text: string
}

export interface CodeBlock {
  type: 'code'
  language: string
  text: string
}

export type ContentBlock =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | QuoteBlock
  | CodeBlock

export interface Page {
  id: string
  kind: PageKind
  group: PageGroup
  subgroup: string | null
  parentId: string | null
  title: string
  navTitle: string
  heading: string
  code: string
  order: number
  owner: string | null
  updated: string | null
  people: number | null
  tome?: number | null
  sourcePath: string
  excerpt: boolean
  blocks: ContentBlock[]
}

export interface ArtItem {
  src: string
  source: string
  caption: string
}

export interface CanonSample {
  schemaVersion: string
  generatedBy: string
  sample: {
    pages: number
    volumes: number
    updatedThrough: string | null
    peopleTotal: number | null
    note: string
  }
  art: Record<string, ArtItem>
  pages: Page[]
}

export const SAMPLE = canonicalSample as unknown as CanonSample
export const PAGES: Page[] = SAMPLE.pages
export const PAGE_BY_ID: ReadonlyMap<string, Page> = new Map(PAGES.map((page) => [page.id, page]))

/** Избранные страницы, с которых начинается знакомство с прототипом. */
export const DEFAULT_BOOKMARKS: readonly string[] = ['sec31', 'role-house-manager', 'vol14']

/** Быстрые переходы, общие для всех вариантов: один и тот же набор страниц. */
export const QUICK_LINK_IDS: readonly string[] = [
  'sec31',
  'role-house-manager',
  'protocol-fire',
  'process-kitchen-prep',
  'vol14',
]

export function getPage(id: string | null | undefined): Page | undefined {
  if (!id) return undefined
  return PAGE_BY_ID.get(id)
}

export function mustGetPage(id: string): Page {
  const page = PAGE_BY_ID.get(id)
  if (!page) throw new Error(`Страница канона не найдена: ${id}`)
  return page
}

export function getQuickLinkPages(): Page[] {
  return QUICK_LINK_IDS.map((id) => mustGetPage(id))
}

export function getBookmarkedPages(ids: readonly string[]): Page[] {
  const pages: Page[] = []
  for (const id of ids) {
    const page = PAGE_BY_ID.get(id)
    if (page) pages.push(page)
  }
  return pages
}
