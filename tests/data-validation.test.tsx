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

  test('неизвестный тип блока, битая таблица и неизвестный вид страницы отклоняются', () => {
    const sample = clone(SAMPLE)
    const page = sample.pages[0]
    if (!page) throw new Error('Нет страницы')
    page.blocks = [{ type: 'mystery' } as unknown as ContentBlock]
    expect(() => parseCanonSample(sample)).toThrow(/неизвестный тип блока/u)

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
})

describe('BlockView и неизвестный тип блока', () => {
  test('неизвестный блок показывает заметку, а не падает как таблица', () => {
    const base = SAMPLE.pages[0]
    if (!base) throw new Error('Нет страницы')
    const page: Page = {
      ...base,
      blocks: [{ type: 'mystery', payload: 1 } as unknown as ContentBlock],
    }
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
