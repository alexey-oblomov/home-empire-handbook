#!/usr/bin/env node
/**
 * build-full-data.mjs — тонкая точка входа: собирает полный канон
 * (`src/data/canon-full.json`). Логика сборки — в `scripts/lib/full-data.mjs`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildFullData } from './lib/full-data.mjs'
import { writeDataManifest } from './lib/manifest.mjs'
import { resolveProjectRoot } from './lib/project-root.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PROJECT_ROOT = resolveProjectRoot()
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'canon-full.json')
const CHECK = process.argv.includes('--check')

const data = buildFullData(PROJECT_ROOT)
const next = `${JSON.stringify(data, null, 2)}\n`
if (CHECK) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n?/gu, '\n') : ''
  if (current !== next) {
    console.error('canon-full.json устарел: запусти pnpm build:full')
    process.exit(1)
  }
  console.log(`canon-full.json актуален: ${String(data.full['pages'])} страниц`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  writeDataManifest(APP_ROOT)
  console.log(`canon-full.json собран: ${String(data.full['pages'])} страниц`)
}
