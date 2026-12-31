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
})
