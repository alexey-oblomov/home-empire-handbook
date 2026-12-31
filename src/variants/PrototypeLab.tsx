import { useEffect, useRef, useState } from 'react'
import { buildBreadcrumbs, finalHref, variantHref } from '../domain/navigation'
import { PAGE_BY_ID, getBookmarkedPages, getPage, mustGetPage } from '../domain/model'
import { VARIANTS, findVariant, type VariantDef } from '../domain/variants'
import { Icon } from '../components/icons'
import { VariantView } from './index'

export interface PrototypeLabProps {
  variant: VariantDef
  pageId: string | null
  bookmarks: string[]
  onToggleBookmark: (pageId: string) => void
}

/** Сохранённая лаборатория прототипов; чанк грузится только для `#/p/...`. */
export function PrototypeLab({
  variant,
  pageId,
  bookmarks,
  onToggleBookmark,
}: PrototypeLabProps) {
  const requested = getPage(pageId)
  const page = requested ?? mustGetPage(variant.previewPageId)
  const index = VARIANTS.findIndex((item) => item.id === variant.id)
  const previous = index > 0 ? VARIANTS[index - 1] : undefined
  const next = index >= 0 && index < VARIANTS.length - 1 ? VARIANTS[index + 1] : undefined
  const stageRef = useRef<HTMLDivElement | null>(null)
  const previousPageId = useRef(page.id)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    document.title = `${page.navTitle} · ${variant.name} · Хэндбук`
  }, [page.navTitle, variant.name])

  useEffect(() => {
    if (pageId !== null && !requested) {
      window.history.replaceState(
        window.history.state,
        '',
        variantHref(variant.id, variant.previewPageId),
      )
    } else if (
      pageId === null &&
      window.location.hash &&
      window.location.hash !== variantHref(variant.id)
    ) {
      window.history.replaceState(window.history.state, '', variantHref(variant.id))
    }
  }, [pageId, requested, variant.id, variant.previewPageId])

  useEffect(() => {
    if (previousPageId.current !== page.id) {
      previousPageId.current = page.id
      setAnnouncement(`Открыт раздел: ${page.heading}`)
      stageRef.current?.querySelector<HTMLElement>('h1')?.focus()
    }
  }, [page.id, page.heading])

  return (
    <div className="lab">
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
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
      <div className="lab__stage" ref={stageRef}>
        <VariantView
          variant={variant}
          page={page}
          breadcrumbs={buildBreadcrumbs(page, PAGE_BY_ID)}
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
