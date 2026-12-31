/**
 * Сборка полного канона (`canon-full.json`). Модуль только читает вольт и
 * не пишет файлы — запись и `--check` остаются в `scripts/build-full-data.mjs`.
 */
import fs from 'node:fs'
import { mapId, parsePeople, parseTome, resolveOwner } from './canon.mjs'
import {
  extractContent,
  headingOf,
  normalizeText,
  parseBlocks,
  splitFrontmatter,
} from './markdown.mjs'
import { projectFile } from './project-root.mjs'

/** @typedef {import('./types.mjs').CardRef} CardRef */
/** @typedef {import('./types.mjs').TomeRef} TomeRef */
/** @typedef {import('./types.mjs').ProcessRef} ProcessRef */
/** @typedef {import('./types.mjs').ContentBlock} ContentBlock */
/** @typedef {import('./types.mjs').PageDraft} PageDraft */
/** @typedef {import('./types.mjs').FullData} FullData */

/**
 * Читаемые id сценариев, кроме атаки. Файл без README, все восемь
 * перечислены явно, чтобы id не зависели от порядка файлов в папке.
 * @type {Record<string, string>}
 */
const SCENARIO_IDS = {
  '00_Укрываем_Друзей_от_Врагов.md': 'scenario-hide-friends',
  '01_Атака_на_остров.md': 'scenario-attack',
  '03_Троянский_конь.md': 'scenario-trojan-horse',
  '04_Осада.md': 'scenario-siege',
  '05_Магнуссен.md': 'scenario-magnussen',
  '06_Красная_свадьба.md': 'scenario-red-wedding',
  '07_Двойник.md': 'scenario-double',
  '08_Красная_свадьба_гости.md': 'scenario-red-wedding-guests',
}

/** Алиасы двух образцовых процессов из демонстрационного среза. */
/** @type {Record<string, string>} */
const PROCESS_ID_ALIASES = {
  'house.kitchen.prep': 'process-kitchen-prep',
  'house.kitchen.breakfast': 'process-breakfast',
}

/** Читаемые id справочных документов (кроме глоссария, чей id сохранён). */
const REFERENCE_DOCS = [
  {
    file: 'Helpers/01_Административное и функциональное подчинение.md',
    id: 'helper-subordination',
    title: 'Подчинение',
    navTitle: 'Подчинение',
  },
  {
    file: 'Helpers/02 Должности и аббревиатуры.md',
    id: 'helper-positions',
    title: 'Должности и аббревиатуры',
    navTitle: 'Должности и аббревиатуры',
  },
  {
    file: 'Helpers/03_Глоссарий.md',
    id: 'glossary',
    title: 'Глоссарий',
    navTitle: 'Глоссарий',
  },
  {
    file: 'Helpers/04_Схемы.md',
    id: 'helper-schemes',
    title: 'Схемы',
    navTitle: 'Схемы',
  },
]

/** Пять документов модели процессов в фиксированном порядке. */
const PROCESS_MODELS = [
  { file: 'Процессы/00_Модель.md', id: 'process-model' },
  { file: 'Процессы/01_Суточный_цикл.md', id: 'process-cycle' },
  { file: 'Процессы/02_Смены_и_передачи.md', id: 'process-shifts' },
  { file: 'Процессы/03_Покрытие_людьми.md', id: 'process-coverage' },
  { file: 'Процессы/04_Находки.md', id: 'process-findings' },
]

/** База протоколов, которая делится на 10 карточек по `## <title>`. */
const BASE_PROTOCOLS_FILE = 'Helpers/Протоколы/00_Базовые протоколы.md'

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
 * Делит файл на секции `## <title>` → { title, body }.
 * @param {string} body
 * @returns {{ title: string, body: string }[]}
 */
function splitH2Sections(body) {
  const lines = normalizeText(body).split('\n')
  /** @type {{ title: string, body: string }[]} */
  const sections = []
  /** @type {string | null} */
  let currentTitle = null
  /** @type {string[]} */
  let currentLines = []
  const push = () => {
    if (currentTitle !== null) sections.push({ title: currentTitle, body: currentLines.join('\n') })
  }
  for (const line of lines) {
    const match = /^##\s+(.+)$/u.exec(line)
    if (match) {
      push()
      currentTitle = /** @type {string} */ (match[1]).trim()
      currentLines = []
    } else if (currentTitle !== null) {
      currentLines.push(line)
    }
  }
  push()
  return sections
}

/**
 * @param {{ title: string, body: string }[]} sections
 * @returns {Map<string, string>}
 */
function sectionMapByTitle(sections) {
  /** @type {Map<string, string>} */
  const map = new Map()
  for (const section of sections) {
    if (!map.has(section.title)) map.set(section.title, section.body)
  }
  return map
}

/**
 * Текст до первого `## ` (без H1) — общая часть контейнера.
 * @param {string} body
 * @returns {string}
 */
function preambleOf(body) {
  const withoutH1 = normalizeText(body).replace(/^#\s+.+$/mu, '')
  const lines = withoutH1.split('\n')
  /** @type {string[]} */
  const result = []
  for (const line of lines) {
    if (/^##\s+/u.test(line)) break
    result.push(line)
  }
  return result.join('\n')
}

/**
 * @param {string} relative
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft}
 */
function makeOverviewPage(relative, roleTitles, reader) {
  const { meta, body } = splitFrontmatter(reader.readCanon(relative))
  return {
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
    tome: null,
    sourcePath: relative,
    excerpt: false,
    blocks: extractContent(body),
  }
}

/**
 * @param {TomeRef} tome
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft}
 */
function makeVolumePage(tome, roleTitles, reader) {
  const number = String(tome.tome).padStart(2, '0')
  const relative = `Тома/${tome.folder}/${tome.folder}.md`
  const { meta, body } = splitFrontmatter(reader.readCanon(relative))
  return {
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
    people: typeof tome.people === 'number' && Number.isInteger(tome.people) ? tome.people : null,
    tome: tome.tome,
    sourcePath: relative,
    excerpt: false,
    blocks: extractContent(body),
  }
}

/**
 * @param {TomeRef} tome
 * @param {Map<string, string>} roleTitles
 * @param {string} projectRoot
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeSectionPages(tome, roleTitles, projectRoot, reader) {
  const folder = `Тома/${tome.folder}`
  const files = fs
    .readdirSync(projectFile(folder, projectRoot))
    .filter((name) => /^\d+\.\d+_.+\.md$/u.test(name))
    .sort((a, b) => {
      const codeA = Number(a.match(/^\d+\.(\d+)_/u)?.[1] ?? 0)
      const codeB = Number(b.match(/^\d+\.(\d+)_/u)?.[1] ?? 0)
      return codeA - codeB
    })
  const tomeNum = tome.tome
  return files.map((name) => {
    const relative = `Тома/${tome.folder}/${name}`
    const { meta, body } = splitFrontmatter(reader.readCanon(relative))
    const codeMatch = /^(\d+)\.(\d+)_/u.exec(name)
    const subNum = codeMatch?.[2] ?? ''
    const code = `${tomeNum}.${subNum}`
    const id = `sec${tomeNum}${subNum}`
    const shortTitle = name
      .replace(/^\d+\.\d+_/u, '')
      .replace(/\.md$/u, '')
      .replace(/_/gu, ' ')
    return {
      id,
      kind: 'section',
      group: 'volumes',
      subgroup: null,
      parentId: `vol${String(tomeNum).padStart(2, '0')}`,
      title: shortTitle,
      navTitle: shortTitle,
      heading: headingOf(body) ?? `Том ${code}. ${shortTitle}`,
      code,
      order: Number(subNum),
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: parsePeople(meta),
      tome: tomeNum,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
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
    tome: typeof card.tome === 'number' && Number.isInteger(card.tome) ? card.tome : parseTome(meta),
    sourcePath: relative,
    excerpt: false,
    blocks: extractContent(body),
  }
}

/**
 * @param {CardRef} protocol
 * @param {Map<string, string>} roleTitles
 * @param {Map<string, string>} baseSections
 * @param {Record<string, string>} baseMeta
 * @param {ContentBlock[]} basePreambleBlocks
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft}
 */
function makeProtocolPage(
  protocol,
  roleTitles,
  baseSections,
  baseMeta,
  basePreambleBlocks,
  reader,
) {
  const isBase = protocol.file === BASE_PROTOCOLS_FILE
  const relative = protocol.file
  let heading
  let blocks
  /** @type {Record<string, string>} */
  let meta = {}
  if (isBase) {
    const body = baseSections.get(protocol.title)
    if (body === undefined) {
      throw new Error(`Секция базового протокола не найдена: ${protocol.title}`)
    }
    heading = `Протокол: ${protocol.title}`
    blocks = [
      { type: 'heading', level: 2, text: 'Базовые протоколы: общая часть' },
      ...basePreambleBlocks,
      ...parseBlocks(body),
    ]
    meta = baseMeta
  } else {
    const { meta: fileMeta, body: fileBody } = splitFrontmatter(reader.readCanon(relative))
    meta = fileMeta
    heading = headingOf(fileBody) ?? `Протокол: ${protocol.title}`
    blocks = extractContent(fileBody)
  }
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
    tome: parseTome(meta),
    sourcePath: relative,
    excerpt: false,
    blocks,
  }
}

/**
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeScenarioPages(roleTitles, reader) {
  const names = Object.keys(SCENARIO_IDS)
  return names.map((name) => {
    const relative = `Helpers/Сценарии/${name}`
    const id = SCENARIO_IDS[name]
    if (!id) throw new Error(`Нет id сценария для ${name}`)
    const { meta, body } = splitFrontmatter(reader.readCanon(relative))
    const heading =
      headingOf(body) ??
      `Сценарий: ${name.replace(/^\d+_/u, '').replace(/\.md$/u, '').replace(/_/gu, ' ')}`
    const title = heading.replace(/^Сценарий:\s*/u, '')
    return {
      id,
      kind: 'scenario',
      group: 'helpers',
      subgroup: 'scenarios',
      parentId: null,
      title,
      navTitle: title,
      heading,
      code: 'Сценарий',
      order: 0,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      tome: parseTome(meta),
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

/**
 * @param {Map<string, string>} roleTitles
 * @param {string} projectRoot
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeSuccessionPages(roleTitles, projectRoot, reader) {
  const files = fs
    .readdirSync(projectFile('Helpers/Преемственность', projectRoot))
    .filter((name) => /^\d+_.+\.md$/u.test(name))
    .sort((a, b) => a.localeCompare(b, 'ru'))
  return files.map((name) => {
    const number = name.match(/^(\d+)_/u)?.[1] ?? '00'
    const relative = `Helpers/Преемственность/${name}`
    const { meta, body } = splitFrontmatter(reader.readCanon(relative))
    const heading = headingOf(body) ?? `План преемственности — ${name}`
    const title = heading.replace(/^План преемственности\s*[—–-]\s*/u, '')
    return {
      id: `succession-${number.padStart(2, '0')}`,
      kind: 'succession',
      group: 'helpers',
      subgroup: 'succession',
      parentId: null,
      title,
      navTitle: title,
      heading,
      code: 'Преемственность',
      order: 0,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      tome: null,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

/**
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeReferencePages(roleTitles, reader) {
  return REFERENCE_DOCS.map((doc) => {
    const relative = doc.file
    const { meta, body } = splitFrontmatter(reader.readCanon(relative))
    const heading = headingOf(body) ?? doc.title
    return {
      id: doc.id,
      kind: 'reference',
      group: 'helpers',
      subgroup: 'reference',
      parentId: null,
      title: doc.title,
      navTitle: doc.navTitle,
      heading,
      code: 'Справочник',
      order: 0,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      tome: null,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

/**
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeProcessModelPages(roleTitles, reader) {
  return PROCESS_MODELS.map((model) => {
    const relative = model.file
    const { meta, body } = splitFrontmatter(reader.readCanon(relative))
    const heading = headingOf(body) ?? model.file
    return {
      id: model.id,
      kind: 'process-model',
      group: 'processes',
      subgroup: 'model',
      parentId: null,
      title: heading,
      navTitle: heading,
      heading,
      code: 'Модель',
      order: 0,
      owner: resolveOwner(meta['owner'], roleTitles),
      updated: meta['updated'] ?? null,
      people: null,
      tome: null,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

/**
 * @param {ProcessRef[]} processIndex
 * @param {Map<string, string>} roleTitles
 * @param {{ readCanon: (relative: string) => string }} reader
 * @returns {PageDraft[]}
 */
function makeProcessCardPages(processIndex, roleTitles, reader) {
  /** @type {Map<string, Map<string, string>>} */
  const cache = new Map()
  /** @type {PageDraft[]} */
  const pages = []
  for (const process of processIndex) {
    if (!cache.has(process.file)) {
      const sections = splitH2Sections(reader.readCanon(process.file))
      cache.set(process.file, sectionMapByTitle(sections))
    }
    const sections = cache.get(process.file)
    if (!sections) throw new Error(`Секции процесса не прочитаны: ${process.file}`)
    const body = sections.get(process.title)
    if (body === undefined) {
      throw new Error(`Секция процесса не найдена: ${process.title} (${process.file})`)
    }
    const id = PROCESS_ID_ALIASES[process.id] ?? `process-${process.id.replace(/\./gu, '-')}`
    pages.push({
      id,
      kind: 'process',
      group: 'processes',
      subgroup: process.domain ?? null,
      parentId: null,
      title: process.title,
      navTitle: process.title,
      heading: `Процесс: ${process.title}`,
      code: 'Процесс',
      order: 0,
      owner: resolveOwner(process.owner, roleTitles),
      updated: process.updated ?? null,
      people: null,
      tome: null,
      sourcePath: process.file,
      excerpt: false,
      blocks: parseBlocks(body),
    })
  }
  return pages
}

/** @param {PageDraft[]} pages @returns {void} */
function assignOrders(pages) {
  /** @type {Map<string, number>} */
  const counters = new Map()
  for (const page of pages) {
    if (page.kind === 'volume' || page.kind === 'section' || page.kind === 'overview') continue
    const scope = page.group === 'helpers' ? `helpers:${page.subgroup}` : `processes:${page.subgroup}`
    const next = counters.get(scope) ?? 0
    counters.set(scope, next + 1)
    page.order = next
  }
}

/**
 * @param {string} projectRoot
 * @returns {FullData}
 */
export function buildFullData(projectRoot) {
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
  const processIndex = /** @type {{ processes?: ProcessRef[] }} */ (readJson('Процессы/_index.json'))
  const tomeIndex = /** @type {{ tomes?: TomeRef[], totals?: { people?: number | null } }} */ (
    readJson('Тома/_index.json')
  )

  const { meta: baseMeta, body: baseBody } = splitFrontmatter(readCanon(BASE_PROTOCOLS_FILE))
  const baseSections = sectionMapByTitle(splitH2Sections(baseBody))
  const basePreambleBlocks = /** @type {ContentBlock[]} */ (parseBlocks(preambleOf(baseBody)))

  /** @type {PageDraft[]} */
  const pages = []
  pages.push(makeOverviewPage('00_Обзор.md', roleTitles, reader))

  const tomes = (tomeIndex.tomes ?? []).filter((tome) => Number.isInteger(tome.tome))
  tomes.sort((a, b) => a.tome - b.tome)
  for (const tome of tomes) {
    pages.push(makeVolumePage(tome, roleTitles, reader))
    pages.push(...makeSectionPages(tome, roleTitles, projectRoot, reader))
  }

  const roleCards = (roleIndex.cards ?? []).filter(
    (card) =>
      typeof card.id === 'string' && typeof card.title === 'string' && typeof card.file === 'string',
  )
  for (const card of roleCards) pages.push(makeRolePage(card, roleTitles, reader))

  const protocols = (protocolIndex.protocols ?? []).filter(
    (protocol) => typeof protocol.id === 'string' && typeof protocol.title === 'string',
  )
  for (const protocol of protocols) {
    pages.push(makeProtocolPage(protocol, roleTitles, baseSections, baseMeta, basePreambleBlocks, reader))
  }

  pages.push(...makeScenarioPages(roleTitles, reader))
  pages.push(...makeSuccessionPages(roleTitles, projectRoot, reader))
  pages.push(...makeReferencePages(roleTitles, reader))
  pages.push(...makeProcessModelPages(roleTitles, reader))

  const processes = (processIndex.processes ?? []).filter(
    (process) => typeof process.id === 'string' && typeof process.title === 'string',
  )
  pages.push(...makeProcessCardPages(processes, roleTitles, reader))

  assignOrders(pages)

  const unique = new Set(pages.map((page) => page.id))
  if (unique.size !== pages.length) {
    const seen = new Set()
    for (const page of pages) {
      if (seen.has(page.id)) throw new Error(`Дубликат id: ${page.id}`)
      seen.add(page.id)
    }
  }

  /** @param {string} kind @returns {number} */
  const count = (kind) => pages.filter((page) => page.kind === kind).length
  const updates = pages
    .map((page) => page.updated)
    .filter((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value))
    .sort((a, b) => String(a).localeCompare(String(b)))

  const counts = {
    pages: pages.length,
    overview: count('overview'),
    volumes: count('volume'),
    sections: count('section'),
    roles: count('role'),
    protocols: count('protocol'),
    scenarios: count('scenario'),
    successions: count('succession'),
    references: count('reference'),
    processModels: count('process-model'),
    processes: count('process'),
  }

  return {
    schemaVersion: '2.0.0',
    generatedBy: 'scripts/build-full-data.mjs',
    full: {
      ...counts,
      updatedThrough: updates.at(-1) ?? null,
      peopleTotal: tomeIndex.totals?.people ?? null,
      note: 'Полный канон для итоговой сборки #/final. Производный JSON из вольта; канон остаётся в Obsidian.',
    },
    art: {},
    pages,
  }
}
