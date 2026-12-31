import type { StorageLike } from './bookmarks'

export const PRELOAD_RELOAD_KEY = 'handbook:preload-reload'

interface PreloadOptions {
  target?: EventTarget
  reload?: () => void
  storage?: StorageLike | null
}

function browserSessionStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function historyAttempted(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const state: unknown = window.history.state
    return (
      typeof state === 'object' &&
      state !== null &&
      (state as Record<string, unknown>)[PRELOAD_RELOAD_KEY] === true
    )
  } catch {
    return false
  }
}

function markHistoryAttempted(): void {
  if (typeof window === 'undefined') return
  try {
    const current: unknown = window.history.state
    const base: Record<string, unknown> =
      typeof current === 'object' && current !== null
        ? { ...(current as Record<string, unknown>) }
        : {}
    base[PRELOAD_RELOAD_KEY] = true
    window.history.replaceState(base, '')
  } catch {
    // history.state недоступен — остаётся in-memory и sessionStorage.
  }
}

function storageAttempted(storage: StorageLike | null): boolean {
  if (!storage) return false
  try {
    return Boolean(storage.getItem(PRELOAD_RELOAD_KEY))
  } catch {
    return false
  }
}

function markStorageAttempted(storage: StorageLike | null): void {
  if (!storage) return
  try {
    storage.setItem(PRELOAD_RELOAD_KEY, '1')
  } catch {
    // Хранилище закрыто — защита от цикла уже в памяти и history.state.
  }
}

/**
 * Ошибка загрузки ленивого чанка: один раз перезагружаем страницу, чтобы
 * не зациклиться на постоянной сетевой ошибке; дальше сработает граница
 * ошибок с кнопкой ручной перезагрузки. Флаг хранится в sessionStorage,
 * в history.state и в памяти, поэтому защита работает и при недоступном
 * хранилище. Если перезагрузка не выполняется, событие не гасится и
 * исходная ошибка доходит до границы ошибок.
 */
export function installPreloadErrorHandler(options: PreloadOptions = {}): () => void {
  const target = options.target ?? (typeof window === 'undefined' ? null : window)
  if (!target) return () => undefined
  const reload =
    options.reload ??
    (() => {
      if (typeof window !== 'undefined') window.location.reload()
    })
  const storage = options.storage === undefined ? browserSessionStorage() : options.storage
  let attempted = false
  const handler = (event: Event) => {
    if (attempted || storageAttempted(storage) || historyAttempted()) return
    attempted = true
    markStorageAttempted(storage)
    markHistoryAttempted()
    event.preventDefault()
    reload()
  }
  target.addEventListener('vite:preloadError', handler)
  return () => target.removeEventListener('vite:preloadError', handler)
}
