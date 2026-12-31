import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  CHECK_CI_STEPS,
  CHECK_STEPS,
  MIN_NODE_MAJOR,
  MIN_PNPM_MAJOR,
  checkBlindCasts,
  checkCssFontSizes,
  checkDist,
  checkDocumentation,
  checkLazyBoundaries,
  checkPackageMetadata,
  checkPublishedJsonSecrets,
  checkUnusedExports,
  checkWorkflowPermissions,
  checkWorkflowToolchain,
  checkWorkflowUses,
  localAssetPath,
} from './project-checks.mjs'

const CHECK_CI = CHECK_CI_STEPS.map((step) => `pnpm ${step}`).join(' && ')
const CHECK = CHECK_STEPS.map((step) => `pnpm ${step}`).join(' && ')

test('workflow: SHA проходит, тег и отсутствие версии — ошибки', () => {
  const good = '      - uses: actions/checkout@' + 'a'.repeat(40) + '\n'
  assert.deepEqual(checkWorkflowUses(good), [])
  assert.ok(checkWorkflowUses('      - uses: actions/checkout@v6\n').some((issue) => issue.includes('SHA')))
  assert.ok(checkWorkflowUses('      - uses: ./local-action\n').length === 0)
  assert.ok(checkWorkflowUses('      - uses: actions/checkout\n').some((issue) => issue.includes('нет версии')))
})

test('workflow: pages/id-token допустимы только у job деплоя', () => {
  const good = [
    'permissions:',
    '  contents: read',
    'jobs:',
    '  build:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - run: pnpm build',
    '  deploy:',
    '    needs: build',
    '    permissions:',
    '      pages: write',
    '      id-token: write',
    '    steps:',
    '      - uses: actions/deploy-pages@' + 'b'.repeat(40),
    '',
  ].join('\n')
  assert.deepEqual(checkWorkflowPermissions(good), [])

  const topLevel = good.replace(
    '  contents: read\n',
    '  contents: read\n  pages: write\n  id-token: write\n',
  )
  const topIssues = checkWorkflowPermissions(topLevel).join('\n')
  assert.match(topIssues, /на уровне workflow/u)
  assert.match(topIssues, /pages: write/u)
  assert.match(topIssues, /id-token: write/u)

  const buildWithPages = good.replace(
    '  build:\n    runs-on: ubuntu-latest\n',
    '  build:\n    runs-on: ubuntu-latest\n    permissions:\n      pages: write\n',
  )
  assert.match(checkWorkflowPermissions(buildWithPages).join('\n'), /build: pages: write/u)

  const deployWithout = good.replace('      pages: write\n      id-token: write\n', '')
  const missing = checkWorkflowPermissions(deployWithout).join('\n')
  assert.match(missing, /deploy: у job деплоя нет необходимого права pages: write/u)
  assert.match(missing, /deploy: у job деплоя нет необходимого права id-token: write/u)
})

test('метаданные: packageManager, .nvmrc, engines, гейты, CHANGELOG и workflow согласованы', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-meta-'))
  try {
    const write = ({
      packageManager = 'pnpm@12.31.0',
      engine = '>=26',
      nvmrc = '26\n',
      workspace = 'verifyDepsBeforeRun: error\n',
      version = '1.2.3',
      changelog = '# История\n\n## 1.2.3 — 2026-12-31\n',
      checkCi = CHECK_CI,
      check = CHECK,
    } = {}) => {
      fs.writeFileSync(
        path.join(root, 'package.json'),
        JSON.stringify({
          version,
          packageManager,
          engines: { node: engine },
          scripts: { check, 'check:ci': checkCi },
        }),
      )
      fs.writeFileSync(path.join(root, '.nvmrc'), nvmrc)
      fs.writeFileSync(path.join(root, '.env.example'), 'PROJECT_ROOT=\n')
      fs.writeFileSync(path.join(root, 'pnpm-workspace.yaml'), workspace)
      fs.writeFileSync(path.join(root, 'CHANGELOG.md'), changelog)
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
      fs.writeFileSync(path.join(root, 'README.md'), '# Проект\n')
      fs.writeFileSync(path.join(root, 'docs', 'technical.md'), '# Техника\n')
    }
    write()
    assert.deepEqual(checkPackageMetadata(root), [])

    write({ packageManager: 'pnpm@11.3.0', engine: '>=22', nvmrc: '24\n', workspace: 'verifyDepsBeforeRun: false\n' })
    const text = checkPackageMetadata(root).join('\n')
    assert.match(text, /packageManager.*старше/u)
    assert.match(text, /\.nvmrc.*старше/u)
    assert.match(text, /engines\.node/u)
    assert.match(text, /verifyDepsBeforeRun/u)

    write({ packageManager: '12.31.0' })
    assert.match(checkPackageMetadata(root).join('\n'), /packageManager/u)

    write({ engine: '>=24' })
    assert.match(checkPackageMetadata(root).join('\n'), /engines\.node/u)

    write({ version: '2.0.0' })
    assert.match(checkPackageMetadata(root).join('\n'), /CHANGELOG.*не совпадает/u)

    write({ checkCi: CHECK_CI.replace(' && pnpm test', '') })
    assert.match(checkPackageMetadata(root).join('\n'), /check:ci.*нет шагов: test/u)

    write({ check: `${CHECK} && pnpm extra` })
    assert.match(checkPackageMetadata(root).join('\n'), /check.*лишние шаги: extra/u)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('документация: несуществующие пути scripts/ ловятся', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-docs-'))
  try {
    fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
    fs.writeFileSync(path.join(root, 'README.md'), 'Запуск: `scripts/missing.cmd`\n')
    fs.writeFileSync(path.join(root, 'docs', 'technical.md'), 'Есть scripts/lib/ok.mjs\n')
    fs.mkdirSync(path.join(root, 'scripts', 'lib'), { recursive: true })
    fs.writeFileSync(path.join(root, 'scripts', 'lib', 'ok.mjs'), '')
    const issues = checkDocumentation(root).join('\n')
    assert.match(issues, /scripts\/missing\.cmd/u)
    assert.doesNotMatch(issues, /ok\.mjs/u)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('workflow: версии pnpm и Node не расходятся с packageManager и .nvmrc', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-ci-'))
  try {
    fs.mkdirSync(path.join(root, '.github', 'workflows'), { recursive: true })
    /** @param {string} version @param {number} runtime @returns {string} */
    const workflow = (version, runtime) =>
      `      - uses: pnpm/setup@${'a'.repeat(40)}\n        with:\n          version: ${version}\n          runtime: node@${runtime}\n          cache: true\n`
    const file = path.join(root, '.github', 'workflows', 'ci.yml')
    fs.writeFileSync(file, workflow('12.31.0', MIN_NODE_MAJOR))
    assert.deepEqual(checkWorkflowToolchain(root, { packageManager: 'pnpm@12.31.0', nodeMajor: MIN_NODE_MAJOR }), [])

    fs.writeFileSync(file, workflow('11.3.0', MIN_NODE_MAJOR - 2))
    const text = checkWorkflowToolchain(root, { packageManager: 'pnpm@12.31.0', nodeMajor: MIN_NODE_MAJOR }).join('\n')
    assert.match(text, /version 11\.3\.0/u)
    assert.match(text, new RegExp(`runtime node@${MIN_NODE_MAJOR - 2}`, 'u'))
    assert.equal(MIN_PNPM_MAJOR, 12)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('CSS: кегль меньше 10.5 px ловится в px/rem/em и clamp; ignorePx для архива', () => {
  assert.ok(checkCssFontSizes('.a { font-size: 10px; }').some((issue) => issue.includes('10px')))
  assert.ok(checkCssFontSizes('.a { font-size: 8.5px; }').some((issue) => issue.includes('8.5px')))
  assert.ok(checkCssFontSizes('.a { font-size: 0.5em; }').some((issue) => issue.includes('0.5em')))
  assert.ok(checkCssFontSizes('.a { font-size: 0.6rem; }').some((issue) => issue.includes('0.6rem')))
  assert.ok(
    checkCssFontSizes('.a { font-size: clamp(9px, 2vw, 12px); }').some((issue) => issue.includes('clamp')),
  )
  assert.deepEqual(checkCssFontSizes('.a { font-size: 10.5px; }\n.b { font-size: 12px; }'), [])
  assert.deepEqual(
    checkCssFontSizes('.a { font-size: 8px; }', 'variants.css', 10.5, { ignorePx: true }),
    [],
  )
  assert.ok(
    checkCssFontSizes('.a { font-size: 0.5em; }', 'variants.css', 10.5, { ignorePx: true }).length > 0,
  )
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

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none';"

/** @param {string} [html] */
function distFixture(html) {
  const content = html ?? `<head><meta http-equiv="Content-Security-Policy" content="${CSP}"><link rel="modulepreload" href="/assets/home.js"><script type="module" src="/assets/index-abc.js"></script></head>`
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
  fs.writeFileSync(path.join(dist, 'assets', 'home.js'), 'y'.repeat(10))
  fs.writeFileSync(path.join(dist, 'index.html'), content)
  return { appRoot, dist }
}

test('dist: бюджет входа, ленивые чанки, modulepreload, CSP и арт проверяются', () => {
  const { appRoot, dist } = distFixture()
  assert.deepEqual(checkDist(appRoot, { entryBudget: 1000 }), [])
  assert.ok(checkDist(appRoot, { entryBudget: 10 }).some((issue) => issue.includes('больше бюджета')))
  assert.ok(checkDist(appRoot, { lazyBudget: 50 }).some((issue) => issue.includes('чанк index-abc.js')))
  fs.writeFileSync(path.join(dist, 'art', 'old.png'), 'png')
  assert.ok(checkDist(appRoot).some((issue) => issue.includes('лишний файл')))
  fs.rmSync(path.join(dist, 'index.html'))
  assert.ok(checkDist(appRoot)[0]?.includes('Нет dist/index.html'))
})

test('dist: CSP после script/link, без директив и с unsafe-inline отклоняется', () => {
  const late = distFixture(
    `<head><script type="module" src="/assets/index-abc.js"></script><meta http-equiv="Content-Security-Policy" content="${CSP}"></head>`,
  )
  assert.ok(checkDist(late.appRoot).some((issue) => issue.includes('после script/link')))
  const weak = distFixture(
    `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'"></head>`,
  )
  const weakIssues = checkDist(weak.appRoot).join('\n')
  assert.match(weakIssues, /object-src/u)
  assert.match(weakIssues, /unsafe-inline/u)
  assert.match(weakIssues, /modulepreload/u)
})

test('dist: базовый путь GitHub Pages вычитается из URL', () => {
  const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-dist-base-'))
  const dist = path.join(appRoot, 'dist')
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true })
  fs.mkdirSync(path.join(dist, 'art'), { recursive: true })
  fs.mkdirSync(path.join(appRoot, 'scripts'), { recursive: true })
  fs.writeFileSync(
    path.join(appRoot, 'scripts', 'art-manifest.json'),
    JSON.stringify({ schemaVersion: '1.0.0', widths: [1344, 900], height: 768, quality: 78, assets: {} }),
  )
  fs.writeFileSync(path.join(dist, 'assets', 'a.js'), 'x'.repeat(10))
  fs.writeFileSync(
    path.join(dist, 'index.html'),
    `<head><meta http-equiv="Content-Security-Policy" content="${CSP}"><link rel="modulepreload" href="/repo/assets/a.js"><script type="module" src="/repo/assets/a.js"></script></head>`,
  )
  assert.deepEqual(
    checkDist(appRoot, { base: '/repo/', entryBudget: 1000, lazyBudget: 1000 }),
    [],
  )
  assert.ok(
    checkDist(appRoot, { base: '/', entryBudget: 1000 }).some((issue) => issue.includes('нет файла')),
  )
})

test('localAssetPath превращает URL в путь внутри dist с учётом base', () => {
  const dist = path.resolve('/tmp/dist')
  assert.equal(localAssetPath(dist, '/assets/a.js'), path.join(dist, 'assets', 'a.js'))
  assert.equal(localAssetPath(dist, 'assets/a.js?v=1'), path.join(dist, 'assets', 'a.js'))
  assert.equal(
    localAssetPath(dist, '/home-empire-handbook/assets/a.js', '/home-empire-handbook/'),
    path.join(dist, 'assets', 'a.js'),
  )
  assert.equal(
    localAssetPath(dist, 'https://example.test/app/assets/a.js', 'https://example.test/app/'),
    path.join(dist, 'assets', 'a.js'),
  )
})

test('граница стартового чанка: транзитивная цепочка до модели данных ловится', () => {
  const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-boundaries-'))
  /** @param {string} relative @param {string} text */
  const write = (relative, text) => {
    const absolute = path.join(appRoot, relative)
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    fs.writeFileSync(absolute, text)
  }
  write('src/main.tsx', "import App from './app'\n")
  write('src/app.tsx', "import { route } from './domain/navigation'\n")
  write('src/domain/navigation.ts', "import { text } from './text'\n")
  write('src/domain/text.ts', "import { PAGES } from './model'\nexport const text = PAGES\n")
  write('src/domain/model.ts', 'export const PAGES = []\n')
  write('src/components/shared.tsx', "import type { Page } from '../domain/model'\nexport type X = Page\n")
  const issues = checkLazyBoundaries(appRoot)
  assert.equal(issues.length, 1)
  assert.ok(issues[0]?.includes('src/domain/model.ts'))
  assert.ok(issues[0]?.includes('статический импорт'))
  assert.ok(issues[0]?.includes('src/app.tsx'))
  assert.ok(!issues.join('\n').includes('shared.tsx'))
})

test('неиспользуемый экспорт ловится, используемый — нет', () => {
  const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-exports-'))
  /** @param {string} relative @param {string} text */
  const write = (relative, text) => {
    const absolute = path.join(appRoot, relative)
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    fs.writeFileSync(absolute, text)
  }
  write('src/a.ts', 'export function used() { return 1 }\nexport function dead() { return 2 }\n')
  write('src/b.ts', "import { used } from './a'\nconst value = used()\nvoid value\n")
  const issues = checkUnusedExports(appRoot)
  assert.equal(issues.length, 1)
  assert.match(issues[0] ?? '', /dead/u)
})
