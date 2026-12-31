import type { ReactNode } from 'react'
import {
  BookmarkButton,
  BookmarkList,
  Breadcrumbs,
  DocBody,
  PageMeta,
} from '../components/shared'
import { NavTree, QuickLinks } from '../components/prototype-shared'
import { kindLabel, pageHref } from '../domain/navigation'
import { formatUpdated } from '../domain/text'
import type { VariantProps } from './types'

function MetaLine({ page }: { page: VariantProps['page'] }): ReactNode {
  return (
    <p className="meta-line">
      <span>{page.owner ?? 'владелец не указан'}</span>
      <span aria-hidden="true">·</span>
      <span>обновлён {formatUpdated(page.updated) ?? '—'}</span>
      <span aria-hidden="true">·</span>
      <span>{page.sourcePath}</span>
    </p>
  )
}

export function V01Codex(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v01" data-variant={variant.id}>
      <aside className="v01__side" data-part="sidebar">
        <a className="v01__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v01__brand-mark">ДИ</span>
          <span>
            <strong>Домашняя империя</strong>
            <small>Хэндбук</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Избранное"
          layout="list"
          className="v01__bookmarks"
        />
        <div className="v01__nav">
          <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
        </div>
      </aside>
      <main className="v01__main" data-part="content">
        <div className="v01__scroll v-scroll">
          <div className="v01__sheet">
            <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v01__crumbs" />
            <header className="v01__head">
              <div>
                <p className="v01__kicker">
                  {kindLabel(page)} · {page.code}
                </p>
                <h1 tabIndex={-1}>{page.heading}</h1>
                <MetaLine page={page} />
              </div>
              <BookmarkButton
                page={page}
                active={bookmarks.includes(page.id)}
                onToggle={onToggleBookmark}
                className="v01__star"
              />
            </header>
            <QuickLinks
              variantId={variant.id}
              title="Рядом"
              layout="chips"
              className="v01__quick"
            />
            <DocBody page={page} scope={scope} />
          </div>
        </div>
      </main>
    </div>
  )
}

export function V02Swiss(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v02" data-variant={variant.id}>
      <aside className="v02__side" data-part="sidebar">
        <a className="v02__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v02__brand-mark">ДИ</span>
          <span>
            <strong>Хэндбук</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
        <p className="v02__side-note">Прототип · один канон</p>
      </aside>
      <main className="v02__main" data-part="content">
        <header className="v02__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v02__crumbs" />
          <div className="v02__tools">
            <details className="v02__fav">
              <summary>
                Закладки <span>{bookmarkedPages.length}</span>
              </summary>
              <BookmarkList
                pages={bookmarkedPages}
                variantId={variant.id}
                onToggle={onToggleBookmark}
                title="Закладки"
                layout="chips"
                className="v02__fav-panel"
              />
            </details>
            <BookmarkButton
              page={page}
              active={bookmarks.includes(page.id)}
              onToggle={onToggleBookmark}
            />
          </div>
        </header>
        <div className="v02__scroll v-scroll">
          <article className="v02__article">
            <div className="v02__article-top">
              <span className="v02__code">{page.code}</span>
              <span className="v02__kind">{kindLabel(page)}</span>
            </div>
            <h1 tabIndex={-1}>{page.heading}</h1>
            <MetaLine page={page} />
            <QuickLinks
              variantId={variant.id}
              title="Быстрые переходы"
              layout="list"
              className="v02__quick"
            />
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}

export function V03Notes(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v03" data-variant={variant.id}>
      <aside className="v03__side" data-part="sidebar">
        <a className="v03__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v03__brand-mark">ДИ</span>
          <span>
            <strong>Домашняя империя</strong>
            <small>Рабочие заметки</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Избранное"
          layout="chips"
          className="v03__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v03__main" data-part="content">
        <div className="v03__scroll v-scroll">
          <div className="v03__frame">
            <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v03__crumbs" />
            <div className="v03__grid">
              <aside className="v03__margin">
                <div className="v03__margin-note">
                  <span>Поле для ориентира</span>
                  <PageMeta page={page} />
                </div>
                <QuickLinks
                  variantId={variant.id}
                  title="Куда дальше"
                  layout="list"
                  className="v03__quick"
                />
              </aside>
              <article className="v03__article">
                <header className="v03__head">
                  <div>
                    <p className="v03__kicker">
                      {kindLabel(page)} · {page.code}
                    </p>
                    <h1 tabIndex={-1}>{page.heading}</h1>
                  </div>
                  <BookmarkButton
                    page={page}
                    active={bookmarks.includes(page.id)}
                    onToggle={onToggleBookmark}
                  />
                </header>
                <DocBody page={page} scope={scope} />
              </article>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export function V04FieldManual(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v04" data-variant={variant.id}>
      <aside className="v04__side" data-part="sidebar">
        <a className="v04__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v04__brand-mark">ДИ</span>
          <span>
            <strong>ПОЛЕВОЙ УСТАВ</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Закладки"
          layout="list"
          className="v04__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v04__main" data-part="content">
        <header className="v04__top">
          <div className="v04__top-row">
            <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v04__crumbs" />
            <BookmarkButton
              page={page}
              active={bookmarks.includes(page.id)}
              onToggle={onToggleBookmark}
              showLabel
              onLabel="В ленте"
              offLabel="В ленту"
            />
          </div>
          <QuickLinks
            variantId={variant.id}
            title={null}
            layout="tabs"
            className="v04__quick"
          />
        </header>
        <div className="v04__scroll v-scroll">
          <article className="v04__article">
            <header className="v04__head">
              <span className="v04__code">{page.code}</span>
              <div>
                <p className="v04__kicker">{kindLabel(page)}</p>
                <h1 tabIndex={-1}>{page.heading}</h1>
                <MetaLine page={page} />
              </div>
            </header>
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}

export function V05Newspaper(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  return (
    <div className="variant v05" data-variant={variant.id}>
      <aside className="v05__side" data-part="sidebar">
        <a className="v05__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v05__brand-top">Домашняя империя</span>
          <span className="v05__brand-main">Хэндбук</span>
          <small>сборка канона</small>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Вырезки"
          layout="cards"
          className="v05__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v05__main" data-part="content">
        <div className="v05__scroll v-scroll">
          <div className="v05__masthead">
            <span>Домашняя империя</span>
            <span>Хэндбук · срез канона</span>
          </div>
          <article className="v05__article">
            <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v05__crumbs" />
            <header className="v05__head">
              <div className="v05__head-main">
                <p className="v05__kicker">
                  {kindLabel(page)} · {page.code}
                </p>
                <h1 tabIndex={-1}>{page.heading}</h1>
                <MetaLine page={page} />
              </div>
              <BookmarkButton
                page={page}
                active={bookmarks.includes(page.id)}
                onToggle={onToggleBookmark}
              />
            </header>
            <QuickLinks
              variantId={variant.id}
              title="В этом выпуске"
              layout="cards"
              className="v05__quick"
            />
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}
