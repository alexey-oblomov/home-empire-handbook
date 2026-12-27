import { describe, expect, test } from 'vitest'
import {
  FULL,
  FULL_ALL_PAGE_IDS,
  FULL_PAGE_BY_ID,
  FULL_PAGES,
  getFullBookmarkedPages,
  getFullPage,
  getFullQuickLinkPages,
  mustGetFullPage,
} from '../src/domain/full-model'
import { kindLabel } from '../src/domain/navigation'
import { DEFAULT_BOOKMARKS, QUICK_LINK_IDS, type Page } from '../src/domain/model'

const byKind = (kind: Page['kind']): Page[] => FULL_PAGES.filter((page) => page.kind === kind)

function codeBlocks(page: Page) {
  return page.blocks.filter((block) => block.type === 'code')
}

describe('полный канон: состав из спеки', () => {
  test('ровно 234 страницы и уникальные id', () => {
    expect(FULL_PAGES).toHaveLength(234)
    expect(FULL.full.pages).toBe(234)
    expect(new Set(FULL_PAGES.map((page) => page.id)).size).toBe(234)
    expect(FULL_ALL_PAGE_IDS.size).toBe(234)
    expect(FULL_PAGE_BY_ID.size).toBe(234)
  })

  test('счётчики по видам: 1 обзор, 16 томов, 41 подтом, 56 ролей', () => {
    expect(byKind('overview')).toHaveLength(1)
    expect(byKind('volume')).toHaveLength(16)
    expect(byKind('section')).toHaveLength(41)
    expect(byKind('role')).toHaveLength(56)
  })

  test('счётчики справочников: 39 протоколов, 8 сценариев, 12 преемственностей, 4 справки', () => {
    expect(byKind('protocol')).toHaveLength(39)
    expect(byKind('scenario')).toHaveLength(8)
    expect(byKind('succession')).toHaveLength(12)
    expect(byKind('reference')).toHaveLength(4)
  })

  test('счётчики процессов: 5 моделей и 52 карточки', () => {
    expect(byKind('process-model')).toHaveLength(5)
    expect(byKind('process')).toHaveLength(52)
  })

  test('подгруппы процессов: модель 5, дом 12, город 15, безопасность 11, снабжение 7, стройка 7', () => {
    const counts = (subgroup: string) =>
      FULL_PAGES.filter((page) => page.group === 'processes' && page.subgroup === subgroup).length
    expect(counts('model')).toBe(5)
    expect(counts('house')).toBe(12)
    expect(counts('city')).toBe(15)
    expect(counts('security')).toBe(11)
    expect(counts('supply')).toBe(7)
    expect(counts('construction')).toBe(7)
  })
})

describe('полный канон: прежние и новые id', () => {
  const PRESERVED = [
    'overview',
    'vol01', 'vol02', 'vol03', 'vol04', 'vol05', 'vol06', 'vol07', 'vol08',
    'vol09', 'vol10', 'vol11', 'vol12', 'vol13', 'vol14', 'vol15', 'vol16',
    'sec31', 'sec32', 'sec33', 'sec34', 'sec35',
    'role-house-manager',
    'protocol-fire',
    'protocol-guest',
    'scenario-attack',
    'glossary',
    'process-kitchen-prep',
    'process-breakfast',
  ]

  test('прежние id из демонстрационного среза разрешаются в полном каноне', () => {
    for (const id of PRESERVED) expect(FULL_PAGE_BY_ID.has(id), id).toBe(true)
  })

  test('новые подтома получают sec + код без точек', () => {
    expect(FULL_PAGE_BY_ID.has('sec21'), '02.1 → sec21').toBe(true)
    expect(FULL_PAGE_BY_ID.has('sec1014'), '10.14 → sec1014').toBe(true)
    expect(FULL_PAGE_BY_ID.has('sec163'), '16.3 → sec163').toBe(true)
    expect(FULL_PAGE_BY_ID.has('sec101'), '10.1 → sec101').toBe(true)
  })

  test('роли, протоколы и процессы используют свои правила id', () => {
    expect(FULL_PAGE_BY_ID.has('role-house-manager')).toBe(true)
    expect(FULL_PAGE_BY_ID.has('role-cso')).toBe(true)
    expect(FULL_PAGE_BY_ID.has('protocol-medical')).toBe(true)
    expect(FULL_PAGE_BY_ID.has('process-city-canteen-breakfast')).toBe(true)
    expect(FULL_PAGE_BY_ID.has('process-house-kitchen-prep')).toBe(false)
    expect(FULL_PAGE_BY_ID.get('process-kitchen-prep')?.kind).toBe('process')
    expect(FULL_PAGE_BY_ID.get('process-breakfast')?.kind).toBe('process')
  })

  test('сценарии, преемственность, справка и модель процессов — читаемые id', () => {
    for (const id of [
      'scenario-hide-friends', 'scenario-trojan-horse', 'scenario-siege',
      'scenario-magnussen', 'scenario-red-wedding', 'scenario-double',
      'scenario-red-wedding-guests',
    ]) {
      expect(FULL_PAGE_BY_ID.has(id), id).toBe(true)
    }
    for (let index = 1; index <= 12; index += 1) {
      expect(FULL_PAGE_BY_ID.has(`succession-${String(index).padStart(2, '0')}`)).toBe(true)
    }
    for (const id of ['helper-subordination', 'helper-positions', 'helper-schemes']) {
      expect(FULL_PAGE_BY_ID.has(id), id).toBe(true)
    }
    for (const id of ['process-model', 'process-cycle', 'process-shifts', 'process-coverage', 'process-findings']) {
      expect(FULL_PAGE_BY_ID.has(id), id).toBe(true)
    }
  })

  test('десять базовых протоколов получены из 00_Базовые протоколы.md', () => {
    const baseIds = [
      'protocol-medical', 'protocol-threat', 'protocol-cyber', 'protocol-insider',
      'protocol-food-safety', 'protocol-travel', 'protocol-crisis-comms',
      'protocol-audit', 'protocol-evac', 'protocol-code-phrase',
    ]
    for (const id of baseIds) {
      const page = FULL_PAGE_BY_ID.get(id)
      expect(page, id).toBeDefined()
      expect(page?.sourcePath).toBe('Helpers/Протоколы/00_Базовые протоколы.md')
      expect(page?.kind).toBe('protocol')
    }
  })
})

describe('полный канон: целостность страниц', () => {
  test('нет excerpt и truncated, все страницы полные', () => {
    for (const page of FULL_PAGES) {
      expect(page.excerpt, page.id).toBe(false)
      expect(page.blocks.length, page.id).toBeGreaterThan(0)
      expect(page.heading.length, page.id).toBeGreaterThan(0)
      expect(page.navTitle.length, page.id).toBeGreaterThan(0)
      expect(page.title.length, page.id).toBeGreaterThan(0)
      expect(page.sourcePath.endsWith('.md'), page.id).toBe(true)
      for (const block of page.blocks) {
        if (block.type === 'list' || block.type === 'table') {
          expect(block.truncated, `${page.id}: ${block.type}`).toBe(false)
        }
      }
    }
  })

  test('многострочные цитаты разобраны, сырых >-маркеров нет', () => {
    const residence = mustGetFullPage('sec31')
    expect(
      residence.blocks.some(
        (block) => block.type === 'paragraph' && block.text.includes('Сокращения в файле'),
      ),
    ).toBe(true)
    expect(
      residence.blocks.some(
        (block) =>
          block.type === 'list' && block.items.some((item) => item.includes('Главный врач')),
      ),
    ).toBe(true)
    for (const page of FULL_PAGES) {
      for (const block of page.blocks) {
        if (block.type === 'quote') {
          expect(block.text, page.id).not.toMatch(/(?:^|\s)>\s/u)
          expect(block.text, page.id).not.toContain('> >')
        }
        if (block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote') {
          expect(block.text, page.id).not.toContain('> >')
        }
        if (block.type === 'list') {
          for (const item of block.items) expect(item, page.id).not.toContain('> >')
        }
        if (block.type === 'table') {
          expect(block.head.join(' '), page.id).not.toContain('> >')
          for (const row of block.rows) expect(row.join(' '), page.id).not.toContain('> >')
        }
      }
    }
  })

  test('код-блоки сохранены: YAML карточек процессов и код модели', () => {
    const prep = mustGetFullPage('process-kitchen-prep')
    const yaml = codeBlocks(prep)[0]
    expect(yaml).toBeDefined()
    expect(yaml?.language).toBe('yaml')
    expect(yaml?.text).toContain('id: house.kitchen.prep')
    const model = mustGetFullPage('process-model')
    expect(codeBlocks(model).length).toBeGreaterThan(0)
  })

  test('строки внутри кода не считаются заголовками и таблицами', () => {
    const prep = mustGetFullPage('process-kitchen-prep')
    const yaml = codeBlocks(prep)[0]
    expect(yaml).toBeDefined()
    expect(yaml?.text).toContain('window: "05:00–06:00"')
    for (const block of prep.blocks) {
      if (block.type === 'heading') {
        expect(block.text).not.toMatch(/^(id|domain|owner|title|window):/u)
      }
      if (block.type === 'table') {
        expect(block.head.join(' ')).not.toMatch(/^(id|domain|owner):/u)
      }
    }
  })

  test('H1 не дублируется в теле, а живёт как heading страницы', () => {
    const residence = mustGetFullPage('sec31')
    expect(residence.heading).toBe('Том 3.1. Резиденция')
    for (const block of residence.blocks) {
      if (block.type === 'heading') {
        expect(block.text).not.toBe('Том 3.1. Резиденция')
      }
    }
  })

  test('родители подтомов существуют и указывают на том', () => {
    for (const page of byKind('section')) {
      expect(page.parentId, page.id).not.toBeNull()
      const parent = FULL_PAGE_BY_ID.get(page.parentId ?? '')
      expect(parent, `${page.id} → ${page.parentId}`).toBeDefined()
      expect(parent?.kind).toBe('volume')
    }
    expect(mustGetFullPage('sec31').parentId).toBe('vol03')
    expect(mustGetFullPage('sec1014').parentId).toBe('vol10')
  })

  test('tome заполнен для томов, подтомов, ролей и протоколов', () => {
    expect(mustGetFullPage('vol03').tome).toBe(3)
    expect(mustGetFullPage('sec31').tome).toBe(3)
    expect(mustGetFullPage('role-house-manager').tome).toBe(3)
    expect(mustGetFullPage('protocol-fire').tome).toBe(2)
    expect(mustGetFullPage('overview').tome).toBeNull()
    expect(mustGetFullPage('process-kitchen-prep').tome).toBeNull()
  })

  test('владельцы ролей и протоколов разрешены до названий', () => {
    expect(mustGetFullPage('role-house-manager').owner).toBe('Глава кабинета')
    expect(mustGetFullPage('protocol-fire').owner).toBe('Пожарный инспектор резиденции')
    expect(mustGetFullPage('process-kitchen-prep').owner).toBe('Домоправитель')
  })
})

describe('полный канон: доступ и подписи', () => {
  test('getFullPage и mustGetFullPage работают', () => {
    expect(getFullPage('sec31')?.id).toBe('sec31')
    expect(getFullPage(null)).toBeUndefined()
    expect(getFullPage('нет-страницы')).toBeUndefined()
    expect(mustGetFullPage('overview').kind).toBe('overview')
    expect(() => mustGetFullPage('нет-страницы')).toThrow()
  })

  test('подписи новых видов страниц', () => {
    expect(kindLabel(mustGetFullPage('succession-01'))).toBe('Преемственность')
    expect(kindLabel(mustGetFullPage('helper-schemes'))).toBe('Справочный документ')
    expect(kindLabel(mustGetFullPage('process-model'))).toBe('Модель процессов')
    expect(kindLabel(mustGetFullPage('glossary'))).toBe('Справочный документ')
  })

  test('getFullQuickLinkPages даёт полные страницы общих быстрых переходов', () => {
    const pages = getFullQuickLinkPages()
    expect(pages.map((page) => page.id)).toEqual([...QUICK_LINK_IDS])
    for (const page of pages) expect(page.excerpt, page.id).toBe(false)
    expect(pages.find((page) => page.id === 'process-kitchen-prep')?.heading).toBe(
      'Процесс: Подготовка кухни к завтраку',
    )
  })

  test('getFullBookmarkedPages сохраняет порядок, пропускает неизвестные id', () => {
    const pages = getFullBookmarkedPages(['sec21', 'нет-такой', 'sec31', 'succession-07', 'sec21'])
    expect(pages.map((page) => page.id)).toEqual(['sec21', 'sec31', 'succession-07', 'sec21'])
    expect(getFullBookmarkedPages([])).toEqual([])
  })

  test('старые закладки среза остаются валидными в полном каноне', () => {
    const old = [...DEFAULT_BOOKMARKS, 'process-kitchen-prep']
    const pages = getFullBookmarkedPages(old)
    expect(pages.map((page) => page.id)).toEqual(old)
    for (const page of pages) expect(page.excerpt, page.id).toBe(false)
  })

  test('сводные счётчики в full согласуются с pages', () => {
    expect(FULL.full.volumes).toBe(byKind('volume').length)
    expect(FULL.full.sections).toBe(byKind('section').length)
    expect(FULL.full.roles).toBe(byKind('role').length)
    expect(FULL.full.protocols).toBe(byKind('protocol').length)
    expect(FULL.full.scenarios).toBe(byKind('scenario').length)
    expect(FULL.full.successions).toBe(byKind('succession').length)
    expect(FULL.full.references).toBe(byKind('reference').length)
    expect(FULL.full.processModels).toBe(byKind('process-model').length)
    expect(FULL.full.processes).toBe(byKind('process').length)
    expect(FULL.full.peopleTotal).toBe(3295)
  })
})

describe('полный канон: исправления по код-ревью', () => {
  const VOLUME_PEOPLE: Record<string, number> = {
    vol01: 8, vol02: 190, vol03: 123, vol04: 1002, vol05: 1117, vol06: 14,
    vol07: 580, vol08: 30, vol09: 24, vol10: 3, vol11: 18, vol12: 14,
    vol13: 52, vol14: 0, vol15: 64, vol16: 56,
  }

  test('I-1: численность корневых томов берётся из агрегата индекса, сумма 3 295', () => {
    const volumes = byKind('volume')
    expect(volumes).toHaveLength(16)
    for (const volume of volumes) {
      expect(volume.people, volume.id).toBe(VOLUME_PEOPLE[volume.id])
    }
    expect(mustGetFullPage('vol02').people).toBe(190)
    expect(mustGetFullPage('vol05').people).toBe(1117)
    expect(volumes.reduce((sum, volume) => sum + (volume.people ?? 0), 0)).toBe(3295)
  })

  const BASE_PROTOCOL_IDS = [
    'protocol-medical', 'protocol-threat', 'protocol-cyber', 'protocol-insider',
    'protocol-food-safety', 'protocol-travel', 'protocol-crisis-comms',
    'protocol-audit', 'protocol-evac', 'protocol-code-phrase',
  ]

  test('I-2: общая часть и матрица базовых протоколов есть на всех десяти карточках', () => {
    for (const id of BASE_PROTOCOL_IDS) {
      const page = mustGetFullPage(id)
      expect(
        page.blocks.some(
          (block) => block.type === 'heading' && block.text === 'Базовые протоколы: общая часть',
        ),
        `${id}: общий заголовок`,
      ).toBe(true)
      expect(
        page.blocks.some(
          (block) => block.type === 'paragraph' && block.text.includes('Протокол — это ответ'),
        ),
        `${id}: вводный абзац`,
      ).toBe(true)
      const matrix = page.blocks.find(
        (block) =>
          block.type === 'table' &&
          block.head.join(' ').includes('Протокол') &&
          block.rows.length === 10,
      )
      expect(matrix, `${id}: матрица из 10 строк`).toBeDefined()
      if (matrix && matrix.type === 'table') {
        expect(
          matrix.rows.some((row) => row.join(' ').includes('15, 16')),
          `${id}: строка рисков 15, 16`,
        ).toBe(true)
      }
    }
  })

  test('I-2: специфические блоки базовых протоколов не потеряны', () => {
    expect(
      mustGetFullPage('protocol-cyber').blocks.some(
        (block) => block.type === 'list' && block.items.some((item) => item.includes('SOC')),
      ),
    ).toBe(true)
    expect(
      mustGetFullPage('protocol-code-phrase').blocks.some(
        (block) => block.type === 'list' && block.items.some((item) => item.includes('Жарко')),
      ),
    ).toBe(true)
    expect(
      mustGetFullPage('protocol-medical').blocks.some(
        (block) => block.type === 'list' && block.items.some((item) => item.includes('Зелёный')),
      ),
    ).toBe(true)
  })

  const OWNER_SLUGS = [
    'nachalnik-ohrany-ploshchadok', 'upravlyayushchiy-stroykoy-gorod', 'upravlyayuschiy-fermami',
    'range-commandant', 'risk-officer', 'incident-office', 'continuity-officer',
    'nachalnik-lichnoy-ohrany', 'upravlyayuschiy-skladski', 'eco-head',
    'rukovoditel-proektnogo-ofisa', 'analitik-po-riskam', 'sanitarnyy-vrach-food-sa',
    'oficer-po-bezopasnosti-p',
  ]

  test('M-1: машинные slug владельцев не остаются на страницах', () => {
    for (const page of FULL_PAGES) {
      expect(OWNER_SLUGS, page.id).not.toContain(page.owner)
    }
  })

  test('M-1: владельцы разрешены до русских должностей', () => {
    expect(mustGetFullPage('protocol-food-safety').owner).toBe('Санитарный врач (Food Safety Officer)')
    expect(mustGetFullPage('protocol-travel').owner).toBe('Офицер по безопасности поездок')
    expect(mustGetFullPage('protocol-chemical').owner).toBe('Руководитель экологии и отходов')
    expect(mustGetFullPage('sec73').owner).toBe('Комендант полигона')
    expect(mustGetFullPage('sec131').owner).toBe('Аналитик по рискам')
    expect(mustGetFullPage('sec132').owner).toBe('Офис инцидентов')
    expect(mustGetFullPage('sec133').owner).toBe('Офицер по непрерывности')
  })

  test('M-2: каждая строка таблицы имеет длину шапки', () => {
    for (const page of FULL_PAGES) {
      for (const block of page.blocks) {
        if (block.type === 'table') {
          for (const row of block.rows) {
            expect(row.length, `${page.id}`).toBe(block.head.length)
          }
        }
      }
    }
  })

  test('M-2: в sec43 восстановлены две строки таблицы служб', () => {
    const sec43 = mustGetFullPage('sec43')
    const services = sec43.blocks.find(
      (block) =>
        block.type === 'table' &&
        block.head.join(' ') === 'Служба Людей Что делает',
    )
    expect(services).toBeDefined()
    if (services && services.type === 'table') {
      const ops = services.rows.find((row) => row[0]?.includes('Операционная служба острова'))
      const fleet = services.rows.find((row) => row[0]?.includes('Парк техники и инспекция'))
      expect(ops, 'Операционная служба острова').toBeDefined()
      expect(ops?.length).toBe(3)
      expect(fleet, 'Парк техники и инспекция').toBeDefined()
      expect(fleet?.length).toBe(3)
      expect(fleet?.[2]).toBe('')
    }
  })
})
