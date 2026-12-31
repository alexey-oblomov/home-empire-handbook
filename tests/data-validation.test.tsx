import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { render } from '@testing-library/react'
import { FULL } from '../src/domain/full-model'
import { SAMPLE } from '../src/domain/model'
import { UCHENS } from '../src/domain/uchens-model'
import {
  parseCanonFull,
  parseCanonSample,
  parseUchensData,
} from '../src/domain/validation'
import { DocBody } from '../src/components/shared'
import type { ContentBlock, Page } from '../src/domain/types'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

describe('runtime-валидация сгенерированных JSON', () => {
  test('реальные данные проходят проверку формы и schemaVersion', () => {
    expect(() => parseCanonSample(clone(SAMPLE))).not.toThrow()
    expect(() => parseCanonFull(clone(FULL))).not.toThrow()
    expect(() => parseUchensData(clone(UCHENS))).not.toThrow()
  })

  test('чужая schemaVersion и неверные счётчики отклоняются', () => {
    const sample = clone(SAMPLE)
    sample.schemaVersion = '0.0.0'
    expect(() => parseCanonSample(sample)).toThrow(/schemaVersion/u)

    const full = clone(FULL)
    full.schemaVersion = '1.0.0'
    expect(() => parseCanonFull(full)).toThrow(/schemaVersion/u)

    const uchens = clone(UCHENS)
    uchens.uchens.files = 1
    expect(() => parseUchensData(uchens)).toThrow(/счётчик/u)
  })

  test('неизвестный тип блока превращается в заметку, битая таблица и вид страницы отклоняются', () => {
    const sample = clone(SAMPLE)
    const page = sample.pages[0]
    if (!page) throw new Error('Нет страницы')
    page.blocks = [{ type: 'mystery', payload: 1 } as unknown as ContentBlock]
    const parsed = parseCanonSample(sample)
    expect(parsed.pages[0]?.blocks[0]).toEqual({ type: 'unknown', originalType: 'mystery' })

    const badTable = clone(FULL)
    const tablePage = badTable.pages.find((item) =>
      item.blocks.some((block) => block.type === 'table'),
    )
    if (!tablePage) throw new Error('Нет таблицы')
    const table = tablePage.blocks.find((block) => block.type === 'table')
    if (!table) throw new Error('Нет таблицы')
    table.rows = [table.head.slice(0, 1).concat(['']).slice(0, 1)]
    expect(() => parseCanonFull(badTable)).toThrow(/ширина/u)

    const badPage = clone(FULL)
    if (badPage.pages[0]) badPage.pages[0].kind = 'mystery' as Page['kind']
    expect(() => parseCanonFull(badPage)).toThrow(/неизвестный вид/u)
  })

  test('неизвестный вид файла и excerpt=true в учениях отклоняются', () => {
    const uchens = clone(UCHENS)
    if (uchens.files[0]) uchens.files[0].kind = 'other' as never
    expect(() => parseUchensData(uchens)).toThrow(/неизвестный вид файла/u)

    const excerpt = clone(UCHENS)
    if (excerpt.files[0]) excerpt.files[0].excerpt = true as never
    expect(() => parseUchensData(excerpt)).toThrow(/excerpt/u)
  })

  test('корпусные инварианты: дубли id, счётчики, parentId и excerpt', () => {
    const sampleDuplicate = clone(SAMPLE)
    if (!sampleDuplicate.pages[0]) throw new Error('Нет страницы')
    sampleDuplicate.pages.push(clone(sampleDuplicate.pages[0]))
    expect(() => parseCanonSample(sampleDuplicate)).toThrow(/дубликат id/u)

    const sampleVolumes = clone(SAMPLE)
    sampleVolumes.sample.volumes = 999
    expect(() => parseCanonSample(sampleVolumes)).toThrow(/volumes/u)

    const sampleExcerpt = clone(SAMPLE)
    if (sampleExcerpt.pages[0]) sampleExcerpt.pages[0].excerpt = false
    expect(() => parseCanonSample(sampleExcerpt)).toThrow(/excerpt/u)

    const sampleSum = clone(SAMPLE)
    const volume = sampleSum.pages.find((item) => item.kind === 'volume')
    if (!volume) throw new Error('Нет тома')
    volume.people = 0
    expect(() => parseCanonSample(sampleSum)).toThrow(/peopleTotal|сумма/u)

    const fullCount = clone(FULL)
    fullCount.full.volumes = 999
    expect(() => parseCanonFull(fullCount)).toThrow(/volumes/u)

    const fullExcerpt = clone(FULL)
    if (fullExcerpt.pages[0]) fullExcerpt.pages[0].excerpt = true
    expect(() => parseCanonFull(fullExcerpt)).toThrow(/excerpt/u)

    const fullParent = clone(FULL)
    const section = fullParent.pages.find((item) => item.kind === 'section')
    if (!section) throw new Error('Нет подтома')
    section.parentId = 'нет-родителя'
    expect(() => parseCanonFull(fullParent)).toThrow(/родитель/u)

    const fullDuplicate = clone(FULL)
    if (fullDuplicate.pages[0]) fullDuplicate.pages.push(clone(fullDuplicate.pages[0]))
    expect(() => parseCanonFull(fullDuplicate)).toThrow(/дубликат id/u)

    const uchensCount = clone(UCHENS)
    uchensCount.uchens.markdown = 999
    expect(() => parseUchensData(uchensCount)).toThrow(/markdown/u)

    const uchensDuplicate = clone(UCHENS)
    if (uchensDuplicate.files[0]) uchensDuplicate.files.push(clone(uchensDuplicate.files[0]))
    expect(() => parseUchensData(uchensDuplicate)).toThrow(/дубликат id/u)
  })
})

describe('BlockView и неизвестный тип блока', () => {
  test('неизвестный блок проходит парсер и показывает заметку, а не падает как таблица', () => {
    const sample = clone(SAMPLE)
    if (!sample.pages[0]) throw new Error('Нет страницы')
    sample.pages[0].blocks = [{ type: 'mystery', payload: 1 } as unknown as ContentBlock]
    const page: Page = parseCanonSample(sample).pages[0] as Page
    const view = render(<DocBody page={page} scope="test-unknown" />)
    const note = view.container.querySelector('.doc-unknown')
    expect(note?.getAttribute('role')).toBe('note')
    expect(note?.textContent).toContain('mystery')
    expect(view.container.querySelector('table')).toBeNull()
  })

  test('таблица по-прежнему рендерится таблицей', () => {
    const base = SAMPLE.pages[0]
    if (!base) throw new Error('Нет страницы')
    const page: Page = {
      ...base,
      blocks: [{ type: 'table', head: ['A'], rows: [['1']], truncated: false }],
    }
    const view = render(<DocBody page={page} scope="test-table" />)
    expect(view.container.querySelector('table th')?.textContent).toBe('A')
    expect(view.container.querySelector('table td')?.textContent).toBe('1')
  })
})

describe('источники доменных моделей', () => {
  test('модели используют parse-функции, а не слепые приведения', () => {
    for (const relative of [
      'src/domain/model.ts',
      'src/domain/full-model.ts',
      'src/domain/uchens-model.ts',
    ]) {
      const source = fs.readFileSync(path.join(APP_ROOT, relative), 'utf8')
      expect(source, relative).not.toContain('as unknown as')
      expect(source, relative).toMatch(/parseCanon|parseUchens/u)
    }
  })
})
