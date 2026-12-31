import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanInline,
  extractContent,
  headingOf,
  normalizeText,
  parseBlocks,
  splitFrontmatter,
} from './markdown.mjs'

test('frontmatter отделяется, H1 выносится в заголовок', () => {
  const source = '---\nowner: cos\npeople: 8\n---\n\n# Том 1. Штаб\n\n## Раздел\n\nТекст.\n'
  const { meta, body } = splitFrontmatter(source)
  assert.equal(meta['owner'], 'cos')
  assert.equal(meta['people'], '8')
  assert.equal(headingOf(body), 'Том 1. Штаб')
  assert.ok(normalizeText('\uFEFFa\r\nb').startsWith('a\nb'))
})

test('инлайн-разметка: вставки Obsidian, картинки, ссылки, HTML и сноски', () => {
  assert.equal(cleanInline('См. ![[img.png|Подпись]] и ![[img.png]]'), 'См. Подпись и img.png')
  assert.equal(cleanInline('![alt](pic.png) и [ссылка](https://example.test)'), 'alt и ссылка')
  assert.equal(cleanInline('[[Цель|видимый текст]] и [[Путь]]'), 'видимый текст и Путь')
  assert.equal(cleanInline('&nbsp;<b>жирный</b> ^abc-1'), '&nbsp;жирный')
})

test('fenced code сохраняется блоком и не даёт заголовков/таблиц из своего тела', () => {
  const source = '## Раздел\n\n```yaml\n# не заголовок\n| a | b |\n| - | - |\n```\n\nПосле.'
  const blocks = parseBlocks(source)
  const code = blocks.find((block) => block.type === 'code')
  assert.ok(code)
  assert.equal(code.language, 'yaml')
  assert.match(code.text ?? '', /# не заголовок/)
  assert.equal(blocks.some((block) => block.type === 'table'), false)
})

test('многострочная цитата разворачивается в абзацы и списки без сырых >', () => {
  const source = '> **Сокращения:**\n>\n> - Первый\n> - Второй\n'
  const blocks = parseBlocks(source)
  assert.equal(blocks.some((block) => block.type === 'quote'), false)
  assert.ok(blocks.some((block) => block.type === 'paragraph' && (block.text ?? '').includes('Сокращения')))
  assert.ok(blocks.some((block) => block.type === 'list' && (block.items ?? []).length === 2))
})

test('таблица: шапка, строки, выравнивание до ширины шапки, лимит строк', () => {
  const source = '| A | B |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n'
  const blocks = parseBlocks(source)
  const table = blocks.find((block) => block.type === 'table')
  assert.deepEqual(table?.head, ['A', 'B'])
  assert.deepEqual(table?.rows, [['1', '2'], ['3', '4']])
  assert.equal(table?.truncated, false)

  const short = parseBlocks('| A | B |\n| - | - |\n| 1 |\n')
  const shortTable = short.find((block) => block.type === 'table')
  assert.deepEqual(shortTable?.rows, [['1', '']])

  const limited = parseBlocks(source, { maxTableRows: 1 })
  const limitedTable = limited.find((block) => block.type === 'table')
  assert.equal((limitedTable?.rows ?? []).length, 1)
  assert.equal(limitedTable?.truncated, true)
})

test('таблица: строка шире шапки отклоняется, экранированная | не делит ячейки', () => {
  assert.throws(
    () => parseBlocks('| A | B |\n| - | - |\n| 1 | 2 | 3 |\n'),
    /шире шапки/u,
  )
  const escaped = parseBlocks('| A | B |\n| - | - |\n| x \\| y | 2 |\n')
  const table = escaped.find((block) => block.type === 'table')
  assert.deepEqual(table?.rows, [['x | y', '2']])
  const short = parseBlocks('| A | B |\n| - | - |\n| 1 |\n')
  const shortTable = short.find((block) => block.type === 'table')
  assert.deepEqual(shortTable?.rows, [['1', '']])
})

test('лимит списка честно выставляет truncated и не режет полный разбор', () => {
  const source = '- a\n- b\n- c\n'
  const full = parseBlocks(source)
  const list = full.find((block) => block.type === 'list')
  assert.deepEqual(list?.items, ['a', 'b', 'c'])
  assert.equal(list?.truncated, false)

  const short = parseBlocks(source, { maxListItems: 2 })
  const shortList = short.find((block) => block.type === 'list')
  assert.deepEqual(shortList?.items, ['a', 'b'])
  assert.equal(shortList?.truncated, true)
})

test('срез и полный парсер дают одинаковые блоки для общего Markdown', () => {
  const source = [
    '## Первый раздел',
    '',
    'Текст с ![[img.png|подписью]] и [ссылкой](https://example.test).',
    '',
    '| A | B |',
    '| - | - |',
    '| 1 | 2 |',
    '',
    '```js',
    'const x = 1',
    '```',
    '',
    '> Цитата',
    '',
    '## Второй раздел',
    '',
    '- пункт',
    '',
  ].join('\n')
  const full = extractContent(source)
  const sample = extractContent(source, {
    maxListItems: 8,
    maxTableRows: 8,
    maxSections: 100,
    maxBlocks: 1000,
  })
  assert.deepEqual(sample, full)
})

test('extractContent убирает H1 и режет по разделам и блокам', () => {
  const source = '# Заголовок\n\n## A\n\nТекст A\n\n## B\n\nТекст B\n\n## C\n\nТекст C\n'
  const blocks = extractContent(source, { maxSections: 2, maxBlocks: 100 })
  assert.equal(blocks.some((block) => block.type === 'paragraph' && (block.text ?? '').includes('Текст C')), false)
  const limited = extractContent(source, { maxSections: 2, maxBlocks: 2 })
  assert.equal(limited.length, 2)
})

test('includeCode: false убирает код, но остальные блоки сохраняет', () => {
  const source = '## A\n\n```js\nconst x = 1\n```\n\nТекст'
  const blocks = extractContent(source, { includeCode: false })
  assert.equal(blocks.some((block) => block.type === 'code'), false)
  assert.ok(blocks.some((block) => block.type === 'paragraph'))
})
