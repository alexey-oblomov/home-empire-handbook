import { beforeEach, describe, expect, test, vi } from 'vitest'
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

const ThrowingStorage: StorageLike = {
  getItem: () => {
    throw new Error('недоступно')
  },
  setItem: () => {
    throw new Error('переполнено')
  },
}

beforeEach(() => {
  window.history.replaceState(null, '')
})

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
    expect(second.defaultPrevented).toBe(false)
    cleanup()
  })

  test('без хранилища ошибка перезагружает ровно один раз, вторая не гасится', () => {
    const target = new EventTarget()
    const reload = vi.fn()
    const cleanup = installPreloadErrorHandler({ target, storage: null, reload })
    const first = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(first)
    expect(first.defaultPrevented).toBe(true)
    const second = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(second)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(false)
    cleanup()
  })

  test('бросающее хранилище не даёт цикла: reload ровно один', () => {
    const target = new EventTarget()
    const reload = vi.fn()
    const cleanup = installPreloadErrorHandler({ target, storage: ThrowingStorage, reload })
    const first = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(first)
    const second = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(second)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(first.defaultPrevented).toBe(true)
    expect(second.defaultPrevented).toBe(false)
    cleanup()
  })

  test('history.state переживает пересоздание обработчика (имитация перезагрузки)', () => {
    const target = new EventTarget()
    const reload = vi.fn()
    const cleanupFirst = installPreloadErrorHandler({ target, storage: null, reload })
    target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
    expect(reload).toHaveBeenCalledTimes(1)
    cleanupFirst()

    const cleanupSecond = installPreloadErrorHandler({ target, storage: null, reload })
    const afterReload = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(afterReload)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(afterReload.defaultPrevented).toBe(false)
    cleanupSecond()
  })
})
