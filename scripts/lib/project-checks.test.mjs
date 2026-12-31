import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  checkBlindCasts,
  checkCssFontSizes,
  checkDist,
  checkLazyBoundaries,
  checkPublishedJsonSecrets,
  checkWorkflowUses,
  localAssetPath,
} from './project-checks.mjs'

test('workflow: SHA проходит, тег и отсутствие версии — ошибки', () => {
  const good = '      - uses: actions/checkout@' + 'a'.repeat(40) + '\n'
  assert.deepEqual(checkWorkflowUses(good), [])
  assert.ok(checkWorkflowUses('      - uses: actions/checkout@v6\n').some((issue) => issue.includes('SHA')))
  assert.ok(checkWorkflowUses('      - uses: ./local-action\n').length === 0)
  assert.ok(checkWorkflowUses('      - uses: actions/checkout\n').some((issue) => issue.includes('нет версии')))
})

test('CSS: кегль меньше 10.5 px — ошибка, 10.5 и больше — норма', () => {
  assert.ok(checkCssFontSizes('.a { font-size: 10px; }').some((issue) => issue.includes('10px')))
  assert.ok(checkCssFontSizes('.a { font-size: 8.5px; }').some((issue) => issue.includes('8.5px')))
  assert.deepEqual(checkCssFontSizes('.a { font-size: 10.5px; }\n.b { font-size: 12px; }'), [])
})

test('секреты в публикуемых JSON и слепые приведения находятся', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-checks-'))
  fs.mkdirSync(path.join(dir, 'src', 'data'), { recursive: true })
  const marker = ['-----BEGIN', ' PRIVATE KEY-----'].join('')
  fs.writeFileSync(path.join(dir, 'src', 'data', 'x.json'), `{"t":"${marker}"}`)
  assert.ok(checkPublishedJsonSecrets(dir).some((issue) => issue.includes('private-key')))

  fs.mkdirSync(path.join(dir, 'src', 'domain'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'src', 'domain', 'm.ts'), 'const x = raw as unknown as Foo')
  assert.ok(checkBlindCasts(path.join(dir, 'src')).some((issue) => issue.includes('as unknown as')))
})

test('dist: бюджет входа, CSP и арт проверяются', () => {
  const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-dist-'))
  const dist = path.join(appRoot, 'dist')
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true })
  fs.mkdirSync(path.join(dist, 'art'), { recursive: true })
  fs.mkdirSync(path.join(appRoot, 'scripts'), { recursive: true })
  fs.writeFileSync(
    path.join(appRoot, 'scripts', 'art-manifest.json'),
    JSON.stringify({ schemaVersion: '1.0.0', widths: [1344, 900], height: 768, quality: 78, assets: {} }),
  )
  fs.writeFileSync(path.join(dist, 'assets', 'index-abc.js'), 'x'.repeat(100))
  fs.writeFileSync(
    path.join(dist, 'index.html'),
    '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'"><script type="module" src="/assets/index-abc.js"></script>',
  )
  assert.deepEqual(checkDist(appRoot, { entryBudget: 1000 }), [])
  assert.ok(checkDist(appRoot, { entryBudget: 10 }).some((issue) => issue.includes('больше бюджета')))
  fs.writeFileSync(path.join(dist, 'art', 'old.png'), 'png')
  assert.ok(checkDist(appRoot).some((issue) => issue.includes('лишний файл')))
  fs.rmSync(path.join(dist, 'index.html'))
  assert.ok(checkDist(appRoot)[0]?.includes('Нет dist/index.html'))
})

test('localAssetPath превращает URL в путь внутри dist', () => {
  const dist = path.resolve('/tmp/dist')
  assert.equal(localAssetPath(dist, '/assets/a.js'), path.join(dist, 'assets', 'a.js'))
  assert.equal(localAssetPath(dist, 'assets/a.js?v=1'), path.join(dist, 'assets', 'a.js'))
})

test('граница стартового чанка: импорт модели данных в навигации/общих компонентах ловится', () => {
  const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-boundaries-'))
  fs.mkdirSync(path.join(appRoot, 'src', 'domain'), { recursive: true })
  fs.mkdirSync(path.join(appRoot, 'src', 'components'), { recursive: true })
  fs.writeFileSync(
    path.join(appRoot, 'src', 'domain', 'navigation.ts'),
    "import { PAGES } from './model'\n",
  )
  fs.writeFileSync(
    path.join(appRoot, 'src', 'components', 'shared.tsx'),
    "import { FULL } from '../domain/full-model'\n",
  )
  fs.writeFileSync(path.join(appRoot, 'src', 'app.tsx'), "import { X } from './domain/uchens-model'\n")
  const issues = checkLazyBoundaries(appRoot)
  assert.equal(issues.length, 3)
  for (const issue of issues) assert.ok(issue.includes('статический импорт'))
})
