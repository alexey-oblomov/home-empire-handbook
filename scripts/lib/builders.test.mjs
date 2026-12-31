import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildFullData } from './full-data.mjs'
import { assertSampleInvariants, buildSampleData } from './sample-data.mjs'

const SCENARIOS = [
  '00_Укрываем_Друзей_от_Врагов.md',
  '01_Атака_на_остров.md',
  '03_Троянский_конь.md',
  '04_Осада.md',
  '05_Магнуссен.md',
  '06_Красная_свадьба.md',
  '07_Двойник.md',
  '08_Красная_свадьба_гости.md',
]

const PROCESS_MODELS = [
  '00_Модель.md',
  '01_Суточный_цикл.md',
  '02_Смены_и_передачи.md',
  '03_Покрытие_людьми.md',
  '04_Находки.md',
]

const REFERENCE_DOCS = [
  '01_Административное и функциональное подчинение.md',
  '02 Должности и аббревиатуры.md',
  '03_Глоссарий.md',
  '04_Схемы.md',
]

/** @param {Record<string, string>} files */
function fixtureVault(files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-builder-'))
  const base = {
    '00_Обзор.md': '# Том 0. Обзор\n\nВступление.\n\n| A | B |\n| - | - |\n| 1 | 2 |\n',
    'Тома/_index.json': JSON.stringify({
      tomes: [{ tome: 3, folder: '03_Дом', title: 'Дом', owner: 'cos', people: 123 }],
      totals: { people: 123 },
    }),
    'Тома/03_Дом/03_Дом.md':
      '---\nowner: cos\npeople: 2\nupdated: 2026-01-01\n---\n# Том 3. Дом\n\n## Раздел\n\nТекст.\n',
    'Тома/03_Дом/03.1_Резиденция.md':
      '---\nowner: cos\npeople: 2\n---\n# Том 3.1. Резиденция\n\n## Раздел\n\nТекст.\n',
    'Helpers/Ролевые карточки/_index.json': JSON.stringify({
      cards: ['house-manager', 'CSO', 'glava-kabineta'].map((id) => ({
        id,
        title: `Роль ${id}`,
        file: `Helpers/Ролевые карточки/${id}.md`,
        owner: 'cos',
        updated: '2026-01-01',
      })),
    }),
    'Helpers/Протоколы/_index.json': JSON.stringify({
      protocols: [
        { id: 'guest', title: 'Гость', file: 'Helpers/Протоколы/guest.md', owner: 'cos' },
        { id: 'fire', title: 'Пожар', file: 'Helpers/Протоколы/fire.md', owner: 'cos' },
      ],
    }),
    'Helpers/Протоколы/00_Базовые протоколы.md':
      '# Базовые протоколы\n\nОбщая часть.\n\n| A | B |\n| - | - |\n| 1 | 2 |\n',
    'Процессы/_index.json': JSON.stringify({ processes: [] }),
    'Процессы/10_Дом.md':
      '# Процессы дома\n\n## Подготовка кухни к завтраку\n\nowner: Домоправитель\n\nТекст.\n\n## Завтрак личной столовой\n\nТекст.\n',
    'Helpers/Преемственность/01_План.md': '# План преемственности — План\n\nТекст.\n',
  }
  /** @type {Record<string, string>} */
  const all = { ...base }
  for (const id of ['house-manager', 'CSO', 'glava-kabineta']) {
    all[`Helpers/Ролевые карточки/${id}.md`] = `---\nowner: cos\n---\n# Роль ${id}\n\nТекст роли.\n`
  }
  for (const name of ['fire', 'guest']) {
    all[`Helpers/Протоколы/${name}.md`] = `---\nowner: cos\n---\n# Протокол ${name}\n\nТекст протокола.\n`
  }
  for (const name of SCENARIOS) {
    all[`Helpers/Сценарии/${name}`] = `# Сценарий ${name}\n\nТекст.\n`
  }
  for (const name of PROCESS_MODELS) {
    all[`Процессы/${name}`] = `# ${name}\n\nТекст.\n`
  }
  for (const name of REFERENCE_DOCS) {
    all[`Helpers/${name}`] = `# ${name}\n\nТекст.\n`
  }
  for (const [relative, content] of Object.entries({ ...all, ...files })) {
    const absolute = path.join(root, relative)
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    fs.writeFileSync(absolute, content, 'utf8')
  }
  return root
}

test('золотая фикстура: срез и полный канон собираются, таблицы валидны, id уникальны', () => {
  const root = fixtureVault()
  try {
    const sample = buildSampleData(root)
    const full = buildFullData(root)
    assertSampleInvariants(sample.pages)
    assert.ok(sample.pages.some((page) => page.id === 'vol03'))
    assert.ok(sample.pages.some((page) => page.id === 'sec31'))
    assert.ok(full.pages.some((page) => page.id === 'vol03'))
    assert.ok(full.pages.some((page) => page.id === 'sec31'))
    assert.equal(new Set(full.pages.map((page) => page.id)).size, full.pages.length)
    for (const built of [sample, full]) {
      for (const page of built.pages) {
        for (const block of page.blocks) {
          if (block.type === 'table') {
            for (const row of block.rows ?? []) {
              assert.equal(row.length, block.head?.length ?? 0)
            }
          }
        }
      }
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('паритет среза и полного канона: численность томов из агрегата, сумма = peopleTotal', () => {
  const root = fixtureVault()
  try {
    const sample = buildSampleData(root)
    const full = buildFullData(root)
    const fullVolumes = new Map(
      full.pages.filter((page) => page.kind === 'volume').map((page) => [page.id, page]),
    )
    for (const volume of sample.pages.filter((page) => page.kind === 'volume')) {
      assert.equal(volume.people, fullVolumes.get(volume.id)?.people, volume.id)
      assert.equal(volume.people, 123, volume.id)
    }
    const sum = sample.pages
      .filter((page) => page.kind === 'volume')
      .reduce((total, page) => total + (page.people ?? 0), 0)
    assert.equal(sum, sample.sample.peopleTotal)
    assert.equal(full.full['peopleTotal'], 123)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('строка таблицы шире шапки валит оба генератора до записи', () => {
  const root = fixtureVault({
    '00_Обзор.md': '# Том 0. Обзор\n\n| A | B |\n| - | - |\n| 1 | 2 | 3 |\n',
  })
  try {
    assert.throws(() => buildSampleData(root), /шире шапки/u)
    assert.throws(() => buildFullData(root), /шире шапки/u)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
