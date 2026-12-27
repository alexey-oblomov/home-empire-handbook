import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ALL_PAGE_IDS,
  buildBreadcrumbs,
  finalHref,
  parseRoute,
  uchensHref,
  variantHref,
  type Route,
} from './domain/navigation'
import { DEFAULT_BOOKMARKS, getBookmarkedPages, getPage, SAMPLE, mustGetPage } from './domain/model'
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
import { FAMILIES, VARIANTS, findVariant, type VariantDef, type VariantFamily } from './domain/variants'
import { ScaledFrame } from './components/shared'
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

function GalleryThumb({
  variant,
  bookmarks,
  onToggleBookmark,
}: {
  variant: VariantDef
  bookmarks: string[]
  onToggleBookmark: (pageId: string) => void
}) {
  const page = mustGetPage(variant.previewPageId)
  const ref = useRefInert()
  return (
    <div className="gallery-thumb" ref={ref} aria-hidden="true">
      <ScaledFrame>
        <VariantView
          variant={variant}
          page={page}
          breadcrumbs={buildBreadcrumbs(page)}
          bookmarks={bookmarks}
          bookmarkedPages={getBookmarkedPages(bookmarks)}
          onToggleBookmark={onToggleBookmark}
          scope={`thumb-${variant.id}`}
          interactive={false}
        />
      </ScaledFrame>
    </div>
  )
}

function useRefInert() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.setAttribute('inert', '')
  }, [])
  return ref
}

function Gallery({
  bookmarks,
  onToggleBookmark,
}: {
  bookmarks: string[]
  onToggleBookmark: (pageId: string) => void
}) {
  const [family, setFamily] = useState<VariantFamily | 'all'>('all')
  useEffect(() => {
    document.title = 'Хэндбук · прототипы'
  }, [])
  const visible = family === 'all' ? VARIANTS : VARIANTS.filter((variant) => variant.family === family)
  return (
    <div className="gallery">
      <header className="gallery__hero">
        <div className="gallery__hero-inner">
          <p className="gallery__eyebrow">Домашняя империя · Хэндбук</p>
          <h1>
            Один канон.
            <br />
            <em>Двадцать</em> прототипов.
          </h1>
          <div className="gallery__hero-row">
            <p className="gallery__lede">
              Все варианты читают один и тот же фрагмент канона. Меняются только навигация, ритм и
              характер. Открывай прототип и смотри, как он ведёт себя на живых документах.
            </p>
            <dl className="gallery__stats">
              <div>
                <dt>вариантов</dt>
                <dd>{VARIANTS.length}</dd>
              </div>
              <div>
                <dt>страниц в срезе</dt>
                <dd>{SAMPLE.sample.pages}</dd>
              </div>
              <div>
                <dt>томов</dt>
                <dd>{SAMPLE.sample.volumes}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="gallery__rule" aria-hidden="true" />
      </header>

      <div className="gallery__main">
        <section className="final-banner" aria-label="Итоговая сборка">
          <div className="final-banner__copy">
            <p className="final-banner__eyebrow">Итоговая сборка</p>
            <h2 className="final-banner__title">Один экран из выбранных элементов</h2>
          </div>
          <div className="final-banner__links">
            <a href={finalHref('overview')}>Обзор и атлас</a>
            <a href={finalHref('sec31')}>Чтение 3.1</a>
          </div>
        </section>

        <section className="final-banner" aria-label="Учения">
          <div className="final-banner__copy">
            <p className="final-banner__eyebrow">Аудит и учения</p>
            <h2 className="final-banner__title">Материалы кампании учений</h2>
          </div>
          <div className="final-banner__links">
            <a href={uchensHref()}>Открыть учения</a>
          </div>
        </section>

        <div className="gallery__filters" role="group" aria-label="Семейство вариантов">
          <button
            type="button"
            className={family === 'all' ? 'is-active' : ''}
            aria-pressed={family === 'all'}
            onClick={() => setFamily('all')}
          >
            Все <span>{VARIANTS.length}</span>
          </button>
          {FAMILIES.map((item) => (
            <button
              type="button"
              key={item.id}
              className={family === item.id ? 'is-active' : ''}
              aria-pressed={family === item.id}
              onClick={() => setFamily(item.id)}
            >
              {item.label}{' '}
              <span>{VARIANTS.filter((variant) => variant.family === item.id).length}</span>
            </button>
          ))}
        </div>

        <section className="gallery__grid" aria-label="Прототипы">
          {visible.map((variant) => (
            <article className="gallery-card" key={variant.id} data-family={variant.family}>
              <div className="gallery-card__preview">
                <GalleryThumb
                  variant={variant}
                  bookmarks={bookmarks}
                  onToggleBookmark={onToggleBookmark}
                />
                <a
                  className="gallery-card__preview-link"
                  href={variantHref(variant.id, variant.previewPageId)}
                  aria-label={`Открыть прототип ${variant.id} «${variant.name}»`}
                />
              </div>
              <div className="gallery-card__body">
                <div className="gallery-card__topline">
                  <span className="gallery-card__number">{variant.id}</span>
                  <span className="gallery-card__family">
                    {FAMILIES.find((item) => item.id === variant.family)?.label}
                  </span>
                  <span className="gallery-card__palette" aria-hidden="true">
                    {variant.palette.map((color) => (
                      <span key={color} style={{ backgroundColor: color }} />
                    ))}
                  </span>
                </div>
                <h2>
                  <a href={variantHref(variant.id, variant.previewPageId)}>{variant.name}</a>
                </h2>
                <p className="gallery-card__tagline">{variant.tagline}</p>
                <p className="gallery-card__summary">{variant.summary}</p>
                <ul className="gallery-card__highlights" aria-label="Что смотреть">
                  {variant.highlights.map((highlight) => (
                    <li key={highlight}>{highlight}</li>
                  ))}
                </ul>
                <div className="gallery-card__footer">
                  <span>
                    {mustGetPage(variant.previewPageId).navTitle}
                  </span>
                  <a href={variantHref(variant.id, variant.previewPageId)}>
                    Открыть прототип <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </article>
          ))}
        </section>

        <footer className="gallery__footer">
          <span>Один срез канона · 31 страница</span>
          <span>Закладки общие для всех прототипов</span>
          <span>Канон остаётся в Обсидиане</span>
        </footer>
      </div>
    </div>
  )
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
          Все варианты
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
          Сборка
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
    document.title = `${page.navTitle} · Итоговая сборка · Хэндбук`
  }, [page.navTitle])
  return (
    <div className="lab final-lab">
      <header className="labbar final-labbar">
        <a className="labbar__back" href="#/">
          <Icon name="arrowLeft" size={14} />
          Все варианты
        </a>
        <span className="labbar__badge">сборка</span>
        <span className="labbar__page">{page.navTitle}</span>
        <nav className="labbar__final-nav" aria-label="Разделы сборки">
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

  if (route.screen === 'gallery') {
    return <Gallery bookmarks={bookmarks} onToggleBookmark={toggleBookmarkAndStore} />
  }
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
    return <Gallery bookmarks={bookmarks} onToggleBookmark={toggleBookmarkAndStore} />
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
