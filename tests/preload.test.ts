import { describe, expect, test, vi } from 'vitest'
import {
  PRELOAD_RELOAD_KEY,
  installPreloadErrorHandler,
} from '../src/domain/preload'
import type { StorageLike } from '../src/domain/bookmarks'

class MemoryStorage implements StorageLike {
  data = new Map<string, string>()
  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }
}

describe('ошибка загрузки ленивого чанка', () => {
  test('первая ошибка перезагружает страницу один раз и гасит событие', () => {
    const target = new EventTarget()
    const storage = new MemoryStorage()
    const reload = vi.fn()
    const cleanup = installPreloadErrorHandler({ target, storage, reload })
    const first = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(first)
    expect(first.defaultPrevented).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(storage.getItem(PRELOAD_RELOAD_KEY)).toBe('1')

    const second = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(second)
    expect(reload).toHaveBeenCalledTimes(1)
    cleanup()
  })

  test('без хранилища ошибка всё равно ведёт к перезагрузке', () => {
    const target = new EventTarget()
    const reload = vi.fn()
    const cleanup = installPreloadErrorHandler({ target, storage: null, reload })
    target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
    target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
    expect(reload).toHaveBeenCalledTimes(2)
    cleanup()
  })
})
