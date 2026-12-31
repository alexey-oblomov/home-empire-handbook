import { useState, type ReactNode } from 'react'
import {
  BookmarkButton,
  BookmarkList,
  Breadcrumbs,
  DocBody,
  LocalToc,
} from '../components/shared'
import { NavTree, QuickLinks } from '../components/prototype-shared'
import { Icon, type IconName } from '../components/icons'
import { kindLabel, pageHref } from '../domain/navigation'
import { ART_HEIGHT, ART_WIDTH, artSrcSet, assetUrl } from '../domain/assets'
import { NAV_GROUPS, PAGES, SAMPLE, mustGetPage } from '../domain/model'
import { formatPeople, formatUpdated } from '../domain/text'
import type { VariantProps } from './types'

function HeadMeta({ page }: { page: VariantProps['page'] }): ReactNode {
  return (
    <p className="meta-line">
      <span>{page.owner ?? 'владелец не указан'}</span>
      <span aria-hidden="true">·</span>
      <span>{formatUpdated(page.updated) ?? 'дата не указана'}</span>
      <span aria-hidden="true">·</span>
      <span>{kindLabel(page)}</span>
    </p>
  )
}

const ROUTES: readonly { pageId: string; title: string; note: string; icon: IconName }[] = [
  { pageId: 'sec31', title: 'Дом и резиденция', note: 'Том 3.1', icon: 'home' },
  { pageId: 'role-house-manager', title: 'Роль Домоправителя', note: 'Справочник', icon: 'shield' },
  { pageId: 'protocol-fire', title: 'Пожар в резиденции', note: 'Протокол', icon: 'compass' },
  { pageId: 'vol14', title: 'Волны найма', note: 'Том 14', icon: 'book' },
]

function RouteCards({ variantId }: { variantId: string }): ReactNode {
  return (
    <div className="v09__routes">
      {ROUTES.map((route) => {
        const page = mustGetPage(route.pageId)
        return (
          <a
            className="v09__route"
            href={pageHref(variantId, page.id)}
            key={route.pageId}
            aria-label={route.title}
          >
            <span className="v09__route-icon">
              <Icon name={route.icon} size={22} />
            </span>
            <span className="v09__route-copy">
              <strong>{route.title}</strong>
              <small>{route.note}</small>
            </span>
            <span className="v09__route-arrow" aria-hidden="true">
              →
            </span>
          </a>
        )
      })}
    </div>
  )
}

export function V06Spread(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope, interactive } = props
  return (
    <div className="variant v06" data-variant={variant.id}>
      <aside className="v06__side" data-part="sidebar">
        <a className="v06__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v06__brand-mark">ДИ</span>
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
          className="v06__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v06__main" data-part="content">
        <header className="v06__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v06__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v06__scroll v-scroll">
          <div className="v06__spread">
            <aside className="v06__toc">
              <LocalToc page={page} scope={scope} interactive={interactive} />
              <QuickLinks
                variantId={variant.id}
                title="Быстрый вход"
                layout="list"
                className="v06__quick"
              />
            </aside>
            <article className="v06__article">
              <header className="v06__head">
                <p className="v06__kicker">
                  {kindLabel(page)} · {page.code}
                </p>
                <h1 tabIndex={-1}>{page.heading}</h1>
                <HeadMeta page={page} />
              </header>
              <DocBody page={page} scope={scope} />
            </article>
          </div>
        </div>
      </main>
    </div>
  )
}

function PolkaShelf({
  variantId,
  bookmarkedPages,
  onToggleBookmark,
}: {
  variantId: string
  bookmarkedPages: VariantProps['bookmarkedPages']
  onToggleBookmark: VariantProps['onToggleBookmark']
}): ReactNode {
  return (
    <section className="v07__shelf" aria-label="Полка">
      <p className="v07__eyebrow">Моя полка</p>
      <h2>Отложенные страницы</h2>
      <BookmarkList
        pages={bookmarkedPages}
        variantId={variantId}
        onToggle={onToggleBookmark}
        title="На полке"
        layout="cards"
        className="v07__shelf-list"
      />
    </section>
  )
}

export function V07Shelf(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const overview = page.id === 'overview'
  return (
    <div className="variant v07" data-variant={variant.id}>
      <aside className="v07__side" data-part="sidebar">
        <a className="v07__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v07__brand-mark">ДИ</span>
          <span>
            <strong>Домашняя империя</strong>
            <small>Личная полка</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Моя полка"
          layout="spines"
          className="v07__spines"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v07__main" data-part="content">
        <header className="v07__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v07__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v07__scroll v-scroll">
          <article className="v07__article">
            <header className="v07__head">
              <p className="v07__eyebrow">{kindLabel(page)} · {page.code}</p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <HeadMeta page={page} />
            </header>
            {overview ? (
              <>
                <PolkaShelf
                  variantId={variant.id}
                  bookmarkedPages={bookmarkedPages}
                  onToggleBookmark={onToggleBookmark}
                />
                <QuickLinks
                  variantId={variant.id}
                  title="Ключевые разделы"
                  layout="cards"
                  className="v07__quick"
                />
              </>
            ) : (
              <QuickLinks
                variantId={variant.id}
                title="Ключевые разделы"
                layout="chips"
                className="v07__quick"
              />
            )}
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}

export function V08Atlas(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const volumes = PAGES.filter((item) => item.kind === 'volume').sort((a, b) => a.order - b.order)
  const art = SAMPLE.art['island']
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const shownArt = art && failedSrc !== art.src ? art : undefined
  const overview = page.id === 'overview'
  return (
    <div className="variant v08" data-variant={variant.id}>
      <aside className="v08__side" data-part="sidebar">
        <a className="v08__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v08__brand-mark">
            <Icon name="compass" size={20} />
          </span>
          <span>
            <strong>Атлас канона</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Сохранённые точки"
          layout="cards"
          className="v08__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v08__main" data-part="content">
        <header className="v08__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v08__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v08__scroll v-scroll">
          <div className="v08__article">
            <header className="v08__head">
              <p className="v08__eyebrow">
                <span>Атлас</span> · {kindLabel(page)} · {page.code}
              </p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <HeadMeta page={page} />
            </header>
            <QuickLinks
              variantId={variant.id}
              title="Маяки"
              layout="chips"
              className="v08__quick"
            />
            {overview ? (
              <section className="v08__atlas" aria-label="Карта томов">
                <header className="v08__atlas-head">
                  <div>
                    <p className="v08__eyebrow">Карта канона</p>
                    <h2>Шестнадцать томов как районы</h2>
                  </div>
                  <p className="v08__atlas-stats">
                    {SAMPLE.sample.volumes} томов · {formatPeople(SAMPLE.sample.peopleTotal) ?? '—'} человек
                  </p>
                </header>
                {shownArt ? (
                  <figure className="v08__plates">
                    <img
                      src={assetUrl(shownArt.src)}
                      srcSet={artSrcSet(shownArt.src)}
                      sizes="(min-width: 1200px) 900px, 100vw"
                      width={shownArt.width ?? ART_WIDTH}
                      height={shownArt.height ?? ART_HEIGHT}
                      loading="lazy"
                      decoding="async"
                      alt=""
                      onError={() => setFailedSrc(shownArt.src)}
                    />
                    <figcaption>{shownArt.caption}</figcaption>
                  </figure>
                ) : null}
                <div className="v08__map">
                  {volumes.map((volume) => {
                    const children = PAGES.filter((item) => item.parentId === volume.id)
                    return (
                      <a
                        className={`v08__region${page.parentId === volume.id ? ' is-current' : ''}`}
                        href={pageHref(variant.id, volume.id)}
                        key={volume.id}
                      >
                        <span className="v08__region-code">{volume.code}</span>
                        <span className="v08__region-title">{volume.title}</span>
                        <span className="v08__region-meta">
                          {formatPeople(volume.people) ?? '—'} чел.
                          {children.length > 0 ? ` · подтомов: ${children.length}` : ''}
                        </span>
                      </a>
                    )
                  })}
                </div>
                <p className="v08__legend">
                  Пунктир — соседство по канону. Подтома показаны у тома 3 в демонстрационном срезе.
                </p>
              </section>
            ) : null}
            <DocBody page={page} scope={scope} />
          </div>
        </div>
      </main>
    </div>
  )
}

export function V09Navigator(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const overview = page.id === 'overview'
  return (
    <div className="variant v09" data-variant={variant.id}>
      <aside className="v09__side" data-part="sidebar">
        <a className="v09__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v09__brand-mark">
            <Icon name="compass" size={20} />
          </span>
          <span>
            <strong>Навигатор</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <div className="v09__side-routes">
          <p className="v09__side-label">Маршруты</p>
          {ROUTES.map((route) => (
            <a href={pageHref(variant.id, route.pageId)} key={route.pageId}>
              {route.title}
            </a>
          ))}
        </div>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Остановки"
          layout="cards"
          className="v09__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v09__main" data-part="content">
        <header className="v09__top">
          <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v09__crumbs" />
          <BookmarkButton
            page={page}
            active={bookmarks.includes(page.id)}
            onToggle={onToggleBookmark}
          />
        </header>
        <div className="v09__scroll v-scroll">
          <div className="v09__article">
            <header className="v09__head">
              <p className="v09__eyebrow">{kindLabel(page)} · {page.code}</p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <HeadMeta page={page} />
            </header>
            {overview ? (
              <section className="v09__hub" data-part="quick-links" aria-label="Маршруты">
                <div className="v09__hub-head">
                  <p className="v09__eyebrow">Куда идти</p>
                  <h2>С чего начать</h2>
                  <p>Четыре маршрута по разным слоям корпуса. Это навигация, не замена канону.</p>
                </div>
                <RouteCards variantId={variant.id} />
              </section>
            ) : (
              <QuickLinks
                variantId={variant.id}
                title="Быстрые переходы"
                layout="cards"
                className="v09__quick"
              />
            )}
            <DocBody page={page} scope={scope} />
          </div>
        </div>
      </main>
    </div>
  )
}

function ExplorerHome({ variantId }: { variantId: string }): ReactNode {
  const [selectedId, setSelectedId] = useState('vol03')
  const selected = mustGetPage(selectedId)
  const volumes = PAGES.filter((item) => item.kind === 'volume').sort((a, b) => a.order - b.order)
  const children = PAGES.filter((item) => item.parentId === selected.id)
  return (
    <section className="v10__explorer" aria-label="Проводник по канону">
      <div className="v10__column v10__column--groups">
        <h2>Корпус</h2>
        <ul>
          {NAV_GROUPS.map((group) => (
            <li key={group.id} className={group.id === 'volumes' ? 'is-selected' : ''}>
              <span>{group.label}</span>
              <small>{group.items.length}</small>
            </li>
          ))}
        </ul>
      </div>
      <div className="v10__column v10__column--volumes">
        <h2>Тома</h2>
        <ul>
          {volumes.map((volume) => (
            <li key={volume.id}>
              <button
                type="button"
                className={volume.id === selectedId ? 'is-selected' : ''}
                aria-pressed={volume.id === selectedId}
                aria-label={`Том ${volume.code}: ${volume.navTitle}`}
                onClick={() => setSelectedId(volume.id)}
              >
                <span>{volume.code}</span>
                {volume.navTitle}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="v10__column v10__column--details">
        <h2>{selected.navTitle}</h2>
        <p className="v10__details-heading">{selected.heading}</p>
        <dl className="v10__details-meta">
          <div>
            <dt>Владелец</dt>
            <dd>{selected.owner ?? 'не указан'}</dd>
          </div>
          <div>
            <dt>Обновлён</dt>
            <dd>{formatUpdated(selected.updated) ?? 'нет данных'}</dd>
          </div>
          <div>
            <dt>Людей</dt>
            <dd>{selected.people ?? '—'}</dd>
          </div>
        </dl>
        {children.length > 0 ? (
          <ul className="v10__children">
            {children.map((child) => (
              <li key={child.id}>
                <a
                  href={pageHref(variantId, child.id)}
                  aria-label={`${child.code}: ${child.navTitle}`}
                >
                  <span>{child.code}</span>
                  {child.navTitle}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="v10__hint">В демонстрационном срезе у тома только корневой документ.</p>
        )}
        <a className="v10__open" href={pageHref(variantId, selected.id)}>
          Открыть документ
          <span aria-hidden="true"> →</span>
        </a>
      </div>
    </section>
  )
}

export function V10Explorer(props: VariantProps): ReactNode {
  const { variant, page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope } = props
  const overview = page.id === 'overview'
  return (
    <div className="variant v10" data-variant={variant.id}>
      <aside className="v10__side" data-part="sidebar">
        <a className="v10__brand" href={pageHref(variant.id, 'overview')}>
          <span className="v10__brand-mark">
            <Icon name="folder" size={19} />
          </span>
          <span>
            <strong>Проводник</strong>
            <small>Домашняя империя</small>
          </span>
        </a>
        <BookmarkList
          pages={bookmarkedPages}
          variantId={variant.id}
          onToggle={onToggleBookmark}
          title="Закладки"
          layout="list"
          className="v10__bookmarks"
        />
        <NavTree variantId={variant.id} currentPageId={page.id} childrenMode="context" />
      </aside>
      <main className="v10__main" data-part="content">
        <header className="v10__top">
          <div className="v10__toolbar">
            <span className="v10__toolbar-btn" aria-hidden="true">
              <Icon name="arrowLeft" size={14} />
            </span>
            <Breadcrumbs crumbs={breadcrumbs} variantId={variant.id} className="v10__crumbs" />
            <BookmarkButton
              page={page}
              active={bookmarks.includes(page.id)}
              onToggle={onToggleBookmark}
            />
          </div>
          <QuickLinks
            variantId={variant.id}
            title={null}
            layout="chips"
            className="v10__quick"
          />
        </header>
        <div className="v10__scroll v-scroll">
          <article className="v10__article">
            <header className="v10__head">
              <p className="v10__eyebrow">{kindLabel(page)} · {page.code}</p>
              <h1 tabIndex={-1}>{page.heading}</h1>
              <HeadMeta page={page} />
            </header>
            {overview ? <ExplorerHome variantId={variant.id} /> : null}
            <DocBody page={page} scope={scope} />
          </article>
        </div>
      </main>
    </div>
  )
}
