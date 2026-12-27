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
import { PROJECT_ROOT, projectFile } from '../../../project-root.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'canon-sample.json')
const ART_DIR = path.join(APP_ROOT, 'public', 'art')
const CHECK = process.argv.includes('--check')

const ROLE_IDS = ['house-manager', 'CSO', 'glava-kabineta']
const PROTOCOL_IDS = ['fire', 'guest']
/** Служебные сокращения владельцев в паспортах томов. */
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
}
const ART = [
  {
    key: 'island',
    source: 'assets/Концепт-арты/H-01_Остров_общий_вид.png',
    target: 'h-01-island.png',
    caption: 'H-01 · концепт-арт острова, не канон',
  },
  {
    key: 'residence',
    source: 'assets/Концепт-арты/H-02_Резиденция_вид_с_моря.png',
    target: 'h-02-residence.png',
    caption: 'H-02 · концепт-арт резиденции, не канон',
  },
]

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
    const [, key, raw = ''] = match
    if (!key) continue
    const value = raw.trim()
    if (!value) continue
    meta[key] = value.replace(/^["']|["']$/gu, '')
  }
  return { meta, body: lines.slice(end + 1).join('\n') }
}

function headingOf(body) {
  const match = /^#\s+(.+)$/mu.exec(body)
  return match?.[1]?.trim() ?? null
}

/** Оставляет в тексте только то, что умеет показать прототип. */
function cleanInline(raw) {
  return raw
    .replace(/<!--[\s\S]*?-->/gu, '')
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

function parseBlocks(body, { maxItems = 8, maxTableRows = 8 } = {}) {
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
    blocks.push({
      type: 'list',
      ordered: list.ordered,
      items: list.items.slice(0, maxItems),
      truncated: list.items.length > maxItems,
    })
    list = null
  }
  const flushQuote = () => {
    if (quote.length === 0) return
    const text = cleanInline(quote.join(' ').replace(/^>\s?/gmu, ''))
    if (text) blocks.push({ type: 'quote', text })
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
      index += 1
      while (index < lines.length && !/^```/u.test((lines[index] ?? '').trim())) index += 1
      continue
    }

    if (/^#{2,4}\s+/u.test(trimmed)) {
      flushAll()
      const match = /^(#{2,4})\s+(.+)$/u.exec(trimmed)
      const level = match?.[1]?.length ?? 2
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
        if (row.some((cell) => cell !== '')) rows.push(row)
        rowIndex += 1
      }
      blocks.push({
        type: 'table',
        head,
        rows: rows.slice(0, maxTableRows),
        truncated: rows.length > maxTableRows,
      })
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

function trimBlocks(blocks, { maxBlocks = 28 } = {}) {
  return blocks.slice(0, maxBlocks)
}

function extractContent(body, { maxSections = 2, maxBlocks = 28 } = {}) {
  const withoutH1 = body.replace(/^#\s+.+$/mu, '')
  const blocks = parseBlocks(withoutH1)
  const headings = blocks.filter((block) => block.type === 'heading')
  if (headings.length === 0) {
    return trimBlocks(
      blocks.filter((block) => block.type !== 'quote'),
      { maxBlocks },
    )
  }
  const majorLevel = Math.min(...headings.map((block) => block.level))
  const firstHeading = blocks.findIndex((block) => block.type === 'heading')
  const before = blocks
    .slice(0, firstHeading)
    .filter((block) => block.type !== 'quote')
  const selected = [...before]
  let majorSeen = 0
  for (let index = firstHeading; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (!block) continue
    if (block.type === 'heading' && block.level === majorLevel) {
      if (majorSeen >= maxSections) break
      majorSeen += 1
    }
    selected.push(block)
  }
  return trimBlocks(selected, { maxBlocks })
}

function resolveOwner(rawOwner, roleTitles) {
  if (!rawOwner) return null
  return roleTitles.get(rawOwner) ?? OWNER_ALIASES[rawOwner] ?? rawOwner
}

function parsePeople(meta) {
  const value = Number(meta.people)
  return Number.isFinite(value) ? value : null
}

function mapId(prefix, id) {
  return `${prefix}-${id.toLowerCase()}`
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
    sourcePath: relative,
    excerpt: true,
    blocks: extractContent(body, { maxSections: 3, maxBlocks: 30 }),
  }
}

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
    owner: resolveOwner(protocol.owner ?? meta.owner, roleTitles),
    updated: protocol.updated ?? meta.updated ?? null,
    people: null,
    sourcePath: relative,
    excerpt: true,
    blocks: extractContent(body, { maxSections: 3, maxBlocks: 30 }),
  }
}

function makeProcessPages(relative, roleTitles) {
  const text = normalizeText(readCanon(relative))
  const lines = text.split('\n')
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
      blocks: extractContent(section.replace(/^##\s+.+$/mu, ''), {
        maxSections: 4,
        maxBlocks: 26,
      }),
    }
  })
}

function build() {
  const roleIndex = readJson('Helpers/Ролевые карточки/_index.json')
  const roleTitles = new Map(
    (roleIndex.cards ?? [])
      .filter((card) => typeof card.id === 'string' && typeof card.title === 'string')
      .map((card) => [card.id, card.title]),
  )
  const protocolIndex = readJson('Helpers/Протоколы/_index.json')
  const tomeIndex = readJson('Тома/_index.json')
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: extractContent(body, { maxSections: 3, maxBlocks: 30 }),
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
      owner: resolveOwner(meta.owner ?? tome.owner, roleTitles),
      updated: meta.updated ?? null,
      people: parsePeople(meta),
      sourcePath: relative,
      excerpt: true,
      blocks: extractContent(body, {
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: parsePeople(meta),
      sourcePath: relative,
      excerpt: true,
      blocks: extractContent(body, { maxSections: 2, maxBlocks: 30 }),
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: extractContent(body, { maxSections: 2, maxBlocks: 26 }),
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
      owner: resolveOwner(meta.owner, roleTitles),
      updated: meta.updated ?? null,
      people: null,
      sourcePath: relative,
      excerpt: true,
      blocks: extractContent(body, { maxSections: 2, maxBlocks: 25 }),
    })
  }

  pages.push(...makeProcessPages('Процессы/10_Дом.md', roleTitles))

  const helperOrder = { roles: 0, protocols: 1, scenarios: 2, glossary: 3 }
  for (const page of pages) {
    if (page.group === 'helpers') {
      page.order = helperOrder[page.subgroup] ?? 9
    }
  }

  const updates = pages
    .map((page) => page.updated)
    .filter((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value))
    .sort()
  const art = {}
  for (const item of ART) {
    if (!CHECK) {
      fs.mkdirSync(ART_DIR, { recursive: true })
      fs.copyFileSync(projectFile(item.source, PROJECT_ROOT), path.join(ART_DIR, item.target))
    }
    art[item.key] = { src: `/art/${item.target}`, source: item.source, caption: item.caption }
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
  for (const item of ART) {
    if (!fs.existsSync(path.join(ART_DIR, item.target))) {
      console.error(`Нет арта ${item.target}: запусти pnpm build:data`)
      process.exit(1)
    }
  }
  console.log(`canon-sample.json актуален: ${data.pages.length} страниц, ${data.sample.volumes} томов`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  console.log(`canon-sample.json собран: ${data.pages.length} страниц, ${data.sample.volumes} томов`)
}
