import { findVariant } from './variants'
import { PAGES, PAGE_BY_ID, type Page, type PageGroup, type PageKind } from './model'
import { FULL_PAGE_BY_ID } from './full-model'
import { UCHENS_FILE_BY_ID } from './uchens-model'

export const KIND_LABELS: Record<PageKind, string> = {
  overview: 'Обзор',
  volume: 'Том',
  section: 'Подтом',
  role: 'Ролевая карточка',
  protocol: 'Протокол',
  scenario: 'Сценарий',
  glossary: 'Глоссарий',
  process: 'Процесс',
  succession: 'Преемственность',
  reference: 'Справочный документ',
  'process-model': 'Модель процессов',
}

export const SUBGROUP_LABELS: Record<string, string> = {
  roles: 'Ролевые карточки',
  protocols: 'Протоколы',
  scenarios: 'Сценарии',
  glossary: 'Глоссарий',
  succession: 'Преемственность',
  reference: 'Словари и схемы',
  model: 'Модель и смены',
  house: 'Дом',
  city: 'Город',
  security: 'Безопасность',
  supply: 'Снабжение',
  construction: 'Стройка',
}

export const GROUP_LABELS: Record<PageGroup, string> = {
  volumes: 'Тома',
  helpers: 'Справочники',
  processes: 'Процессы',
}

const HELPER_ORDER: Record<string, number> = {
  roles: 0,
  protocols: 1,
  scenarios: 2,
  glossary: 3,
}

export function kindLabel(page: Page): string {
  return KIND_LABELS[page.kind]
}

export function subgroupLabel(subgroup: string | null): string | null {
  if (!subgroup) return null
  return SUBGROUP_LABELS[subgroup] ?? subgroup
}

export type Route =
  | { screen: 'prototype'; variantId: string; pageId: string | null }
  | { screen: 'final'; pageId: string | null }
  | { screen: 'uchens'; fileId: string | null }

/** Главная страница — само приложение на обзорной странице. */
const HOME_ROUTE: Route = { screen: 'final', pageId: 'overview' }

export function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#/u, '').replace(/^\/+|\/+$/gu, '')
  if (clean === '') return HOME_ROUTE
  const parts = clean.split('/')
  if (parts[0] === 'uchens') {
    const rawFileId = parts.slice(1).join('/')
    if (!rawFileId) return { screen: 'uchens', fileId: null }
    let fileId: string
    try {
      fileId = decodeURIComponent(rawFileId)
    } catch {
      return { screen: 'uchens', fileId: null }
    }
    return { screen: 'uchens', fileId: UCHENS_FILE_BY_ID.has(fileId) ? fileId : null }
  }
  if (parts[0] === 'final') {
    const rawPageId = parts[1]
    if (!rawPageId) return { screen: 'final', pageId: null }
    let pageId: string
    try {
      pageId = decodeURIComponent(rawPageId)
    } catch {
      return { screen: 'final', pageId: null }
    }
    return { screen: 'final', pageId: FULL_PAGE_BY_ID.has(pageId) ? pageId : null }
  }
  if (parts[0] !== 'p' || parts.length < 2) return HOME_ROUTE
  let variantId: string
  try {
    variantId = decodeURIComponent(parts[1] ?? '')
  } catch {
    return HOME_ROUTE
  }
  if (!findVariant(variantId)) return HOME_ROUTE
  const rawPageId = parts[2]
  if (!rawPageId) return { screen: 'prototype', variantId, pageId: null }
  let pageId: string
  try {
    pageId = decodeURIComponent(rawPageId)
  } catch {
    return { screen: 'prototype', variantId, pageId: null }
  }
  return { screen: 'prototype', variantId, pageId: PAGE_BY_ID.has(pageId) ? pageId : null }
}

export function variantHref(variantId: string, pageId?: string | null): string {
  return pageId ? `#/p/${variantId}/${pageId}` : `#/p/${variantId}`
}

export function pageHref(variantId: string, pageId: string): string {
  return `#/p/${variantId}/${pageId}`
}

export function finalHref(pageId?: string | null): string {
  return pageId ? `#/final/${pageId}` : '#/final'
}

/** Адрес файла учений: путь кодируется целиком, включая слэши. */
export function uchensHref(fileId?: string | null): string {
  return fileId ? `#/uchens/${encodeURIComponent(fileId)}` : '#/uchens'
}

export function routeHash(route: Route): string {
  if (route.screen === 'final') return finalHref(route.pageId)
  if (route.screen === 'uchens') return uchensHref(route.fileId)
  return variantHref(route.variantId, route.pageId)
}

export interface Crumb {
  label: string
  pageId: string | null
}

/**
 * Крошки страницы. `pagesById` позволяет искать родителя подтома в полном
 * каноне (`FULL_PAGE_BY_ID`); по умолчанию используется карта среза.
 */
export function buildBreadcrumbs(
  page: Page,
  pagesById: ReadonlyMap<string, Page> = PAGE_BY_ID,
): Crumb[] {
  const root: Crumb = {
    label: 'Домашняя империя',
    pageId: page.id === 'overview' ? null : 'overview',
  }
  if (page.kind === 'overview') {
    return [root, { label: 'Обзор', pageId: null }]
  }
  if (page.kind === 'volume') {
    return [
      root,
      { label: 'Тома', pageId: null },
      { label: `Том ${page.order}. ${page.title}`, pageId: null },
    ]
  }
  if (page.kind === 'section') {
    const parent = page.parentId ? pagesById.get(page.parentId) : undefined
    const crumbs: Crumb[] = [root, { label: 'Тома', pageId: null }]
    if (parent) crumbs.push({ label: `Том ${parent.order}. ${parent.title}`, pageId: parent.id })
    crumbs.push({ label: `${page.code} · ${page.title}`, pageId: null })
    return crumbs
  }
  if (page.group === 'helpers') {
    const group = subgroupLabel(page.subgroup)
    const crumbs: Crumb[] = [root, { label: 'Справочники', pageId: null }]
    if (group) crumbs.push({ label: group, pageId: null })
    crumbs.push({ label: page.navTitle, pageId: null })
    return crumbs
  }
  return [root, { label: 'Процессы', pageId: null }, { label: page.navTitle, pageId: null }]
}

export interface NavItem {
  page: Page
  children: Page[]
}

export interface NavGroup {
  id: PageGroup
  label: string
  items: NavItem[]
}

const byOrder = (a: Page, b: Page) => a.order - b.order

/** Дерево канона для левого сайдбара. Дети показываются у активной ветки. */
export function buildNavGroups(pages: readonly Page[]): NavGroup[] {
  const volumes = pages
    .filter((page) => page.group === 'volumes' && page.parentId === null)
    .sort(byOrder)
    .map((page) => ({
      page,
      children: pages
        .filter((child) => child.parentId === page.id)
        .sort(byOrder),
    }))

  const helperOrder = (page: Page) => HELPER_ORDER[page.subgroup ?? ''] ?? 9
  const helpers = pages
    .filter((page) => page.group === 'helpers' && page.parentId === null)
    .slice()
    .sort((a, b) => helperOrder(a) - helperOrder(b))
    .map((page) => ({ page, children: [] }))

  const processes = pages
    .filter((page) => page.group === 'processes' && page.parentId === null)
    .sort(byOrder)
    .map((page) => ({ page, children: [] }))

  return [
    { id: 'volumes', label: GROUP_LABELS.volumes, items: volumes },
    { id: 'helpers', label: GROUP_LABELS.helpers, items: helpers },
    { id: 'processes', label: GROUP_LABELS.processes, items: processes },
  ]
}

export const NAV_GROUPS: NavGroup[] = buildNavGroups(PAGES)

export const ALL_PAGE_IDS: ReadonlySet<string> = new Set(PAGES.map((page) => page.id))
