#!/usr/bin/env node
/**
 * build-full-data.mjs — полный канон для итоговой сборки «Хэндбука».
 *
 * Читает только проект вольта (PROJECT_ROOT), не меняет его. Собирает
 * `src/data/canon-full.json`: 234 страницы по составу из спеки
 * `docs/plans/2026-12-27-full-canon-design.md`. Демонстрационный срез
 * (`canon-sample.json` и `scripts/build-data.mjs`) здесь не трогается.
 *
 * Правила id и границы — из спеки. Полный текст без обрезки; fenced code
 * блоки сохраняются как блок `code`; frontmatter/H1/комментарии отбрасываются;
 * строки внутри кода не считаются заголовками и таблицами; Obsidian-вставки
 * остаются видимым текстом.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROJECT_ROOT, projectFile } from '../../../project-root.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'canon-full.json')
const CHECK = process.argv.includes('--check')

/** Служебные сокращения владельцев в паспортах томов и индексах. */
const OWNER_ALIASES = {
  cos: 'Глава кабинета',
  cmo: 'Главный врач',
  chro: 'Директор по персоналу',
  cfo: 'Финансовый директор',
  'intel-head': 'Руководитель разведки',
  'pr-director': 'Директор по связям с общественностью',
  'chief-counsel': 'Главный юрисконсульт',
  'chief-auditor': 'Старший аудитор',
  'upravlyayushchiy-zimney-rezidenciyey': 'Управляющий зимней резиденцией',
  owner: 'Собственник',
  // Машинные slug из паспортов/индексов, для которых нет отдельной карточки
  // роли; названия взяты из структурированных `Тома/*.json`.
  'nachalnik-ohrany-ploshchadok': 'Начальник охраны площадок',
  'upravlyayushchiy-stroykoy-gorod': 'Управляющий стройкой: город и остров',
  'upravlyayuschiy-fermami': 'Управляющий фермами',
  'range-commandant': 'Комендант полигона',
  'risk-officer': 'Аналитик по рискам',
  'incident-office': 'Офис инцидентов',
  'continuity-officer': 'Офицер по непрерывности',
  'nachalnik-lichnoy-ohrany': 'Начальник личной охраны',
  'upravlyayuschiy-skladski': 'Управляющий складским хабом',
  'eco-head': 'Руководитель экологии и отходов',
  'rukovoditel-proektnogo-ofisa': 'Руководитель проектного офиса',
  'analitik-po-riskam': 'Аналитик по рискам',
  'sanitarnyy-vrach-food-sa': 'Санитарный врач (Food Safety Officer)',
  'oficer-po-bezopasnosti-p': 'Офицер по безопасности поездок',
}

/**
 * Читаемые id сценариев, кроме атаки. Файл без README, все восемь
 * перечислены явно, чтобы id не зависели от порядка файлов в папке.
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

const readCanon = (relative) => fs.readFileSync(projectFile(relative, PROJECT_ROOT), 'utf8')
const readJson = (relative) => JSON.parse(readCanon(relative).replace(/^\uFEFF/u, ''))

function normalizeText(text) {
  return text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n')
}

function splitFrontmatter(text) {
  const normalized = normalizeText(text)
  const lines = normalized.split('\n')
  const meta = {}
  if (lines[0]?.trim() !== '---') return { meta, body: normalized }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
  if (end === -1) return { meta, body: normalized }
  for (const line of lines.slice(1, end)) {
    const match = /^([A-Za-z0-9_]+):\s*(.*)$/u.exec(line)
    if (!match) continue
    const key = match[1]
    if (!key) continue
    const value = match[2]?.trim() ?? ''
    if (!value) continue
    meta[key] = value.replace(/^["']|["']$/gu, '')
  }
  return { meta, body: lines.slice(end + 1).join('\n') }
}

function headingOf(body) {
  const match = /^#\s+(.+)$/mu.exec(normalizeText(body))
  return match?.[1]?.trim() ?? null
}

/** Оставляет в тексте видимую разметку, которую умеет показать сборка. */
function cleanInline(raw) {
  return raw
    .replace(/!\[\[([^\]|]+)\|([^\]]+)\]\]/gu, '$2')
    .replace(/!\[\[([^\]]+)\]\]/gu, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/\[([^\]]+)\]\((?:<[^>]+>|[^)]+)\)/gu, '$1')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/gu, '$2')
    .replace(/\[\[([^\]]+)\]\]/gu, '$1')
    .replace(/<[^>]+>/gu, '')
    .replace(/\s+\^[A-Za-z0-9_-]+\s*$/u, '')
    .replace(/[ \t]+/gu, ' ')
    .trim()
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/u, '').replace(/\|$/u, '')
  return trimmed.split('|').map((cell) => cleanInline(cell))
}

function isTableSeparator(line) {
  return /^\s*\|?[\s:|-]+\|?\s*$/u.test(line) && line.includes('-')
}

/** Полный парсер блоков: без обрезки, fenced code сохраняется как `code`. */
function parseBlocks(body) {
  const lines = normalizeText(body)
    .replace(/<!--[\s\S]*?-->/gu, '')
    .split('\n')
  const blocks = []
  let paragraph = []
  let list = null
  let quote = []

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const text = cleanInline(paragraph.join(' '))
    if (text) blocks.push({ type: 'paragraph', text })
    paragraph = []
  }
  const flushList = () => {
    if (!list || list.items.length === 0) return
    blocks.push({ type: 'list', ordered: list.ordered, items: list.items, truncated: false })
    list = null
  }
  const flushQuote = () => {
    if (quote.length === 0) return
    const stripped = quote.map((line) => line.replace(/^>\s?/u, ''))
    const nonEmpty = stripped.map((line) => line.trim()).filter((line) => line.length > 0)
    if (nonEmpty.length === 1) {
      const only = nonEmpty[0] ?? ''
      if (!/^(?:>|#{2,}\s|[-*]\s|\d+\.\s|\|)/u.test(only)) {
        const text = cleanInline(only)
        if (text) blocks.push({ type: 'quote', text })
        quote = []
        return
      }
    }
    blocks.push(...parseBlocks(stripped.join('\n')))
    quote = []
  }
  const flushAll = () => {
    flushParagraph()
    flushList()
    flushQuote()
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    const trimmed = line.trim()

    if (!trimmed) {
      flushAll()
      continue
    }

    if (/^```/u.test(trimmed)) {
      flushAll()
      const language = trimmed.replace(/^```/u, '').trim()
      const codeLines = []
      index += 1
      while (index < lines.length && !/^```/u.test((lines[index] ?? '').trim())) {
        codeLines.push(lines[index] ?? '')
        index += 1
      }
      blocks.push({ type: 'code', language, text: codeLines.join('\n') })
      continue
    }

    if (/^#{2,}\s+/u.test(trimmed)) {
      flushAll()
      const match = /^(#{2,6})\s+(.+)$/u.exec(trimmed)
      const hashes = match?.[1]?.length ?? 2
      const level = Math.min(Math.max(hashes, 2), 4)
      const text = cleanInline(match?.[2] ?? '')
      if (text) blocks.push({ type: 'heading', level, text })
      continue
    }

    if (/^-{3,}\s*$/u.test(trimmed)) {
      flushAll()
      continue
    }

    if (trimmed.startsWith('|') && isTableSeparator(lines[index + 1] ?? '')) {
      flushAll()
      const head = splitTableRow(trimmed)
      const rows = []
      let rowIndex = index + 2
      while (rowIndex < lines.length && (lines[rowIndex] ?? '').trim().startsWith('|')) {
        const row = splitTableRow(lines[rowIndex] ?? '')
        if (row.some((cell) => cell !== '')) {
          while (row.length < head.length) row.push('')
          rows.push(row)
        }
        rowIndex += 1
      }
      blocks.push({ type: 'table', head, rows, truncated: false })
      index = rowIndex - 1
      continue
    }

    if (trimmed.startsWith('>')) {
      flushParagraph()
      flushList()
      quote.push(trimmed)
      continue
    }

    const listMatch = /^(\s*)([-*]|\d+\.)\s+(.*)$/u.exec(line)
    if (listMatch) {
      flushParagraph()
      flushQuote()
      const ordered = /^\d+\.$/u.test(listMatch[2] ?? '')
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      const text = cleanInline(listMatch[3] ?? '')
      if (text) list.items.push(text)
      continue
    }

    flushList()
    flushQuote()
    if (paragraph.length > 0 && /^\*\*[^*\n]+:\*\*/u.test(trimmed)) flushParagraph()
    paragraph.push(trimmed)
  }
  flushAll()
  return blocks
}

/** Убирает H1 (остаётся заголовком страницы) и парсит тело без обрезки. */
function extractContent(body) {
  const withoutH1 = normalizeText(body).replace(/^#\s+.+$/mu, '')
  return parseBlocks(withoutH1)
}

function resolveOwner(rawOwner, roleTitles) {
  if (!rawOwner) return null
  return roleTitles.get(rawOwner) ?? OWNER_ALIASES[rawOwner] ?? rawOwner
}

function parsePeople(meta) {
  const value = Number(meta.people)
  return Number.isFinite(value) ? value : null
}

function parseTome(meta) {
  const value = Number(meta.tome)
  return Number.isInteger(value) ? value : null
}

function mapId(prefix, id) {
  return `${prefix}-${id.toLowerCase()}`
}

/** Делит файл на секции `## <title>` → { title, body }. */
function splitH2Sections(body) {
  const lines = normalizeText(body).split('\n')
  const sections = []
  let currentTitle = null
  let currentLines = []
  const push = () => {
    if (currentTitle !== null) sections.push({ title: currentTitle, body: currentLines.join('\n') })
  }
  for (const line of lines) {
    const match = /^##\s+(.+)$/u.exec(line)
    if (match) {
      push()
      currentTitle = match[1]?.trim() ?? ''
      currentLines = []
    } else if (currentTitle !== null) {
      currentLines.push(line)
    }
  }
  push()
  return sections
}

function sectionMapByTitle(sections) {
  const map = new Map()
  for (const section of sections) {
    if (!map.has(section.title)) map.set(section.title, section.body)
  }
  return map
}

/** Текст до первого `## ` (без H1) — общая часть контейнера. */
function preambleOf(body) {
  const withoutH1 = normalizeText(body).replace(/^#\s+.+$/mu, '')
  const lines = withoutH1.split('\n')
  const result = []
  for (const line of lines) {
    if (/^##\s+/u.test(line)) break
    result.push(line)
  }
  return result.join('\n')
}

function makeOverviewPage(roleTitles) {
  const relative = '00_Обзор.md'
  const { meta, body } = splitFrontmatter(readCanon(relative))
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
    owner: resolveOwner(meta.owner, roleTitles),
    updated: meta.updated ?? null,
    people: null,
    tome: null,
    sourcePath: relative,
    excerpt: false,
    blocks: extractContent(body),
  }
}

function makeVolumePage(tome, roleTitles) {
  const number = String(tome.tome).padStart(2, '0')
  const relative = `Тома/${tome.folder}/${tome.folder}.md`
  const { meta, body } = splitFrontmatter(readCanon(relative))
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
    owner: resolveOwner(meta.owner ?? tome.owner, roleTitles),
    updated: meta.updated ?? null,
    people: Number.isInteger(tome.people) ? tome.people : null,
    tome: tome.tome,
    sourcePath: relative,
    excerpt: false,
    blocks: extractContent(body),
  }
}

function makeSectionPages(tome, roleTitles) {
  const folder = `Тома/${tome.folder}`
  const files = fs
    .readdirSync(projectFile(folder, PROJECT_ROOT))
    .filter((name) => /^\d+\.\d+_.+\.md$/u.test(name))
    .sort((a, b) => {
      const codeA = Number(a.match(/^\d+\.(\d+)_/u)?.[1] ?? 0)
      const codeB = Number(b.match(/^\d+\.(\d+)_/u)?.[1] ?? 0)
      return codeA - codeB
    })
  const tomeNum = tome.tome
  return files.map((name) => {
    const relative = `Тома/${tome.folder}/${name}`
    const { meta, body } = splitFrontmatter(readCanon(relative))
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: parsePeople(meta),
      tome: tomeNum,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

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
    owner: resolveOwner(card.owner ?? meta.owner, roleTitles),
    updated: card.updated ?? meta.updated ?? null,
    people: null,
    tome: Number.isInteger(card.tome) ? card.tome : parseTome(meta),
    sourcePath: relative,
    excerpt: false,
    blocks: extractContent(body),
  }
}

function makeProtocolPage(protocol, roleTitles, baseSections, baseMeta, basePreambleBlocks) {
  const isBase = protocol.file === BASE_PROTOCOLS_FILE
  const relative = protocol.file
  let heading
  let blocks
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
    const { meta: fileMeta, body: fileBody } = splitFrontmatter(readCanon(relative))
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
    owner: resolveOwner(protocol.owner ?? meta.owner, roleTitles),
    updated: protocol.updated ?? meta.updated ?? null,
    people: null,
    tome: parseTome(meta),
    sourcePath: relative,
    excerpt: false,
    blocks,
  }
}

function makeScenarioPages(roleTitles) {
  const names = Object.keys(SCENARIO_IDS)
  return names.map((name) => {
    const relative = `Helpers/Сценарии/${name}`
    const { meta, body } = splitFrontmatter(readCanon(relative))
    const heading = headingOf(body) ?? `Сценарий: ${name.replace(/^\d+_/u, '').replace(/\.md$/u, '').replace(/_/gu, ' ')}`
    const title = heading.replace(/^Сценарий:\s*/u, '')
    return {
      id: SCENARIO_IDS[name],
      kind: 'scenario',
      group: 'helpers',
      subgroup: 'scenarios',
      parentId: null,
      title,
      navTitle: title,
      heading,
      code: 'Сценарий',
      order: 0,
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      tome: parseTome(meta),
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

function makeSuccessionPages(roleTitles) {
  const files = fs
    .readdirSync(projectFile('Helpers/Преемственность', PROJECT_ROOT))
    .filter((name) => /^\d+_.+\.md$/u.test(name))
    .sort((a, b) => a.localeCompare(b, 'ru'))
  return files.map((name) => {
    const number = name.match(/^(\d+)_/u)?.[1] ?? '00'
    const relative = `Helpers/Преемственность/${name}`
    const { meta, body } = splitFrontmatter(readCanon(relative))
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      tome: null,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

function makeReferencePages(roleTitles) {
  return REFERENCE_DOCS.map((doc) => {
    const relative = doc.file
    const { meta, body } = splitFrontmatter(readCanon(relative))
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      tome: null,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

function makeProcessModelPages(roleTitles) {
  return PROCESS_MODELS.map((model) => {
    const relative = model.file
    const { meta, body } = splitFrontmatter(readCanon(relative))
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      tome: null,
      sourcePath: relative,
      excerpt: false,
      blocks: extractContent(body),
    }
  })
}

function makeProcessCardPages(processIndex, roleTitles) {
  const cache = new Map()
  const pages = []
  for (const process of processIndex) {
    if (!cache.has(process.file)) {
      const sections = splitH2Sections(readCanon(process.file))
      cache.set(process.file, sectionMapByTitle(sections))
    }
    const sections = cache.get(process.file)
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

function assignOrders(pages) {
  const counters = new Map()
  for (const page of pages) {
    if (page.kind === 'volume' || page.kind === 'section' || page.kind === 'overview') continue
    const scope = page.group === 'helpers' ? `helpers:${page.subgroup}` : `processes:${page.subgroup}`
    const next = counters.get(scope) ?? 0
    counters.set(scope, next + 1)
    page.order = next
  }
}

function build() {
  const roleIndex = readJson('Helpers/Ролевые карточки/_index.json')
  const roleTitles = new Map(
    (roleIndex.cards ?? [])
      .filter((card) => typeof card.id === 'string' && typeof card.title === 'string')
      .map((card) => [card.id, card.title]),
  )
  const protocolIndex = readJson('Helpers/Протоколы/_index.json')
  const processIndex = readJson('Процессы/_index.json')
  const tomeIndex = readJson('Тома/_index.json')

  const { meta: baseMeta, body: baseBody } = splitFrontmatter(readCanon(BASE_PROTOCOLS_FILE))
  const baseSections = sectionMapByTitle(splitH2Sections(baseBody))
  const basePreambleBlocks = parseBlocks(preambleOf(baseBody))

  const pages = []
  pages.push(makeOverviewPage(roleTitles))

  const tomes = (tomeIndex.tomes ?? []).filter((tome) => Number.isInteger(tome.tome))
  tomes.sort((a, b) => a.tome - b.tome)
  for (const tome of tomes) {
    pages.push(makeVolumePage(tome, roleTitles))
    pages.push(...makeSectionPages(tome, roleTitles))
  }

  const roleCards = (roleIndex.cards ?? []).filter(
    (card) => typeof card.id === 'string' && typeof card.title === 'string' && typeof card.file === 'string',
  )
  for (const card of roleCards) pages.push(makeRolePage(card, roleTitles))

  const protocols = (protocolIndex.protocols ?? []).filter(
    (protocol) => typeof protocol.id === 'string' && typeof protocol.title === 'string',
  )
  for (const protocol of protocols) {
    pages.push(makeProtocolPage(protocol, roleTitles, baseSections, baseMeta, basePreambleBlocks))
  }

  pages.push(...makeScenarioPages(roleTitles))
  pages.push(...makeSuccessionPages(roleTitles))
  pages.push(...makeReferencePages(roleTitles))
  pages.push(...makeProcessModelPages(roleTitles))

  const processes = (processIndex.processes ?? []).filter(
    (process) => typeof process.id === 'string' && typeof process.title === 'string',
  )
  pages.push(...makeProcessCardPages(processes, roleTitles))

  assignOrders(pages)

  const unique = new Set(pages.map((page) => page.id))
  if (unique.size !== pages.length) {
    const seen = new Set()
    for (const page of pages) {
      if (seen.has(page.id)) throw new Error(`Дубликат id: ${page.id}`)
      seen.add(page.id)
    }
  }

  const count = (kind) => pages.filter((page) => page.kind === kind).length
  const updates = pages
    .map((page) => page.updated)
    .filter((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value))
    .sort()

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

const data = build()
const next = `${JSON.stringify(data, null, 2)}\n`
if (CHECK) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n?/gu, '\n') : ''
  if (current !== next) {
    console.error('canon-full.json устарел: запусти pnpm build:full')
    process.exit(1)
  }
  console.log(`canon-full.json актуален: ${data.full.pages} страниц`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  console.log(`canon-full.json собран: ${data.full.pages} страниц`)
}
