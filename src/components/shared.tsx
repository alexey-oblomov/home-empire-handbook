import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { NAV_GROUPS, kindLabel, pageHref, type Crumb } from '../domain/navigation'
import { PAGE_BY_ID, getQuickLinkPages, type Page } from '../domain/model'
import { formatPeople, formatUpdated, parseInline } from '../domain/text'
import type { ContentBlock } from '../domain/model'
import { Icon } from './icons'

const SCALED_WIDTH = 1440
const SCALED_HEIGHT = 900

export function RichText({ text }: { text: string }): ReactNode {
  const tokens = parseInline(text)
  return (
    <>
      {tokens.map((token, index) => {
        const key = `${token.kind}-${index}`
        if (token.kind === 'strong') return <strong key={key}>{token.value}</strong>
        if (token.kind === 'em') return <em key={key}>{token.value}</em>
        if (token.kind === 'code') return <code key={key}>{token.value}</code>
        return <Fragment key={key}>{token.value}</Fragment>
      })}
    </>
  )
}

export interface BookmarkButtonProps {
  page: Page
  active: boolean
  onToggle: (pageId: string) => void
  showLabel?: boolean
  onLabel?: string
  offLabel?: string
  className?: string
  iconSize?: number
}

export function BookmarkButton({
  page,
  active,
  onToggle,
  showLabel = false,
  onLabel = 'В закладках',
  offLabel = 'В закладки',
  className,
  iconSize = 16,
}: BookmarkButtonProps): ReactNode {
  return (
    <button
      type="button"
      className={`bookmark-btn${active ? ' is-active' : ''}${className ? ` ${className}` : ''}`}
      aria-pressed={active}
      aria-label={`${active ? 'Убрать' : 'Добавить'} «${page.navTitle}» ${active ? 'из закладок' : 'в закладки'}`}
      onClick={() => onToggle(page.id)}
    >
      <Icon name="star" size={iconSize} filled={active} />
      {showLabel ? <span>{active ? onLabel : offLabel}</span> : null}
    </button>
  )
}

export type BookmarkLayout = 'list' | 'chips' | 'tabs' | 'cards' | 'spines'

export interface BookmarkListProps {
  pages: Page[]
  variantId: string
  onToggle: (pageId: string) => void
  title?: string
  layout?: BookmarkLayout
  className?: string
  empty?: string
  hrefForPage?: (pageId: string) => string
}

export function BookmarkList({
  pages,
  variantId,
  onToggle,
  title = 'Закладки',
  layout = 'list',
  className,
  empty = 'Пока пусто. Отметь страницу звездой.',
  hrefForPage,
}: BookmarkListProps): ReactNode {
  return (
    <section
      className={`bookmarks bookmarks--${layout}${className ? ` ${className}` : ''}`}
      data-part="bookmarks"
      aria-label={title}
    >
      <header className="bookmarks__head">
        <h2>{title}</h2>
        <span className="bookmarks__count">{pages.length}</span>
      </header>
      {pages.length === 0 ? (
        <p className="bookmarks__empty">{empty}</p>
      ) : (
        <ul className="bookmarks__list">
          {pages.map((page) => (
            <li className="bookmarks__item" key={page.id}>
              <a
                className="bookmarks__link"
                href={hrefForPage?.(page.id) ?? pageHref(variantId, page.id)}
                aria-label={`${page.navTitle} — ${kindLabel(page)}`}
              >
                <span className="bookmarks__code">{page.code}</span>
                <span className="bookmarks__text">
                  <span className="bookmarks__title">{page.navTitle}</span>
                  <span className="bookmarks__kind">{kindLabel(page)}</span>
                </span>
              </a>
              <button
                type="button"
                className="bookmarks__remove"
                aria-label={`Убрать «${page.navTitle}» из закладок`}
                onClick={() => onToggle(page.id)}
              >
                <Icon name="close" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export interface QuickLinksProps {
  variantId: string
  pages?: Page[]
  title?: string | null
  layout?: 'chips' | 'cards' | 'list' | 'grid' | 'tabs'
  className?: string
  hrefForPage?: (pageId: string) => string
}

export function QuickLinks({
  variantId,
  pages = getQuickLinkPages(),
  title = 'Быстрые переходы',
  layout = 'chips',
  className,
  hrefForPage,
}: QuickLinksProps): ReactNode {
  return (
    <section
      className={`quick-links quick-links--${layout}${className ? ` ${className}` : ''}`}
      data-part="quick-links"
      aria-label={title ?? 'Быстрые переходы'}
    >
      {title ? <h2 className="quick-links__title">{title}</h2> : null}
      <ul className="quick-links__list">
        {pages.map((page) => (
          <li className="quick-links__item" key={page.id}>
            <a
              href={hrefForPage?.(page.id) ?? pageHref(variantId, page.id)}
              className="quick-links__link"
              aria-label={`${page.navTitle} — ${kindLabel(page)}`}
            >
              <span className="quick-links__code">{page.code}</span>
              <span className="quick-links__text">
                <span className="quick-links__label">{page.navTitle}</span>
                <span className="quick-links__kind">{kindLabel(page)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export interface NavTreeProps {
  variantId: string
  currentPageId: string
  className?: string
  childrenMode?: 'auto' | 'context' | 'hidden'
  hrefForPage?: (pageId: string) => string
}

export function NavTree({
  variantId,
  currentPageId,
  className,
  childrenMode = 'auto',
  hrefForPage,
}: NavTreeProps): ReactNode {
  const current = PAGE_BY_ID.get(currentPageId)
  const currentId = current?.id
  return (
    <nav className={`nav-tree${className ? ` ${className}` : ''}`} aria-label="Разделы хэндбука">
      {NAV_GROUPS.map((group) => (
        <section className="nav-group" key={group.id}>
          <h2 className="nav-group__label">
            {group.label}
            <span className="nav-group__count">{group.items.length}</span>
          </h2>
          <ul className="nav-group__list">
            {group.items.map(({ page, children }) => {
              const branchActive =
                currentId === page.id ||
                (current?.parentId != null && current.parentId === page.id)
              return (
                <li className="nav-item" key={page.id}>
                  <a
                    href={hrefForPage?.(page.id) ?? pageHref(variantId, page.id)}
                    className={`nav-link${currentId === page.id ? ' is-active' : ''}`}
                    aria-current={currentId === page.id ? 'page' : undefined}
                    aria-label={`${page.code}: ${page.navTitle}`}
                  >
                    <span className="nav-link__code">{page.code}</span>
                    <span className="nav-link__title">{page.navTitle}</span>
                  </a>
                  {children.length > 0 && childrenMode !== 'hidden' ? (
                    childrenMode === 'context' ? (
                      branchActive ? (
                        <ul className="nav-children nav-children--flat">
                          {children.map((child) => (
                            <li key={child.id}>
                              <a
                                href={hrefForPage?.(child.id) ?? pageHref(variantId, child.id)}
                                className={`nav-link nav-link--child${currentId === child.id ? ' is-active' : ''}`}
                                aria-current={currentId === child.id ? 'page' : undefined}
                                aria-label={`${child.code}: ${child.navTitle}`}
                              >
                                <span className="nav-link__code">{child.code}</span>
                                <span className="nav-link__title">{child.navTitle}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null
                    ) : (
                      <details className="nav-branch" open={branchActive}>
                        <summary>Подтома · {children.length}</summary>
                        <ul className="nav-children">
                          {children.map((child) => (
                            <li key={child.id}>
                              <a
                                href={hrefForPage?.(child.id) ?? pageHref(variantId, child.id)}
                                className={`nav-link nav-link--child${currentId === child.id ? ' is-active' : ''}`}
                                aria-current={currentId === child.id ? 'page' : undefined}
                                aria-label={`${child.code}: ${child.navTitle}`}
                              >
                                <span className="nav-link__code">{child.code}</span>
                                <span className="nav-link__title">{child.navTitle}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </nav>
  )
}

export interface BreadcrumbsProps {
  crumbs: Crumb[]
  variantId: string
  className?: string
  hrefForPage?: (pageId: string) => string
}

export function Breadcrumbs({ crumbs, variantId, className, hrefForPage }: BreadcrumbsProps): ReactNode {
  return (
    <nav
      className={`crumbs${className ? ` ${className}` : ''}`}
      data-part="breadcrumbs"
      aria-label="Хлебные крошки"
    >
      <ol className="crumbs__list">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1
          const key = `${crumb.label}-${index}`
          return (
            <li className="crumbs__item" key={key}>
              {last || !crumb.pageId ? (
                <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
              ) : (
                <a href={hrefForPage?.(crumb.pageId) ?? pageHref(variantId, crumb.pageId)}>{crumb.label}</a>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function headingDomId(scope: string, pageId: string, blockIndex: number): string {
  return `${scope}-${pageId}-heading-${blockIndex}`
}

/** Минимум полей, нужный для чтения: подходит и странице канона, и файлу учений. */
export interface DocPage {
  id: string
  blocks: ContentBlock[]
  sourcePath: string
  excerpt: boolean
}

export interface OutlineHeading {
  blockIndex: number
  level: 2 | 3 | 4
  text: string
}

function outlineOfPage(page: DocPage): OutlineHeading[] {
  const headings: OutlineHeading[] = []
  page.blocks.forEach((block, blockIndex) => {
    if (block.type === 'heading') headings.push({ blockIndex, level: block.level, text: block.text })
  })
  if (headings.length === 0) return []
  const topLevel = Math.min(...headings.map((heading) => heading.level))
  return headings.filter((heading) => heading.level === topLevel)
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function scrollToHeading(scope: string, pageId: string, blockIndex: number): void {
  if (typeof document === 'undefined') return
  const element = document.getElementById(headingDomId(scope, pageId, blockIndex))
  if (element && typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  }
}

export interface LocalTocProps {
  page: DocPage
  scope: string
  title?: string
  className?: string
  interactive?: boolean
}

export function LocalToc({
  page,
  scope,
  title = 'В этом разделе',
  className,
  interactive = true,
}: LocalTocProps): ReactNode {
  const headings = outlineOfPage(page)
  if (headings.length === 0) return null
  return (
    <nav
      className={`local-toc${className ? ` ${className}` : ''}`}
      aria-label={title}
    >
      <h2 className="local-toc__title">{title}</h2>
      <ol className="local-toc__list">
        {headings.map((heading) => (
          <li key={heading.blockIndex}>
            <button
              type="button"
              className="local-toc__link"
              tabIndex={interactive ? undefined : -1}
              onClick={() => {
                if (interactive) scrollToHeading(scope, page.id, heading.blockIndex)
              }}
            >
              {heading.text}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function BlockView({
  block,
  blockIndex,
  page,
  scope,
}: {
  block: ContentBlock
  blockIndex: number
  page: DocPage
  scope: string
}): ReactNode {
  if (block.type === 'heading') {
    const Tag = block.level === 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4'
    return (
      <Tag id={headingDomId(scope, page.id, blockIndex)} className="doc-heading">
        <RichText text={block.text} />
      </Tag>
    )
  }
  if (block.type === 'paragraph') {
    return (
      <p>
        <RichText text={block.text} />
      </p>
    )
  }
  if (block.type === 'quote') {
    return (
      <blockquote>
        <RichText text={block.text} />
      </blockquote>
    )
  }
  if (block.type === 'list') {
    const ListTag = block.ordered ? 'ol' : 'ul'
    return (
      <>
        <ListTag>
          {block.items.map((item, itemIndex) => (
            <li key={`${blockIndex}-${itemIndex}`}>
              <RichText text={item} />
            </li>
          ))}
        </ListTag>
        {block.truncated ? <p className="doc-note">Список сокращён для прототипа.</p> : null}
      </>
    )
  }
  if (block.type === 'code') {
    const code = (
      <pre className="doc-code">
        <code>{block.text}</code>
      </pre>
    )
    if (block.language.toLowerCase() === 'yaml') {
      return (
        <details className="doc-code-details">
          <summary>Служебные данные (YAML)</summary>
          {code}
        </details>
      )
    }
    return code
  }
  return (
    <div className="doc-table-wrap">
      <table>
        <thead>
          <tr>
            {block.head.map((cell, cellIndex) => (
              <th scope="col" key={`${blockIndex}-h-${cellIndex}`}>
                <RichText text={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={`${blockIndex}-r-${rowIndex}`}>
              {row.map((cell, cellIndex) => (
                <td key={`${blockIndex}-r-${rowIndex}-c-${cellIndex}`}>
                  <RichText text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {block.truncated ? <p className="doc-note">Строки таблицы сокращены для прототипа.</p> : null}
    </div>
  )
}

export function DocBody({ page, scope }: { page: DocPage; scope: string }): ReactNode {
  return (
    <div className="doc-body">
      {page.blocks.map((block, blockIndex) => (
        <BlockView
          key={`${block.type}-${blockIndex}`}
          block={block}
          blockIndex={blockIndex}
          page={page}
          scope={scope}
        />
      ))}
      <footer className="doc-source">
        <span>Источник:</span>
        <code>{page.sourcePath}</code>
        {page.excerpt ? <span>· фрагмент для прототипа</span> : null}
      </footer>
    </div>
  )
}

export function PageMeta({ page }: { page: Page }): ReactNode {
  const items: [string, string][] = []
  if (page.code) items.push(['Раздел', page.code])
  items.push(['Владелец', page.owner ?? 'не указан'])
  items.push(['Обновлён', formatUpdated(page.updated) ?? 'нет данных'])
  if (page.people !== null) items.push(['Людей', formatPeople(page.people) ?? String(page.people)])
  return (
    <dl className="page-meta">
      {items.map(([label, value]) => (
        <div className="page-meta__item" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Миниатюра настоящего варианта: 1440×900, вписанная в карточку галереи. */
export function ScaledFrame({ children }: { children: ReactNode }): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => {
      const width = element.getBoundingClientRect().width
      if (width > 0) setScale(width / SCALED_WIDTH)
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="scaled-frame" ref={ref}>
      <div
        className="scaled-frame__canvas"
        style={{
          width: SCALED_WIDTH,
          height: SCALED_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  )
}


