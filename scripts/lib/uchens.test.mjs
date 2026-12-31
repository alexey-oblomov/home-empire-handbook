import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildUchensData, isAllowedUchensFile, scanUchensJson } from './uchens.mjs'
import { assertNoSecrets, findSecrets } from './secrets.mjs'

/** @param {Record<string, string>} files */
function fixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-uchens-'))
  for (const [relative, text] of Object.entries(files)) {
    const absolute = path.join(dir, relative)
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    fs.writeFileSync(absolute, text, 'utf8')
  }
  return dir
}

test('allowlist: публикуются только .md, .json и .mjs', () => {
  assert.equal(isAllowedUchensFile('README.md'), true)
  assert.equal(isAllowedUchensFile('a.json'), true)
  assert.equal(isAllowedUchensFile('a.mjs'), true)
  assert.equal(isAllowedUchensFile('.env'), false)
  assert.equal(isAllowedUchensFile('notes.txt'), false)
  assert.equal(isAllowedUchensFile('key.pem'), false)
})

test('.env и прочие файлы вне allowlist не попадают в данные', () => {
  const dir = fixture({
    'README.md': '# Учения\n\nТекст.',
    'sub/a.json': '{"a":1}',
    'sub/b.mjs': 'export const x = 1\n',
    '.env': 'API_KEY=super-secret-value-123\n',
    'notes.txt': 'секрет\n',
  })
  const { data, skipped } = buildUchensData(dir)
  const ids = data.files.map((file) => file.id)
  assert.deepEqual(ids, ['README.md', 'sub/a.json', 'sub/b.mjs'])
  assert.deepEqual(skipped.sort(), ['.env', 'notes.txt'])
  assert.equal(data.uchens.files, 3)
  assert.equal(data.uchens.markdown, 1)
  assert.equal(data.uchens.json, 1)
  assert.equal(data.uchens.mjs, 1)
  assert.equal(data.files[0]?.heading, 'Учения')
})

// Собираем маркеры по частям, чтобы общий сканер секретов не принимал тест за секрет.
const PRIVATE_KEY_HEADER = ['-----BEGIN', ' OPENSSH PRIVATE KEY-----'].join('')
const GITHUB_TOKEN = ['ghp', '_', 'abcdefghijklmnopqrstuvwxyz0123456789'].join('')
const AWS_KEY = ['AK', 'IAIOSFODNN7EXAMPLE'].join('')
const OPENAI_PROJECT_KEY = ['sk-proj-', 'A'.repeat(40)].join('')
const ANTHROPIC_KEY = ['sk-ant-api03-', 'B'.repeat(40)].join('')
const GOOGLE_KEY = ['AIza', 'C'.repeat(35)].join('')
const JWT = [
  'eyJhbGciOiJIUzI1NiJ9',
  'eyJzdWIiOiIxMjM0NTY3ODkwIn0',
  'abcDEF1234567890_-',
].join('.')

test('секрет внутри разрешённого файла валит сборку', () => {
  const dir = fixture({
    'README.md': `# Учения\n\n${PRIVATE_KEY_HEADER}\n`,
  })
  assert.throws(() => buildUchensData(dir), /Похоже на секрет/u)
})

test('findSecrets ловит приватный ключ и токены, но не обычный текст', () => {
  assert.ok(findSecrets(PRIVATE_KEY_HEADER).some((hit) => hit.id === 'private-key'))
  assert.ok(findSecrets(GITHUB_TOKEN).some((hit) => hit.id === 'github-token'))
  assert.ok(findSecrets(AWS_KEY).some((hit) => hit.id === 'aws-access-key'))
  assert.ok(findSecrets('API_KEY=abcdefghijk').some((hit) => hit.id === 'env-assignment'))
  assert.deepEqual(findSecrets('обычный текст про пароль и токен без значения'), [])
  assert.doesNotThrow(() => assertNoSecrets('Просто документация'))
  assert.doesNotThrow(() => assertNoSecrets('Пароль не секрет'))
})

test('findSecrets ловит форматы sk-proj/sk-ant, AIza, JWT, VITE_/DB_ и JSON-ключи', () => {
  assert.ok(findSecrets(OPENAI_PROJECT_KEY).some((hit) => hit.id === 'openai-key'))
  assert.ok(findSecrets(ANTHROPIC_KEY).some((hit) => hit.id === 'openai-key'))
  assert.ok(findSecrets(GOOGLE_KEY).some((hit) => hit.id === 'google-api-key'))
  assert.ok(findSecrets(JWT).some((hit) => hit.id === 'jwt'))
  assert.ok(findSecrets('VITE_API_KEY=abcdefghijk').some((hit) => hit.id === 'env-assignment'))
  assert.ok(findSecrets('DB_PASSWORD=abcdefghijk').some((hit) => hit.id === 'env-assignment'))
  assert.ok(findSecrets('{"password":"super-secret-value"}').some((hit) => hit.id === 'json-secret'))
  assert.ok(findSecrets('{"api_key": "abcdefghijk"}').some((hit) => hit.id === 'json-secret'))
  assert.deepEqual(findSecrets('VITE_API_KEY= в документации описан без значения'), [])
  assert.deepEqual(findSecrets('{"password":""}'), [])
  assert.deepEqual(findSecrets('Пароль не секрет, токен тоже'), [])
})

test('сканер публикуемого JSON находит секрет', () => {
  assert.ok(scanUchensJson(`{"files":[{"text":"${PRIVATE_KEY_HEADER}"}]}`).length > 0)
  assert.deepEqual(scanUchensJson('{"files":[{"text":"обычный текст"}]}'), [])
})
