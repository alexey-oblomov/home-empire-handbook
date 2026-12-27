import { describe, expect, test } from 'vitest'
import {
  UCHENS,
  UCHENS_DEFAULT_FILE,
  UCHENS_DEFAULT_FILE_ID,
  UCHENS_FILES,
  UCHENS_FILE_BY_ID,
  UCHENS_TREE,
  buildUchensTree,
  getUchensFile,
  mustGetUchensFile,
  searchUchensFiles,
  type UchensFile,
  type UchensTreeFolder,
  type UchensTreeNode,
} from '../src/domain/uchens-model'
import { formatBytes } from '../src/domain/text'

const byKind = (kind: UchensFile['kind']): UchensFile[] =>
  UCHENS_FILES.filter((file) => file.kind === kind)

const pathsOf = (folder: UchensTreeFolder): { files: string[]; folders: string[] } => {
  const files: string[] = []
  const folders: string[] = []
  const visit = (node: UchensTreeNode): void => {
    if (node.type === 'file') {
      files.push(node.file.id)
      return
    }
    folders.push(node.path)
    for (const child of node.children) visit(child)
  }
  for (const child of folder.children) visit(child)
  return { files, folders }
}

describe('учения: данные из docs/УЧЕНИЯ', () => {
  test('все 321 файл, уникальные id, счётчики по видам', () => {
    expect(UCHENS_FILES).toHaveLength(321)
    expect(UCHENS.uchens.files).toBe(321)
    expect(UCHENS.uchens.markdown).toBe(274)
    expect(UCHENS.uchens.json).toBe(46)
    expect(UCHENS.uchens.mjs).toBe(1)
    expect(UCHENS.uchens.text).toBe(0)
    expect(byKind('markdown')).toHaveLength(274)
    expect(byKind('json')).toHaveLength(46)
    expect(byKind('mjs')).toHaveLength(1)
    expect(new Set(UCHENS_FILES.map((file) => file.id)).size).toBe(321)
    expect(UCHENS_FILE_BY_ID.size).toBe(321)
    expect(UCHENS.generatedBy).toBe('scripts/build-uchens-data.mjs')
  })

  test('id — относительный путь, sourcePath ведёт в docs/УЧЕНИЯ', () => {
    for (const file of UCHENS_FILES) {
      expect(file.id, file.id).not.toMatch(/^[\\/]/u)
      expect(file.id, file.id).not.toContain('\\')
      expect(file.sourcePath, file.id).toBe(`docs/УЧЕНИЯ/${file.id}`)
      expect(file.name, file.id).not.toContain('/')
      expect(file.id.endsWith(file.name), file.id).toBe(true)
      expect(file.folder, file.id).toBe(file.id.slice(0, -file.name.length).replace(/\/$/u, ''))
      expect(file.id.split('/').at(-1), file.id).toBe(file.name)
      for (const segment of file.folder.split('/')) {
        if (segment) expect(segment.length, file.id).toBeGreaterThan(0)
      }
    }
  })

  test('у каждого файла есть подпись, заголовок, размер и блоки', () => {
    for (const file of UCHENS_FILES) {
      expect(file.label.length, file.id).toBeGreaterThan(0)
      expect(file.heading.length, file.id).toBeGreaterThan(0)
      expect(file.navTitle, file.id).toBe(file.label)
      expect(file.title, file.id).toBe(file.label)
      expect(file.size, file.id).toBeGreaterThan(0)
      expect(file.excerpt, file.id).toBe(false)
      expect(file.blocks.length, file.id).toBeGreaterThan(0)
      expect(['markdown', 'json', 'mjs', 'text'], file.id).toContain(file.kind)
    }
  })

  test('блоки допустимой формы, таблицы без обрезки и с полной шириной', () => {
    const allowed = new Set(['heading', 'paragraph', 'list', 'table', 'quote', 'code'])
    for (const file of UCHENS_FILES) {
      for (const block of file.blocks) {
        expect(allowed.has(block.type), `${file.id}: ${block.type}`).toBe(true)
        if (block.type === 'heading') {
          expect([2, 3, 4], file.id).toContain(block.level)
          expect(block.text.length, file.id).toBeGreaterThan(0)
        }
        if (block.type === 'list' || block.type === 'table') {
          expect(block.truncated, `${file.id}: ${block.type}`).toBe(false)
        }
        if (block.type === 'table') {
          expect(block.head.length, file.id).toBeGreaterThan(0)
          for (const row of block.rows) {
            expect(row.length, `${file.id}: ${block.head.join(' ')}`).toBe(block.head.length)
          }
        }
        if (block.type === 'paragraph' || block.type === 'quote') {
          expect(block.text.length, file.id).toBeGreaterThan(0)
        }
        if (block.type === 'code') {
          expect(Number.isFinite(block.text.length), file.id).toBe(true)
        }
      }
    }
  })

  test('README.md на месте и открывается по умолчанию', () => {
    expect(UCHENS_DEFAULT_FILE_ID).toBe('README.md')
    expect(UCHENS_DEFAULT_FILE.id).toBe('README.md')
    expect(UCHENS_DEFAULT_FILE.heading).toContain('УЧЕНИЯ')
    expect(mustGetUchensFile('README.md').sourcePath).toBe('docs/УЧЕНИЯ/README.md')
    expect(getUchensFile('README.md')?.name).toBe('README.md')
    expect(getUchensFile('')).toBeUndefined()
    expect(getUchensFile(null)).toBeUndefined()
    expect(getUchensFile('нет-файла')).toBeUndefined()
    expect(() => mustGetUchensFile('нет-файла')).toThrow()
  })

  test('JSON и .mjs показаны кодом и не теряют содержимое', () => {
    const baseline = mustGetUchensFile('КАМПАНИЯ_2026-12/01_УЧЕНИЯ_I/01_БАЗОВАЯ_ЛИНИЯ.json')
    expect(baseline.kind).toBe('json')
    expect(baseline.language).toBe('json')
    expect(baseline.blocks).toHaveLength(1)
    const json = baseline.blocks[0]
    expect(json?.type).toBe('code')
    if (json?.type === 'code') {
      expect(json.language).toBe('json')
      expect(JSON.parse(json.text).run).toBe('I')
      expect(json.text).toContain('"capturedAt"')
    }

    const fixture = mustGetUchensFile(
      '_ПЛАНЫ И ОПИСАНИЕ/КАЛИБРОВКА/фикстуры/сумма_ролей.mjs',
    )
    expect(fixture.kind).toBe('mjs')
    expect(fixture.ext).toBe('mjs')
    expect(fixture.blocks).toHaveLength(1)
    const script = fixture.blocks[0]
    expect(script?.type).toBe('code')
    if (script?.type === 'code') {
      expect(script.language).toBe('javascript')
      expect(script.text).toContain('export function sumPeople')
      expect(script.text).toContain('roles.length - 1')
    }
  })

  test('Markdown разобран в блоки, H1 вынесен в заголовок страницы', () => {
    const entry = mustGetUchensFile('КАМПАНИЯ_2026-12/00_ТОЧКА_ВХОДА.md')
    expect(entry.kind).toBe('markdown')
    expect(entry.heading).toBe('Точка входа в кампанию — 25.12.2026')
    expect(
      entry.blocks.some(
        (block) => block.type === 'paragraph' && block.text.includes('координатор'),
      ),
    ).toBe(true)
    const headings = entry.blocks.filter((block) => block.type === 'heading')
    expect(headings.some((block) => block.text.includes('Что прочитать'))).toBe(true)
    for (const block of entry.blocks) {
      if (block.type === 'heading') expect(block.text).not.toBe(entry.heading)
    }
  })

  test('README разделов и результатов на месте, пути с пробелами сохранены', () => {
    for (const id of [
      'КАМПАНИЯ_2026-12/README.md',
      'КАМПАНИЯ_2026-12/01_УЧЕНИЯ_I/README.md',
      'КАМПАНИЯ_2026-12/04_УЧЕНИЯ_II/README.md',
      'КАМПАНИЯ_2026-12/05_СРАВНЕНИЕ_И_ИТОГИ/README.md',
      'КАМПАНИЯ_2026-12/RESULTS_FOR_HUMAN/README.md',
      'КАМПАНИЯ_2026-12/КАМПАНИЯ_2026-12.md',
      'КАМПАНИЯ_2026-12/01_УЧЕНИЯ_I/01_ПЛАН_ПЕРВЫХ_УЧЕНИЙ.md',
      'КАМПАНИЯ_2026-12/02_АУДИТ/07_ПЛАН_АУДИТА.md',
      'КАМПАНИЯ_2026-12/02_АУДИТ/11_КАНДИДАТЫ_ИЗМЕНЕНИЙ.md',
      '_ПЛАНЫ И ОПИСАНИЕ/README.md',
      '_ПЛАНЫ И ОПИСАНИЕ/04_КАРТОЧКИ_УЧЕНИЙ/У-00_Остров_72_часа.md',
    ]) {
      const file = mustGetUchensFile(id)
      expect(file.id, id).toBe(id)
      expect(file.sourcePath, id).toBe(`docs/УЧЕНИЯ/${id}`)
    }
  })
})

describe('учения: дерево файлов', () => {
  test('дерево содержит все файлы ровно один раз', () => {
    const { files, folders } = pathsOf(UCHENS_TREE)
    expect(files).toHaveLength(321)
    expect(new Set(files).size).toBe(321)
    expect(new Set(files)).toEqual(new Set(UCHENS_FILES.map((file) => file.id)))
    expect(new Set(folders).size).toBe(folders.length)
    expect(folders).not.toContain('')
    expect(UCHENS_TREE.path).toBe('')
    expect(UCHENS_TREE.count).toBe(321)
  })

  test('верхний уровень: README, единая кампания и планы; README первым', () => {
    expect(
      UCHENS_TREE.children.map((child) =>
        child.type === 'folder' ? `d:${child.name}` : `f:${child.file.name}`,
      ),
    ).toEqual(['f:README.md', 'd:КАМПАНИЯ_2026-12', 'd:_ПЛАНЫ И ОПИСАНИЕ'])
    const topFolders = UCHENS_TREE.children.filter(
      (child): child is UchensTreeFolder => child.type === 'folder',
    )
    for (const folder of topFolders) {
      const expected = UCHENS_FILES.filter((file) =>
        file.id.startsWith(`${folder.path}/`),
      ).length
      expect(folder.count, folder.path).toBe(expected)
    }
  })

  test('вложенные этапы кампании и их счётчики совпадают с файлами', () => {
    const campaign = UCHENS_TREE.children.find(
      (child): child is UchensTreeFolder =>
        child.type === 'folder' && child.name === 'КАМПАНИЯ_2026-12',
    )
    if (!campaign) throw new Error('Нет папки КАМПАНИЯ_2026-12')
    expect(campaign.count).toBe(
      UCHENS_FILES.filter((file) => file.id.startsWith('КАМПАНИЯ_2026-12/')).length,
    )
    for (const name of ['00_КАЛИБРОВКА', '01_УЧЕНИЯ_I', '02_АУДИТ', '04_УЧЕНИЯ_II', '05_СРАВНЕНИЕ_И_ИТОГИ']) {
      const folder = campaign.children.find(
        (child): child is UchensTreeFolder => child.type === 'folder' && child.name === name,
      )
      if (!folder) throw new Error(`Нет папки ${name}`)
      expect(folder.path).toBe(`КАМПАНИЯ_2026-12/${name}`)
      expect(folder.count).toBe(
        UCHENS_FILES.filter((file) => file.id.startsWith(`КАМПАНИЯ_2026-12/${name}/`)).length,
      )
    }
    const comparison = campaign.children.find(
      (child): child is UchensTreeFolder =>
        child.type === 'folder' && child.name === '05_СРАВНЕНИЕ_И_ИТОГИ',
    )
    if (!comparison) throw new Error('Нет папки 05_СРАВНЕНИЕ_И_ИТОГИ')
    expect(
      comparison.children.some(
        (child) => child.type === 'file' && child.file.id.endsWith('01_СРАВНЕНИЕ_I_II.md'),
      ),
    ).toBe(true)
  })

  test('пустой список и синтетические вложенные файлы', () => {
    const empty = buildUchensTree([])
    expect(empty.count).toBe(0)
    expect(empty.children).toEqual([])

    const base = UCHENS_DEFAULT_FILE
    const nested: UchensFile = {
      ...base,
      id: 'a/b/c.md',
      name: 'c.md',
      label: 'c',
      folder: 'a/b',
      sourcePath: 'docs/УЧЕНИЯ/a/b/c.md',
    }
    const tree = buildUchensTree([nested])
    expect(tree.count).toBe(1)
    const a = tree.children[0]
    expect(a?.type).toBe('folder')
    if (a?.type === 'folder') {
      expect(a.path).toBe('a')
      expect(a.count).toBe(1)
      const b = a.children[0]
      expect(b?.type).toBe('folder')
      if (b?.type === 'folder') {
        expect(b.path).toBe('a/b')
        expect(b.children[0]?.type).toBe('file')
      }
    }
  })
})

describe('учения: поиск по названию', () => {
  test('ищет по имени, подписи, заголовку и пути без учёта регистра', () => {
    const findings = searchUchensFiles(UCHENS_FILES, 'находк')
    expect(findings.length).toBeGreaterThan(0)
    expect(
      findings.some((file) => file.id === 'КАМПАНИЯ_2026-12/01_УЧЕНИЯ_I/04_НАХОДКИ.md'),
    ).toBe(true)
    expect(
      findings.some(
        (file) => file.id === 'КАМПАНИЯ_2026-12/01_УЧЕНИЯ_I/У-01/НАХОДКИ.md',
      ),
    ).toBe(true)

    const entry = searchUchensFiles(UCHENS_FILES, 'ТОЧКА ВХОДА')
    expect(
      entry.some((file) => file.id === 'КАМПАНИЯ_2026-12/00_ТОЧКА_ВХОДА.md'),
    ).toBe(true)
    expect(entry.length).toBe(searchUchensFiles(UCHENS_FILES, 'точка входа').length)

    const byPath = searchUchensFiles(UCHENS_FILES, 'results_for_human')
    expect(byPath.length).toBeGreaterThan(0)
    expect(byPath.every((file) => file.id.includes('RESULTS_FOR_HUMAN') || file.folder.includes('RESULTS_FOR_HUMAN') || file.heading.toLowerCase().includes('results_for_human'))).toBe(true)

    expect(searchUchensFiles(UCHENS_FILES, 'k-00').length).toBeGreaterThan(0)
    expect(
      searchUchensFiles(UCHENS_FILES, 'журнал инъектов').some((file) =>
        file.id.endsWith('ЖУРНАЛ_ИНЪЕКТОВ.md'),
      ),
    ).toBe(true)
  })

  test('ё и е эквивалентны, пробелы по краям не мешают', () => {
    const withYo = searchUchensFiles(UCHENS_FILES, 'отчёт')
    const withE = searchUchensFiles(UCHENS_FILES, 'отчет')
    expect(withYo.length).toBe(withE.length)
    expect(withYo.length).toBeGreaterThan(0)
    expect(searchUchensFiles(UCHENS_FILES, '  отчёт  ')).toEqual(withYo)
  })

  test('пустой запрос и запрос без совпадений дают пустой список', () => {
    expect(searchUchensFiles(UCHENS_FILES, '')).toEqual([])
    expect(searchUchensFiles(UCHENS_FILES, '   ')).toEqual([])
    expect(searchUchensFiles(UCHENS_FILES, 'нет-такого-файла-xyz')).toEqual([])
    expect(searchUchensFiles([], 'находки')).toEqual([])
  })
})

describe('формат размеров файлов', () => {
  test('Б, КБ и МБ', () => {
    expect(formatBytes(0)).toBe('0 Б')
    expect(formatBytes(1023)).toBe('1023 Б')
    expect(formatBytes(1024)).toBe('1 КБ')
    expect(formatBytes(1536)).toBe('1,5 КБ')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 МБ')
  })

  test('некорректный размер даёт прочерк', () => {
    expect(formatBytes(-1)).toBe('—')
    expect(formatBytes(Number.NaN)).toBe('—')
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('—')
  })
})
