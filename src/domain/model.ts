import canonicalSample from '../data/canon-sample.json'
import { QUICK_LINK_IDS } from './constants'
import { buildNavGroups, type NavGroup } from './navigation'
import type { CanonSample, Page } from './types'
import { parseCanonSample } from './validation'

export type {
  ArtItem,
  CanonSample,
  ContentBlock,
  Page,
  PageGroup,
  PageKind,
} from './types'
export { DEFAULT_BOOKMARKS, QUICK_LINK_IDS } from './constants'

export const SAMPLE: CanonSample = parseCanonSample(canonicalSample)
export const PAGES: Page[] = SAMPLE.pages
export const PAGE_BY_ID: ReadonlyMap<string, Page> = new Map(PAGES.map((page) => [page.id, page]))
export const NAV_GROUPS: NavGroup[] = buildNavGroups(PAGES)
export const ALL_PAGE_IDS: ReadonlySet<string> = new Set(PAGES.map((page) => page.id))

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
