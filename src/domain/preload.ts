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

/**
 * Ошибка загрузки ленивого чанка: один раз перезагружаем страницу, чтобы
 * не зациклиться на постоянной сетевой ошибке; дальше сработает граница
 * ошибок с кнопкой ручной перезагрузки.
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
  const handler = (event: Event) => {
    event.preventDefault()
    try {
      if (storage && storage.getItem(PRELOAD_RELOAD_KEY)) return
      storage?.setItem(PRELOAD_RELOAD_KEY, '1')
    } catch {
      // Без sessionStorage просто перезагружаем один раз.
    }
    reload()
  }
  target.addEventListener('vite:preloadError', handler)
  return () => target.removeEventListener('vite:preloadError', handler)
}
