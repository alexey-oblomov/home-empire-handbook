/**
 * Проверки гигиены «Хэндбука», доступные в CI без вольта:
 * SHA-закрепление GitHub Actions, манифесты данных и арта, секреты в
 * публикуемых JSON, минимальный кегль, метаданные пакета и запрет
 * слепых `as unknown as` в исходниках.
 */
import fs from 'node:fs'
import path from 'node:path'
import { checkArtDirectory, readArtManifest } from './art.mjs'
import { verifyDataManifest } from './manifest.mjs'
import { findSecrets } from './secrets.mjs'

export const MIN_FONT_SIZE_PX = 10.5
export const MIN_NODE_MAJOR = 26
export const MIN_PNPM_MAJOR = 12
export const AUDITED_CSS_FILES = ['base.css', 'final.css', 'uchens.css']
export const ENTRY_JS_BUDGET_BYTES = 1024 * 1024
export const ART_BUDGET_BYTES = 6 * 1024 * 1024

/**
 * `uses:` в workflow обязан быть закреплён на 40-символьный SHA.
 * @param {string} text
 * @param {string} [label]
 * @returns {string[]}
 */
export function checkWorkflowUses(text, label = 'workflow') {
  /** @type {string[]} */
  const issues = []
  const lines = text.split(/\r\n?|\n/u)
  lines.forEach((line, index) => {
    const match = /^\s*(?:-\s*)?uses:\s*['"]?([^'"\s#]+)['"]?/u.exec(line)
    if (!match) return
    const value = /** @type {string} */ (match[1])
    if (value.startsWith('./')) return
    const at = value.lastIndexOf('@')
    if (at === -1) {
      issues.push(`${label}:${index + 1}: ${value} — нет версии после @`)
      return
    }
    const ref = value.slice(at + 1)
    if (!/^[0-9a-f]{40}$/u.test(ref)) {
      issues.push(`${label}:${index + 1}: ${value} — нужен 40-символьный SHA вместо «${ref}»`)
    }
  })
  return issues
}

/**
 * Находит объявления font-size меньше порога.
 * @param {string} css
 * @param {string} [label]
 * @param {number} [minPx]
 * @returns {string[]}
 */
export function checkCssFontSizes(css, label = 'css', minPx = MIN_FONT_SIZE_PX) {
  /** @type {string[]} */
  const issues = []
  const lines = css.split(/\r\n?|\n/u)
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/font-size\s*:\s*([0-9]*\.?[0-9]+)px/gu)) {
      const value = Number(match[1])
      if (Number.isFinite(value) && value < minPx) {
        issues.push(`${label}:${index + 1}: font-size ${match[1]}px меньше ${minPx}px`)
      }
    }
  })
  return issues
}

/**
 * Ищет секреты во всех публикуемых JSON в src/data.
 * @param {string} appRoot
 * @returns {string[]}
 */
export function checkPublishedJsonSecrets(appRoot) {
  /** @type {string[]} */
  const issues = []
  const dataDir = path.join(appRoot, 'src', 'data')
  if (!fs.existsSync(dataDir)) return [`Нет каталога данных: ${dataDir}`]
  for (const name of fs.readdirSync(dataDir)) {
    if (!name.endsWith('.json')) continue
    const file = path.join(dataDir, name)
    const text = fs.readFileSync(file, 'utf8')
    for (const hit of findSecrets(text)) {
      issues.push(`src/data/${name}: похоже на секрет (${hit.id}, строки ${hit.lines.join(', ')})`)
    }
  }
  return issues
}

/**
 * Ищет слепые приведения `as unknown as` в исходниках.
 * @param {string} dir
 * @param {string} [root]
 * @returns {string[]}
 */
export function checkBlindCasts(dir, root = dir) {
  /** @type {string[]} */
  const issues = []
  if (!fs.existsSync(dir)) return issues
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      issues.push(...checkBlindCasts(absolute, root))
      continue
    }
    if (!/\.(?:ts|tsx|js|mjs)$/u.test(entry.name)) continue
    const text = fs.readFileSync(absolute, 'utf8')
    if (text.includes('as unknown as')) {
      issues.push(`${path.relative(root, absolute).split(path.sep).join('/')}: слепое приведение as unknown as`)
    }
  }
  return issues
}

/** @param {string} appRoot @returns {string[]} */
export function checkWorkflows(appRoot) {
  /** @type {string[]} */
  const issues = []
  const dir = path.join(appRoot, '.github', 'workflows')
  if (!fs.existsSync(dir)) return ['Нет .github/workflows']
  for (const name of fs.readdirSync(dir)) {
    if (!/\.ya?ml$/u.test(name)) continue
    const text = fs.readFileSync(path.join(dir, name), 'utf8')
    issues.push(...checkWorkflowUses(text, `.github/workflows/${name}`))
  }
  return issues
}

/**
 * Версии pnpm и Node в шаге `pnpm/setup` workflow должны совпадать с
 * `packageManager` и `.nvmrc`; если их не указали явно, источник — метаданные.
 * @param {string} appRoot
 * @param {{ packageManager: string, nodeMajor: number }} expected
 * @returns {string[]}
 */
export function checkWorkflowToolchain(appRoot, expected) {
  /** @type {string[]} */
  const issues = []
  const dir = path.join(appRoot, '.github', 'workflows')
  if (!fs.existsSync(dir)) return issues
  const expectedPnpm = expected.packageManager.replace(/^pnpm@/u, '')
  for (const name of fs.readdirSync(dir)) {
    if (!/\.ya?ml$/u.test(name)) continue
    const lines = fs
      .readFileSync(path.join(dir, name), 'utf8')
      .split(/\r\n?|\n/u)
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? ''
      const match = /^(\s*)-\s+uses:\s*['"]?pnpm\/setup@/u.exec(line)
      if (!match) continue
      const baseIndent = String(match[1]).length
      for (let nextIndex = index + 1; nextIndex < lines.length; nextIndex += 1) {
        const next = lines[nextIndex] ?? ''
        if (next.trim() === '') continue
        const indent = next.length - next.trimStart().length
        if (indent <= baseIndent) break
        const version = /^\s*version:\s*['"]?([^'"\s#]+)['"]?/u.exec(next)
        if (version) {
          const value = String(version[1])
          if (value !== expectedPnpm) {
            issues.push(
              `.github/workflows/${name}: pnpm/setup version ${value} не совпадает с packageManager ${expected.packageManager}`,
            )
          }
        }
        const runtime = /^\s*runtime:\s*['"]?node@(\d+)/u.exec(next)
        if (runtime) {
          const value = Number(runtime[1])
          if (value !== expected.nodeMajor) {
            issues.push(
              `.github/workflows/${name}: runtime node@${value} не совпадает с .nvmrc ${expected.nodeMajor}`,
            )
          }
        }
      }
    }
  }
  return issues
}

/** @param {string} appRoot @returns {string[]} */
export function checkPackageMetadata(appRoot) {
  /** @type {string[]} */
  const issues = []
  const packageFile = path.join(appRoot, 'package.json')
  /** @type {{ packageManager?: string, engines?: { node?: string }, scripts?: Record<string, string> }} */
  let pkg
  try {
    pkg = JSON.parse(fs.readFileSync(packageFile, 'utf8'))
  } catch {
    return ['package.json: не прочитан']
  }
  /** @type {number | null} */
  let nodeMajor = null
  /** @type {string | null} */
  let packageManagerVersion = null
  if (typeof pkg.packageManager !== 'string' || !/^pnpm@\d+\.\d+\.\d+$/u.test(pkg.packageManager)) {
    issues.push('package.json: packageManager должен быть закреплён как pnpm@X.Y.Z')
  } else {
    packageManagerVersion = pkg.packageManager.slice('pnpm@'.length)
    const major = Number(packageManagerVersion.split('.')[0] ?? '')
    if (major < MIN_PNPM_MAJOR) {
      issues.push(`package.json: packageManager ${pkg.packageManager} старше pnpm ${MIN_PNPM_MAJOR}+`)
    }
  }
  const nvmFile = path.join(appRoot, '.nvmrc')
  if (!fs.existsSync(nvmFile)) {
    issues.push('нет .nvmrc')
  } else {
    const raw = fs.readFileSync(nvmFile, 'utf8').trim()
    if (!/^\d+$/u.test(raw)) {
      issues.push('.nvmrc: нужен номер мажорной версии Node')
    } else {
      nodeMajor = Number(raw)
      if (nodeMajor < MIN_NODE_MAJOR) {
        issues.push(`.nvmrc: Node ${raw} старше ${MIN_NODE_MAJOR}+`)
      }
      const expected = `>=${raw}`
      const engine = pkg.engines && typeof pkg.engines === 'object' ? pkg.engines.node : undefined
      if (engine !== expected) {
        issues.push(`package.json: engines.node должен быть «${expected}» как в .nvmrc`)
      }
    }
  }
  const workspaceFile = path.join(appRoot, 'pnpm-workspace.yaml')
  if (!fs.existsSync(workspaceFile)) {
    issues.push('нет pnpm-workspace.yaml')
  } else if (!/^verifyDepsBeforeRun:\s*error\s*$/mu.test(fs.readFileSync(workspaceFile, 'utf8'))) {
    issues.push('pnpm-workspace.yaml: verifyDepsBeforeRun должен быть error')
  }
  if (!fs.existsSync(path.join(appRoot, '.env.example'))) issues.push('нет .env.example')
  const scripts = pkg.scripts ?? {}
  if (!String(scripts['check:ci'] ?? '').includes('check:hygiene')) {
    issues.push('package.json: check:ci не включает check:hygiene')
  }
  if (!String(scripts['check'] ?? '').includes('check:hygiene')) {
    issues.push('package.json: check не включает check:hygiene')
  }
  if (packageManagerVersion !== null && nodeMajor !== null) {
    issues.push(
      ...checkWorkflowToolchain(appRoot, {
        packageManager: `pnpm@${packageManagerVersion}`,
        nodeMajor,
      }),
    )
  }
  return issues
}

/**
 * Стартовый чанк не должен статически тянуть сгенерированные данные:
 * навигация и общие компоненты остаются без моделей данных.
 * @param {string} appRoot
 * @returns {string[]}
 */
export function checkLazyBoundaries(appRoot) {
  /** @type {string[]} */
  const issues = []
  /** @type {[string, RegExp][]} */
  const rules = [
    ['src/domain/navigation.ts', /from ['"](?:\.\/)?(?:model|full-model|uchens-model)['"]/u],
    [
      'src/components/shared.tsx',
      /from ['"]\.\.\/domain\/(?:model|full-model|uchens-model)['"]/u,
    ],
    ['src/app.tsx', /from ['"]\.\/domain\/(?:model|full-model|uchens-model)['"]/u],
  ]
  for (const [relative, pattern] of rules) {
    const file = path.join(appRoot, relative)
    if (!fs.existsSync(file)) {
      issues.push(`Нет ${relative}`)
      continue
    }
    const text = fs.readFileSync(file, 'utf8')
    if (pattern.test(text)) {
      issues.push(`${relative}: статический импорт модели данных тянет лишний чанк`)
    }
  }
  return issues
}

/** @param {string} appRoot @returns {string[]} */
export function runHygieneChecks(appRoot) {
  /** @type {string[]} */
  const issues = []
  issues.push(...verifyDataManifest(appRoot))
  const manifest = readArtManifest(appRoot)
  if (!manifest) {
    issues.push('Нет scripts/art-manifest.json: запусти pnpm build:data')
  } else {
    issues.push(
      ...checkArtDirectory(path.join(appRoot, 'public', 'art'), manifest, {
        maxTotalBytes: ART_BUDGET_BYTES,
      }),
    )
  }
  issues.push(...checkWorkflows(appRoot))
  issues.push(...checkPublishedJsonSecrets(appRoot))
  issues.push(...checkBlindCasts(path.join(appRoot, 'src')))
  issues.push(...checkLazyBoundaries(appRoot))
  for (const name of AUDITED_CSS_FILES) {
    const file = path.join(appRoot, 'src', 'styles', name)
    if (!fs.existsSync(file)) {
      issues.push(`Нет ${name}`)
      continue
    }
    issues.push(...checkCssFontSizes(fs.readFileSync(file, 'utf8'), `src/styles/${name}`))
  }
  issues.push(...checkPackageMetadata(appRoot))
  return issues
}

/** @param {string} html @returns {string[]} */
export function entryScriptPaths(html) {
  /** @type {string[]} */
  const paths = []
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gu)) {
    const src = /** @type {string} */ (match[1])
    if (src.startsWith('/') || /^https?:/u.test(src)) paths.push(src)
  }
  for (const match of html.matchAll(/<link\b[^>]*\brel=["']modulepreload["'][^>]*\bhref=["']([^"']+)["']/gu)) {
    const href = /** @type {string} */ (match[1])
    if (href.startsWith('/') || /^https?:/u.test(href)) paths.push(href)
  }
  for (const match of html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\brel=["']modulepreload["']/gu)) {
    const href = /** @type {string} */ (match[1])
    if (href.startsWith('/') || /^https?:/u.test(href)) paths.push(href)
  }
  return [...new Set(paths)]
}

/** @param {string} distDir @param {string} url @returns {string} */
export function localAssetPath(distDir, url) {
  const clean = /** @type {string} */ (url.split(/[?#]/u)[0])
  const relative = clean.replace(/^https?:\/\/[^/]+/u, '').replace(/^\/+/u, '')
  return path.join(distDir, relative.split('/').join(path.sep))
}

/**
 * Проверки собранного `dist`: бюджет входа, арт, CSP.
 * @param {string} appRoot
 * @param {{ entryBudget?: number }} [options]
 * @returns {string[]}
 */
export function checkDist(appRoot, options = {}) {
  const entryBudget = options.entryBudget ?? ENTRY_JS_BUDGET_BYTES
  const dist = path.join(appRoot, 'dist')
  /** @type {string[]} */
  const issues = []
  const indexPath = path.join(dist, 'index.html')
  if (!fs.existsSync(indexPath)) return ['Нет dist/index.html: сначала выполни pnpm build']
  const html = fs.readFileSync(indexPath, 'utf8')
  if (!/http-equiv=["']Content-Security-Policy["']/iu.test(html)) {
    issues.push('dist/index.html: нет meta Content-Security-Policy')
  }
  let total = 0
  for (const url of entryScriptPaths(html)) {
    if (/^https?:/u.test(url)) continue
    const file = localAssetPath(dist, url)
    if (!fs.existsSync(file)) {
      issues.push(`dist: нет файла ${url}`)
      continue
    }
    total += fs.statSync(file).size
  }
  if (total > entryBudget) {
    issues.push(`dist: стартовый JS ${total} Б больше бюджета ${entryBudget} Б`)
  }
  const manifest = readArtManifest(appRoot)
  if (!manifest) {
    issues.push('Нет scripts/art-manifest.json')
  } else {
    issues.push(
      ...checkArtDirectory(path.join(dist, 'art'), manifest, { maxTotalBytes: ART_BUDGET_BYTES }),
    )
  }
  return issues
}
