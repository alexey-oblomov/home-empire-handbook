import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import App from '../src/app'
import { BOOKMARKS_STORAGE_KEY } from '../src/domain/bookmarks'

describe('закладки: запись, откат и синхронизация вкладок', () => {
  test('монтирование приложения не пишет закладки в localStorage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    window.history.replaceState({}, '', '/#/final/sec31')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    expect(setItem).not.toHaveBeenCalled()
  })

  test('ошибка записи откатывает закладку и показывает предупреждение', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, '[]')
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('переполнено')
    })
    window.history.replaceState({}, '', '/#/final/sec31')
    render(<App />)
    const addButton = await screen.findByRole('button', {
      name: 'Добавить «Резиденция» в закладки',
    })
    await user.click(addButton)
    expect(addButton).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('alert').textContent).toContain('Не удалось сохранить закладки')
    expect(setItem).toHaveBeenCalled()
  })

  test('событие storage из другой вкладки обновляет список закладок', async () => {
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, '[]')
    window.history.replaceState({}, '', '/#/final/sec31')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })
    fireEvent(
      window,
      new StorageEvent('storage', {
        key: BOOKMARKS_STORAGE_KEY,
        newValue: JSON.stringify(['vol14']),
      }),
    )
    const bookmarks = document.querySelector<HTMLElement>('[data-part="bookmarks"]')
    if (!bookmarks) throw new Error('Нет закладок')
    await waitFor(() =>
      expect(within(bookmarks).getByRole('link', { name: /Волны найма/ })).toBeInTheDocument(),
    )
  })

  test('после успешного переключения закладка сохраняется без дублирования', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/#/final/sec21')
    render(<App />)
    const physicsStar = await screen.findByRole('button', {
      name: 'Добавить «Физика» в закладки',
    })
    await user.click(physicsStar)
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
        'sec31',
        'role-house-manager',
        'vol14',
        'sec21',
      ]),
    )
  })

  test('prune читает свежее хранилище и сохраняет закладку другой вкладки', async () => {
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['sec31', 'нет-такой']))
    window.history.replaceState({}, '', '/#/p/01/sec31')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })
    const newer = JSON.stringify(['sec31', 'vol14', 'нет-такой'])
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, newer)
    fireEvent(
      window,
      new StorageEvent('storage', {
        key: BOOKMARKS_STORAGE_KEY,
        newValue: newer,
      }),
    )
    window.history.replaceState({}, '', '/#/final/sec31')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
        'sec31',
        'vol14',
      ]),
    )
  })

  test('ошибка записи prune не меняет хранилище и показывает предупреждение', async () => {
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['sec31', 'нет-такой']))
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('переполнено')
    })
    window.history.replaceState({}, '', '/#/final/sec31')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })
    expect((await screen.findByRole('alert')).textContent).toContain('Не удалось сохранить закладки')
    expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
      'sec31',
      'нет-такой',
    ])
    setItem.mockRestore()
  })

  test('уведомление о недоступном хранилище закрывается и появляется снова при ошибке', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, '[]')
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('переполнено')
    })
    window.history.replaceState({}, '', '/#/final/sec31')
    render(<App />)
    const add = await screen.findByRole('button', {
      name: 'Добавить «Резиденция» в закладки',
    })
    await user.click(add)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(add)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert').textContent).toContain('Не удалось сохранить закладки')
    setItem.mockRestore()
  })

  test('удаление закладки в сайдбаре возвращает фокус на следующую или заголовок', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['sec31', 'vol14']))
    window.history.replaceState({}, '', '/#/final/sec31')
    const first = render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })
    const bookmarks = document.querySelector<HTMLElement>('[data-part="bookmarks"]')
    if (!bookmarks) throw new Error('Нет закладок')
    await user.click(within(bookmarks).getByRole('button', { name: 'Убрать «Резиденция» из закладок' }))
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('href')).toBe('#/final/vol14'),
    )
    first.unmount()

    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['sec31']))
    const second = render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })
    const bookmarksEmpty = document.querySelector<HTMLElement>('[data-part="bookmarks"]')
    if (!bookmarksEmpty) throw new Error('Нет закладок')
    await user.click(
      within(bookmarksEmpty).getByRole('button', { name: 'Убрать «Резиденция» из закладок' }),
    )
    await waitFor(() => expect(document.activeElement?.textContent).toContain('Избранное'))
    second.unmount()
  })
})
