/** Типы домена «Хэндбука» без импорта сгенерированных данных. */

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

/**
 * Безопасное представление блока неизвестного типа: данные не роняют
 * экран, а BlockView показывает заметку с исходным типом.
 */
export interface UnknownBlock {
  type: 'unknown'
  originalType: string
}

export type ContentBlock =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | QuoteBlock
  | CodeBlock
  | UnknownBlock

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
  width?: number
  height?: number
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

export interface CanonFull {
  schemaVersion: string
  generatedBy: string
  full: {
    pages: number
    overview: number
    volumes: number
    sections: number
    roles: number
    protocols: number
    scenarios: number
    successions: number
    references: number
    processModels: number
    processes: number
    updatedThrough: string | null
    peopleTotal: number | null
    note: string
  }
  art: Record<string, unknown>
  pages: Page[]
}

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
