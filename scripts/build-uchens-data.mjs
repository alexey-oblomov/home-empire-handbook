#!/usr/bin/env node
/**
 * build-uchens-data.mjs — производная копия папки `docs/УЧЕНИЯ` для раздела
 * «Учения» итогового «Хэндбука».
 *
 * Читает вольт только на чтение и ничего в нём не перемещает: оригиналы
 * остаются в Obsidian и являются единственным источником правды. В
 * `src/data/uchens.json` попадают только разрешённые расширения: Markdown
 * разбирается в блоки тем же парсером, что и полный канон, JSON и `.mjs`
 * показываются кодом. Порядок файлов детерминирован, время изменения в
 * данные не входит. Содержимое проверяется на шаблоны секретов.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeDataManifest } from './lib/manifest.mjs'
import { projectFile, resolveProjectRoot } from './lib/project-root.mjs'
import { buildUchensData } from './lib/uchens.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PROJECT_ROOT = resolveProjectRoot()
const SOURCE_REL = 'docs/УЧЕНИЯ'
const SOURCE_DIR = projectFile(SOURCE_REL, PROJECT_ROOT)
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'uchens.json')
const CHECK = process.argv.includes('--check')

const { data, skipped } = buildUchensData(SOURCE_DIR, SOURCE_REL)
for (const relative of skipped) {
  console.warn(`Пропущен файл вне allowlist: ${relative}`)
}
const next = `${JSON.stringify(data, null, 2)}\n`
if (CHECK) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n?/gu, '\n') : ''
  if (current !== next) {
    console.error('uchens.json устарел: запусти pnpm build:uchens')
    process.exit(1)
  }
  console.log(`uchens.json актуален: ${data.uchens.files} файлов`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  writeDataManifest(APP_ROOT)
  console.log(`uchens.json собран: ${data.uchens.files} файлов`)
}
