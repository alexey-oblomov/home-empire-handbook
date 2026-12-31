import { useCallback, useEffect, useState } from 'react'
import {
  ALL_PAGE_IDS,
  buildBreadcrumbs,
  finalHref,
  parseRoute,
  uchensHref,
  variantHref,
  type Route,
} from './domain/navigation'
import { DEFAULT_BOOKMARKS, getBookmarkedPages, getPage, mustGetPage } from './domain/model'
import {
  FULL_ALL_PAGE_IDS,
  FULL_PAGE_BY_ID,
  getFullBookmarkedPages,
  getFullPage,
  mustGetFullPage,
} from './domain/full-model'
import {
  loadBookmarks,
  saveBookmarks,
  toggleBookmark,
  type StorageLike,
} from './domain/bookmarks'
import { VARIANTS, findVariant, type VariantDef } from './domain/variants'
import { Icon } from './components/icons'
import { VariantView } from './variants'
import { FINAL_DEFAULT_PAGE_ID, FinalCandidate } from './final/FinalCandidate'
import { UchensScreen } from './uchens/UchensScreen'

function browserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function useRoute(): Route {
  const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '#' : window.location.hash))
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return parseRoute(hash)
}

/** Закладки общие: валидны и id среза, и id полного канона. */
const BOOKMARK_PAGE_IDS: ReadonlySet<string> = new Set([...ALL_PAGE_IDS, ...FULL_ALL_PAGE_IDS])

function useBookmarks(): [string[], (pageId: string) => void] {
  const [ids, setIds] = useState<string[]>(() =>
    loadBookmarks(browserStorage(), BOOKMARK_PAGE_IDS, DEFAULT_BOOKMARKS),
  )
  useEffect(() => {
    saveBookmarks(browserStorage(), ids)
  }, [ids])
  const toggle = useCallback((pageId: string) => {
    setIds((current) => toggleBookmark(current, pageId))
  }, [])
  return [ids, toggle]
}

function PrototypeLab({
  variant,
  pageId,
  bookmarks,
  onToggleBookmark,
}: {
  variant: VariantDef
  pageId: string | null
  bookmarks: string[]
  onToggleBookmark: (pageId: string) => void
}) {
  const page = getPage(pageId) ?? mustGetPage(variant.previewPageId)
  const index = VARIANTS.findIndex((item) => item.id === variant.id)
  const previous = index > 0 ? VARIANTS[index - 1] : undefined
  const next = index >= 0 && index < VARIANTS.length - 1 ? VARIANTS[index + 1] : undefined
  useEffect(() => {
    document.title = `${page.navTitle} · ${variant.name} · Хэндбук`
  }, [page.navTitle, variant.name])
  return (
    <div className="lab">
      <header className="labbar">
        <a className="labbar__back" href="#/">
          <Icon name="arrowLeft" size={14} />
          Главная
        </a>
        <span className="labbar__badge">прототип</span>
        <label className="labbar__select">
          <span className="visually-hidden">Вариант</span>
          <select
            value={variant.id}
            onChange={(event) => {
              const nextVariant = findVariant(event.target.value)
              if (nextVariant) window.location.hash = variantHref(nextVariant.id, page.id)
            }}
            aria-label="Вариант прототипа"
          >
            {VARIANTS.map((item) => (
              <option value={item.id} key={item.id}>
                {item.id} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <span className="labbar__page">{page.navTitle}</span>
        <a className="labbar__final" href={finalHref(page.id)}>
          Хэндбук
        </a>
        <nav className="labbar__nav" aria-label="Соседние варианты">
          {previous ? (
            <a href={variantHref(previous.id, page.id)} title={`${previous.id} · ${previous.name}`}>
              <Icon name="chevronLeft" size={14} />
            </a>
          ) : (
            <span className="labbar__nav-disabled">
              <Icon name="chevronLeft" size={14} />
            </span>
          )}
          <span className="labbar__counter">
            {index + 1} / {VARIANTS.length}
          </span>
          {next ? (
            <a href={variantHref(next.id, page.id)} title={`${next.id} · ${next.name}`}>
              <Icon name="chevronRight" size={14} />
            </a>
          ) : (
            <span className="labbar__nav-disabled">
              <Icon name="chevronRight" size={14} />
            </span>
          )}
        </nav>
      </header>
      <div className="lab__stage" key={`${variant.id}:${page.id}`}>
        <VariantView
          variant={variant}
          page={page}
          breadcrumbs={buildBreadcrumbs(page)}
          bookmarks={bookmarks}
          bookmarkedPages={getBookmarkedPages(bookmarks)}
          onToggleBookmark={onToggleBookmark}
          scope={`main-${variant.id}`}
          interactive
        />
      </div>
    </div>
  )
}

function FinalLab({
  pageId,
  bookmarks,
  onToggleBookmark,
}: {
  pageId: string | null
  bookmarks: string[]
  onToggleBookmark: (pageId: string) => void
}) {
  const page = getFullPage(pageId) ?? mustGetFullPage(FINAL_DEFAULT_PAGE_ID)
  useEffect(() => {
    document.title = `${page.navTitle} · Хэндбук`
  }, [page.navTitle])
  return (
    <div className="lab final-lab">
      <header className="labbar final-labbar">
        <span className="labbar__page">{page.navTitle}</span>
        <nav className="labbar__final-nav" aria-label="Разделы хэндбука">
          <a href={finalHref('overview')}>Обзор и атлас</a>
          <a href={finalHref('sec31')}>Чтение 3.1</a>
          <a href={uchensHref()}>Учения</a>
        </nav>
      </header>
      <div className="lab__stage" key={page.id}>
        <FinalCandidate
          page={page}
          breadcrumbs={buildBreadcrumbs(page, FULL_PAGE_BY_ID)}
          bookmarks={bookmarks}
          bookmarkedPages={getFullBookmarkedPages(bookmarks)}
          onToggleBookmark={onToggleBookmark}
          scope="main-final"
        />
      </div>
    </div>
  )
}

export default function App() {
  const route = useRoute()
  const [bookmarks, toggleBookmarkAndStore] = useBookmarks()

  if (route.screen === 'final') {
    return (
      <FinalLab
        pageId={route.pageId}
        bookmarks={bookmarks}
        onToggleBookmark={toggleBookmarkAndStore}
      />
    )
  }
  if (route.screen === 'uchens') {
    return <UchensScreen fileId={route.fileId} />
  }
  const variant = findVariant(route.variantId)
  if (!variant) {
    return (
      <FinalLab
        pageId="overview"
        bookmarks={bookmarks}
        onToggleBookmark={toggleBookmarkAndStore}
      />
    )
  }
  return (
    <PrototypeLab
      variant={variant}
      pageId={route.pageId}
      bookmarks={bookmarks}
      onToggleBookmark={toggleBookmarkAndStore}
    />
  )
}
