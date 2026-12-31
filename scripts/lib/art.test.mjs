import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ART_ASSETS,
  ART_WIDTHS,
  artOutputName,
  checkArtDirectory,
  readArtManifest,
} from './art.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-art-'))
}

/** @param {string} file */
function hash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

test('имена файлов: 1344 — базовое, остальные с шириной', () => {
  assert.equal(artOutputName('h-01-island', 1344), 'h-01-island.webp')
  assert.equal(artOutputName('h-01-island', 900), 'h-01-island-900.webp')
  assert.equal(ART_ASSETS.length, 21)
  assert.equal(new Set(ART_ASSETS.map((asset) => asset.base)).size, 21)
  assert.equal(new Set(ART_ASSETS.map((asset) => asset.source)).size, 21)
})

test('checkArtDirectory: штатный набор проходит, лишний PNG и подмена ловятся', () => {
  const dir = tempDir()
  const artDir = path.join(dir, 'art')
  fs.mkdirSync(artDir, { recursive: true })
  const file = path.join(artDir, 'a.webp')
  fs.writeFileSync(file, 'webp-bytes')
  const manifest = {
    schemaVersion: '1.0.0',
    widths: ART_WIDTHS,
    height: 768,
    quality: 78,
    assets: {
      a: {
        source: 'assets/a.png',
        sourceSha256: 'x',
        outputs: {
          '1344': {
            file: 'a.webp',
            sha256: hash(file),
            bytes: Buffer.byteLength('webp-bytes'),
          },
        },
      },
    },
  }
  assert.deepEqual(checkArtDirectory(artDir, manifest), [])

  fs.writeFileSync(path.join(artDir, 'old.png'), 'png')
  const extra = checkArtDirectory(artDir, manifest)
  assert.ok(extra.some((issue) => issue.includes('лишний файл old.png')))
  fs.rmSync(path.join(artDir, 'old.png'))

  fs.writeFileSync(file, 'changed')
  const tampered = checkArtDirectory(artDir, manifest)
  assert.ok(tampered.some((issue) => issue.includes('не совпадает с манифестом')))

  fs.writeFileSync(file, 'webp-bytes')
  const budget = checkArtDirectory(artDir, manifest, { maxTotalBytes: 3 })
  assert.ok(budget.some((issue) => issue.includes('больше бюджета')))

  fs.rmSync(file)
  const missing = checkArtDirectory(artDir, manifest)
  assert.ok(missing.some((issue) => issue.includes('нет файла')))
})

test('реальный арт проекта описан манифестом и укладывается в бюджет', () => {
  const manifest = readArtManifest(APP_ROOT)
  assert.ok(manifest)
  assert.equal(Object.keys(manifest.assets).length, 21)
  const issues = checkArtDirectory(path.join(APP_ROOT, 'public', 'art'), manifest)
  assert.deepEqual(issues, [])
})
