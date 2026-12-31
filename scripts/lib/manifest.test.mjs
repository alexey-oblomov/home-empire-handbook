import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  DATA_FILES,
  buildDataManifest,
  sha256,
  verifyDataManifest,
  writeDataManifest,
} from './manifest.mjs'

function fixtureApp() {
  const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-manifest-'))
  for (const relative of DATA_FILES) {
    const absolute = path.join(appRoot, relative)
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    fs.writeFileSync(absolute, `{"file":"${relative}"}\n`, 'utf8')
  }
  return appRoot
}

test('sha256 считает известный вектор', () => {
  assert.equal(
    sha256(Buffer.from('abc', 'utf8')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

test('манифест пишется и проверяется; подмена файла ловится', () => {
  const appRoot = fixtureApp()
  const manifest = writeDataManifest(appRoot)
  const first = DATA_FILES[0] ?? ''
  assert.equal(Object.keys(manifest.files).length, DATA_FILES.length)
  assert.deepEqual(verifyDataManifest(appRoot), [])
  assert.equal((buildDataManifest(appRoot).files[first]?.bytes ?? 0) > 0, true)

  const target = path.join(appRoot, first)
  fs.writeFileSync(target, '{"changed":true}\n', 'utf8')
  const issues = verifyDataManifest(appRoot)
  assert.ok(issues.some((issue) => issue.includes('хэш не совпадает')))
})

test('нет манифеста или файла — понятная ошибка', () => {
  const appRoot = fixtureApp()
  assert.ok(verifyDataManifest(appRoot)[0]?.includes('Нет scripts/data-manifest.json'))
  fs.rmSync(path.join(appRoot, DATA_FILES[1] ?? ''))
  assert.throws(() => buildDataManifest(appRoot), /Нет файла данных/u)
})

test('лишний JSON в src/data не остаётся вне манифеста', () => {
  const appRoot = fixtureApp()
  writeDataManifest(appRoot)
  const extra = path.join(appRoot, 'src', 'data', 'extra.json')
  fs.writeFileSync(extra, '{"extra":true}\n', 'utf8')
  assert.ok(
    verifyDataManifest(appRoot).some((issue) => issue.includes('extra.json') && issue.includes('не описан')),
  )
  assert.throws(() => buildDataManifest(appRoot), /Лишний JSON данных/u)
  fs.rmSync(extra)
  assert.deepEqual(verifyDataManifest(appRoot), [])
})
