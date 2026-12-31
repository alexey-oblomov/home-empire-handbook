import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookmarkButton,
  BookmarkList,
  Breadcrumbs,
  DocBody,
  LocalToc,
  PageMeta,
} from '../components/shared'
import { NavTree, QuickLinks } from '../components/prototype-shared'
import { Icon } from '../components/icons'
import { kindLabel, pageHref } from '../domain/navigation'
import { PAGES } from '../domain/model'
import { formatUpdated } from '../domain/text'
import type { VariantProps } from './types'

function WorkMeta({ page }: { page: VariantProps['page'] }): ReactNode {
  return (
    <p className="meta-line">
      <span>{page.owner ?? 'владелец не указан'}</span>
      <span aria-hidden="true">·</span>
      <span>{formatUpdated(page.updated) ?? 'дата не указана'}</span>
    </p>
  )
}

export function V11Dispatcher(props: VariantProps): ReactNode {
  const {
    variant,
    page,
    breadcrumbs,
    bookmarks,
    bookmarkedPages,
    onToggleBookmark,
    scope,
    interactive,
  } = props
  return (
    <div className="variant v11" data-variant={variant.id}>
      <aside className="v11__side" data-part="sidebar">
        <a className="v11__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v11__brand-mark">
            <Icon name="terminal" size={18} />
          </span>
          <span>
            <strong>ДИСПЕТЧЕРСКАЯ</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Закреплено"
          layout="chips"
          className="v11__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v11__main" data-part="content">
        <header className="v11__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v11__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v11__scroll v-scroll">
          <header className="v11__head">
            <p className="v11__eyebrow">
              {kindLabel(page)} · {page.code}
            </p>
            <h1 tabIndex={-1}>{page.heading}</h1>
            <WorkMeta page={page} />
          </header>
          <section className="v11__context" aria-label="Контекст страницы">
            <div className="v11__context-title">
              <span>Контекст</span>
              <span>{page.code}</span>
            </div>
            <div className="v11__context-grid">
              <PageMeta page={page} />
              <LocalToc
                page={page}
                scope={scope}
                title="Подразделы"
                interactive={interactive}
              />
            </div>
          </section>
          <QuickLinks
            variantId={variant.id}
            title="Быстрый доступ"
            layout="cards"
            className="v11__quick"
          />
          <DocBody page={page} scope={scope} />
        </div>
      </main>
    </div>
  )
}

export function V12Journal(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v12" data-variant={variant.id}>
      <aside className="v12__side" data-part="sidebar">
        <a className="v12__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v12__brand-mark">
            <Icon name="compass" size={22} />
          </span>
          <span>
            <strong>Бортовой журнал</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Записи журнала"
          layout="cards"
          className="v12__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v12__main" data-part="content">
        <header className="v12__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v12__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v12__scroll v-scroll">
          <header className="v12__cover">
            <p className="v12__eyebrow">
              <span>Курс</span>
              <span>{kindLabel(page)} · {page.code}</span>
            </p>
            <h1 tabIndex={-1}>{page.heading}</h1>
            <WorkMeta page={page} />
          </header>
          <div className="v12__sheet">
            <QuickLinks
              variantId={variant.id}
              title="Соседние точки курса"
              layout="chips"
              className="v12__quick"
            />
            <DocBody page={page} scope={scope} />
          </div>
        </div>
      </main>
    </div>
  )
}

function TerminalPalette({
  variantId,
  onClose,
}: {
  variantId: string
  onClose: () => void
}): ReactNode {
  const [query, setQuery] = useState('')
  const panelRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const focusables = [...panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )]
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    panel.addEventListener('keydown', trapTab)
    return () => panel.removeEventListener('keydown', trapTab)
  }, [])
  const normalized = query.trim().toLowerCase()
  const results = PAGES.filter((page) => {
    if (!normalized) return true
    return `${page.navTitle} ${page.heading} ${page.code}`.toLowerCase().includes(normalized)
  }).slice(0, 8)
  return (
    <div className="v13__palette" role="dialog" aria-modal="true" aria-label="Палитра команд">
      <div className="v13__palette-panel" ref={panelRef}>
        <div className="v13__palette-head">
          <span>handbook://</span>
          <button type="button" onClick={onClose} aria-label="Закрыть палитру">
            esc
          </button>
        </div>
        <input
          className="v13__palette-input"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && results[0]) {
              window.location.hash = pageHref(variantId, results[0].id)
              onClose()
            }
          }}
          placeholder="Куда идти? Например, резиденция"
          aria-label="Поиск страницы"
        />
        <ul className="v13__palette-list">
          {results.map((page) => (
            <li key={page.id}>
              <a href={pageHref(variantId, page.id)} onClick={onClose}>
                <span>{page.code}</span>
                {page.navTitle}
              </a>
            </li>
          ))}
          {results.length === 0 ? <li className="v13__palette-empty">Ничего не найдено</li> : null}
        </ul>
      </div>
    </div>
  )
}

export function V13Terminal(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope, interactive } = props
  const [paletteOpen, setPaletteOpen] = useState(false)
  const commandRef = useRef<HTMLButtonElement | null>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)

  const openPalette = () => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPaletteOpen(true)
  }
  const closePalette = () => setPaletteOpen(false)

  useEffect(() => {
    if (wasOpen.current && !paletteOpen) {
      const target = previousFocus.current ?? commandRef.current
      target?.focus()
    }
    wasOpen.current = paletteOpen
  }, [paletteOpen])

  useEffect(() => {
    if (!interactive) return
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (paletteOpen) closePalette()
        else openPalette()
      } else if (event.key === 'Escape' && paletteOpen) {
        closePalette()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [interactive, paletteOpen])

  return (
    <div className="variant v13" data-variant={variant.id}>
      <aside className="v13__side" data-part="sidebar">
        <a className="v13__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v13__prompt">~</span>
          <span>
            <strong>handbook://</strong>
            <small>домашняя-империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="PINNED"
          layout="list"
          className="v13__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v13__main" data-part="content">
        <header className="v13__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v13__crumbs" />
          <div className="v13__tools">
            <button
              ref={commandRef}
              type="button"
              className="v13__command"
              onClick={openPalette}
              aria-label="Открыть палитру команд"
            >
              <span>Ctrl K</span>
              <span>найти</span>
            </button>
            <BookmarkButton
              page={page}
              active={bookmarks.includes(page.id)}
              onToggle={onToggleBookmark}
            />
          </div>
        </header>
        <div className="v13__scroll v-scroll">
          <header className="v13__head">
            <p className="v13__eyebrow">
              $ cat {page.code} · {kindLabel(page)}
            </p>
            <h1 tabIndex={-1}>{page.heading}</h1>
            <WorkMeta page={page} />
          </header>
          <QuickLinks
            variantId={variant.id}
            title="goto"
            layout="list"
            className="v13__quick"
          />
          <DocBody page={page} scope={scope} />
        </div>
      </main>
      {paletteOpen ? (
        <TerminalPalette variantId={variant.id} onClose={closePalette} />
      ) : null}
    </div>
  )
}

export function V14Rail(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const [panel, setPanel] = useState<'nav' | 'bookmarks' | null>(null)
  const togglePanel = (next: 'nav' | 'bookmarks') => {
    setPanel((current) => (current === next ? null : next))
  }
  return (
    <div className="variant v14" data-variant={variant.id}>
      <aside className="v14__side" data-part="sidebar">
        <div className="v14__rail" aria-label="Рельс разделов">
          <a className="v14__rail-brand" href={pageHref(variant.id, 'overview')} aria-label="На обзор">
            <span>ДИ</span>
          </a>
          <button
            type="button"
            className={`v14__rail-btn${panel === 'nav' ? ' is-active' : ''}`}
            aria-label="Разделы хэндбука"
            aria-expanded={panel === 'nav'}
            onClick={() => togglePanel('nav')}
          >
            <Icon name="book" size={20} />
          </button>
          <button
            type="button"
            className={`v14__rail-btn${panel === 'bookmarks' ? ' is-active' : ''}`}
            aria-label="Закладки"
            aria-expanded={panel === 'bookmarks'}
            onClick={() => togglePanel('bookmarks')}
          >
            <Icon name="star" size={20} />
          </button>
          <span className="v14__rail-spacer" />
          <span className="v14__rail-hint">20</span>
        </div>
        {panel ? (
          <div className="v14__flyout">
            <header className="v14__flyout-head">
              <span>{panel === 'nav' ? 'Разделы' : 'Закладки'}</span>
              <button
                type="button"
                aria-label="Закрыть панель"
                onClick={() => setPanel(null)}
              >
                <Icon name="close" size={14} />
              </button>
            </header>
            {panel === 'nav' ? (
              <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
            ) : (
              <BookmarkList
                pages={bookmarkedPages}
                variantId={variant.id}
                onToggle={onToggleBookmark}
                title="Закладки"
                layout="list"
                className="v14__flyout-bookmarks"
              />
            )}
          </div>
        ) : null}
      </aside>
      <main className="v14__main" data-part="content">
        <header className="v14__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v14__crumbs" />
          <div className="v14__tools">
            <details className="v14__fav">
              <summary>
                Закладки <span>{bookmarkedPages.length}</span>
              </summary>
              <BookmarkList
                pages={bookmarkedPages}
                variantId={variant.id}
                onToggle={onToggleBookmark}
                title="Закладки"
                layout="chips"
                className="v14__fav-panel"
              />
            </details>
            <BookmarkButton
              page={page}
              active={bookmarks.includes(page.id)}
              onToggle={onToggleBookmark}
            />
          </div>
        </header>
        <div className="v14__quickbar">
          <QuickLinks
            variantId={variant.id}
            title={null}
            layout="chips"
            className="v14__quick"
          />
        </div>
        <div className="v14__scroll v-scroll">
          <article className="v14__article">
            <header className="v14__head">
              <p className="v14__eyebrow">
                {kindLabel(page)} · {page.code}
              </p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <WorkMeta page={page} />
            </header>
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}

export function V15Tabs(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const tabs = bookmarkedPages.some((item) => item.id === page.id)
    ? bookmarkedPages
    : [page, ...bookmarkedPages]
  return (
    <div className="variant v15" data-variant={variant.id}>
      <aside className="v15__side" data-part="sidebar">
        <a className="v15__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v15__brand-mark">
            <Icon name="columns" size={18} />
          </span>
          <span>
            <strong>Панель задач</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Закладки"
          layout="list"
          className="v15__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v15__main" data-part="content">
        <nav className="v15__tabs" aria-label="Открытые страницы">
          {tabs.map((tab) => (
            <a
              href={pageHref(variant.id, tab.id)}
              key={tab.id}
              className={`v15__tab${tab.id === page.id ? ' is-active' : ''}`}
              aria-current={tab.id === page.id ? 'page' : undefined}
            >
              <span>{tab.code}</span>
              {tab.navTitle}
            </a>
          ))}
        </nav>
        <header className="v15__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v15__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v15__scroll v-scroll">
          <article className="v15__article">
            <header className="v15__head">
              <p className="v15__eyebrow">
                {kindLabel(page)} · {page.code}
              </p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <WorkMeta page={page} />
            </header>
            <QuickLinks
              variantId={variant.id}
              title="Быстрый старт"
              layout="chips"
              className="v15__quick"
            />
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}
