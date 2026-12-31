import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parseRouteInfo, routeHash, type RouteInfo } from './domain/navigation'
import { DEFAULT_BOOKMARKS } from './domain/constants'
import {
  BOOKMARKS_STORAGE_KEY,
  loadBookmarksRaw,
  parseBookmarksValue,
  saveBookmarks,
  toggleBookmark,
  type StorageLike,
} from './domain/bookmarks'
import { findVariant } from './domain/variants'
import { ErrorBoundary } from './components/ErrorBoundary'

const FinalLab = lazy(() => import('./final/FinalLab').then((module) => ({ default: module.FinalLab })))
const PrototypeLab = lazy(() =>
  import('./variants/PrototypeLab').then((module) => ({ default: module.PrototypeLab })),
)
const UchensScreen = lazy(() =>
  import('./uchens/UchensScreen').then((module) => ({ default: module.UchensScreen })),
)

function browserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function readStored(storage: StorageLike | null): string[] | null {
  if (!storage) return null
  try {
    return parseBookmarksValue(storage.getItem(BOOKMARKS_STORAGE_KEY))
  } catch {
    return null
  }
}

const SAVE_ERROR = 'Не удалось сохранить закладки: хранилище недоступно или переполнено.'

interface BookmarksState {
  bookmarks: string[]
  toggle: (pageId: string) => void
  prune: (validIds: ReadonlySet<string>) => void
  notice: string | null
}

/**
 * Закладки: запись только по реальному изменению, откат при ошибке
 * хранилища и синхронизация между вкладками через событие `storage`.
 */
function useBookmarks(): BookmarksState {
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    loadBookmarksRaw(browserStorage(), DEFAULT_BOOKMARKS),
  )
  const [notice, setNotice] = useState<string | null>(null)
  const currentRef = useRef(bookmarks)
  useEffect(() => {
    currentRef.current = bookmarks
  }, [bookmarks])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== BOOKMARKS_STORAGE_KEY) return
      const next = event.key === null ? null : parseBookmarksValue(event.newValue)
      const value = next ?? [...DEFAULT_BOOKMARKS]
      currentRef.current = value
      setBookmarks(value)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const toggle = useCallback((pageId: string) => {
    const storage = browserStorage()
    const current = readStored(storage) ?? currentRef.current
    const next = toggleBookmark(current, pageId)
    const saved = saveBookmarks(storage, next)
    if (!saved) {
      setNotice(SAVE_ERROR)
      return
    }
    currentRef.current = next
    setBookmarks(next)
    setNotice(null)
  }, [])

  const prune = useCallback((validIds: ReadonlySet<string>) => {
    const current = currentRef.current
    const next = current.filter((id) => validIds.has(id))
    if (next.length === current.length) return
    const storage = browserStorage()
    const saved = saveBookmarks(storage, next)
    currentRef.current = next
    setBookmarks(next)
    setNotice(saved ? null : SAVE_ERROR)
  }, [])

  return { bookmarks, toggle, prune, notice }
}

interface RouteState {
  info: RouteInfo
  hash: string
}

function useRoute(): RouteState {
  const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '#' : window.location.hash))
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const info = useMemo(() => parseRouteInfo(hash), [hash])
  return { info, hash }
}

function LoadingScreen() {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      Загрузка раздела…
    </div>
  )
}

export default function App() {
  const { info, hash } = useRoute()
  const { bookmarks, toggle, prune, notice } = useBookmarks()
  const route = info.route
  const routeKey = routeHash(route)

  useEffect(() => {
    if (
      info.fallback !== null &&
      typeof window !== 'undefined' &&
      window.location.hash &&
      window.location.hash !== '#/'
    ) {
      window.history.replaceState(window.history.state, '', '#/')
    }
  }, [info.fallback, hash])

  let screen
  if (route.screen === 'final') {
    screen = (
      <FinalLab
        pageId={route.pageId}
        bookmarks={bookmarks}
        onToggleBookmark={toggle}
        onPruneBookmarks={prune}
      />
    )
  } else if (route.screen === 'uchens') {
    screen = <UchensScreen fileId={route.fileId} />
  } else {
    const variant = findVariant(route.variantId)
    screen = variant ? (
      <PrototypeLab
        variant={variant}
        pageId={route.pageId}
        bookmarks={bookmarks}
        onToggleBookmark={toggle}
      />
    ) : null
  }

  return (
    <>
      <ErrorBoundary resetKey={routeKey} title="Страница не открылась">
        <Suspense fallback={<LoadingScreen />}>{screen}</Suspense>
      </ErrorBoundary>
      {notice ? (
        <div className="storage-notice" role="alert">
          {notice}
        </div>
      ) : null}
    </>
  )
}
