#!/usr/bin/env node
/**
 * build-data.mjs — тонкая точка входа: собирает демонстрационный срез
 * канона (`src/data/canon-sample.json`), WebP-арт и манифесты.
 * Вся логика сборки — в `scripts/lib/sample-data.mjs` и `scripts/lib/art.mjs`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateArt, verifyArt } from './lib/art.mjs'
import { writeDataManifest } from './lib/manifest.mjs'
import { projectFile, resolveProjectRoot } from './lib/project-root.mjs'
import { assertSampleInvariants, buildSampleData } from './lib/sample-data.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PROJECT_ROOT = resolveProjectRoot()
const OUTPUT = path.join(APP_ROOT, 'src', 'data', 'canon-sample.json')
const CHECK = process.argv.includes('--check')

const data = buildSampleData(PROJECT_ROOT)
assertSampleInvariants(data.pages)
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
  console.log(`canon-sample.json актуален: ${data.pages.length} страниц, ${String(data.sample.volumes)} томов`)
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  fs.writeFileSync(OUTPUT, next, 'utf8')
  generateArt({ appRoot: APP_ROOT, projectRoot: PROJECT_ROOT, projectFile })
  writeDataManifest(APP_ROOT)
  console.log(`canon-sample.json собран: ${data.pages.length} страниц, ${String(data.sample.volumes)} томов`)
}
