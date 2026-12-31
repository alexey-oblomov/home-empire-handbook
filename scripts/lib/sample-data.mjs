/**
 * Сборка демонстрационного среза канона (`canon-sample.json`).
 * Модуль только читает вольт через `projectFile` и не пишет файлы —
 * запись и `--check` остаются в тонкой точке входа `scripts/build-data.mjs`.
 */
import fs from 'node:fs'
import { mapId, parsePeople, resolveOwner } from './canon.mjs'
import { extractContent, headingOf, normalizeText, splitFrontmatter } from './markdown.mjs'
import { projectFile } from './project-root.mjs'

/** @typedef {import('./types.mjs').CardRef} CardRef */
/** @typedef {import('./types.mjs').TomeRef} TomeRef */
/** @typedef {import('./types.mjs').ContentBlock} ContentBlock */
/** @typedef {import('./types.mjs').PageDraft} PageDraft */
/** @typedef {import('./types.mjs').SampleData} SampleData */

const ROLE_IDS = ['house-manager', 'CSO', 'glava-kabineta']
const PROTOCOL_IDS = ['fire', 'guest']

const ART = [
  {
    key: 'island',
    source: 'assets/Концепт-арты/H-01_Остров_общий_вид.png',
    target: 'h-01-island.webp',
    caption: 'H-01 · концепт-арт острова, не канон',
  },
  {
    key: 'residence',
    source: 'assets/Концепт-арты/H-02_Резиденция_вид_с_моря.png',
    target: 'h-02-residence.webp',
    caption: 'H-02 · концепт-арт резиденции, не канон',
  },
]

/**
 * @param {string} projectRoot
 * @returns {{ readCanon: (relative: string) => string, readJson: (relative: string) => unknown }}
 */
function projectReader(projectRoot) {
  /** @param {string} relative */
  const readCanon = (relative) => fs.readFileSync(projectFile(relative, projectRoot), 'utf8')
  /** @param {string} relative @returns {unknown} */
  const readJson = (relative) => JSON.parse(readCanon(relative).replace(/^\uFEFF/u, ''))
  return { readCanon, readJson }
}

/**
 * @param {string} body
 * @param {{ maxSections?: number, maxBlocks?: number }} [limits]
 * @returns {ContentBlock[]}
 */
function sampleContent(body, limits = {}) {
  return /** @type {ContentBlock[]} */ (
    extractContent(body, { maxListItems: 8, maxTableRows: 8, ...limits })
  )
}

/**
 * @param {CardRef} card
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft}
 */
function makeRolePage(card, roleTitles, reader) {
  const relative = card.file
  const text = reader.readCanon(relative)
  const { meta, body } = splitFrontmatter(text)
  const heading = headingOf(body) ?? `Карточка роли: ${card.title}`
  return {
    id: mapId('role', card.id),
    kind: 'role',
    group: 'helpers',
    subgroup: 'roles',
    parentId: null,
    title: card.title,
    navTitle: card.title,
    heading,
    code: 'Роль',
    order: 0,
    owner: resolveOwner(card.owner ?? meta['owner'], roleTitles),
    updated: card.updated || meta['updated'] || null,
    people: null,
    sourcePath: relative,
    excerpt: true,
    blocks: sampleContent(body, { maxSections: 3, maxBlocks: 30 }),
  }
}

/**
 * @param {CardRef} protocol
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft}
 */
function makeProtocolPage(protocol, roleTitles, reader) {
  const relative = protocol.file
  const text = reader.readCanon(relative)
  const { meta, body } = splitFrontmatter(text)
  const heading = headingOf(body) ?? `Протокол: ${protocol.title}`
  return {
    id: mapId('protocol', protocol.id),
    kind: 'protocol',
    group: 'helpers',
    subgroup: 'protocols',
    parentId: null,
    title: protocol.title,
    navTitle: protocol.title,
    heading,
    code: 'Протокол',
    order: 0,
    owner: resolveOwner(protocol.owner ?? meta['owner'], roleTitles),
    updated: protocol.updated || meta['updated'] || null,
    people: null,
    sourcePath: relative,
    excerpt: true,
    blocks: sampleContent(body, { maxSections: 3, maxBlocks: 30 }),
  }
}

/**
 * @param {string} relative
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeProcessPages(relative, roleTitles, reader) {
  const text = normalizeText(reader.readCanon(relative))
  const lines = text.split('\n')
  /** @type {number[]} */
  const starts = []
  lines.forEach((line, index) => {
    if (/^##\s+/u.test(line)) starts.push(index)
  })
  const wanted = starts.slice(0, 2)
  const titles = ['Подготовка кухни к завтраку', 'Завтрак личной столовой']
  const ids = ['process-kitchen-prep', 'process-breakfast']
  return wanted.map((start, index) => {
    const end = starts[index + 1] ?? lines.length
    const section = lines.slice(start, end).join('\n')
    const title = titles[index] ?? ''
    const id = ids[index] ?? `process-${index + 1}`
    const ownerMatch = /\nowner:\s*([^\n]+)/u.exec(section)
    const updatedMatch = /\nupdated:\s*([^\n]+)/u.exec(section)
    return {
      id,
      kind: 'process',
      group: 'processes',
      subgroup: null,
      parentId: null,
      title,
      navTitle: title,
      heading: `Процесс: ${title}`,
      code: 'Процесс',
      order: index,
      owner: resolveOwner(ownerMatch?.[1]?.trim(), roleTitles),
      updated: updatedMatch?.[1]?.trim() ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: sampleContent(section.replace(/^##\s+.+$/mu, ''), {
        maxSections: 4,
        maxBlocks: 26,
      }),
    }
  })
}

/**
 * @param {string} projectRoot
 * @returns {SampleData}
 */
export function buildSampleData(projectRoot) {
  const reader = projectReader(projectRoot)
  const { readCanon, readJson } = reader
  const roleIndex = /** @type {{ cards?: CardRef[] }} */ (
    readJson('Helpers/Ролевые карточки/_index.json')
  )
  const roleTitles = new Map(
    (roleIndex.cards ?? [])
      .filter((card) => typeof card.id === 'string' && typeof card.title === 'string')
      .map((card) => [card.id, card.title]),
  )
  const protocolIndex = /** @type {{ protocols?: CardRef[] }} */ (
    readJson('Helpers/Протоколы/_index.json')
  )
  const tomeIndex = /** @type {{ tomes?: TomeRef[], totals?: { people?: number | null } }} */ (
    readJson('Тома/_index.json')
  )
  /** @type {PageDraft[]} */
  const pages = []

  // Том 0. Обзор.
  {
    const relative = '00_Обзор.md'
    const { meta, body } = splitFrontmatter(readCanon(relative))
    pages.push({
      id: 'overview',
      kind: 'overview',
      group: 'volumes',
      subgroup: null,
      parentId: null,
      title: 'Обзор',
      navTitle: 'Обзор',
      heading: headingOf(body) ?? 'Том 0. Обзор',
      code: '00',
      order: 0,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: sampleContent(body, { maxSections: 3, maxBlocks: 30 }),
    })
  }

  const tomes = (tomeIndex.tomes ?? []).filter((tome) => Number.isInteger(tome.tome))
  for (const tome of tomes) {
    const number = String(tome.tome).padStart(2, '0')
    const relative = `Тома/${tome.folder}/${tome.folder}.md`
    const { meta, body } = splitFrontmatter(readCanon(relative))
    pages.push({
      id: `vol${number}`,
      kind: 'volume',
      group: 'volumes',
      subgroup: null,
      parentId: null,
      title: tome.title,
      navTitle: tome.title,
      heading: headingOf(body) ?? `Том ${tome.tome}. ${tome.title}`,
      code: number,
      order: tome.tome,
      owner: resolveOwner(meta['owner'] ?? tome.owner, roleTitles),
      updated: meta['updated'] ?? null,
      // Численность корневого тома — из агрегата индекса, как у полного канона.
      people:
        typeof tome.people === 'number' && Number.isInteger(tome.people)
          ? tome.people
          : parsePeople(meta),
      sourcePath: relative,
      excerpt: true,
      blocks: sampleContent(body, {
        maxSections: tome.tome === 3 ? 3 : 2,
        maxBlocks: 28,
      }),
    })
  }

  // Подтома 3-го тома — показываем на примере «Дома».
  const houseFolder = '03_Дом'
  const houseFiles = fs
    .readdirSync(projectFile(`Тома/${houseFolder}`, projectRoot))
    .filter((name) => /^03\.\d+_.+\.md$/u.test(name))
    .sort((a, b) => a.localeCompare(b, 'ru'))
  for (const [index, name] of houseFiles.entries()) {
    const relative = `Тома/${houseFolder}/${name}`
    const { meta, body } = splitFrontmatter(readCanon(relative))
    const codeMatch = /^(03\.\d+)_/u.exec(name)
    const code = codeMatch?.[1]?.replace(/^0/u, '') ?? ''
    const shortTitle = name
      .replace(/^03\.\d+_/u, '')
      .replace(/\.md$/u, '')
      .replace(/_/gu, ' ')
    pages.push({
      id: `sec${code.replace('.', '')}`,
      kind: 'section',
      group: 'volumes',
      subgroup: null,
      parentId: 'vol03',
      title: shortTitle,
      navTitle: shortTitle,
      heading: headingOf(body) ?? `Том ${code}. ${shortTitle}`,
      code,
      order: index + 1,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: parsePeople(meta),
      sourcePath: relative,
      excerpt: true,
      blocks: sampleContent(body, { maxSections: 2, maxBlocks: 30 }),
    })
  }

  const roleCards = (roleIndex.cards ?? []).filter((card) => ROLE_IDS.includes(card.id))
  roleCards.sort((a, b) => ROLE_IDS.indexOf(a.id) - ROLE_IDS.indexOf(b.id))
  for (const card of roleCards) pages.push(makeRolePage(card, roleTitles, reader))

  const protocolCards = (protocolIndex.protocols ?? []).filter((protocol) =>
    PROTOCOL_IDS.includes(protocol.id),
  )
  protocolCards.sort((a, b) => PROTOCOL_IDS.indexOf(a.id) - PROTOCOL_IDS.indexOf(b.id))
  for (const protocol of protocolCards) pages.push(makeProtocolPage(protocol, roleTitles, reader))

  // Сценарий и глоссарий — представители старой редакции справочников.
  {
    const relative = 'Helpers/Сценарии/01_Атака_на_остров.md'
    const { meta, body } = splitFrontmatter(readCanon(relative))
    const heading = headingOf(body) ?? 'Сценарий: Атака на остров'
    pages.push({
      id: 'scenario-attack',
      kind: 'scenario',
      group: 'helpers',
      subgroup: 'scenarios',
      parentId: null,
      title: heading.replace(/^Сценарий:\s*/u, ''),
      navTitle: heading.replace(/^Сценарий:\s*/u, ''),
      heading,
      code: 'Сценарий',
      order: 0,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: sampleContent(body, { maxSections: 2, maxBlocks: 26 }),
    })
  }
  {
    const relative = 'Helpers/03_Глоссарий.md'
    const { meta, body } = splitFrontmatter(readCanon(relative))
    pages.push({
      id: 'glossary',
      kind: 'glossary',
      group: 'helpers',
      subgroup: 'glossary',
      parentId: null,
      title: 'Глоссарий',
      navTitle: 'Глоссарий',
      heading: 'Глоссарий',
      code: 'Словарь',
      order: 1,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: sampleContent(body, { maxSections: 2, maxBlocks: 25 }),
    })
  }

  pages.push(...makeProcessPages('Процессы/10_Дом.md', roleTitles, reader))

  /** @type {Record<string, number>} */
  const helperOrder = { roles: 0, protocols: 1, scenarios: 2, glossary: 3 }
  for (const page of pages) {
    if (page.group === 'helpers') {
      page.order = helperOrder[page.subgroup ?? ''] ?? 9
    }
  }

  const updates = pages
    .map((page) => page.updated)
    .filter((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value))
    .sort((a, b) => String(a).localeCompare(String(b)))
  /** @type {SampleData['art']} */
  const art = {}
  for (const item of ART) {
    art[item.key] = {
      src: `/art/${item.target}`,
      source: item.source,
      caption: item.caption,
      width: 1344,
      height: 768,
    }
  }

  return {
    schemaVersion: '1.0.0',
    generatedBy: 'scripts/build-data.mjs',
    sample: {
      pages: pages.length,
      volumes: tomes.length,
      updatedThrough: updates.at(-1) ?? null,
      peopleTotal: tomeIndex.totals?.people ?? null,
      note: 'Демонстрационный срез канона для прототипов. Не вторая версия и не полный текст документов.',
    },
    art,
    pages,
  }
}

/**
 * @param {PageDraft[]} pages
 * @returns {void}
 */
export function assertSampleInvariants(pages) {
  const ids = new Set()
  for (const page of pages) {
    if (ids.has(page.id)) throw new Error(`Дубликат id среза: ${page.id}`)
    ids.add(page.id)
    for (const block of page.blocks) {
      if (block.type === 'table') {
        const head = block.head?.length ?? 0
        for (const row of block.rows ?? []) {
          if (row.length !== head) {
            throw new Error(`Срез: ширина строки таблицы не совпадает с шапкой (${page.id})`)
          }
        }
      }
    }
  }
}
