import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import App from '../src/app'
import { UchensScreen } from '../src/uchens/UchensScreen'
import {
  UCHENS_DEFAULT_FILE,
  UCHENS_FILES,
  searchUchensFiles,
} from '../src/domain/uchens-model'
import { uchensHref } from '../src/domain/navigation'

const ENTRY_PATH = 'КАМПАНИЯ_2026-12/00_ТОЧКА_ВХОДА.md'
const ENTRY_HEADING = 'Точка входа в кампанию — 25.12.2026'

describe('раздел «Учения»: экран и дерево', () => {
  test('README по умолчанию: заголовок, источник, зоны и дерево из 321 файла', () => {
    const view = render(<UchensScreen fileId={null} />)
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
    expect(view.container.querySelectorAll('h1')).toHaveLength(1)
    expect(view.container.querySelector('.uc')).not.toBeNull()
    expect(view.container.querySelector('.uc')?.getAttribute('data-screen')).toBe('uchens')
    for (const part of ['sidebar', 'content', 'breadcrumbs']) {
      expect(
        view.container.querySelectorAll(`[data-part="${part}"]`).length,
        part,
      ).toBeGreaterThan(0)
    }
    expect(view.container.querySelector('.doc-source')?.textContent).toContain(
      'docs/УЧЕНИЯ/README.md',
    )
    expect(view.container.querySelector('.doc-source')?.textContent).not.toContain(
      'фрагмент для прототипа',
    )
    expect(view.container.querySelectorAll('.uc-tree__link')).toHaveLength(UCHENS_FILES.length)
    expect(view.container.querySelectorAll('details[data-folder]').length).toBeGreaterThan(10)
    expect(view.container.querySelectorAll('a[href^="#/uchens"]').length).toBeGreaterThan(0)
  })

  test('активная ветка раскрыта, соседние папки свёрнуты, ссылка помечена aria-current', () => {
    const view = render(<UchensScreen fileId={ENTRY_PATH} />)
    expect(
      screen.getByRole('heading', { level: 1, name: ENTRY_HEADING }),
    ).toBeInTheDocument()
    const active = view.container.querySelector<HTMLElement>(
      '.uc-tree__link[aria-current="page"]',
    )
    expect(active?.getAttribute('href')).toBe(uchensHref(ENTRY_PATH))
    expect(active?.textContent).toContain('00 ТОЧКА ВХОДА')
    expect(
      view.container.querySelector('details[data-folder="КАМПАНИЯ_2026-12"]')?.hasAttribute('open'),
    ).toBe(true)
    expect(
      view.container.querySelector('details[data-folder="_ПЛАНЫ И ОПИСАНИЕ"]')?.hasAttribute('open'),
    ).toBe(false)
    expect(view.container.querySelectorAll('.uc-tree__link')).toHaveLength(UCHENS_FILES.length)
  })

  test('неизвестный и пустой id дают README', () => {
    const unknown = render(<UchensScreen fileId="нет-такого-файла.md" />)
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
    unknown.unmount()
    render(<UchensScreen fileId={null} />)
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
  })

  test('неизвестный файл в адресе нормализуется на README', async () => {
    window.history.replaceState({}, '', '/#/uchens/нет-файла.md')
    render(<UchensScreen fileId="нет-файла.md" />)
    await waitFor(() => expect(window.location.hash).toBe('#/uchens/README.md'))
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
  })

  test('JSON и .mjs показываются кодом, а не пустым текстом', () => {
    const json = render(
      <UchensScreen fileId="КАМПАНИЯ_2026-12/01_УЧЕНИЯ_I/01_БАЗОВАЯ_ЛИНИЯ.json" />,
    )
    const jsonCode = json.container.querySelector('pre.doc-code')
    expect(jsonCode?.textContent).toContain('"run": "I"')
    expect(jsonCode?.textContent).toContain('"capturedAt"')
    json.unmount()

    const mjs = render(
      <UchensScreen fileId="_ПЛАНЫ И ОПИСАНИЕ/КАЛИБРОВКА/фикстуры/сумма_ролей.mjs" />,
    )
    const mjsCode = mjs.container.querySelector('pre.doc-code')
    expect(mjsCode?.textContent).toContain('export function sumPeople')
    expect(mjsCode?.textContent).toContain('roles.length - 1')
  })

  test('у Markdown есть оглавление по разделам', () => {
    const view = render(<UchensScreen fileId={ENTRY_PATH} />)
    const toc = view.container.querySelector<HTMLElement>('.local-toc')
    expect(toc).not.toBeNull()
    expect(toc?.textContent).toContain('Что прочитать')
  })
})

describe('раздел «Учения»: поиск', () => {
  test('поиск по названию заменяет дерево результатами, очистка возвращает дерево', async () => {
    const user = userEvent.setup()
    render(<UchensScreen fileId={null} />)
    const search = screen.getByRole('searchbox', { name: 'Поиск по названию' })
    await user.type(search, 'находк')
    const region = screen.getByRole('region', { name: 'Результаты поиска' })
    const expected = searchUchensFiles(UCHENS_FILES, 'находк')
    expect(region.querySelectorAll('.uc-search__link')).toHaveLength(expected.length)
    expect(within(region).getByText(/Найдено:/u)).toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: 'Файлы учений' }),
    ).not.toBeInTheDocument()

    await user.clear(search)
    expect(screen.getByRole('navigation', { name: 'Файлы учений' })).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Результаты поиска' }),
    ).not.toBeInTheDocument()
  })

  test('пустой результат показывает сообщение и не оставляет ссылок', async () => {
    const user = userEvent.setup()
    render(<UchensScreen fileId={null} />)
    await user.type(screen.getByRole('searchbox', { name: 'Поиск по названию' }), 'zzz-нет-файла')
    const region = screen.getByRole('region', { name: 'Результаты поиска' })
    expect(within(region).getByText(/Ничего не найдено/u)).toBeInTheDocument()
    expect(within(region).getByText(/Найдено: 0/u)).toBeInTheDocument()
    expect(region.querySelectorAll('.uc-search__link')).toHaveLength(0)
  })

  test('пробельный запрос не прячет дерево', async () => {
    const user = userEvent.setup()
    render(<UchensScreen fileId={null} />)
    await user.type(screen.getByRole('searchbox', { name: 'Поиск по названию' }), '   ')
    expect(screen.getByRole('navigation', { name: 'Файлы учений' })).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Результаты поиска' }),
    ).not.toBeInTheDocument()
  })

  test('клик в результате открывает файл через адрес и сохраняет запрос', async () => {
    window.history.replaceState({}, '', '/#/uchens')
    const user = userEvent.setup()
    render(<App />)
    const search = await screen.findByRole('searchbox', { name: 'Поиск по названию' })
    await user.type(search, '00_ТОЧКА_ВХОДА')
    const results = screen.getByRole('region', { name: 'Результаты поиска' })
    const link = within(results).getByRole('link', { name: /00 ТОЧКА ВХОДА/u })
    await user.click(link)
    await waitFor(() => expect(window.location.hash).toBe(uchensHref(ENTRY_PATH)))
    expect(
      await screen.findByRole('heading', { level: 1, name: ENTRY_HEADING }),
    ).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Поиск по названию' })).toHaveValue(
      '00_ТОЧКА_ВХОДА',
    )
  })
})

describe('раздел «Учения» в приложении', () => {
  test('прямой вход по #/uchens открывает README и ставит заголовок', async () => {
    window.history.replaceState({}, '', '/#/uchens')
    render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('README · Учения · Хэндбук'))
    expect(document.querySelector('.final')).not.toBeNull()
  })

  test('#/uchens/<путь> открывает файл, неизвестный и битый адрес — README', () => {
    window.history.replaceState({}, '', `/${uchensHref(ENTRY_PATH)}`)
    const first = render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: ENTRY_HEADING }),
    ).toBeInTheDocument()
    first.unmount()

    window.history.replaceState({}, '', '/#/uchens/нет-файла.md')
    const second = render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
    second.unmount()

    window.history.replaceState({}, '', '/#/uchens/%zz')
    render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: UCHENS_DEFAULT_FILE.heading }),
    ).toBeInTheDocument()
  })

  test('главная и прямая сборка ведут в раздел «Учения»', async () => {
    const home = render(<App />)
    expect(await screen.findByRole('link', { name: 'Учения' })).toHaveAttribute(
      'href',
      '#/uchens',
    )
    home.unmount()

    window.history.replaceState({}, '', '/#/final')
    render(<App />)
    const link = await screen.findByRole('link', { name: 'Учения' })
    expect(link).toHaveAttribute('href', '#/uchens')
    await waitFor(() => expect(document.title).toBe('Резиденция · Хэндбук'))
  })

  test('из учений можно вернуться на главную, а не в галерею вариантов', () => {
    window.history.replaceState({}, '', '/#/uchens')
    render(<App />)
    expect(screen.queryByRole('link', { name: 'Все варианты' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Главная' })).toHaveAttribute('href', '#/')
  })

  test('переход из дерева обновляет активный файл и заголовок', async () => {
    window.history.replaceState({}, '', '/#/uchens')
    const user = userEvent.setup()
    render(<App />)
    const tree = screen.getByRole('navigation', { name: 'Файлы учений' })
    const link = within(tree).getByRole('link', { name: /00 ТОЧКА ВХОДА/u })
    await user.click(link)
    await waitFor(() => expect(window.location.hash).toBe(uchensHref(ENTRY_PATH)))
    expect(
      await screen.findByRole('heading', { level: 1, name: ENTRY_HEADING }),
    ).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('00 ТОЧКА ВХОДА · Учения · Хэндбук'))
  })
})
