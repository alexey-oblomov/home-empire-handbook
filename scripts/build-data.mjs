#!/usr/bin/env node
/**
 * build-data.mjs — демонстрационный срез канона для прототипов «Хэндбука».
 *
 * Читает только проект вольта (PROJECT_ROOT), не меняет его. Собирает
 * компактный JSON: 16 томов, подтома 3-го тома, избранные справочники и
 * процессы. Это не вторая версия канона, а производный срез для витрины
 * вариантов. Полный хэндбук будет собираться отдельным генератором.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateArt, verifyArt } from './lib/art.mjs'
import { mapId, parsePeople, resolveOwner } from './lib/canon.mjs'
import { writeDataManifest } from './lib/manifest.mjs'
import {
  extractContent,
  headingOf,
  normalizeText,
  splitFrontmatter,
} from './lib/markdown.mjs'
import { projectFile, resolveProjectRoot } from './lib/project-root.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PROJECT_ROOT = resolveProjectRoot()
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'canon-sample.json')
const CHECK = process.argv.includes('--check')

const ROLE_IDS = ['house-manager', 'CSO', 'glava-kabineta']
const PROTOCOL_IDS = ['fire', 'guest']

/**
 * @typedef {Object} CardRef
 * @property {string} id
 * @property {string} title
 * @property {string} file
 * @property {string | undefined} [owner]
 * @property {string | undefined} [updated]
 */

/**
 * @typedef {Object} TomeRef
 * @property {number} tome
 * @property {string} folder
 * @property {string} title
 * @property {string | undefined} [owner]
 */

/**
 * @typedef {Object} ContentBlock
 * @property {string} type
 * @property {string} [text]
 * @property {number} [level]
 * @property {boolean} [ordered]
 * @property {string[]} [items]
 * @property {boolean} [truncated]
 * @property {string[]} [head]
 * @property {string[][]} [rows]
 * @property {string} [language]
 */

/**
 * @typedef {Object} PageDraft
 * @property {string} id
 * @property {string} kind
 * @property {string} group
 * @property {string | null} subgroup
 * @property {string | null} parentId
 * @property {string} title
 * @property {string} navTitle
 * @property {string} heading
 * @property {string} code
 * @property {number} order
 * @property {string | null} owner
 * @property {string | null} updated
 * @property {number | null} people
 * @property {string} sourcePath
 * @property {boolean} excerpt
 * @property {ContentBlock[]} blocks
 */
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

/** @param {string} relative @returns {string} */
const readCanon = (relative) => fs.readFileSync(projectFile(relative, PROJECT_ROOT), 'utf8')
/** @param {string} relative @returns {unknown} */
const readJson = (relative) => JSON.parse(readCanon(relative).replace(/^\uFEFF/u, ''))

/**
 * Разбор среза: тот же парсер, что у полного канона, но с лимитами
 * прототипа — до 8 пунктов списка/строк таблицы и 2–4 разделов.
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
 * @returns {PageDraft}
 */
function makeRolePage(card, roleTitles) {
  const relative = card.file
  const text = readCanon(relative)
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
 * @returns {PageDraft}
 */
function makeProtocolPage(protocol, roleTitles) {
  const relative = protocol.file
  const text = readCanon(relative)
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
 * @returns {PageDraft[]}
 */
function makeProcessPages(relative, roleTitles) {
  const text = normalizeText(readCanon(relative))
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

/** @returns {{ schemaVersion: string, generatedBy: string, sample: Record<string, unknown>, art: Record<string, unknown>, pages: PageDraft[] }} */
function build() {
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
      people: parsePeople(meta),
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
    .readdirSync(projectFile(`Тома/${houseFolder}`, PROJECT_ROOT))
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
  for (const card of roleCards) pages.push(makeRolePage(card, roleTitles))

  const protocolCards = (protocolIndex.protocols ?? []).filter((protocol) =>
    PROTOCOL_IDS.includes(protocol.id),
  )
  protocolCards.sort((a, b) => PROTOCOL_IDS.indexOf(a.id) - PROTOCOL_IDS.indexOf(b.id))
  for (const protocol of protocolCards) pages.push(makeProtocolPage(protocol, roleTitles))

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

  pages.push(...makeProcessPages('Процессы/10_Дом.md', roleTitles))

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
  /** @type {Record<string, { src: string, source: string, caption: string, width: number, height: number }>} */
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

const data = build()
const next = `${JSON.stringify(data, null, 2)}\n`
if (CHECK) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n?/gu, '\n') : ''
  if (current !== next) {
    console.error('canon-sample.json устарел: запусти pnpm build:data')
    process.exit(1)
  }
  const artIssues = verifyArt({ appRoot: APP_ROOT, projectRoot: PROJECT_ROOT, projectFile })
  if (artIssues.length > 0) {
    for (const issue of artIssues) console.error(issue)
    process.exit(1)
  }
  console.log(`canon-sample.json актуален: ${data.pages.length} страниц, ${String(data.sample['volumes'])} томов`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  generateArt({ appRoot: APP_ROOT, projectRoot: PROJECT_ROOT, projectFile })
  writeDataManifest(APP_ROOT)
  console.log(`canon-sample.json собран: ${data.pages.length} страниц, ${String(data.sample['volumes'])} томов`)
}
