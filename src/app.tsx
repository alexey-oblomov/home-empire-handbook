import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { createLazyScreen } from './domain/lazy-screen'
import { ErrorBoundary } from './components/ErrorBoundary'
import { LoadingScreen } from './components/LoadingScreen'
import type { FinalLabProps } from './final/FinalLab'
import type { PrototypeLabProps } from './variants/PrototypeLab'
import type { UchensScreenProps } from './uchens/UchensScreen'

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
  dismissNotice: () => void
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
    const storage = browserStorage()
    const current = readStored(storage) ?? currentRef.current
    const next = current.filter((id) => validIds.has(id))
    if (next.length === current.length) return
    const saved = saveBookmarks(storage, next)
    if (!saved) {
      setNotice(SAVE_ERROR)
      return
    }
    currentRef.current = next
    setBookmarks(next)
    setNotice(null)
  }, [])

  const dismissNotice = useCallback(() => setNotice(null), [])

  return { bookmarks, toggle, prune, notice, dismissNotice }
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

function createScreens() {
  return {
    FinalLab: createLazyScreen<FinalLabProps, typeof import('./final/FinalLab')>(
      'итоговое приложение',
      () => import('./final/FinalLab'),
      (module) => module.FinalLab,
    ),
    PrototypeLab: createLazyScreen<PrototypeLabProps, typeof import('./variants/PrototypeLab')>(
      'архив прототипов',
      () => import('./variants/PrototypeLab'),
      (module) => module.PrototypeLab,
    ),
    UchensScreen: createLazyScreen<UchensScreenProps, typeof import('./uchens/UchensScreen')>(
      'раздел «Учения»',
      () => import('./uchens/UchensScreen'),
      (module) => module.UchensScreen,
    ),
  }
}

/**
 * Загрузчики живут на уровне модуля между монтированиями приложения, как
 * обычные `lazy()`: успешно загруженный экран не перезагружается заново при
 * следующем заходе. «Повторить» создаёт новый набор загрузчиков в `attempt`.
 */
const INITIAL_SCREENS = createScreens()

export default function App() {
  const { info, hash } = useRoute()
  const { bookmarks, toggle, prune, notice, dismissNotice } = useBookmarks()
  const route = info.route
  const routeKey = routeHash(route)
  const [attempt, setAttempt] = useState(0)
  const screens = useMemo(
    () => (attempt === 0 ? INITIAL_SCREENS : createScreens()),
    [attempt],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (info.fallback !== null) {
      if (window.location.hash && window.location.hash !== '#/') {
        window.history.replaceState(window.history.state, '', '#/')
      }
      return
    }
    // Хвостовые сегменты #/final/... и #/p/... не меняют страницу — приводим адрес к канону.
    // Сравниваем структуру, а не строку: браузер кодирует кириллицу в hash, и это не хвост.
    if (route.screen === 'uchens') return
    const raw = window.location.hash
      .replace(/^#/u, '')
      .replace(/^\/+|\/+$/gu, '')
    if (!raw) return
    const segments = raw.split('/')
    const hasTail =
      route.screen === 'final' ? segments.length > 2 : segments.length > 3
    if (hasTail && window.location.hash !== routeKey) {
      window.history.replaceState(window.history.state, '', routeKey)
    }
  }, [info.fallback, hash, route.screen, routeKey])

  let screen
  if (route.screen === 'final') {
    const { FinalLab } = screens
    screen = (
      <FinalLab
        pageId={route.pageId}
        bookmarks={bookmarks}
        onToggleBookmark={toggle}
        onPruneBookmarks={prune}
      />
    )
  } else if (route.screen === 'uchens') {
    const { UchensScreen } = screens
    screen = <UchensScreen fileId={route.fileId} />
  } else {
    const { PrototypeLab } = screens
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

  const retry = (): void => setAttempt((value) => value + 1)

  return (
    <>
      <ErrorBoundary resetKey={routeKey} onRetry={retry} title="Страница не открылась">
        <Suspense fallback={<LoadingScreen onRetry={retry} />}>{screen}</Suspense>
      </ErrorBoundary>
      {notice ? (
        <div className="storage-notice" role="alert">
          <span>{notice}</span>
          <button
            type="button"
            className="storage-notice__close"
            aria-label="Закрыть уведомление"
            onClick={dismissNotice}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ) : null}
    </>
  )
}
