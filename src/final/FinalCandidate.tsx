import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookmarkButton,
  BookmarkList,
  Breadcrumbs,
  DocBody,
  LocalToc,
  PageMeta,
  QuickLinks,
} from '../components/shared'
import { Icon } from '../components/icons'
import { finalHref, kindLabel, type Crumb } from '../domain/navigation'
import { type Page } from '../domain/model'
import { ART_HEIGHT, ART_WIDTH, artSrcSet, assetUrl } from '../domain/assets'
import { getFullQuickLinkPages } from '../domain/full-model'
import { formatUpdated } from '../domain/text'
import { heroArtForFull } from './full-hero-art'
import { FullNavTree } from './FullNavTree'
import { AtlasBlock } from './AtlasBlock'

/** Страница, которая открывается по адресу `#/final` без указания страницы. */
export const FINAL_DEFAULT_PAGE_ID = 'sec31'

export interface FinalCandidateProps {
  page: Page
  breadcrumbs: Crumb[]
  bookmarks: string[]
  bookmarkedPages: Page[]
  onToggleBookmark: (pageId: string) => void
  scope: string
}

/**
 * Гибридная сборка выбранных элементов: сайдбар «Кодекса», hero «Музея»,
 * вкладки «Панели задач», разворот «Справочника-разворота» с чтением
 * «Конспекта» и атлас на обзоре. Все ссылки внутри — `#/final/…`.
 */
export function FinalCandidate({
  page,
  breadcrumbs,
  bookmarks,
  bookmarkedPages,
  onToggleBookmark,
  scope,
}: FinalCandidateProps): ReactNode {
  const art = heroArtForFull(page)
  const [artFailed, setArtFailed] = useState(false)
  useEffect(() => {
    setArtFailed(false)
  }, [page.id, art?.src])
  const shownArt = art && !artFailed ? art : null
  const scrollRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const element = scrollRef.current
    if (element) element.scrollTop = 0
  }, [page.id])
  const kind = kindLabel(page)
  const eyebrow = page.code && page.code !== kind ? `${kind} · ${page.code}` : kind
  const overview = page.id === 'overview'
  const isPinned = bookmarks.includes(page.id)
  // Закреплённые вкладки по порядку; текущая незакреплённая — в конец.
  const tabs = bookmarkedPages.some((item) => item.id === page.id)
    ? bookmarkedPages
    : [...bookmarkedPages, page]

  const activeTabRef = useRef<HTMLAnchorElement | null>(null)
  useEffect(() => {
    const element = activeTabRef.current
    if (element && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [page.id, bookmarks])

  return (
    <div className="final">
      <aside className="final__side" data-part="sidebar">
        <a className="final__brand" href={finalHref('overview')}>
          <span className="final__brand-mark">ДИ</span>
          <span>
            <strong>Домашняя империя</strong>
            <small>Хэндбук</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId="final"
          onToggle={onToggleBookmark}
          title="Избранное"
          layout="list"
          className="final__bookmarks"
          hrefForPage={finalHref}
        />
        <div className="final__nav">
          <FullNavTree currentPageId={page.id} />
        </div>
      </aside>

      <main className="final__main" data-part="content">
        <div className="final__scroll v-scroll" ref={scrollRef}>
          <Breadcrumbs
            crumbs={breadcrumbs}
            variantId="final"
            className="final__crumbs"
            hrefForPage={finalHref}
          />

          <section
            className={`final__hero${shownArt ? '' : ' final__hero--fallback'}`}
            data-code={page.code}
          >
            {shownArt ? (
              <img
                className="final__hero-img"
                src={assetUrl(shownArt.src)}
                srcSet={artSrcSet(shownArt.src)}
                sizes="(min-width: 1200px) 1160px, (min-width: 760px) calc(100vw - 280px), 100vw"
                width={shownArt.width ?? ART_WIDTH}
                height={shownArt.height ?? ART_HEIGHT}
                decoding="async"
                alt=""
                onError={() => setArtFailed(true)}
              />
            ) : null}
            <div className="final__hero-shade" aria-hidden="true" />
            <div className="final__hero-copy">
              <p className="final__eyebrow">{eyebrow}</p>
              <h1 tabIndex={-1} data-page-heading="">
                {page.heading}
              </h1>
              <p className="final__hero-meta">
                <span>{page.owner ?? 'владелец не указан'}</span>
                <span aria-hidden="true">·</span>
                <span>обновлён {formatUpdated(page.updated) ?? '—'}</span>
              </p>
            </div>
            <BookmarkButton
              page={page}
              active={isPinned}
              onToggle={onToggleBookmark}
              className="final__star"
            />
            {shownArt ? <span className="final__caption">{shownArt.caption}</span> : null}
          </section>

          <nav className="final__tabs" aria-label="Закреплённые страницы">
            <ul className="final__tabs-list">
              {tabs.map((tab) => {
                const pinned = bookmarks.includes(tab.id)
                const active = tab.id === page.id
                return (
                  <li key={tab.id} className={`final__tab${active ? ' is-active' : ''}`}>
                    <a
                      id={`final-tab-${tab.id}`}
                      ref={active ? activeTabRef : undefined}
                      className="final__tab-link"
                      href={finalHref(tab.id)}
                      aria-current={active ? 'page' : undefined}
                    >
                      <span className="final__tab-code">{tab.code}</span>
                      {tab.navTitle}
                    </a>
                    {pinned ? (
                      <button
                        type="button"
                        className="final__tab-close"
                        aria-label={`Снять с закрепления «${tab.navTitle}»`}
                        onClick={() => {
                          const remaining = tabs
                            .map((item) => item.id)
                            .filter((id) => id !== tab.id)
                          const focusId = tab.id === page.id ? (remaining[0] ?? page.id) : page.id
                          onToggleBookmark(tab.id)
                          window.setTimeout(() => {
                            document.getElementById(`final-tab-${focusId}`)?.focus()
                          }, 0)
                        }}
                      >
                        <Icon name="close" size={12} />
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </nav>

          {overview ? <AtlasBlock currentPageId={page.id} hrefForPage={finalHref} /> : null}

          <div className="final__spread">
            <aside className="final__fields">
              <section className="final__context" aria-label="Контекст страницы">
                <header className="final__context-head">
                  <span>Контекст</span>
                  <span>{page.code}</span>
                </header>
                <PageMeta page={page} />
              </section>
              <LocalToc page={page} scope={scope} className="final__toc" />
              <QuickLinks
                variantId="final"
                pages={getFullQuickLinkPages()}
                title="Быстрые переходы"
                layout="list"
                className="final__quick"
                hrefForPage={finalHref}
              />
            </aside>
            <article className="final__article">
              <DocBody page={page} scope={scope} />
            </article>
          </div>
        </div>
      </main>
    </div>
  )
}
