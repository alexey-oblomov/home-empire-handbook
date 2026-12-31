import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { VARIANTS } from '../src/domain/variants'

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

  test('в audited CSS нет кегля меньше 10.5 px, а select имеет focus-visible', () => {
    for (const file of ['base.css', 'final.css', 'uchens.css']) {
      const css = read(`src/styles/${file}`)
      for (const match of css.matchAll(/font-size\s*:\s*([0-9]*\.?[0-9]+)px/gu)) {
        expect(Number(match[1]), `${file}: ${match[0]}`).toBeGreaterThanOrEqual(10.5)
      }
    }
    const base = read('src/styles/base.css')
    expect(base).not.toMatch(/\.labbar__select select[\s\S]*?outline\s*:\s*none/u)
    expect(base).toContain('.labbar__select select:focus-visible')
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
