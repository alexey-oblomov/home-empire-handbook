import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { FinalCandidate } from '../src/final/FinalCandidate'
import { buildBreadcrumbs } from '../src/domain/navigation'
import { DEFAULT_BOOKMARKS, mustGetPage, type Page } from '../src/domain/model'
import {
  FULL_PAGE_BY_ID,
  getFullBookmarkedPages,
  mustGetFullPage,
} from '../src/domain/full-model'
import { heroArtForFull } from '../src/final/full-hero-art'
import { toggleBookmark } from '../src/domain/bookmarks'
import { DocBody, LocalToc } from '../src/components/shared'

interface RenderOptions {
  bookmarks?: string[]
  onToggleBookmark?: (pageId: string) => void
}

function renderFinal(pageId: string, options: RenderOptions = {}) {
  const page = mustGetFullPage(pageId)
  const bookmarks = options.bookmarks ?? [...DEFAULT_BOOKMARKS]
  const onToggleBookmark = options.onToggleBookmark ?? (() => undefined)
  const view = render(
    <FinalCandidate
      page={page}
      breadcrumbs={buildBreadcrumbs(page, FULL_PAGE_BY_ID)}
      bookmarks={bookmarks}
      bookmarkedPages={getFullBookmarkedPages(bookmarks)}
      onToggleBookmark={onToggleBookmark}
      scope={`test-final-${pageId}`}
    />,
  )
  return { page, bookmarks, onToggleBookmark, view }
}

describe('итоговая сборка FinalCandidate', () => {
  test('sec31 и overview: пять зон, один h1, все ссылки ведут в #/final/', () => {
    for (const pageId of ['sec31', 'overview']) {
      const { view, page } = renderFinal(pageId)
      for (const part of ['sidebar', 'content', 'breadcrumbs', 'quick-links', 'bookmarks']) {
        expect(
          view.container.querySelectorAll(`[data-part="${part}"]`).length,
          `${part} у ${pageId}`,
        ).toBeGreaterThan(0)
      }
      expect(view.container.querySelectorAll('.final')).toHaveLength(1)
      expect(view.container.querySelectorAll('h1')).toHaveLength(1)
      expect(view.container.querySelector('h1')?.textContent).toBe(page.heading)
      for (const link of view.container.querySelectorAll('a')) {
        const href = link.getAttribute('href') ?? ''
        expect(href.startsWith('#/final/'), `ссылка «${link.textContent}» → ${href}`).toBe(true)
      }
      view.unmount()
    }
  })

  test('hero полного канона: sec31 — резиденция, overview — остров, vol14 — волны, vol02 — КПП', () => {
    const cases: [string, string][] = [
      ['sec31', '/art/h-02-residence.webp'],
      ['overview', '/art/h-01-island.webp'],
      ['vol14', '/art/v-14-waves.webp'],
      ['vol02', '/art/v-02-security.webp'],
    ]
    for (const [pageId, src] of cases) {
      const { view } = renderFinal(pageId)
      expect(
        view.container.querySelector<HTMLImageElement>('.final__hero img')?.getAttribute('src'),
        `hero ${pageId}`,
      ).toBe(src)
      expect(view.container.querySelector('.final__caption')?.textContent).toContain('не канон')
      view.unmount()
    }
  })

  test('hero ролей и протоколов: Домоправитель — ядро, Пожар — КПП по тому', () => {
    const role = renderFinal('role-house-manager')
    expect(
      role.view.container.querySelector<HTMLImageElement>('.final__hero img')?.getAttribute('src'),
    ).toBe('/art/h-03-core.webp')
    role.view.unmount()

    const protocol = renderFinal('protocol-fire')
    expect(
      protocol.view.container.querySelector<HTMLImageElement>('.final__hero img')?.getAttribute('src'),
    ).toBe('/art/v-02-security.webp')
    protocol.view.unmount()
  })

  test('hero: WebP с srcset, размерами и decoding=async; ошибка загрузки даёт fallback', () => {
    const { view } = renderFinal('sec31')
    const img = view.container.querySelector<HTMLImageElement>('.final__hero img')
    expect(img).not.toBeNull()
    if (!img) throw new Error('Нет hero-картинки')
    expect(img.getAttribute('src')).toBe('/art/h-02-residence.webp')
    expect(img.getAttribute('srcset')).toBe(
      '/art/h-02-residence-900.webp 900w, /art/h-02-residence.webp 1344w',
    )
    expect(img.getAttribute('width')).toBe('1344')
    expect(img.getAttribute('height')).toBe('768')
    expect(img.getAttribute('decoding')).toBe('async')
    expect(img.getAttribute('loading')).toBeNull()

    fireEvent.error(img)
    expect(view.container.querySelector('.final__hero img')).toBeNull()
    expect(view.container.querySelector('.final__hero')?.className).toContain(
      'final__hero--fallback',
    )
    expect(view.container.querySelector('.final__caption')).toBeNull()
  })

  test('hero-фолбэк: синтетический том без арта даёт плашку с кодом без img', () => {
    const base = mustGetFullPage('vol14')
    const page: Page = { ...base, id: 'vol99', code: '99', order: 99, tome: 99 }
    const view = render(
      <FinalCandidate
        page={page}
        breadcrumbs={buildBreadcrumbs(base, FULL_PAGE_BY_ID)}
        bookmarks={[]}
        bookmarkedPages={[]}
        onToggleBookmark={() => undefined}
        scope="test-fallback"
      />,
    )
    expect(view.container.querySelector('.final__hero img')).toBeNull()
    expect(view.container.querySelector('.final__hero')?.className).toContain('final__hero--fallback')
    expect(view.container.querySelector('.final__hero')?.getAttribute('data-code')).toBe('99')
    expect(view.container.querySelector('.final__caption')).toBeNull()
  })

  test('вкладки: закреплённые по порядку, текущая в конец, закрытие только у закреплённых', async () => {
    const user = userEvent.setup()
    const onToggleBookmark = vi.fn()
    const { view } = renderFinal('sec31', {
      bookmarks: ['role-house-manager', 'vol14'],
      onToggleBookmark,
    })
    const tabs = [...view.container.querySelectorAll('.final__tab')]
    expect(tabs).toHaveLength(3)
    expect(tabs[0]?.textContent).toContain('Домоправитель')
    expect(tabs[1]?.textContent).toContain('Волны найма')
    expect(tabs[2]?.textContent).toContain('Резиденция')
    expect(view.container.querySelector('.final__tab.is-active')?.textContent).toContain('Резиденция')

    const closeButtons = [...view.container.querySelectorAll<HTMLButtonElement>('.final__tab-close')]
    expect(closeButtons).toHaveLength(2)
    expect(closeButtons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Снять с закрепления «Домоправитель»',
      'Снять с закрепления «Волны найма»',
    ])

    window.history.replaceState({}, '', '/')
    await user.click(closeButtons[0]!)
    expect(onToggleBookmark).toHaveBeenCalledWith('role-house-manager')
    expect(window.location.hash).toBe('')
  })

  test('пустые закладки дают одну текущую вкладку без кнопки закрытия', () => {
    const { view } = renderFinal('sec31', { bookmarks: [] })
    expect(view.container.querySelectorAll('.final__tab')).toHaveLength(1)
    expect(view.container.querySelectorAll('.final__tab-close')).toHaveLength(0)
    expect(view.container.querySelector('.final__tab.is-active')?.textContent).toContain('Резиденция')
  })

  test('пустое избранное в сайдбаре показывает пустое состояние', () => {
    const { view } = renderFinal('sec31', { bookmarks: [] })
    const sidebar = view.container.querySelector<HTMLElement>('[data-part="sidebar"]')
    if (!sidebar) throw new Error('Нет сайдбара')
    expect(
      within(sidebar).getByText('Пока пусто. Отметь страницу звездой.'),
    ).toBeInTheDocument()
  })

  test('атлас: на overview 16 томов полного канона и 3 295 человек, сворачивается; на sec31 блока нет', async () => {
    const user = userEvent.setup()
    const ov = renderFinal('overview')
    const atlas = ov.view.container.querySelector<HTMLElement>('.final__atlas')
    if (!atlas) throw new Error('Нет атласа на overview')
    const map = atlas.querySelector<HTMLElement>('.final__atlas-map')
    if (!map) throw new Error('Нет карты атласа')
    expect(atlas.querySelectorAll('a')).toHaveLength(16)
    expect(atlas.querySelector('.final__atlas-stats')?.textContent).toContain('16 томов')
    expect(atlas.querySelector('.final__atlas-stats')?.textContent).toContain('3 295')
    const toggle = within(atlas).getByRole('button')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    await user.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(map).toHaveAttribute('hidden')
    expect(map).not.toBeVisible()
    ov.view.unmount()

    const sec = renderFinal('sec31')
    expect(sec.view.container.querySelector('.final__atlas')).toBeNull()
    sec.view.unmount()
  })

  test('закрытие вкладки не навигирует и переносит фокус на текущую вкладку', async () => {
    const user = userEvent.setup()
    const onToggleBookmark = vi.fn()
    const { view } = renderFinal('sec31', {
      bookmarks: ['role-house-manager', 'vol14'],
      onToggleBookmark,
    })
    const close = within(view.container).getByRole('button', {
      name: 'Снять с закрепления «Домоправитель»',
    })
    window.history.replaceState({}, '', '/')
    await user.click(close)
    expect(onToggleBookmark).toHaveBeenCalledWith('role-house-manager')
    expect(window.location.hash).toBe('')
    await waitFor(() => {
      expect(document.activeElement?.id).toBe('final-tab-sec31')
    })
  })

  test('звезда в hero вызывает onToggleBookmark с id страницы', async () => {
    const user = userEvent.setup()
    const onToggleBookmark = vi.fn()
    const { view } = renderFinal('sec31', { bookmarks: [], onToggleBookmark })
    const star = within(view.container).getByRole('button', {
      name: 'Добавить «Резиденция» в закладки',
    })
    await user.click(star)
    expect(onToggleBookmark).toHaveBeenCalledWith('sec31')
  })

  test('быстрые переходы собраны из полных страниц и ведут в #/final/', () => {
    const { view } = renderFinal('sec31')
    const quick = view.container.querySelector<HTMLElement>('[data-part="quick-links"]')
    if (!quick) throw new Error('Нет быстрых переходов')
    const links = [...quick.querySelectorAll('a')]
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '#/final/sec31',
      '#/final/role-house-manager',
      '#/final/protocol-fire',
      '#/final/process-kitchen-prep',
      '#/final/vol14',
    ])
    expect(within(quick).getByRole('link', { name: /Подготовка кухни к завтраку/ }).textContent)
      .toContain('Процесс')
  })
})

describe('карта hero-арта полного канона', () => {
  test('тома и подтома получают обложку своего тома', () => {
    expect(heroArtForFull(mustGetFullPage('vol02'))?.src).toBe('/art/v-02-security.webp')
    expect(heroArtForFull(mustGetFullPage('vol14'))?.src).toBe('/art/v-14-waves.webp')
    expect(heroArtForFull(mustGetFullPage('sec21'))?.src).toBe('/art/v-02-security.webp')
    expect(heroArtForFull(mustGetFullPage('sec31'))?.src).toBe('/art/h-02-residence.webp')
    expect(heroArtForFull(mustGetFullPage('overview'))?.src).toBe('/art/h-01-island.webp')
  })

  test('роли, протоколы, сценарии, преемственность, справка и процессы получают арт', () => {
    expect(heroArtForFull(mustGetFullPage('role-cso'))?.src).toBe('/art/v-02-security.webp')
    expect(heroArtForFull(mustGetFullPage('protocol-fire'))?.src).toBe('/art/v-02-security.webp')
    expect(heroArtForFull(mustGetFullPage('scenario-attack'))?.src).toBe('/art/v-13-contours.webp')
    expect(heroArtForFull(mustGetFullPage('succession-01'))?.src).toBe('/art/v-12-people.webp')
    expect(heroArtForFull(mustGetFullPage('helper-schemes'))?.src).toBe('/art/r-02-library.webp')
    expect(heroArtForFull(mustGetFullPage('process-cycle'))?.src).toBe('/art/h-04-staff.webp')
    expect(heroArtForFull(mustGetFullPage('process-city-canteen-breakfast'))?.src).toBe(
      '/art/h-01-island.webp',
    )
    expect(heroArtForFull(mustGetFullPage('process-kitchen-prep'))?.src).toBe('/art/h-02-residence.webp')
  })

  test('у каждой из 234 страниц полного канона есть hero-арт; фолбэк — только синтетически', () => {
    for (const page of FULL_PAGE_BY_ID.values()) {
      expect(heroArtForFull(page)?.src, page.id).toBeTruthy()
    }
    const synthetic: Page = { ...mustGetFullPage('vol14'), order: 99 }
    expect(heroArtForFull(synthetic)).toBeNull()
  })

  test('все 21 иллюстрация карты реально используются, включая ядро H-03', () => {
    const used = new Set(
      [...FULL_PAGE_BY_ID.values()]
        .map((page) => heroArtForFull(page)?.src)
        .filter((src): src is string => Boolean(src)),
    )
    expect(used.size).toBe(21)
    expect(used.has('/art/h-03-core.webp')).toBe(true)
    expect(heroArtForFull(mustGetFullPage('role-house-manager'))?.src).toBe('/art/h-03-core.webp')
  })
})

function StatefulFinal({ initialBookmarks }: { initialBookmarks: string[] }) {
  const [bookmarks, setBookmarks] = useState(initialBookmarks)
  const page = mustGetFullPage('sec31')
  return (
    <FinalCandidate
      page={page}
      breadcrumbs={buildBreadcrumbs(page, FULL_PAGE_BY_ID)}
      bookmarks={bookmarks}
      bookmarkedPages={getFullBookmarkedPages(bookmarks)}
      onToggleBookmark={(id) => setBookmarks((current) => toggleBookmark(current, id))}
      scope="test-stateful"
    />
  )
}

function TocFixture({ page, scope }: { page: Page; scope: string }) {
  return (
    <>
      <DocBody page={page} scope={scope} />
      <LocalToc page={page} scope={scope} />
    </>
  )
}

describe('рендер кода и пометки прототипа в DocBody', () => {
  test('код-блок рендерится как pre.doc-code, строки кода сохраняются', () => {
    const base = mustGetFullPage('sec31')
    const page: Page = {
      ...base,
      blocks: [{ type: 'code', language: 'yaml', text: 'id: house.kitchen.prep\ntitle: x' }],
    }
    const view = render(<DocBody page={page} scope="test-code" />)
    const pre = view.container.querySelector('pre.doc-code')
    expect(pre).not.toBeNull()
    expect(pre?.querySelector('code')?.textContent).toContain('id: house.kitchen.prep')
    expect(pre?.textContent).not.toContain('title: x\nid:')
    const details = view.container.querySelector('details.doc-code-details')
    expect(details).not.toBeNull()
    expect(details?.hasAttribute('open')).toBe(false)
    expect(details?.querySelector('summary')?.textContent).toContain('Служебные данные (YAML)')
  })

  test('полная карточка процесса показывает YAML из данных, без пометки фрагмента', () => {
    const page = mustGetFullPage('process-kitchen-prep')
    const view = render(<DocBody page={page} scope="test-full-process" />)
    const pre = view.container.querySelector('pre.doc-code')
    expect(pre).not.toBeNull()
    expect(pre?.textContent).toContain('id: house.kitchen.prep')
    expect(pre?.textContent).toContain('window: "05:00–06:00"')
    expect(view.container.querySelector('.doc-source')?.textContent).not.toContain(
      'фрагмент для прототипа',
    )
  })

  test('служебный вид страницы не дублируется в надзаголовке', () => {
    const process = renderFinal('process-kitchen-prep')
    expect(process.view.container.querySelector('.final__eyebrow')?.textContent).toBe('Процесс')
    process.view.unmount()

    const role = renderFinal('role-cso')
    expect(role.view.container.querySelector('.final__eyebrow')?.textContent).toBe(
      'Ролевая карточка · Роль',
    )
    role.view.unmount()
  })

  test('пометка «фрагмент для прототипа» видна только при excerpt: true', () => {
    const sample = mustGetPage('sec31')
    const sampleView = render(<DocBody page={sample} scope="test-sample" />)
    expect(sampleView.container.querySelector('.doc-source')?.textContent).toContain(
      'фрагмент для прототипа',
    )
    sampleView.unmount()

    const fullPage = mustGetFullPage('sec31')
    const fullView = render(<DocBody page={fullPage} scope="test-full" />)
    expect(fullView.container.querySelector('.doc-source')?.textContent).not.toContain(
      'фрагмент для прототипа',
    )
    fullView.unmount()
  })
})

describe('доработка итоговой сборки после ревью', () => {
  test('закрытие активной закреплённой вкладки снимает закрепление без навигации', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/')
    render(<StatefulFinal initialBookmarks={['sec31', 'vol14']} />)
    const close = screen.getByRole('button', { name: 'Снять с закрепления «Резиденция»' })
    await user.click(close)
    expect(window.location.hash).toBe('')
    expect(
      screen.queryByRole('button', { name: 'Снять с закрепления «Резиденция»' }),
    ).not.toBeInTheDocument()
    expect(document.querySelector('.final__tab.is-active')?.textContent).toContain('Резиденция')
    await waitFor(() => expect(document.activeElement?.id).toBe('final-tab-vol14'))
  })

  test('страница без заголовков: оглавление скрыто, контекст и переходы остаются', () => {
    const base = mustGetFullPage('sec31')
    const page: Page = { ...base, blocks: [{ type: 'paragraph', text: 'Без заголовков.' }] }
    const bookmarks = [...DEFAULT_BOOKMARKS]
    const view = render(
      <FinalCandidate
        page={page}
        breadcrumbs={buildBreadcrumbs(base, FULL_PAGE_BY_ID)}
        bookmarks={bookmarks}
        bookmarkedPages={getFullBookmarkedPages(bookmarks)}
        onToggleBookmark={() => undefined}
        scope="test-no-headings"
      />,
    )
    expect(view.container.querySelector('.local-toc')).toBeNull()
    expect(view.container.querySelector('.final__context')).not.toBeNull()
    expect(view.container.querySelector('[data-part="quick-links"]')).not.toBeNull()
  })

  test('активная вкладка в конце списка прокручивается в зону видимости', () => {
    const scrolled: Element[] = []
    const spy = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(function (this: Element) {
        scrolled.push(this)
      })
    const manyBookmarks = [
      'vol01', 'vol02', 'vol03', 'vol04', 'vol05', 'vol06', 'vol07', 'vol08',
      'vol09', 'vol10', 'vol11', 'vol12', 'vol13', 'vol14', 'vol15', 'vol16',
    ]
    const { view } = renderFinal('sec31', { bookmarks: manyBookmarks })
    const activeLink = view.container.querySelector('.final__tab.is-active .final__tab-link')
    expect(activeLink).not.toBeNull()
    expect(scrolled).toContain(activeLink)
    spy.mockRestore()
  })

  test('LocalToc уважает prefers-reduced-motion', async () => {
    const user = userEvent.setup()
    const page = mustGetFullPage('sec31')
    const scrollSpy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)

    let reduced = false
    const matchMedia = vi.fn().mockImplementation(() => ({ matches: reduced }))
    const original = window.matchMedia
    window.matchMedia = matchMedia as unknown as typeof window.matchMedia

    const { container, unmount } = render(<TocFixture page={page} scope="test-toc" />)
    const firstLink = container.querySelector<HTMLElement>('.local-toc__link')
    if (!firstLink) throw new Error('Нет ссылки оглавления')

    await user.click(firstLink)
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })

    reduced = true
    await user.click(firstLink)
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })

    unmount()
    scrollSpy.mockRestore()
    window.matchMedia = original
  })
})