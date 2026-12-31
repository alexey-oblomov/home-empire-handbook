import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import App from '../src/app'
import { FinalLab } from '../src/final/FinalLab'
import { FullNavTree } from '../src/final/FullNavTree'
import { UchensScreen } from '../src/uchens/UchensScreen'
import { V13Terminal } from '../src/variants/work'
import { VariantView } from '../src/variants'
import { buildBreadcrumbs, uchensHref } from '../src/domain/navigation'
import {
  PAGE_BY_ID,
  getBookmarkedPages,
  mustGetPage,
} from '../src/domain/model'
import { findVariant } from '../src/domain/variants'
import type { VariantProps } from '../src/variants/types'

const ENTRY_PATH = 'КАМПАНИЯ_2026-12/00_ТОЧКА_ВХОДА.md'

function propsForV13(pageId: string): VariantProps {
  const variant = findVariant('13')
  if (!variant) throw new Error('Нет варианта 13')
  const page = mustGetPage(pageId)
  return {
    variant,
    page,
    breadcrumbs: buildBreadcrumbs(page, PAGE_BY_ID),
    bookmarks: [],
    bookmarkedPages: getBookmarkedPages([]),
    onToggleBookmark: () => undefined,
    scope: 'test-13',
    interactive: true,
  }
}

describe('фокус и live-объявления при переходах', () => {
  test('FinalLab после смены страницы фокусирует h1 и объявляет раздел', async () => {
    const view = render(
      <FinalLab pageId="overview" bookmarks={[]} onToggleBookmark={() => undefined} />,
    )
    const headingBefore = view.container.querySelector('h1')
    expect(headingBefore).not.toBeNull()
    view.rerender(
      <FinalLab pageId="sec31" bookmarks={[]} onToggleBookmark={() => undefined} />,
    )
    await waitFor(() => expect(document.activeElement).toBe(view.container.querySelector('h1')))
    expect(document.activeElement?.textContent).toBe('Том 3.1. Резиденция')
    expect(view.container.querySelector('h1')).toBe(headingBefore)
    expect(screen.getByRole('status').textContent).toContain('Открыт раздел: Том 3.1. Резиденция')
  })

  test('UchensScreen после смены файла фокусирует h1 и объявляет файл', async () => {
    const view = render(<UchensScreen fileId={null} />)
    view.rerender(<UchensScreen fileId={ENTRY_PATH} />)
    await waitFor(() => expect(document.activeElement).toBe(view.container.querySelector('h1')))
    expect(document.activeElement?.textContent).toBe('Точка входа в кампанию — 25.12.2026')
    expect(screen.getByRole('status').textContent).toContain('Открыт файл:')
  })

  test('первое монтирование экрана тоже фокусирует h1 и объявляет раздел', async () => {
    const finalView = render(
      <FinalLab pageId="sec31" bookmarks={[]} onToggleBookmark={() => undefined} />,
    )
    await waitFor(() => expect(document.activeElement).toBe(finalView.container.querySelector('h1')))
    expect(screen.getByRole('status').textContent).toContain('Открыт раздел: Том 3.1. Резиденция')
    finalView.unmount()

    const uchensView = render(<UchensScreen fileId={ENTRY_PATH} />)
    await waitFor(() => expect(document.activeElement).toBe(uchensView.container.querySelector('h1')))
    expect(screen.getByRole('status').textContent).toContain('Открыт файл:')
  })

  test('переход между экранами приложения переводит фокус на h1 нового экрана', async () => {
    window.history.replaceState({}, '', '/#/final/sec31')
    const view = render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(document.activeElement).toBe(view.container.querySelector('h1')),
    )
    window.history.replaceState({}, '', '/#/uchens')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(
      await screen.findByRole('heading', { level: 1, name: /УЧЕНИЯ/u }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(document.activeElement).toBe(view.container.querySelector('h1')),
    )
    expect(document.activeElement?.textContent).toContain('УЧЕНИЯ')
  })
})

describe('поиск в учениях сохраняет раскрытия дерева и объявляет число', () => {
  test('раскрытая папка остаётся открытой после поиска и очистки, «Найдено» — live-регион', async () => {
    const user = userEvent.setup()
    const view = render(<UchensScreen fileId={ENTRY_PATH} />)
    const folder = () =>
      view.container.querySelector<HTMLDetailsElement>('details[data-folder="КАМПАНИЯ_2026-12"]')
    expect(folder()?.open).toBe(true)
    const search = screen.getByRole('searchbox', { name: 'Поиск по названию' })
    await user.type(search, 'находк')
    expect(screen.queryByRole('navigation', { name: 'Файлы учений' })).not.toBeInTheDocument()
    const region = screen.getByRole('region', { name: 'Результаты поиска' })
    const count = region.querySelector('.uc-search__count')
    expect(count?.getAttribute('role')).toBe('status')
    expect(count?.textContent).toContain('Найдено:')
    expect(folder()?.open).toBe(true)

    await user.clear(search)
    expect(screen.getByRole('navigation', { name: 'Файлы учений' })).toBeInTheDocument()
    expect(folder()?.open).toBe(true)
  })
})

describe('управляемое дерево details', () => {
  test('свёрнутая вручную активная ветка снова открывается при переходе внутри неё', () => {
    const view = render(<FullNavTree currentPageId="sec31" />)
    const branchOf = (volumeId: string) =>
      view.container
        .querySelector(`a[href="#/final/${volumeId}"]`)
        ?.closest('li')
        ?.querySelector<HTMLDetailsElement>('details.nav-branch')
    const branch = branchOf('vol03')
    expect(branch).toBeDefined()
    if (!branch) throw new Error('Нет ветки')
    expect(branch.open).toBe(true)
    branch.open = false
    fireEvent(branch, new Event('toggle'))
    expect(branch.open).toBe(false)

    view.rerender(<FullNavTree currentPageId="sec32" />)
    expect(branchOf('vol03')?.open).toBe(true)
  })

  test('вручную открытая неактивная ветка сохраняется при переходе', () => {
    const view = render(<FullNavTree currentPageId="overview" />)
    const branchOf = (volumeId: string) =>
      view.container
        .querySelector(`a[href="#/final/${volumeId}"]`)
        ?.closest('li')
        ?.querySelector<HTMLDetailsElement>('details.nav-branch')
    const vol2 = branchOf('vol02')
    if (!vol2) throw new Error('Нет ветки vol02')
    expect(vol2.open).toBe(false)
    vol2.open = true
    fireEvent(vol2, new Event('toggle'))
    expect(vol2.open).toBe(true)

    view.rerender(<FullNavTree currentPageId="sec32" />)
    expect(branchOf('vol02')?.open).toBe(true)
  })

  test('дерево учений: активная папка открыта, свёрнутая вручную открывается при смене файла', () => {
    const view = render(<UchensScreen fileId={ENTRY_PATH} />)
    const folder = () =>
      view.container.querySelector<HTMLDetailsElement>('details[data-folder="КАМПАНИЯ_2026-12"]')
    expect(folder()?.open).toBe(true)
    if (!folder()) throw new Error('Нет папки кампании')
    const element = folder()
    if (!element) throw new Error('Нет папки кампании')
    element.open = false
    fireEvent(element, new Event('toggle'))
    view.rerender(<UchensScreen fileId="КАМПАНИЯ_2026-12/README.md" />)
    expect(folder()?.open).toBe(true)
  })
})

describe('палитра прототипа 13', () => {
  test('открытие фокусирует поиск, Tab замыкается в диалоге, Escape возвращает фокус', async () => {
    const user = userEvent.setup()
    render(<V13Terminal {...propsForV13('overview')} />)
    const trigger = screen.getByRole('button', { name: 'Открыть палитру команд' })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Палитра команд' })
    const input = screen.getByRole('textbox', { name: 'Поиск страницы' })
    expect(dialog).toBeInTheDocument()
    expect(input).toHaveFocus()

    const focusables = [
      ...dialog.querySelectorAll<HTMLElement>('a[href], button, input'),
    ]
    const last = focusables[focusables.length - 1]
    if (!last) throw new Error('Нет фокусируемых элементов')
    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(focusables[0]).toHaveFocus()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Палитра команд' })).not.toBeInTheDocument()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  test('VariantView продолжает показывать палитру через Ctrl+K', async () => {
    const user = userEvent.setup()
    render(<VariantView {...propsForV13('overview')} />)
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Палитра команд' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Палитра команд' })).not.toBeInTheDocument()
    expect(uchensHref()).toBe('#/uchens')
  })
})
