import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { VARIANTS } from '../src/domain/variants'
import {
  FONT_SIZE_EXEMPT_FILES,
  PUBLISHED_CSS_FILES,
  checkCssFontSizes,
} from '../scripts/lib/project-checks.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative: string) => fs.readFileSync(path.join(APP_ROOT, relative), 'utf8')

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255)
  const linear = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0)
}

describe('ночная тема всех прототипов', () => {
  test('night.css подключён после обеих таблиц вариантов', () => {
    const main = read('src/main.tsx')
    const night = main.indexOf("import './styles/night.css'")
    expect(night).toBeGreaterThan(-1)
    expect(night).toBeGreaterThan(main.indexOf("import './styles/variants-2.css'"))
  })

  test('uchens.css подключён после final.css', () => {
    const main = read('src/main.tsx')
    const uchens = main.indexOf("import './styles/uchens.css'")
    expect(uchens).toBeGreaterThan(-1)
    expect(uchens).toBeGreaterThan(main.indexOf("import './styles/final.css'"))
  })

  test('night.css перекрывает каждый вариант, который был светлым', () => {
    const css = read('src/styles/night.css')
    expect(css).toContain('color-scheme: dark')
    const covered = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '12', '14', '15', '16', '17', '18', '19']
    for (const id of covered) expect(css, id).toContain(`.v${id}`)
  })

  test('палитра каждого из 20 вариантов начинается с тёмного фона', () => {
    for (const variant of VARIANTS) {
      expect(relativeLuminance(variant.palette[0]), `${variant.id} ${variant.name}`).toBeLessThan(0.05)
    }
  })

  test('во всех публикуемых CSS нет мелкого кегля (px/rem/em/clamp), архив — только без px', () => {
    for (const file of PUBLISHED_CSS_FILES) {
      const css = read(`src/styles/${file}`)
      const issues = checkCssFontSizes(css, file, 10.5, {
        ignorePx: FONT_SIZE_EXEMPT_FILES.includes(file),
      })
      expect(issues, file).toEqual([])
    }
    expect(FONT_SIZE_EXEMPT_FILES).toEqual(['variants-1.css', 'variants-2.css'])
    const base = read('src/styles/base.css')
    expect(base).not.toMatch(/\.labbar__select select[\s\S]*?outline\s*:\s*none/u)
    expect(base).toContain('.labbar__select select:focus-visible')
  })

  test('reduced-motion гасит анимации и плавную прокрутку, одноколоночный режим с 900 px', () => {
    const base = read('src/styles/base.css')
    const block = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\n\}/u.exec(base)
    expect(block, 'медиаблок reduced-motion').not.toBeNull()
    const body = block?.[1] ?? ''
    expect(body).toMatch(/animation-duration:\s*0\.01ms/u)
    expect(body).toMatch(/animation-iteration-count:\s*1/u)
    expect(body).toMatch(/transition-duration:\s*0\.01ms/u)
    expect(body).toMatch(/scroll-behavior:\s*auto/u)

    const final = read('src/styles/final.css')
    const narrow = /@media\s*\(max-width:\s*900px\)\s*\{([\s\S]*?)\n\}/u.exec(final)
    expect(narrow, 'порог одноколоночного режима 900px').not.toBeNull()
    const narrowBody = narrow?.[1] ?? ''
    expect(narrowBody).toMatch(/\.final__spread[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/u)
    expect(narrowBody).toMatch(/\.final__fields[\s\S]*?order:\s*2/u)
  })

  test('шрифты не обещают незагруженных Inter/JetBrains Mono, активные состояния латунные', () => {
    const base = read('src/styles/base.css')
    expect(base).not.toMatch(/--font-sans:[^;]*Inter/u)
    expect(base).not.toMatch(/--font-mono:[^;]*JetBrains/u)
    const final = read('src/styles/final.css')
    expect(final).toContain('--brass-soft')
    expect(final).toContain('.final :focus-visible')
  })
})
