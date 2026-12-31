import { useState, type ReactNode } from 'react'
import {
  BookmarkButton,
  BookmarkList,
  Breadcrumbs,
  DocBody,
  PageMeta,
} from '../components/shared'
import { NavTree, QuickLinks } from '../components/prototype-shared'
import { Icon } from '../components/icons'
import { kindLabel, pageHref } from '../domain/navigation'
import { ART_HEIGHT, ART_WIDTH, artSrcSet, assetUrl } from '../domain/assets'
import { PAGES, SAMPLE } from '../domain/model'
import { formatPeople, formatUpdated } from '../domain/text'
import type { VariantProps } from './types'

function ImageMeta({ page }: { page: VariantProps['page'] }): ReactNode {
  return (
    <p className="meta-line">
      <span>{page.owner ?? 'владелец не указан'}</span>
      <span aria-hidden="true">·</span>
      <span>{formatUpdated(page.updated) ?? 'дата не указана'}</span>
    </p>
  )
}

export function V16Archive(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v16" data-variant={variant.id}>
      <aside className="v16__side" data-part="sidebar">
        <a className="v16__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v16__brand-mark">
            <Icon name="folder" size={20} />
          </span>
          <span>
            <strong>Архив</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Отложено"
          layout="cards"
          className="v16__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v16__main" data-part="content">
        <header className="v16__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v16__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v16__scroll v-scroll">
          <article className="v16__article">
            <header className="v16__case">
              <div className="v16__file">
                <span>ДЕЛО</span>
                <strong>{page.code}</strong>
                <span className="v16__stamp">фрагмент</span>
              </div>
              <p className="v16__kicker">{kindLabel(page)}</p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <ImageMeta page={page} />
            </header>
            <QuickLinks
              variantId={variant.id}
              title="См. также"
              layout="cards"
              className="v16__quick"
            />
            <div className="v16__paper">
              <DocBody page={page} scope={scope} />
            </div>
          </article>
        </div>
      </main>
    </div>
  )
}

export function V17Chancellery(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v17" data-variant={variant.id}>
      <aside className="v17__side" data-part="sidebar">
        <a className="v17__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v17__brand-mark">ДИ</span>
          <span>
            <strong>Канцелярия</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="На контроле"
          layout="list"
          className="v17__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v17__main" data-part="content">
        <div className="v17__scroll v-scroll">
          <article className="v17__sheet">
            <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v17__crumbs" />
            <header className="v17__head">
              <div className="v17__crest" aria-hidden="true">
                <span>ДИ</span>
              </div>
              <p className="v17__kicker">Домашняя империя · Хэндбук</p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <div className="v17__rule" aria-hidden="true" />
              <div className="v17__meta-row">
                <PageMeta page={page} />
                <BookmarkButton
                  page={page}
                  active={bookmarks.includes(page.id)}
                  onToggle={onToggleBookmark}
                  showLabel
                  onLabel="На контроле"
                  offLabel="На контроль"
                />
              </div>
            </header>
            <QuickLinks
              variantId={variant.id}
              title="Выписки"
              layout="cards"
              className="v17__quick"
            />
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}

export function V18Museum(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const art =
    page.id === 'overview'
      ? SAMPLE.art['island']
      : page.id === 'vol03' || page.parentId === 'vol03'
        ? SAMPLE.art['residence']
        : undefined
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const shownArt = art && failedSrc !== art.src ? art : undefined
  return (
    <div className="variant v18" data-variant={variant.id}>
      <aside className="v18__side" data-part="sidebar">
        <a className="v18__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v18__brand-mark">ДИ</span>
          <span>
            <strong>Музей империи</strong>
            <small>Хэндбук · залы и документы</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Избранные залы"
          layout="cards"
          className="v18__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v18__main" data-part="content">
        <header className="v18__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v18__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v18__scroll v-scroll">
          <section
            className={`v18__hero${shownArt ? '' : ' v18__hero--fallback'}`}
            data-code={page.code}
          >
            {shownArt ? (
              <img
                className="v18__hero-img"
                src={assetUrl(shownArt.src)}
                srcSet={artSrcSet(shownArt.src)}
                sizes="(min-width: 1200px) 1160px, (min-width: 760px) calc(100vw - 280px), 100vw"
                width={shownArt.width ?? ART_WIDTH}
                height={shownArt.height ?? ART_HEIGHT}
                decoding="async"
                alt=""
                onError={() => setFailedSrc(shownArt.src)}
              />
            ) : null}
            <div className="v18__hero-shade" aria-hidden="true" />
            <div className="v18__hero-copy">
              <p className="v18__eyebrow">
                {kindLabel(page)} · {page.code}
              </p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <ImageMeta page={page} />
            </div>
            {shownArt ? <span className="v18__caption">{shownArt.caption}</span> : null}
          </section>
          <div className="v18__reading">
            <QuickLinks
              variantId={variant.id}
              title="Залы"
              layout="cards"
              className="v18__quick"
            />
            <DocBody page={page} scope={scope} />
          </div>
        </div>
      </main>
    </div>
  )
}

type CatalogFilter = 'all' | 'volumes' | 'helpers' | 'processes'

const CATALOG_FILTERS: readonly { id: CatalogFilter; label: string }[] = [
  { id: 'all', label: 'Всё' },
  { id: 'volumes', label: 'Тома' },
  { id: 'helpers', label: 'Справочники' },
  { id: 'processes', label: 'Процессы' },
]

function CatalogHome({ variantId }: { variantId: string }): ReactNode {
  const [filter, setFilter] = useState<CatalogFilter>('all')
  const cards = PAGES.filter((page) => page.kind !== 'overview' && (filter === 'all' || page.group === filter))
  return (
    <section className="v19__catalog" aria-label="Картотека">
      <header className="v19__catalog-head">
        <div>
          <p className="v19__eyebrow">Ящик картотеки</p>
          <h2>Все документы среза</h2>
        </div>
        <div className="v19__filters" role="group" aria-label="Фильтр карточек">
          {CATALOG_FILTERS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={filter === item.id ? 'is-active' : ''}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>
      <div className="v19__cards">
        {cards.map((page) => (
          <a className="v19__card" href={pageHref(variantId, page.id)} key={page.id}>
            <span className="v19__card-code">{page.code}</span>
            <span className="v19__card-kind">{kindLabel(page)}</span>
            <strong>{page.navTitle}</strong>
            <span className="v19__card-meta">
              {page.owner ?? 'владелец не указан'}
              {page.updated ? ` · ${formatUpdated(page.updated)}` : ''}
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}

export function V19CardFile(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const overview = page.id === 'overview'
  return (
    <div className="variant v19" data-variant={variant.id}>
      <aside className="v19__side" data-part="sidebar">
        <a className="v19__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v19__brand-mark">
            <Icon name="file" size={20} />
          </span>
          <span>
            <strong>Картотека</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Отложенные карточки"
          layout="cards"
          className="v19__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v19__main" data-part="content">
        <header className="v19__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v19__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v19__scroll v-scroll">
          <article className="v19__article">
            <header className="v19__head">
              <p className="v19__eyebrow">
                {kindLabel(page)} · {page.code}
              </p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <ImageMeta page={page} />
            </header>
            <QuickLinks
              variantId={variant.id}
              title="Быстрый доступ"
              layout="chips"
              className="v19__quick"
            />
            {overview ? <CatalogHome variantId={variant.id} /> : null}
            <div className="v19__document">
              <div className="v19__document-tab" aria-hidden="true">
                {page.code} · {page.navTitle}
              </div>
              <DocBody page={page} scope={scope} />
            </div>
          </article>
        </div>
      </main>
    </div>
  )
}

export function V20NightArchive(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v20" data-variant={variant.id}>
      <aside className="v20__side" data-part="sidebar">
        <a className="v20__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v20__brand-mark">ДИ</span>
          <span>
            <strong>ДОМАШНЯЯ ИМПЕРИЯ</strong>
            <small>Хэндбук</small>
          </span>
        </a>
        <section className="v20__shelf" data-part="bookmarks" aria-label="Закладки">
          <header className="v20__shelf-head">
            <span>Закреплено</span>
            <span>{bookmarkedPages.length}</span>
          </header>
          {bookmarkedPages.length === 0 ? (
            <p className="v20__empty">Пока пусто. Отметь страницу звездой.</p>
          ) : (
            <ul className="v20__pinned">
              {bookmarkedPages.map((item) => (
                <li key={item.id}>
                  <a href={pageHref(variant.id, item.id)}>
                    <span className="v20__pinned-code">{item.code}</span>
                    <span>{item.navTitle}</span>
                  </a>
                  <button
                    type="button"
                    aria-label={`Убрать «${item.navTitle}» из закладок`}
                    onClick={() => onToggleBookmark(item.id)}
                  >
                    <Icon name="close" size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v20__main" data-part="content">
        <header className="v20__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v20__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v20__scroll v-scroll">
          <article className="v20__article">
            <header className="v20__head">
              <p className="v20__eyebrow">
                {kindLabel(page)} · {page.code}
              </p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <p className="v20__meta">
                <span>{page.owner ?? 'владелец не указан'}</span>
                <span aria-hidden="true">·</span>
                <span>{formatUpdated(page.updated) ?? 'дата не указана'}</span>
                {page.people !== null ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatPeople(page.people)} человек</span>
                  </>
                ) : null}
              </p>
            </header>
            <QuickLinks
              variantId={variant.id}
              title="Быстрые переходы"
              layout="cards"
              className="v20__quick"
            />
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}
