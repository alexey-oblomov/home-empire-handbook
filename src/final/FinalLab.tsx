import { useEffect, useRef, useState } from 'react'
import { finalHref, buildBreadcrumbs, uchensHref } from '../domain/navigation'
import {
  FULL_ALL_PAGE_IDS,
  FULL_PAGE_BY_ID,
  getFullBookmarkedPages,
  getFullPage,
  mustGetFullPage,
} from '../domain/full-model'
import { FINAL_DEFAULT_PAGE_ID, FinalCandidate } from './FinalCandidate'

export interface FinalLabProps {
  pageId: string | null
  bookmarks: string[]
  onToggleBookmark: (pageId: string) => void
  /** Отбрасывает невалидные/чужие id закладок после загрузки полного канона. */
  onPruneBookmarks?: (validIds: ReadonlySet<string>) => void
}

/** Итоговое приложение на полном каноне; чанк грузится только для `#/final`. */
export function FinalLab({
  pageId,
  bookmarks,
  onToggleBookmark,
  onPruneBookmarks,
}: FinalLabProps) {
  const requested = getFullPage(pageId)
  const page = requested ?? mustGetFullPage(FINAL_DEFAULT_PAGE_ID)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const previousPageId = useRef(page.id)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    document.title = `${page.navTitle} · Хэндбук`
  }, [page.navTitle])

  useEffect(() => {
    if (pageId !== null && !requested) {
      window.history.replaceState(
        window.history.state,
        '',
        finalHref(FINAL_DEFAULT_PAGE_ID),
      )
    } else if (
      pageId === null &&
      window.location.hash &&
      window.location.hash !== '#/final' &&
      window.location.hash !== '#/'
    ) {
      window.history.replaceState(window.history.state, '', '#/final')
    }
  }, [pageId, requested])

  useEffect(() => {
    if (onPruneBookmarks) onPruneBookmarks(FULL_ALL_PAGE_IDS)
  }, [onPruneBookmarks])

  useEffect(() => {
    if (previousPageId.current !== page.id) {
      previousPageId.current = page.id
      setAnnouncement(`Открыт раздел: ${page.heading}`)
      const heading = stageRef.current?.querySelector<HTMLElement>('h1')
      heading?.focus()
    }
  }, [page.id, page.heading])

  return (
    <div className="lab final-lab">
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      <header className="labbar final-labbar">
        <span className="labbar__page">{page.navTitle}</span>
        <nav className="labbar__final-nav" aria-label="Разделы хэндбука">
          <a href={finalHref('overview')}>Обзор и атлас</a>
          <a href={finalHref('sec31')}>Чтение 3.1</a>
          <a href={uchensHref()}>Учения</a>
        </nav>
      </header>
      <div className="lab__stage" ref={stageRef}>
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
