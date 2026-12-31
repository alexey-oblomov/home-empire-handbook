/**
 * Проверки гигиены «Хэндбука», доступные в CI без вольта:
 * SHA-закрепление GitHub Actions и права workflow, манифесты данных и арта,
 * секреты в публикуемых JSON, минимальный кегль, метаданные пакета,
 * согласованность документации и запрет слепых `as unknown as`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { ART_DIR_RELATIVE, checkArtDirectory, readArtManifest } from './art.mjs'
import { verifyDataManifest } from './manifest.mjs'
import { findSecrets } from './secrets.mjs'

export const MIN_FONT_SIZE_PX = 10.5
export const MIN_NODE_MAJOR = 26
export const MIN_PNPM_MAJOR = 12
/** Все публикуемые таблицы стилей; архив прототипов исключён из px-порога осознанно. */
export const PUBLISHED_CSS_FILES = [
  'base.css',
  'final.css',
  'uchens.css',
  'variants-1.css',
  'variants-2.css',
  'night.css',
]
/** Архив прототипов сохраняет исходные мелкие кегли; относительные единицы в нём проверяются. */
export const FONT_SIZE_EXEMPT_FILES = ['variants-1.css', 'variants-2.css']
export const ENTRY_JS_BUDGET_BYTES = 1024 * 1024
export const LAZY_JS_BUDGET_BYTES = 5 * 1024 * 1024
export const ART_BUDGET_BYTES = 6 * 1024 * 1024
/** Точный состав гейтов: шаг нельзя молча убрать или добавить. */
export const CHECK_CI_STEPS = [
  'check:hygiene',
  'lint',
  'typecheck',
  'typecheck:scripts',
  'test',
]
export const CHECK_STEPS = ['check:data', 'check:full', 'check:uchens', ...CHECK_CI_STEPS]

/**
 * Приводит базовый путь к виду `/` или `/prefix/` (полный http(s)-адрес
 * сохраняется, но добавляется завершающий `/`).
 * @param {string | undefined} raw
 * @returns {string}
 */
export function normalizeBasePath(raw) {
  const value = String(raw ?? '').trim()
  if (value === '') return '/'
  if (!value.startsWith('/') && !/^https?:\/\//u.test(value)) {
    throw new Error('Базовый путь должен начинаться с «/» или быть полным http(s)-адресом')
  }
  if (/\s/u.test(value)) throw new Error('Базовый путь не должен содержать пробелы')
  return value.endsWith('/') ? value : `${value}/`
}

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
 * Находит блоки permissions и проверяет, что `pages: write` и
 * `id-token: write` заданы только у job, вызывающего `actions/deploy-pages`.
 * @param {string} text
 * @param {string} [label]
 * @returns {string[]}
 */
export function checkWorkflowPermissions(text, label = 'workflow') {
  /** @type {string[]} */
  const issues = []
  const lines = text.split(/\r\n?|\n/u)
  const indentOf = (/** @type {string} */ line) => line.length - line.trimStart().length
  /** @param {number} start @param {number} indent @returns {string[]} */
  const blockLines = (start, indent) => {
    /** @type {string[]} */
    const result = []
    for (let index = start + 1; index < lines.length; index += 1) {
      const line = lines[index] ?? ''
      if (line.trim() === '') continue
      if (indentOf(line) <= indent) break
      result.push(line)
    }
    return result
  }
  /** @param {string[]} block @returns {string[]} */
  const dangerousPermissions = (block) => {
    const found = []
    for (const line of block) {
      if (/^\s*pages:\s*write\s*(?:#.*)?$/u.test(line)) found.push('pages: write')
      if (/^\s*id-token:\s*write\s*(?:#.*)?$/u.test(line)) found.push('id-token: write')
    }
    return found
  }
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    if (indentOf(line) === 0 && /^permissions:\s*(?:#.*)?$/u.test(line)) {
      const block = blockLines(index, 0)
      for (const permission of dangerousPermissions(block)) {
        issues.push(
          `${label}:${index + 1}: ${permission} объявлено на уровне workflow — передай право только job деплоя`,
        )
      }
    }
  }
  const jobsIndex = lines.findIndex((line) => /^jobs:\s*(?:#.*)?$/u.test(line))
  if (jobsIndex !== -1) {
    for (let index = jobsIndex + 1; index < lines.length; index += 1) {
      const line = lines[index] ?? ''
      if (line.trim() === '' || line.trimStart().startsWith('#')) continue
      if (indentOf(line) === 0) break
      const job = /^ {2}([A-Za-z0-9_-]+):\s*(?:#.*)?$/u.exec(line)
      if (!job) continue
      const jobIndent = 2
      /** @type {string[]} */
      const jobLines = []
      for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
        const next = lines[cursor] ?? ''
        if (next.trim() === '') continue
        if (indentOf(next) <= jobIndent) break
        jobLines.push(next)
      }
      const usesDeployPages = jobLines.some((item) => /uses:\s*['"]?actions\/deploy-pages@/u.test(item))
      /** @type {number | null} */
      let permissionsIndent = null
      for (const item of jobLines) {
        if (/^\s*permissions:\s*(?:#.*)?$/u.test(item)) {
          permissionsIndent = indentOf(item)
          break
        }
      }
      /** @type {string[]} */
      const jobPermissions = []
      if (permissionsIndent !== null) {
        const blockStart = lines.indexOf(jobLines.find((item) => /^\s*permissions:/u.test(item)) ?? '')
        if (blockStart !== -1) {
          jobPermissions.push(...blockLines(blockStart, permissionsIndent))
        }
      }
      /** @param {string} permission @returns {boolean} */
      const hasPermission = (permission) =>
        jobPermissions.some((item) => {
          const [key, value] = permission.split(':').map((part) => part.trim())
          return new RegExp(`^\\s*${key}:\\s*${value}\\s*(?:#.*)?$`, 'u').test(item)
        })
      for (const permission of dangerousPermissions(jobPermissions)) {
        if (!usesDeployPages) {
          issues.push(
            `${label}:${job[1]}: ${permission} у job, который не запускает actions/deploy-pages`,
          )
        }
      }
      if (usesDeployPages) {
        for (const permission of ['pages: write', 'id-token: write']) {
          if (!hasPermission(permission)) {
            issues.push(`${label}:${job[1]}: у job деплоя нет необходимого права ${permission}`)
          }
        }
      }
    }
  }
  return issues
}

/**
 * Переводит размер шрифта в пиксели для px/rem/em. Возвращает null для
 * неизвестных единиц (vw, %, var() и т. п.).
 * @param {string} raw
 * @returns {number | null}
 */
function fontSizePx(raw) {
  const value = raw.trim()
  const match = /^([0-9]*\.?[0-9]+)(px|rem|em)$/u.exec(value)
  if (!match) return null
  const number = Number(match[1])
  if (!Number.isFinite(number)) return null
  const unit = match[2]
  return unit === 'px' ? number : number * 16
}

/**
 * Находит объявления font-size меньше порога в px/rem/em и в нижней
 * границе clamp(). Для архивных CSS можно отключить px-порог (ignorePx).
 * @param {string} css
 * @param {string} [label]
 * @param {number} [minPx]
 * @param {{ ignorePx?: boolean }} [options]
 * @returns {string[]}
 */
export function checkCssFontSizes(css, label = 'css', minPx = MIN_FONT_SIZE_PX, options = {}) {
  /** @type {string[]} */
  const issues = []
  const lines = css.split(/\r\n?|\n/u)
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/font-size\s*:\s*([^;{}]+)/gu)) {
      const expression = String(match[1]).trim()
      const clamp = /^clamp\(\s*([^,]+),/u.exec(expression)
      const candidate = (clamp?.[1] ?? expression).trim()
      const px = fontSizePx(candidate)
      if (px === null) continue
      if (options.ignorePx && candidate.endsWith('px')) continue
      if (px < minPx) {
        issues.push(
          `${label}:${index + 1}: font-size ${expression} (${candidate} ~${Number(px.toFixed(2))}px) меньше ${minPx}px`,
        )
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
    const label = `.github/workflows/${name}`
    issues.push(...checkWorkflowUses(text, label))
    issues.push(...checkWorkflowPermissions(text, label))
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

/**
 * Разбирает шаг скрипта `pnpm a && pnpm b` в массив имён шагов.
 * @param {unknown} script
 * @returns {string[]}
 */
export function scriptSteps(script) {
  const text = typeof script === 'string' ? script : ''
  return text
    .split('&&')
    .map((part) => part.trim().replace(/^pnpm\s+/u, ''))
    .filter((part) => part.length > 0)
}

/**
 * @param {string} appRoot
 * @param {string[]} steps
 * @param {string} scriptName
 * @returns {string[]}
 */
function checkScriptComposition(appRoot, steps, scriptName) {
  const expected = scriptName === 'check:ci' ? CHECK_CI_STEPS : CHECK_STEPS
  const actual = scriptSteps(steps.join(' && '))
  if (actual.join(' | ') === expected.join(' | ')) return []
  const missing = expected.filter((step) => !actual.includes(step))
  const extra = actual.filter((step) => !expected.includes(step))
  const parts = []
  if (missing.length > 0) parts.push(`нет шагов: ${missing.join(', ')}`)
  if (extra.length > 0) parts.push(`лишние шаги: ${extra.join(', ')}`)
  if (parts.length === 0) parts.push('неверный порядок шагов')
  return [`package.json: ${scriptName} должен быть ровно «${expected.map((step) => `pnpm ${step}`).join(' && ')}» (${parts.join('; ')})`]
}

/** @param {string} appRoot @returns {string[]} */
export function checkPackageMetadata(appRoot) {
  /** @type {string[]} */
  const issues = []
  const packageFile = path.join(appRoot, 'package.json')
  /** @type {{ version?: string, packageManager?: string, engines?: { node?: string }, scripts?: Record<string, string> }} */
  let pkg
  try {
    pkg = JSON.parse(fs.readFileSync(packageFile, 'utf8'))
  } catch {
    return ['package.json: не прочитан']
  }
  const changelog = path.join(appRoot, 'CHANGELOG.md')
  if (!fs.existsSync(changelog)) {
    issues.push('нет CHANGELOG.md')
  } else {
    const text = fs.readFileSync(changelog, 'utf8')
    const match = /^##\s+([0-9]+\.[0-9]+\.[0-9]+)/mu.exec(text)
    if (!match) {
      issues.push('CHANGELOG.md: нет записи версии вида «## X.Y.Z»')
    } else if (typeof pkg.version !== 'string' || pkg.version !== match[1]) {
      issues.push(
        `CHANGELOG.md: верхняя версия ${String(match[1])} не совпадает с package.json ${String(pkg.version)}`,
      )
    }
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
  for (const name of ['check', 'check:ci']) {
    const steps = scriptSteps(scripts[name])
    if (steps.length === 0) {
      issues.push(`package.json: нет скрипта ${name}`)
      continue
    }
    issues.push(...checkScriptComposition(appRoot, steps, name))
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
 * Ссылки на существующие файлы скриптов в README и technical.md.
 * @param {string} appRoot
 * @returns {string[]}
 */
export function checkDocumentation(appRoot) {
  /** @type {string[]} */
  const issues = []
  for (const relative of ['README.md', 'docs/technical.md']) {
    const file = path.join(appRoot, relative)
    if (!fs.existsSync(file)) {
      issues.push(`нет ${relative}`)
      continue
    }
    const text = fs.readFileSync(file, 'utf8')
    for (const match of text.matchAll(/scripts\/[A-Za-z0-9_./-]+/gu)) {
      const token = match[0].replace(/[.,;:]+$/u, '')
      if (token.includes('*') || token.endsWith('/')) continue
      if (!fs.existsSync(path.join(appRoot, token))) {
        issues.push(`${relative}: упомянут несуществующий путь ${token}`)
      }
    }
  }
  return issues
}

/**
 * Статический граф импортов от точки входа не должен достигать
 * сгенерированных данных: ленивые экраны остаются ленивыми.
 * @param {string} text
 * @returns {string[]}
 */
export function collectStaticImports(text) {
  /** @type {string[]} */
  const specs = []
  for (const match of text.matchAll(
    /(?:^|[\n;])\s*import\s+(?!type\b)[^;]*?\bfrom\s+['"]([^'"]+)['"]/gu,
  )) {
    const spec = /** @type {string} */ (match[1])
    if (spec) specs.push(spec)
  }
  for (const match of text.matchAll(/(?:^|[\n;])\s*import\s+['"]([^'"]+)['"]/gu)) {
    const spec = /** @type {string} */ (match[1])
    if (spec) specs.push(spec)
  }
  for (const match of text.matchAll(
    /(?:^|[\n;])\s*export\s+(?!type\b)[^;]*?\bfrom\s+['"]([^'"]+)['"]/gu,
  )) {
    const spec = /** @type {string} */ (match[1])
    if (spec) specs.push(spec)
  }
  return specs
}

/**
 * @param {string} appRoot
 * @returns {string[]}
 */
export function checkLazyBoundaries(appRoot) {
  /** @type {string[]} */
  const issues = []
  const entry = 'src/main.tsx'
  if (!fs.existsSync(path.join(appRoot, entry))) return [`Нет ${entry}`]
  /** @type {Set<string>} */
  const forbidden = new Set([
    'src/domain/model.ts',
    'src/domain/full-model.ts',
    'src/domain/uchens-model.ts',
  ])
  /** @param {string} from @param {string} spec @returns {string | null} */
  const resolve = (from, spec) => {
    if (!spec.startsWith('.')) return null
    const base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec))
    /** @type {string[]} */
    const candidates = [base]
    if (!/\.[a-z0-9]+$/iu.test(base)) {
      candidates.push(`${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}/index.ts`, `${base}/index.tsx`)
    }
    for (const candidate of candidates) {
      if (fs.existsSync(path.join(appRoot, candidate)) && fs.statSync(path.join(appRoot, candidate)).isFile()) {
        return candidate
      }
    }
    return null
  }
  /** @type {Set<string>} */
  const visited = new Set()
  /** @type {Set<string>} */
  const reportedForbidden = new Set()
  /** @type {{ file: string, chain: string[] }[]} */
  const queue = [{ file: entry, chain: [entry] }]
  while (queue.length > 0) {
    const current = queue.shift()
    if (!current) break
    if (visited.has(current.file)) continue
    visited.add(current.file)
    if (forbidden.has(current.file) || current.file.startsWith('src/data/')) {
      if (!reportedForbidden.has(current.file)) {
        reportedForbidden.add(current.file)
        issues.push(
          `${current.file}: статический импорт тянет сгенерированные данные (${current.chain.join(' → ')})`,
        )
      }
      continue
    }
    if (!/\.(?:ts|tsx|mjs|js)$/u.test(current.file)) continue
    const absolute = path.join(appRoot, current.file)
    if (!fs.existsSync(absolute)) continue
    const text = fs.readFileSync(absolute, 'utf8')
    for (const spec of collectStaticImports(text)) {
      const target = resolve(current.file, spec)
      if (target) queue.push({ file: target, chain: [...current.chain, target] })
    }
  }
  return issues
}

/**
 * Неиспользуемые экспортируемые функции/константы в src (по всему
 * приложению и тестам): имя, встречающееся только в объявлении, — мёртвый код.
 * @param {string} appRoot
 * @returns {string[]}
 */
export function checkUnusedExports(appRoot) {
  /** @type {string[]} */
  const issues = []
  /** @type {{ file: string, text: string }[]} */
  const files = []
  /** @param {string} dir */
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const absolute = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(absolute)
      } else if (/\.(?:ts|tsx|mjs)$/u.test(entry.name)) {
        files.push({ file: path.relative(appRoot, absolute).split(path.sep).join('/'), text: fs.readFileSync(absolute, 'utf8') })
      }
    }
  }
  walk(path.join(appRoot, 'src'))
  walk(path.join(appRoot, 'tests'))
  walk(path.join(appRoot, 'scripts'))
  for (const config of ['vite.config.ts', 'vitest.config.ts']) {
    const absolute = path.join(appRoot, config)
    if (fs.existsSync(absolute)) {
      files.push({ file: config, text: fs.readFileSync(absolute, 'utf8') })
    }
  }
  /** @type {{ file: string, name: string }[]} */
  const exported = []
  const sourceFiles = files.filter((item) => item.file.startsWith('src/'))
  for (const item of sourceFiles) {
    for (const match of item.text.matchAll(/^export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gmu)) {
      const name = /** @type {string} */ (match[1])
      exported.push({ file: item.file, name })
    }
  }
  for (const entry of exported) {
    const pattern = new RegExp(
      `\\b${entry.name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}\\b`,
      'gu',
    )
    let total = 0
    for (const item of files) total += (item.text.match(pattern) ?? []).length
    if (total <= 1) issues.push(`${entry.file}: неиспользуемый экспорт ${entry.name}`)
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
      ...checkArtDirectory(path.join(appRoot, ART_DIR_RELATIVE), manifest, {
        maxTotalBytes: ART_BUDGET_BYTES,
        label: ART_DIR_RELATIVE,
      }),
    )
  }
  issues.push(...checkWorkflows(appRoot))
  issues.push(...checkPublishedJsonSecrets(appRoot))
  issues.push(...checkBlindCasts(path.join(appRoot, 'src')))
  issues.push(...checkLazyBoundaries(appRoot))
  for (const name of PUBLISHED_CSS_FILES) {
    const file = path.join(appRoot, 'src', 'styles', name)
    if (!fs.existsSync(file)) {
      issues.push(`Нет ${name}`)
      continue
    }
    issues.push(
      ...checkCssFontSizes(fs.readFileSync(file, 'utf8'), `src/styles/${name}`, MIN_FONT_SIZE_PX, {
        ignorePx: FONT_SIZE_EXEMPT_FILES.includes(name),
      }),
    )
  }
  issues.push(...checkPackageMetadata(appRoot))
  issues.push(...checkDocumentation(appRoot))
  issues.push(...checkUnusedExports(appRoot))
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
  return [...new Set(paths)]
}

/** @param {string} html @returns {string[]} */
export function modulePreloadPaths(html) {
  /** @type {string[]} */
  const paths = []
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

/**
 * @param {string} distDir
 * @param {string} url
 * @param {string} [base]
 * @returns {string}
 */
export function localAssetPath(distDir, url, base = '/') {
  const clean = /** @type {string} */ (url.split(/[?#]/u)[0])
  let pathname = clean
  if (/^https?:\/\//u.test(clean)) {
    try {
      pathname = new URL(clean).pathname
    } catch {
      pathname = clean.replace(/^https?:\/\/[^/]+/u, '')
    }
  }
  let basePath = normalizeBasePath(base)
  if (/^https?:\/\//u.test(basePath)) {
    try {
      basePath = new URL(basePath).pathname
    } catch {
      basePath = '/'
    }
  }
  let relative = pathname.replace(/^\/+/u, '')
  const baseRelative = basePath.replace(/^\/+|\/+$/gu, '')
  if (baseRelative) {
    if (relative === baseRelative) {
      relative = ''
    } else if (relative.startsWith(`${baseRelative}/`)) {
      relative = relative.slice(baseRelative.length + 1)
    }
  }
  return path.join(distDir, relative.split('/').join(path.sep))
}

/**
 * Проверяет meta-CSP: наличие, позицию до script/link и обязательные директивы.
 * @param {string} html
 * @returns {string[]}
 */
export function checkCsp(html) {
  /** @type {string[]} */
  const issues = []
  const metaMatch = /<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/iu.exec(html)
  if (!metaMatch) return ['dist/index.html: нет meta Content-Security-Policy']
  const contentMatch =
    /\bcontent=(?:"([^"]*)"|'([^']*)')/iu.exec(metaMatch[0])
  if (!contentMatch) return ['dist/index.html: meta Content-Security-Policy без content']
  const content = String(contentMatch[1] || contentMatch[2] || '')
  const index = metaMatch.index
  const assetMatch = /<(?:script|link)\b/iu.exec(html)
  if (assetMatch && assetMatch.index < index) {
    issues.push('dist/index.html: meta Content-Security-Policy стоит после script/link и не действует ретроактивно')
  }
  const directives = new Map()
  for (const part of content.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const [name, ...rest] = trimmed.split(/\s+/u)
    if (!name) continue
    directives.set(name.toLowerCase(), rest.join(' ').toLowerCase())
  }
  const required = (/** @type {string} */ name) => {
    if (!directives.has(name)) {
      issues.push(`dist/index.html: CSP без директивы ${name}`)
      return null
    }
    return directives.get(name) ?? ''
  }
  const defaultSrc = required('default-src')
  if (defaultSrc !== null && !defaultSrc.split(/\s+/u).includes("'self'")) {
    issues.push("dist/index.html: CSP default-src должен содержать 'self'")
  }
  const scriptSrc = required('script-src')
  if (scriptSrc !== null) {
    const values = scriptSrc.split(/\s+/u)
    if (!values.includes("'self'")) issues.push("dist/index.html: CSP script-src должен содержать 'self'")
    if (values.includes("'unsafe-inline'") || values.includes("'unsafe-eval'")) {
      issues.push('dist/index.html: CSP script-src не должен разрешать unsafe-inline/unsafe-eval')
    }
  }
  const objectSrc = required('object-src')
  if (objectSrc !== null && objectSrc !== "'none'") {
    issues.push("dist/index.html: CSP object-src должен быть 'none'")
  }
  required('base-uri')
  required('form-action')
  return issues
}

/**
 * Проверки собранного `dist`: бюджет входа, ленивые чанки, modulepreload,
 * арт и CSP.
 * @param {string} appRoot
 * @param {{ entryBudget?: number, lazyBudget?: number, base?: string }} [options]
 * @returns {string[]}
 */
export function checkDist(appRoot, options = {}) {
  const entryBudget = options.entryBudget ?? ENTRY_JS_BUDGET_BYTES
  const lazyBudget = options.lazyBudget ?? LAZY_JS_BUDGET_BYTES
  const base = normalizeBasePath(options.base)
  const dist = path.join(appRoot, 'dist')
  /** @type {string[]} */
  const issues = []
  const indexPath = path.join(dist, 'index.html')
  if (!fs.existsSync(indexPath)) return ['Нет dist/index.html: сначала выполни pnpm build']
  const html = fs.readFileSync(indexPath, 'utf8')
  issues.push(...checkCsp(html))
  let total = 0
  for (const url of entryScriptPaths(html)) {
    if (/^https?:/u.test(url)) continue
    const file = localAssetPath(dist, url, base)
    if (!fs.existsSync(file)) {
      issues.push(`dist: нет файла ${url}`)
      continue
    }
    total += fs.statSync(file).size
  }
  if (total > entryBudget) {
    issues.push(`dist: стартовый JS ${total} Б больше бюджета ${entryBudget} Б`)
  }
  const preloads = modulePreloadPaths(html)
  if (preloads.length === 0) {
    issues.push('dist/index.html: нет modulepreload домашнего чанка')
  }
  for (const url of preloads) {
    if (/^https?:/u.test(url)) continue
    const file = localAssetPath(dist, url, base)
    if (!fs.existsSync(file)) issues.push(`dist: нет файла modulepreload ${url}`)
  }
  const assetsDir = path.join(dist, 'assets')
  if (fs.existsSync(assetsDir)) {
    for (const entry of fs.readdirSync(assetsDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.js')) continue
      const size = fs.statSync(path.join(assetsDir, entry.name)).size
      if (size > lazyBudget) {
        issues.push(`dist: чанк ${entry.name} (${size} Б) больше бюджета ${lazyBudget} Б`)
      }
    }
  }
  const manifest = readArtManifest(appRoot)
  if (!manifest) {
    issues.push('Нет scripts/art-manifest.json')
  } else {
    issues.push(
      ...checkArtDirectory(path.join(dist, 'art'), manifest, {
        maxTotalBytes: ART_BUDGET_BYTES,
        label: 'dist/art',
      }),
    )
  }
  return issues
}
