import { describe, expect, test } from 'vitest'
import {
  ALL_PAGE_IDS,
  DEFAULT_BOOKMARKS,
  NAV_GROUPS,
  PAGE_BY_ID,
  PAGES,
  QUICK_LINK_IDS,
  SAMPLE,
  getBookmarkedPages,
  getQuickLinkPages,
  mustGetPage,
} from '../src/domain/model'
import {
  buildBreadcrumbs,
  buildNavGroups,
  finalHref,
  kindLabel,
  pageHref,
  parseRoute,
  parseRouteInfo,
  routeHash,
  uchensHref,
  variantHref,
} from '../src/domain/navigation'
import {
  BOOKMARKS_STORAGE_KEY,
  loadBookmarksRaw,
  parseBookmarksValue,
  saveBookmarks,
  toggleBookmark,
  type StorageLike,
} from '../src/domain/bookmarks'
import { FULL_PAGE_BY_ID, mustGetFullPage } from '../src/domain/full-model'
import { FAMILIES, VARIANTS, findVariant, familyLabel } from '../src/domain/variants'
import { formatPeople, formatUpdated, parseInline } from '../src/domain/text'
import { assetUrl, artSrcSet } from '../src/domain/assets'

class MemoryStorage implements StorageLike {
  data = new Map<string, string>()

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }
}

describe('демонстрационный срез канона', () => {
  test('состав среза: 31 страница, 16 томов, уникальные id', () => {
    expect(PAGES).toHaveLength(31)
    expect(SAMPLE.sample.pages).toBe(31)
    expect(SAMPLE.sample.volumes).toBe(16)
    expect(SAMPLE.pages).toHaveLength(31)
    expect(new Set(PAGES.map((page) => page.id)).size).toBe(PAGES.length)
    expect(ALL_PAGE_IDS.size).toBe(PAGES.length)
  })

  test('обязательные страницы среза на месте', () => {
    const required = [
      'overview',
      'vol01',
      'vol03',
      'vol14',
      'sec31',
      'sec32',
      'sec33',
      'sec34',
      'sec35',
      'role-house-manager',
      'protocol-fire',
      'process-kitchen-prep',
      'glossary',
    ]
    for (const id of required) expect(PAGE_BY_ID.has(id), id).toBe(true)
    expect(PAGES.filter((page) => page.kind === 'volume')).toHaveLength(16)
    expect(PAGES.filter((page) => page.kind === 'section')).toHaveLength(5)
  })

  test('все страницы имеют источник, заголовок и непустой фрагмент', () => {
    for (const page of PAGES) {
      expect(page.heading.length, page.id).toBeGreaterThan(0)
      expect(page.navTitle.length, page.id).toBeGreaterThan(0)
      expect(page.sourcePath.endsWith('.md'), page.id).toBe(true)
      expect(page.excerpt, page.id).toBe(true)
      expect(page.blocks.length, page.id).toBeGreaterThan(0)
      expect(page.title.length, page.id).toBeGreaterThan(0)
    }
  })

  test('родители существуют, подтома 3-го тома указывают на Том 3', () => {
    for (const page of PAGES) {
      if (page.parentId) {
        expect(PAGE_BY_ID.has(page.parentId), `${page.id} → ${page.parentId}`).toBe(true)
      }
    }
    const sections = PAGES.filter((page) => page.kind === 'section')
    expect(sections.map((page) => page.code)).toEqual(['3.1', '3.2', '3.3', '3.4', '3.5'])
    for (const section of sections) expect(section.parentId).toBe('vol03')
  })

  test('тома идут по порядку, коды совпадают с номером', () => {
    const volumes = PAGES.filter((page) => page.kind === 'volume')
    expect(volumes.map((page) => page.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    for (const volume of volumes) expect(volume.code).toBe(String(volume.order).padStart(2, '0'))
    expect(mustGetPage('overview').code).toBe('00')
    expect(mustGetPage('overview').kind).toBe('overview')
  })

  test('блоки контента имеют допустимую форму', () => {
    const types = new Set(['heading', 'paragraph', 'list', 'table', 'quote', 'code'])
    for (const page of PAGES) {
      for (const block of page.blocks) {
        expect(types.has(block.type), `${page.id}: ${block.type}`).toBe(true)
        if (block.type === 'heading') {
          expect([2, 3, 4]).toContain(block.level)
          expect(block.text.length).toBeGreaterThan(0)
        }
        if (block.type === 'table') {
          expect(block.head.length).toBeGreaterThan(0)
          for (const row of block.rows) expect(row.length).toBe(block.head.length)
        }
        if (block.type === 'list') expect(block.items.length).toBeGreaterThan(0)
        if (block.type === 'paragraph' || block.type === 'quote') {
          expect(block.text.length).toBeGreaterThan(0)
        }
        if (block.type === 'code') {
          expect(typeof block.language).toBe('string')
          expect(typeof block.text).toBe('string')
        }
      }
    }
  })

  test('быстрые переходы, закладки и превью указывают на существующие страницы', () => {
    for (const id of QUICK_LINK_IDS) expect(ALL_PAGE_IDS.has(id), id).toBe(true)
    expect(getQuickLinkPages()).toHaveLength(QUICK_LINK_IDS.length)
    for (const id of DEFAULT_BOOKMARKS) expect(ALL_PAGE_IDS.has(id), id).toBe(true)
    expect(getBookmarkedPages(DEFAULT_BOOKMARKS).map((page) => page.id)).toEqual([...DEFAULT_BOOKMARKS])
    expect(getBookmarkedPages([...DEFAULT_BOOKMARKS, 'нет-такой'])).toHaveLength(
      DEFAULT_BOOKMARKS.length,
    )
  })

  test('численность томов среза из агрегата индекса и совпадает с полным каноном', () => {
    const volumes = PAGES.filter((page) => page.kind === 'volume')
    expect(volumes).toHaveLength(16)
    for (const volume of volumes) {
      expect(volume.people, volume.id).toBe(mustGetFullPage(volume.id).people)
    }
    expect(volumes.reduce((sum, volume) => sum + (volume.people ?? 0), 0)).toBe(3295)
    expect(SAMPLE.sample.peopleTotal).toBe(3295)
    expect(mustGetPage('vol02').people).toBe(190)
    expect(mustGetPage('vol05').people).toBe(1117)
    expect(mustGetPage('vol03').people).toBe(123)
  })

  test('арт для прототипов описан с источниками', () => {
    expect(SAMPLE.art['island']?.src).toBe('/art/h-01-island.webp')
    expect(SAMPLE.art['residence']?.src).toBe('/art/h-02-residence.webp')
    expect(SAMPLE.art['island']?.caption).toContain('не канон')
    expect(SAMPLE.art['residence']?.source).toContain('assets/')
    expect(SAMPLE.art['island']?.width).toBe(1344)
    expect(SAMPLE.art['island']?.height).toBe(768)
  })
})

describe('навигация по канону', () => {
  test('дерево содержит три группы и каждую страницу ровно один раз', () => {
    const groups = buildNavGroups(PAGES)
    expect(groups.map((group) => group.label)).toEqual(['Тома', 'Справочники', 'Процессы'])
    expect(groups.map((group) => group.id)).toEqual(['volumes', 'helpers', 'processes'])
    expect(NAV_GROUPS).toEqual(groups)
    const seen = groups.flatMap((group) =>
      group.items.flatMap((item) => [item.page.id, ...item.children.map((child) => child.id)]),
    )
    expect(seen.sort()).toEqual(PAGES.map((page) => page.id).sort())
    expect(new Set(seen).size).toBe(seen.length)
  })

  test('у тома 3 пять подтомов, они идут по порядку', () => {
    const volumes = NAV_GROUPS[0]?.items ?? []
    const vol3 = volumes.find((item) => item.page.id === 'vol03')
    expect(vol3?.children.map((child) => child.id)).toEqual([
      'sec31',
      'sec32',
      'sec33',
      'sec34',
      'sec35',
    ])
    expect(volumes).toHaveLength(17)
    expect(volumes[0]?.page.id).toBe('overview')
  })

  test('справочники сгруппированы: роли, протоколы, сценарий, глоссарий', () => {
    const kinds = (NAV_GROUPS[1]?.items ?? []).map((item) => item.page.kind)
    expect(kinds).toEqual(['role', 'role', 'role', 'protocol', 'protocol', 'scenario', 'glossary'])
    expect((NAV_GROUPS[2]?.items ?? []).map((item) => item.page.id)).toEqual([
      'process-kitchen-prep',
      'process-breakfast',
    ])
  })

  test('крошки обзора: корень и текущая страница', () => {
    const crumbs = buildBreadcrumbs(mustGetPage('overview'), PAGE_BY_ID)
    expect(crumbs).toEqual([
      { label: 'Домашняя империя', pageId: null },
      { label: 'Обзор', pageId: null },
    ])
  })

  test('крошки подтома ведут через том-родитель', () => {
    const crumbs = buildBreadcrumbs(mustGetPage('sec31'), PAGE_BY_ID)
    expect(crumbs.map((crumb) => crumb.label)).toEqual([
      'Домашняя империя',
      'Тома',
      'Том 3. Дом',
      '3.1 · Резиденция',
    ])
    expect(crumbs.map((crumb) => crumb.pageId)).toEqual(['overview', null, 'vol03', null])
    expect(crumbs.at(-1)?.pageId).toBeNull()
  })

  test('крошки тома, роли и процесса', () => {
    expect(buildBreadcrumbs(mustGetPage('vol14'), PAGE_BY_ID).map((crumb) => crumb.label)).toEqual([
      'Домашняя империя',
      'Тома',
      'Том 14. Волны найма',
    ])
    expect(buildBreadcrumbs(mustGetPage('role-house-manager'), PAGE_BY_ID).map((crumb) => crumb.label)).toEqual([
      'Домашняя империя',
      'Справочники',
      'Ролевые карточки',
      'Домоправитель',
    ])
    expect(buildBreadcrumbs(mustGetPage('process-kitchen-prep'), PAGE_BY_ID).map((crumb) => crumb.label)).toEqual([
      'Домашняя империя',
      'Процессы',
      'Подготовка кухни к завтраку',
    ])
  })

  test('подписи видов страниц', () => {
    expect(kindLabel(mustGetPage('vol03'))).toBe('Том')
    expect(kindLabel(mustGetPage('sec31'))).toBe('Подтом')
    expect(kindLabel(mustGetPage('role-house-manager'))).toBe('Ролевая карточка')
    expect(kindLabel(mustGetPage('protocol-fire'))).toBe('Протокол')
    expect(kindLabel(mustGetPage('process-kitchen-prep'))).toBe('Процесс')
  })
})

describe('маршруты приложения и сохранённой лаборатории', () => {
  test('главная открывает итоговое приложение на «Обзоре»', () => {
    expect(parseRoute('')).toEqual({ screen: 'final', pageId: 'overview' })
    expect(parseRoute('#')).toEqual({ screen: 'final', pageId: 'overview' })
    expect(parseRoute('#/')).toEqual({ screen: 'final', pageId: 'overview' })
  })

  test('прямые адреса сохранённых прототипов продолжают разбираться', () => {
    expect(parseRoute('#/p/07')).toEqual({ screen: 'prototype', variantId: '07', pageId: null })
    expect(parseRoute('#/p/07/sec31')).toEqual({
      screen: 'prototype',
      variantId: '07',
      pageId: 'sec31',
    })
    expect(parseRoute('#/p/07/sec31/extra')).toEqual({
      screen: 'prototype',
      variantId: '07',
      pageId: 'sec31',
    })
    expect(parseRoute('#/p/07/нет-страницы')).toEqual({
      screen: 'prototype',
      variantId: '07',
      pageId: 'нет-страницы',
    })
  })

  test('неизвестный адрес и неизвестный вариант открывают главную с пометкой фолбэка', () => {
    expect(parseRoute('#/p/99/sec31')).toEqual({ screen: 'final', pageId: 'overview' })
    expect(parseRoute('#/что-то')).toEqual({ screen: 'final', pageId: 'overview' })
    expect(parseRoute('#/final/нет-страницы')).toEqual({
      screen: 'final',
      pageId: 'нет-страницы',
    })
    expect(parseRouteInfo('#/p/99/sec31').fallback).toBe('unknown-variant')
    expect(parseRouteInfo('#/что-то').fallback).toBe('unknown-address')
    expect(parseRouteInfo('#/final/нет-страницы').fallback).toBeNull()
  })

  test('битый процент в адресе не роняет разбор', () => {
    expect(parseRoute('#/p/%zz')).toEqual({ screen: 'final', pageId: 'overview' })
    expect(parseRoute('#/p/07/%zz')).toEqual({ screen: 'prototype', variantId: '07', pageId: null })
  })

  test('обратная сборка адреса', () => {
    expect(variantHref('07')).toBe('#/p/07')
    expect(variantHref('07', null)).toBe('#/p/07')
    expect(variantHref('07', 'sec31')).toBe('#/p/07/sec31')
    expect(pageHref('07', 'sec31')).toBe('#/p/07/sec31')
    expect(routeHash({ screen: 'prototype', variantId: '07', pageId: 'sec31' })).toBe(
      '#/p/07/sec31',
    )
    expect(routeHash(parseRoute('#/'))).toBe('#/final/overview')
    for (const hash of ['#/p/01', '#/p/01/sec31', '#/p/20/overview']) {
      expect(routeHash(parseRoute(hash))).toBe(hash)
    }
  })
})

describe('маршрут итоговой сборки', () => {
  test('разбор адресов #/final', () => {
    expect(parseRoute('#/final')).toEqual({ screen: 'final', pageId: null })
    expect(parseRoute('#/final/sec31')).toEqual({ screen: 'final', pageId: 'sec31' })
    expect(parseRoute('#/final/нет-страницы')).toEqual({
      screen: 'final',
      pageId: 'нет-страницы',
    })
    expect(parseRoute('#/final/sec31/extra')).toEqual({ screen: 'final', pageId: 'sec31' })
    expect(parseRoute('#/final/%zz')).toEqual({ screen: 'final', pageId: null })
    expect(parseRoute('#/final/%')).toEqual({ screen: 'final', pageId: null })
  })

  test('обратная сборка адреса #/final', () => {
    expect(finalHref()).toBe('#/final')
    expect(finalHref(null)).toBe('#/final')
    expect(finalHref('sec31')).toBe('#/final/sec31')
    expect(routeHash({ screen: 'final', pageId: null })).toBe('#/final')
    expect(routeHash({ screen: 'final', pageId: 'sec31' })).toBe('#/final/sec31')
  })

  test('круговая проверка хешей итоговой сборки', () => {
    for (const hash of ['#/final', '#/final/sec31', '#/final/overview']) {
      expect(routeHash(parseRoute(hash))).toBe(hash)
    }
  })
})

describe('маршрут раздела «Учения»', () => {
  const nested = 'КАМПАНИЯ_2026-12/00_ТОЧКА_ВХОДА.md'
  const encoded = encodeURIComponent(nested)

  test('разбор адресов #/uchens', () => {
    expect(parseRoute('#/uchens')).toEqual({ screen: 'uchens', fileId: null })
    expect(parseRoute('#/uchens/')).toEqual({ screen: 'uchens', fileId: null })
    expect(parseRoute('#/uchens/README.md')).toEqual({ screen: 'uchens', fileId: 'README.md' })
    expect(parseRoute(`#/uchens/${encoded}`)).toEqual({ screen: 'uchens', fileId: nested })
    expect(parseRoute(`#/uchens/${nested}`)).toEqual({ screen: 'uchens', fileId: nested })
    expect(parseRoute('#/uchens/нет-файла.md')).toEqual({
      screen: 'uchens',
      fileId: 'нет-файла.md',
    })
    expect(parseRoute('#/uchens/%zz')).toEqual({ screen: 'uchens', fileId: null })
    expect(parseRoute('#/uchens/%')).toEqual({ screen: 'uchens', fileId: null })
  })

  test('обратная сборка адреса #/uchens', () => {
    expect(uchensHref()).toBe('#/uchens')
    expect(uchensHref(null)).toBe('#/uchens')
    expect(uchensHref('README.md')).toBe('#/uchens/README.md')
    expect(uchensHref(nested)).toBe(`#/uchens/${encoded}`)
    expect(routeHash({ screen: 'uchens', fileId: null })).toBe('#/uchens')
    expect(routeHash({ screen: 'uchens', fileId: nested })).toBe(`#/uchens/${encoded}`)
  })

  test('круговая проверка новых хешей учений', () => {
    for (const hash of ['#/uchens', '#/uchens/README.md', `#/uchens/${encoded}`]) {
      expect(routeHash(parseRoute(hash))).toBe(hash)
    }
  })

  test('адреса с путём в процентах не ломают разбор', () => {
    expect(parseRoute(`#/uchens/${encoded}/extra`)).toEqual({
      screen: 'uchens',
      fileId: `${nested}/extra`,
    })
    expect(parseRoute('#/uchens/%2F')).toEqual({ screen: 'uchens', fileId: '/' })
  })
})

describe('маршрут полного канона', () => {
  test('#/final/новый-id валиден по полному канону', () => {
    expect(parseRoute('#/final/sec21')).toEqual({ screen: 'final', pageId: 'sec21' })
    expect(parseRoute('#/final/sec1014')).toEqual({ screen: 'final', pageId: 'sec1014' })
    expect(parseRoute('#/final/process-city-canteen-breakfast')).toEqual({
      screen: 'final',
      pageId: 'process-city-canteen-breakfast',
    })
    expect(parseRoute('#/final/succession-01')).toEqual({ screen: 'final', pageId: 'succession-01' })
    expect(parseRoute('#/final/helper-schemes')).toEqual({ screen: 'final', pageId: 'helper-schemes' })
    expect(parseRoute('#/final/process-model')).toEqual({ screen: 'final', pageId: 'process-model' })
  })

  test('#/final с неизвестным id передаёт его экрану как есть', () => {
    expect(parseRoute('#/final/нет-такой-страницы')).toEqual({
      screen: 'final',
      pageId: 'нет-такой-страницы',
    })
    expect(parseRoute('#/final/process-house-kitchen-prep')).toEqual({
      screen: 'final',
      pageId: 'process-house-kitchen-prep',
    })
    expect(parseRoute('#/final/%zz')).toEqual({ screen: 'final', pageId: null })
  })

  test('старые id среза валидны и в полном каноне', () => {
    expect(parseRoute('#/final/sec31')).toEqual({ screen: 'final', pageId: 'sec31' })
    expect(parseRoute('#/final/role-house-manager')).toEqual({
      screen: 'final',
      pageId: 'role-house-manager',
    })
    expect(parseRoute('#/final/process-kitchen-prep')).toEqual({
      screen: 'final',
      pageId: 'process-kitchen-prep',
    })
  })

  test('круговая проверка новых хешей полного канона', () => {
    for (const hash of [
      '#/final/sec21',
      '#/final/sec1014',
      '#/final/succession-01',
      '#/final/process-model',
    ]) {
      expect(routeHash(parseRoute(hash))).toBe(hash)
    }
  })
})

describe('крошки полного канона', () => {
  test('подтом полного канона ведёт через том-родитель из переданной карты', () => {
    const crumbs = buildBreadcrumbs(mustGetFullPage('sec21'), FULL_PAGE_BY_ID)
    expect(crumbs.map((crumb) => crumb.label)).toEqual([
      'Домашняя империя',
      'Тома',
      'Том 2. Безопасность',
      '2.1 · Физика',
    ])
    expect(crumbs.map((crumb) => crumb.pageId)).toEqual(['overview', null, 'vol02', null])
  })

  test('родитель ищется именно в переданной карте: пустая карта пропускает том', () => {
    const crumbs = buildBreadcrumbs(mustGetFullPage('sec21'), new Map())
    expect(crumbs.map((crumb) => crumb.label)).toEqual([
      'Домашняя империя',
      'Тома',
      '2.1 · Физика',
    ])
  })

  test('своя карта страниц меняет крошку родителя', () => {
    const parent = mustGetFullPage('vol02')
    const custom = new Map([[parent.id, { ...parent, title: 'Особый том' }]])
    const crumbs = buildBreadcrumbs(mustGetFullPage('sec21'), custom)
    expect(crumbs[2]?.label).toBe('Том 2. Особый том')
    expect(crumbs[2]?.pageId).toBe('vol02')
  })

  test('крошки новых видов: преемственность, справка и модель процессов', () => {
    expect(
      buildBreadcrumbs(mustGetFullPage('succession-01'), FULL_PAGE_BY_ID).map((crumb) => crumb.label),
    ).toEqual(['Домашняя империя', 'Справочники', 'Преемственность', 'Глава кабинета (CoS)'])
    expect(
      buildBreadcrumbs(mustGetFullPage('helper-schemes'), FULL_PAGE_BY_ID).map((crumb) => crumb.label),
    ).toEqual(['Домашняя империя', 'Справочники', 'Словари и схемы', 'Схемы'])
    expect(
      buildBreadcrumbs(mustGetFullPage('process-cycle'), FULL_PAGE_BY_ID).map((crumb) => crumb.label),
    ).toEqual(['Домашняя империя', 'Процессы', 'Суточный цикл: мастер-таймлайн суток'])
  })

  test('крошки прежних страниц среза не изменились с полной картой', () => {
    expect(buildBreadcrumbs(mustGetFullPage('sec31'), FULL_PAGE_BY_ID)).toEqual(
      buildBreadcrumbs(mustGetPage('sec31'), PAGE_BY_ID),
    )
    expect(buildBreadcrumbs(mustGetFullPage('role-house-manager'), FULL_PAGE_BY_ID)).toEqual(
      buildBreadcrumbs(mustGetPage('role-house-manager'), PAGE_BY_ID),
    )
  })
})

describe('текст и форматирование', () => {
  test('parseInline разбирает жирный, курсив и код', () => {
    expect(parseInline('**жирный** и *курсив* и `код`')).toEqual([
      { kind: 'strong', value: 'жирный' },
      { kind: 'text', value: ' и ' },
      { kind: 'em', value: 'курсив' },
      { kind: 'text', value: ' и ' },
      { kind: 'code', value: 'код' },
    ])
  })

  test('parseInline не ломается на пустом тексте и одиноких маркерах', () => {
    expect(parseInline('')).toEqual([])
    expect(parseInline('просто текст')).toEqual([{ kind: 'text', value: 'просто текст' }])
    expect(parseInline('**незакрытый')).toEqual([{ kind: 'text', value: '**незакрытый' }])
  })

  test('даты и числа выводятся по-русски', () => {
    expect(formatUpdated('2026-12-08')).toBe('08.12.2026')
    expect(formatUpdated(null)).toBeNull()
    expect(formatUpdated('не дата')).toBe('не дата')
    expect(formatPeople(3295)).toBe('3 295')
    expect(formatPeople(null)).toBeNull()
  })
})

describe('закладки', () => {
  test('добавление и удаление не мутирует исходный список', () => {
    const source = ['sec31']
    expect(toggleBookmark(source, 'vol14')).toEqual(['sec31', 'vol14'])
    expect(source).toEqual(['sec31'])
    expect(toggleBookmark(source, 'sec31')).toEqual([])
    expect(toggleBookmark(['sec31', 'vol14'], 'sec31')).toEqual(['vol14'])
  })

  test('пустой сохранённый список — это намеренное пустое состояние', () => {
    const storage = new MemoryStorage()
    storage.setItem(BOOKMARKS_STORAGE_KEY, '[]')
    expect(loadBookmarksRaw(storage, ['default'])).toEqual([])
  })

  test('невалидные элементы игнорируются, дубли схлопываются', () => {
    const storage = new MemoryStorage()
    storage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['a', 'x', 'a', 'b', 42, null]))
    expect(loadBookmarksRaw(storage, ['default'])).toEqual(['a', 'x', 'b'])
    expect(parseBookmarksValue('["a", "x", "a", "b", 42, null]')).toEqual(['a', 'x', 'b'])
  })

  test('испорченное, не-массив и недоступное хранилище не роняют приложение', () => {
    const malformed = new MemoryStorage()
    malformed.setItem(BOOKMARKS_STORAGE_KEY, '{oops')
    expect(loadBookmarksRaw(malformed, ['default'])).toEqual(['default'])
    const nonArray = new MemoryStorage()
    nonArray.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify({ a: true }))
    expect(loadBookmarksRaw(nonArray, ['default'])).toEqual(['default'])
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('недоступно')
      },
      setItem: () => undefined,
    }
    expect(loadBookmarksRaw(throwing, ['default'])).toEqual(['default'])
    expect(loadBookmarksRaw(null, ['default'])).toEqual(['default'])
  })

  test('сохранение возвращает false при ошибке и true при успехе', () => {
    const storage = new MemoryStorage()
    expect(saveBookmarks(storage, ['a', 'b'])).toBe(true)
    expect(storage.getItem(BOOKMARKS_STORAGE_KEY)).toBe('["a","b"]')
    const throwing: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('переполнено')
      },
    }
    expect(saveBookmarks(throwing, ['a'])).toBe(false)
    expect(saveBookmarks(null, ['a'])).toBe(false)
  })

  test('сырое чтение и parseBookmarksValue сохраняют неизвестные id до проверки экраном', () => {
    expect(parseBookmarksValue(null)).toBeNull()
    expect(parseBookmarksValue('{oops')).toBeNull()
    expect(parseBookmarksValue('[1, "a", "a"]')).toEqual(['a'])
    const storage = new MemoryStorage()
    expect(loadBookmarksRaw(storage, ['default'])).toEqual(['default'])
    storage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(['unknown', 'sec21']))
    expect(loadBookmarksRaw(storage, ['default'])).toEqual(['unknown', 'sec21'])
    expect(loadBookmarksRaw(null, ['default'])).toEqual(['default'])
  })
})

describe('метаданные вариантов', () => {
  test('20 вариантов, уникальные id и имена, по 5 в каждом семействе', () => {
    expect(VARIANTS).toHaveLength(20)
    expect(new Set(VARIANTS.map((variant) => variant.id)).size).toBe(20)
    expect(new Set(VARIANTS.map((variant) => variant.name)).size).toBe(20)
    expect(VARIANTS.map((variant) => variant.id)).toEqual(
      Array.from({ length: 20 }, (_, index) => String(index + 1).padStart(2, '0')),
    )
    for (const family of FAMILIES) {
      expect(VARIANTS.filter((variant) => variant.family === family.id)).toHaveLength(5)
      expect(familyLabel(family.id)).toBe(family.label)
    }
    expect(findVariant('07')?.name).toBe('Полка')
    expect(findVariant('21')).toBeUndefined()
  })

  test('у каждого варианта есть валидное превью, палитра, подсказки и описание', () => {
    for (const variant of VARIANTS) {
      expect(ALL_PAGE_IDS.has(variant.previewPageId), variant.id).toBe(true)
      expect(variant.palette).toHaveLength(3)
      expect(variant.highlights).toHaveLength(3)
      expect(variant.tagline.length, variant.id).toBeGreaterThan(0)
      expect(variant.summary.length, variant.id).toBeGreaterThan(0)
      expect(variant.name.length, variant.id).toBeGreaterThan(0)
    }
  })
})

describe('путь к публичным ассетам', () => {
  test('assetUrl учитывает подпапку GitHub Pages и не ломает корень', () => {
    expect(assetUrl('/art/h-01-island.webp')).toBe('/art/h-01-island.webp')
    expect(assetUrl('/art/h-01-island.webp', '/home-empire-handbook/')).toBe(
      '/home-empire-handbook/art/h-01-island.webp',
    )
    expect(assetUrl('/art/h-01-island.webp', '/home-empire-handbook')).toBe(
      '/home-empire-handbook/art/h-01-island.webp',
    )
    expect(assetUrl('art/h-01-island.webp', '/home-empire-handbook/')).toBe(
      'art/h-01-island.webp',
    )
    expect(assetUrl('/art/h-01-island.webp', '')).toBe('/art/h-01-island.webp')
  })

  test('artSrcSet добавляет уменьшенный вариант 900w и не трогает не-WebP', () => {
    expect(artSrcSet('/art/h-01-island.webp')).toBe(
      '/art/h-01-island-900.webp 900w, /art/h-01-island.webp 1344w',
    )
    expect(artSrcSet('/art/h-01-island.webp', '/home-empire-handbook/')).toBe(
      '/home-empire-handbook/art/h-01-island-900.webp 900w, /home-empire-handbook/art/h-01-island.webp 1344w',
    )
    expect(artSrcSet('/art/h-01-island.png')).toBeUndefined()
    expect(artSrcSet('art/h-01-island.webp')).toBe(
      'art/h-01-island-900.webp 900w, art/h-01-island.webp 1344w',
    )
  })
})
