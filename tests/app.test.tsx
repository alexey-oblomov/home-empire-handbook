import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import App from '../src/app'
import { VariantView, VARIANT_COMPONENTS } from '../src/variants'
import type { VariantProps } from '../src/variants/types'
import { VARIANTS, findVariant, type VariantDef } from '../src/domain/variants'
import { DEFAULT_BOOKMARKS, PAGE_BY_ID, getBookmarkedPages, mustGetPage } from '../src/domain/model'
import { mustGetFullPage } from '../src/domain/full-model'
import { BOOKMARKS_STORAGE_KEY } from '../src/domain/bookmarks'
import { buildBreadcrumbs, pageHref } from '../src/domain/navigation'

interface RenderOptions {
  bookmarks?: string[]
  onToggleBookmark?: (pageId: string) => void
}

function variantFor(id: string): VariantDef {
  const variant = findVariant(id)
  if (!variant) throw new Error(`Нет варианта ${id}`)
  return variant
}

function propsFor(
  variant: VariantDef,
  pageId: string,
  options: RenderOptions,
): VariantProps {
  const page = mustGetPage(pageId)
  const bookmarks = options.bookmarks ?? [...DEFAULT_BOOKMARKS]
  const onToggleBookmark = options.onToggleBookmark ?? (() => undefined)
  return {
    variant,
    page,
    breadcrumbs: buildBreadcrumbs(page, PAGE_BY_ID),
    bookmarks: [...bookmarks],
    bookmarkedPages: getBookmarkedPages(bookmarks),
    onToggleBookmark,
    scope: `test-${variant.id}`,
    interactive: true,
  }
}

function renderVariant(id: string, pageId: string, options: RenderOptions = {}) {
  const variant = variantFor(id)
  const view = render(<VariantView {...propsFor(variant, pageId, options)} />)
  return {
    variant,
    view,
    onToggleBookmark: options.onToggleBookmark,
    renderPage: (nextPageId: string) => {
      view.rerender(<VariantView {...propsFor(variant, nextPageId, options)} />)
    },
  }
}

function expectRequiredZones(container: HTMLElement, pageId: string): void {
  const page = mustGetPage(pageId)
  for (const part of ['sidebar', 'content', 'breadcrumbs', 'quick-links', 'bookmarks']) {
    const count = container.querySelectorAll(`[data-part="${part}"]`).length
    expect(count, `${part} у ${pageId}`).toBeGreaterThan(0)
  }
  expect(container.querySelectorAll('.variant')).toHaveLength(1)
  expect(container.querySelectorAll('h1')).toHaveLength(1)
  expect(container.querySelector('h1')?.textContent).toBe(page.heading)
  const links = [...container.querySelectorAll('a')]
  expect(links.length).toBeGreaterThan(0)
  for (const link of links) {
    const href = link.getAttribute('href') ?? ''
    expect(href.startsWith('#/p/'), `ссылка «${link.textContent}» → ${href}`).toBe(true)
  }
  expect(container.querySelectorAll('button[aria-pressed]').length).toBeGreaterThan(0)
}

describe('лаборатория: все 20 прототипов', () => {
  test('на каждый вариант есть компонент', () => {
    expect(Object.keys(VARIANT_COMPONENTS).sort()).toEqual(
      VARIANTS.map((variant) => variant.id).sort(),
    )
  })

  for (const variant of VARIANTS) {
    test(`${variant.id} · ${variant.name}: пять зон на превью и на соседней странице`, () => {
      const alternatives: Record<string, string> = {
        '01': 'overview',
        '02': 'overview',
        '03': 'overview',
        '04': 'overview',
        '05': 'overview',
        '06': 'overview',
        '07': 'sec31',
        '08': 'sec31',
        '09': 'sec31',
        '10': 'sec31',
        '11': 'overview',
        '12': 'overview',
        '13': 'overview',
        '14': 'overview',
        '15': 'overview',
        '16': 'overview',
        '17': 'overview',
        '18': 'overview',
        '19': 'sec31',
        '20': 'overview',
      }
      const { view, renderPage } = renderVariant(variant.id, variant.previewPageId)
      expectRequiredZones(view.container, variant.previewPageId)
      const alternative = alternatives[variant.id]
      if (!alternative) throw new Error(`Нет соседней страницы для ${variant.id}`)
      renderPage(alternative)
      expectRequiredZones(view.container, alternative)
    })
  }

  test('пустое состояние закладок показывается без ошибок', () => {
    const { view } = renderVariant('01', 'sec31', { bookmarks: [] })
    expect(within(view.container).getByText('Пока пусто. Отметь страницу звездой.')).toBeInTheDocument()
    expect(
      within(view.container).getByRole('button', { name: 'Добавить «Резиденция» в закладки' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  test('кнопка закладки возвращает id текущей страницы и меняет состояние', async () => {
    const user = userEvent.setup()
    const onToggleBookmark = vi.fn()
    const { view } = renderVariant('01', 'sec31', { bookmarks: [], onToggleBookmark })
    const button = within(view.container).getByRole('button', {
      name: 'Добавить «Резиденция» в закладки',
    })
    await user.click(button)
    expect(onToggleBookmark).toHaveBeenCalledWith('sec31')
  })

  test('переход по быстрой ссылке меняет заголовок страницы', () => {
    const { view, renderPage } = renderVariant('01', 'sec31')
    const quick = view.container.querySelector<HTMLElement>('[data-part="quick-links"]')
    if (!quick) throw new Error('Нет быстрых переходов')
    const link = within(quick).getByRole('link', { name: /Домоправитель/ })
    expect(link.getAttribute('href')).toBe('#/p/01/role-house-manager')
    renderPage('role-house-manager')
    expect(view.container.querySelector('h1')?.textContent).toBe('Карточка роли: Домоправитель')
  })
})

describe('интерактивные режимы прототипов', () => {
  test('«Терминал»: Ctrl+K открывает палитру, поиск фильтрует, Escape закрывает', async () => {
    const user = userEvent.setup()
    renderVariant('13', 'sec31')
    expect(screen.queryByRole('dialog', { name: 'Палитра команд' })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const dialog = screen.getByRole('dialog', { name: 'Палитра команд' })
    const input = within(dialog).getByRole('textbox', { name: 'Поиск страницы' })
    await user.type(input, 'резиденция')
    expect(within(dialog).getAllByRole('link', { name: /Резиденция/ }).length).toBeGreaterThan(0)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Палитра команд' })).not.toBeInTheDocument()
  })

  test('«Рельс»: панель разделов открывается и закрывается', async () => {
    const user = userEvent.setup()
    renderVariant('14', 'sec31')
    expect(document.querySelector('.v14__flyout')).toBeNull()
    const openButton = screen.getByRole('button', { name: 'Разделы хэндбука' })
    await user.click(openButton)
    expect(openButton).toHaveAttribute('aria-expanded', 'true')
    expect(document.querySelector('.v14__flyout .nav-tree')).not.toBeNull()
    await user.click(openButton)
    expect(document.querySelector('.v14__flyout')).toBeNull()
  })

  test('«Картотека»: фильтр каталога меняет число карточек', async () => {
    const user = userEvent.setup()
    const { view } = renderVariant('19', 'overview')
    expect(view.container.querySelectorAll('.v19__card')).toHaveLength(30)
    const filters = view.container.querySelector<HTMLElement>('.v19__filters')
    if (!filters) throw new Error('Нет фильтров картотеки')
    await user.click(within(filters).getByRole('button', { name: 'Справочники' }))
    expect(view.container.querySelectorAll('.v19__card')).toHaveLength(7)
    await user.click(within(filters).getByRole('button', { name: 'Процессы' }))
    expect(view.container.querySelectorAll('.v19__card')).toHaveLength(2)
    await user.click(within(filters).getByRole('button', { name: 'Тома' }))
    expect(view.container.querySelectorAll('.v19__card')).toHaveLength(21)
  })

  test('«Панель задач»: вкладки собраны из закладок и текущей страницы', () => {
    const { view } = renderVariant('15', 'sec31', {
      bookmarks: ['role-house-manager', 'vol14'],
    })
    const tabs = [...view.container.querySelectorAll('.v15__tab')].map((tab) => tab.textContent)
    expect(tabs.some((tab) => tab.includes('Резиденция'))).toBe(true)
    expect(tabs.some((tab) => tab.includes('Домоправитель'))).toBe(true)
    expect(tabs.some((tab) => tab.includes('Волны найма'))).toBe(true)
    expect(view.container.querySelector('.v15__tab.is-active')?.textContent).toContain('Резиденция')
  })
})

describe('главная страница — приложение с обзором', () => {
  test('корневой адрес открывает итоговое приложение на «Обзоре»', async () => {
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 0. Обзор' }),
    ).toBeInTheDocument()
    expect(document.querySelector('.final')).not.toBeNull()
    expect(document.querySelector('.final__atlas')).not.toBeNull()
    await waitFor(() => expect(document.title).toBe('Обзор · Хэндбук'))
  })

  test('на главной нет галереи, карточек и выбора вариантов', () => {
    render(<App />)
    expect(document.querySelector('.gallery')).toBeNull()
    expect(document.querySelectorAll('.gallery-card')).toHaveLength(0)
    expect(
      screen.queryByRole('combobox', { name: 'Вариант прототипа' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Открыть прототип/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/Двадцать/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Все варианты' })).not.toBeInTheDocument()
  })

  test('главная ведёт в обзор, чтение и учения, но не в варианты', async () => {
    render(<App />)
    expect(await screen.findByRole('link', { name: 'Обзор и атлас' })).toHaveAttribute(
      'href',
      '#/final/overview',
    )
    expect(screen.getByRole('link', { name: 'Чтение 3.1' })).toHaveAttribute(
      'href',
      '#/final/sec31',
    )
    expect(screen.getByRole('link', { name: 'Учения' })).toHaveAttribute('href', '#/uchens')
  })

  test('неизвестный адрес открывает главную, а не галерею', async () => {
    window.history.replaceState({}, '', '/#/что-то')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 0. Обзор' }),
    ).toBeInTheDocument()
    expect(document.querySelector('.gallery')).toBeNull()
    await waitFor(() => expect(document.title).toBe('Обзор · Хэндбук'))
    await waitFor(() => expect(window.location.hash).toBe('#/'))
  })
})

describe('маршрут и закладки в приложении', () => {
  test('переход по навигации внутри прототипа меняет страницу и крошки', async () => {
    window.history.replaceState({}, '', '/#/p/01/sec31')
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() =>
      expect(document.querySelector('[data-part="quick-links"]')).not.toBeNull(),
    )
    const quick = document.querySelector<HTMLElement>('[data-part="quick-links"]')
    if (!quick) throw new Error('Нет быстрых переходов')
    await user.click(within(quick).getByRole('link', { name: /Домоправитель/ }))
    await waitFor(() => expect(window.location.hash).toBe(pageHref('01', 'role-house-manager')))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Карточка роли: Домоправитель' }),
    ).toBeInTheDocument()
    const crumbs = document.querySelector('[data-part="breadcrumbs"]')
    expect(crumbs?.textContent).toContain('Ролевые карточки')
    expect(crumbs?.textContent).toContain('Справочники')
  })

  test('закладка страницы сохраняется в localStorage и снимается', async () => {
    window.history.replaceState({}, '', '/#/p/01/sec31')
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['protocol-fire']))
    const user = userEvent.setup()
    render(<App />)
    const addButton = await screen.findByRole('button', {
      name: 'Добавить «Резиденция» в закладки',
    })
    await user.click(addButton)
    expect(addButton).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
        'protocol-fire',
        'sec31',
      ]),
    )
    const sidebar = document.querySelector<HTMLElement>('[data-part="sidebar"]')
    if (!sidebar) throw new Error('Нет сайдбара')
    expect(within(sidebar).getAllByRole('link', { name: /Резиденция/ }).length).toBeGreaterThan(0)
    const removeButton = screen
      .getAllByRole('button', { name: 'Убрать «Резиденция» из закладок' })
      .find((button) => button.getAttribute('aria-pressed') === 'true')
    if (!removeButton) throw new Error('Нет активной кнопки закладки')
    await user.click(removeButton)
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
        'protocol-fire',
      ]),
    )
  })

  test('переключатель вариантов сохраняет текущую страницу', async () => {
    window.history.replaceState({}, '', '/#/p/01/vol14')
    const user = userEvent.setup()
    render(<App />)
    const select = await screen.findByRole('combobox', { name: 'Вариант прототипа' })
    await user.selectOptions(select, '07')
    await waitFor(() => expect(window.location.hash).toBe('#/p/07/vol14'))
    expect(await screen.findByRole('combobox', { name: 'Вариант прототипа' })).toHaveValue('07')
    expect(screen.getByRole('heading', { level: 1, name: 'Том 14. Волны найма' })).toBeInTheDocument()
  })

  test('неизвестный вариант в адресе открывает главную', async () => {
    window.history.replaceState({}, '', '/#/p/99/sec31')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 0. Обзор' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Вариант прототипа' })).not.toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe('#/'))
  })
})

describe('итоговая сборка в приложении', () => {
  test('адрес #/final открывает сборку с Резиденцией', async () => {
    window.history.replaceState({}, '', '/#/final')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    expect(document.querySelector('.final')).not.toBeNull()
  })

  test('адрес #/final/overview показывает атлас', async () => {
    window.history.replaceState({}, '', '/#/final/overview')
    render(<App />)
    await waitFor(() => expect(document.querySelector('.final__atlas')).not.toBeNull())
  })

  test('неизвестная страница в #/final/нет-страницы даёт sec31', async () => {
    window.history.replaceState({}, '', '/#/final/нет-страницы')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe('#/final/sec31'))
  })

  test('битый процент в #/final/%zz нормализует адрес на #/final', async () => {
    window.history.replaceState({}, '', '/#/final/%zz')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe('#/final'))
  })

  test('панель сохранённого прототипа содержит ссылку «Хэндбук» с #/final/…', async () => {
    window.history.replaceState({}, '', '/#/p/01/sec31')
    render(<App />)
    const link = await screen.findByRole('link', { name: 'Хэндбук' })
    expect(link.getAttribute('href')).toBe('#/final/sec31')
  })

  test('прямой вход в #/final ставит заголовок приложения', async () => {
    window.history.replaceState({}, '', '/#/final')
    render(<App />)
    await waitFor(() => expect(document.title).toBe('Резиденция · Хэндбук'))
  })

  test('хвостовые сегменты адреса #/final и #/p нормализуются к каноническому hash', async () => {
    window.history.replaceState({}, '', '/#/final/sec31/extra')
    const finalView = render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe('#/final/sec31'))
    finalView.unmount()

    window.history.replaceState({}, '', '/#/p/07/sec31/extra')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe('#/p/07/sec31'))
  })
})

describe('итоговая сборка на полном каноне', () => {
  const CASES: { id: string; crumb: string; art: string }[] = [
    { id: 'vol02', crumb: 'Том 2. Безопасность', art: '/art/v-02-security.webp' },
    { id: 'sec21', crumb: 'Том 2. Безопасность', art: '/art/v-02-security.webp' },
    { id: 'role-cso', crumb: 'Ролевые карточки', art: '/art/v-02-security.webp' },
    {
      id: 'process-city-canteen-breakfast',
      crumb: 'Процессы',
      art: '/art/h-01-island.webp',
    },
    { id: 'process-cycle', crumb: 'Процессы', art: '/art/h-04-staff.webp' },
    { id: 'helper-schemes', crumb: 'Словари и схемы', art: '/art/r-02-library.webp' },
    { id: 'succession-01', crumb: 'Преемственность', art: '/art/v-12-people.webp' },
  ]

  for (const { id, crumb, art } of CASES) {
    test(`#/final/${id}: заголовок, крошки и hero-арт полного канона`, () => {
      window.history.replaceState({}, '', `/#/final/${id}`)
      const page = mustGetFullPage(id)
      render(<App />)
      expect(screen.getByRole('heading', { level: 1, name: page.heading })).toBeInTheDocument()
      const crumbs = document.querySelector('[data-part="breadcrumbs"]')
      expect(crumbs?.textContent, `крошки ${id}`).toContain(crumb)
      expect(
        document.querySelector<HTMLImageElement>('.final__hero img')?.getAttribute('src'),
        `hero ${id}`,
      ).toBe(art)
      expect(document.querySelector('.doc-source')?.textContent).not.toContain(
        'фрагмент для прототипа',
      )
      expect(document.querySelector('.final__side .nav-tree')).not.toBeNull()
    })
  }

  test('в приложении больше нет входа в галерею вариантов', () => {
    render(<App />)
    expect(document.querySelector('.final-banner')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Все варианты' })).not.toBeInTheDocument()
  })

  test('крошки подтома полного канона ведут через том-родитель: sec21 → vol02', () => {
    window.history.replaceState({}, '', '/#/final/sec21')
    render(<App />)
    const crumbs = document.querySelector('[data-part="breadcrumbs"]')
    const parent = crumbs?.querySelector('a[href="#/final/vol02"]')
    expect(parent?.textContent).toBe('Том 2. Безопасность')
    expect(crumbs?.textContent).toContain('2.1 · Физика')
  })

  test('#/p/01/sec31 остаётся на срезе: пометка фрагмента и навигация среза', () => {
    window.history.replaceState({}, '', '/#/p/01/sec31')
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })).toBeInTheDocument()
    expect(document.querySelector('.doc-source')?.textContent).toContain('фрагмент для прототипа')
    expect(document.querySelector('.nav-subgroup')).toBeNull()
    const quick = document.querySelector<HTMLElement>('[data-part="quick-links"]')
    if (!quick) throw new Error('Нет быстрых переходов')
    for (const link of quick.querySelectorAll('a')) {
      expect(link.getAttribute('href')?.startsWith('#/p/01/')).toBe(true)
    }
  })

  test('закладки среза и полного канона переживают загрузку, неизвестные id отбрасываются', async () => {
    const stored = [
      'sec31',
      'role-house-manager',
      'vol14',
      'process-kitchen-prep',
      'sec21',
      'succession-07',
      'нет-такой-страницы',
    ]
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(stored))
    window.history.replaceState({}, '', '/#/final/sec31')
    render(<App />)
    const sidebar = document.querySelector<HTMLElement>('[data-part="sidebar"]')
    if (!sidebar) throw new Error('Нет сайдбара')
    const bookmarks = sidebar.querySelector<HTMLElement>('[data-part="bookmarks"]')
    if (!bookmarks) throw new Error('Нет закладок')
    expect(bookmarks.querySelectorAll('.bookmarks__item')).toHaveLength(6)
    for (const id of stored.slice(0, 6)) {
      expect(bookmarks.querySelector(`a[href="#/final/${id}"]`), id).not.toBeNull()
    }
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual(
        stored.slice(0, 6),
      ),
    )
  })

  test('закладка страницы только полного канона сохраняется и не ломает прототип', async () => {
    window.history.replaceState({}, '', '/#/final/sec21')
    const user = userEvent.setup()
    render(<App />)
    const star = screen.getByRole('button', { name: 'Добавить «Физика» в закладки' })
    await user.click(star)
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toContain(
        'sec21',
      ),
    )
    window.history.replaceState({}, '', '/#/p/01/sec31')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Том 3.1. Резиденция' })).toBeInTheDocument(),
    )
    expect(JSON.parse(window.localStorage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toContain('sec21')
  })
})
