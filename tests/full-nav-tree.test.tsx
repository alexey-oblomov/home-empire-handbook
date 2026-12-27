import { render } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { FullNavTree } from '../src/final/FullNavTree'
import { FULL_ALL_PAGE_IDS, FULL_PAGES } from '../src/domain/full-model'

function renderTree(currentPageId: string) {
  return render(<FullNavTree currentPageId={currentPageId} />)
}

function groups(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('.nav-group')]
}

function subgroupDetails(group: HTMLElement): HTMLDetailsElement[] {
  return [...group.querySelectorAll<HTMLDetailsElement>('details.nav-subgroup')]
}

function volumeItem(container: HTMLElement, volumeId: string): HTMLElement {
  const link = container.querySelector(`a[href="#/final/${volumeId}"]`)
  const item = link?.closest('li')
  if (!item) throw new Error(`Нет пункта дерева для ${volumeId}`)
  return item
}

describe('FullNavTree: полный сайдбар итогового канона', () => {
  test('три группы; тома — 17 корневых пунктов, обзор первый', () => {
    const { container } = renderTree('overview')
    const all = groups(container)
    expect(all.map((group) => group.querySelector('.nav-group__label')?.textContent)).toEqual([
      expect.stringContaining('Тома'),
      expect.stringContaining('Справочники'),
      expect.stringContaining('Процессы'),
    ])
    const volumeItems = all[0]?.querySelectorAll(':scope > .nav-group__list > li') ?? []
    expect(volumeItems).toHaveLength(17)
    const firstLink = volumeItems[0]?.querySelector('a')
    expect(firstLink?.getAttribute('href')).toBe('#/final/overview')
    expect(firstLink?.getAttribute('aria-current')).toBe('page')
  })

  test('9 томов с подтомами имеют сворачиваемые ветки, всего 41 подтом; вне активной ветки свёрнуты', () => {
    const { container } = renderTree('overview')
    const branches = [...container.querySelectorAll<HTMLDetailsElement>('details.nav-branch')]
    expect(branches).toHaveLength(9)
    const childLinks = branches.flatMap((branch) => [...branch.querySelectorAll('a')])
    expect(childLinks).toHaveLength(41)
    for (const branch of branches) expect(branch.open).toBe(false)
    const vol3 = volumeItem(container, 'vol03')
    expect(
      [...vol3.querySelectorAll('details a')].map((link) => link.getAttribute('href')),
    ).toEqual(['#/final/sec31', '#/final/sec32', '#/final/sec33', '#/final/sec34', '#/final/sec35'])
    // Тома без подтомов — обычные ссылки без ветки.
    expect(volumeItem(container, 'vol14').querySelector('details')).toBeNull()
  })

  test('активная ветка тома открыта: sec21 раскрывает vol02 и подсвечивает родителя', () => {
    const { container } = renderTree('sec21')
    const vol2 = volumeItem(container, 'vol02')
    const branch = vol2.querySelector<HTMLDetailsElement>('details.nav-branch')
    expect(branch?.open).toBe(true)
    const active = vol2.querySelector('a[href="#/final/sec21"]')
    expect(active?.getAttribute('aria-current')).toBe('page')
    expect(active?.className).toContain('is-active')
    const parentLink = vol2.querySelector('a[href="#/final/vol02"]')
    expect(parentLink?.className).toContain('is-active-branch')
    expect(parentLink?.getAttribute('aria-current')).toBeNull()
    const otherBranches = [...container.querySelectorAll<HTMLDetailsElement>('details.nav-branch')]
      .filter((details) => details !== branch)
    for (const details of otherBranches) expect(details.open).toBe(false)
  })

  test('активный том открыт и подсвечен сам: vol02; том без подтомов остаётся ссылкой', () => {
    const { container } = renderTree('vol02')
    const vol2 = volumeItem(container, 'vol02')
    expect(vol2.querySelector<HTMLDetailsElement>('details.nav-branch')?.open).toBe(true)
    expect(vol2.querySelector('a[href="#/final/vol02"]')?.getAttribute('aria-current')).toBe('page')
    const { container: other } = renderTree('vol14')
    const vol14 = volumeItem(other, 'vol14')
    expect(vol14.querySelector('details')).toBeNull()
    expect(vol14.querySelector('a[href="#/final/vol14"]')?.getAttribute('aria-current')).toBe('page')
  })

  test('справочники: 5 подгрупп с счётчиками 56/39/8/12/4 и ссылками всех страниц', () => {
    const { container } = renderTree('overview')
    const helpers = groups(container)[1]
    if (!helpers) throw new Error('Нет группы справочников')
    const details = subgroupDetails(helpers)
    const expected: [string, string, number][] = [
      ['roles', 'Ролевые карточки', 56],
      ['protocols', 'Протоколы', 39],
      ['scenarios', 'Сценарии', 8],
      ['succession', 'Преемственность', 12],
      ['reference', 'Словари и схемы', 4],
    ]
    expect(details).toHaveLength(expected.length)
    details.forEach((element, index) => {
      const [id, label, count] = expected[index]!
      expect(element.getAttribute('data-subgroup')).toBe(id)
      expect(element.querySelector('summary')?.textContent).toContain(label)
      expect(element.querySelector('.nav-subgroup__count')?.textContent).toBe(String(count))
      expect(element.querySelectorAll('a')).toHaveLength(count)
    })
  })

  test('процессы: 6 подгрупп с счётчиками 5/12/15/11/7/7', () => {
    const { container } = renderTree('overview')
    const processes = groups(container)[2]
    if (!processes) throw new Error('Нет группы процессов')
    const details = subgroupDetails(processes)
    const expected: [string, string, number][] = [
      ['model', 'Модель и смены', 5],
      ['house', 'Дом', 12],
      ['city', 'Город', 15],
      ['security', 'Безопасность', 11],
      ['supply', 'Снабжение', 7],
      ['construction', 'Стройка', 7],
    ]
    expect(details).toHaveLength(expected.length)
    details.forEach((element, index) => {
      const [id, label, count] = expected[index]!
      expect(element.getAttribute('data-subgroup')).toBe(id)
      expect(element.querySelector('summary')?.textContent).toContain(label)
      expect(element.querySelector('.nav-subgroup__count')?.textContent).toBe(String(count))
      expect(element.querySelectorAll('a')).toHaveLength(count)
    })
  })

  test('открыта только подгруппа активной страницы: role-cso раскрывает роли', () => {
    const { container } = renderTree('role-cso')
    const all = [...container.querySelectorAll<HTMLDetailsElement>('details.nav-subgroup')]
    const open = all.filter((element) => element.open)
    expect(open).toHaveLength(1)
    expect(open[0]?.getAttribute('data-subgroup')).toBe('roles')
    const active = container.querySelector('a[href="#/final/role-cso"]')
    expect(active?.getAttribute('aria-current')).toBe('page')
  })

  test('подгруппа процессов открывается у активного процесса: city', () => {
    const { container } = renderTree('process-city-canteen-breakfast')
    const open = [...container.querySelectorAll<HTMLDetailsElement>('details.nav-subgroup')]
      .filter((element) => element.open)
    expect(open).toHaveLength(1)
    expect(open[0]?.getAttribute('data-subgroup')).toBe('city')
    expect(
      container.querySelector('a[href="#/final/process-city-canteen-breakfast"]')?.getAttribute('aria-current'),
    ).toBe('page')
  })

  test('все ссылки ведут в #/final/ и каждая из 234 страниц встречается ровно один раз', () => {
    const { container } = renderTree('sec31')
    const links = [...container.querySelectorAll('a')]
    const ids = links.map((link) => {
      const href = link.getAttribute('href') ?? ''
      expect(href.startsWith('#/final/'), `ссылка «${link.textContent}» → ${href}`).toBe(true)
      return href.slice('#/final/'.length)
    })
    expect(ids).toHaveLength(FULL_PAGES.length)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(ids)).toEqual(new Set(FULL_ALL_PAGE_IDS))
  })

  test('ссылки имеют доступные aria-label с кодом и названием', () => {
    const { container } = renderTree('sec31')
    const active = container.querySelector('a[href="#/final/sec31"]')
    expect(active?.getAttribute('aria-label')).toBe('3.1: Резиденция')
    const role = container.querySelector('a[href="#/final/role-cso"]')
    expect(role?.getAttribute('aria-label')).toBe('Роль: Директор по безопасности')
  })

  test('активная ссылка прокручивается в видимую область сайдбара', () => {
    const scrolled: Element[] = []
    const spy = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(function (this: Element) {
        scrolled.push(this)
      })
    const { container } = renderTree('role-cso')
    const active = container.querySelector('a[href="#/final/role-cso"]')
    expect(active).not.toBeNull()
    expect(scrolled).toContain(active)
    spy.mockRestore()
  })
})