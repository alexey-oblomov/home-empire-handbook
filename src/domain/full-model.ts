import canonicalFull from '../data/canon-full.json'
import { QUICK_LINK_IDS, type Page } from './model'

/**
 * Полный канон — 234 страницы для итоговой сборки `#/final`. Собирается
 * `scripts/build-full-data.mjs` в `src/data/canon-full.json`; демонстрационный
 * срез (`model.ts`) и двадцать прототипов остаются на `canon-sample.json`.
 */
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

export const FULL = canonicalFull as unknown as CanonFull
export const FULL_PAGES: Page[] = FULL.pages
export const FULL_PAGE_BY_ID: ReadonlyMap<string, Page> = new Map(
  FULL_PAGES.map((page) => [page.id, page]),
)
export const FULL_ALL_PAGE_IDS: ReadonlySet<string> = new Set(FULL_PAGE_BY_ID.keys())

export function getFullPage(id: string | null | undefined): Page | undefined {
  if (!id) return undefined
  return FULL_PAGE_BY_ID.get(id)
}

export function mustGetFullPage(id: string): Page {
  const page = FULL_PAGE_BY_ID.get(id)
  if (!page) throw new Error(`Страница полного канона не найдена: ${id}`)
  return page
}

/** Быстрые переходы итогового канона: те же id, что в срезе, но полные страницы. */
export function getFullQuickLinkPages(): Page[] {
  return QUICK_LINK_IDS.map((id) => mustGetFullPage(id))
}

/** Закладки полного канона: порядок сохраняется, неизвестные id пропускаются. */
export function getFullBookmarkedPages(ids: readonly string[]): Page[] {
  const pages: Page[] = []
  for (const id of ids) {
    const page = FULL_PAGE_BY_ID.get(id)
    if (page) pages.push(page)
  }
  return pages
}
