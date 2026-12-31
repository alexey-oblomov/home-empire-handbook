/**
 * Корень проекта вольта для генераторов «Хэндбука».
 *
 * Модуль сам по себе ничего не вычисляет при импорте: `PROJECT_ROOT`
 * передаётся явно в `resolveProjectRoot`/`projectFile`. Значение берётся
 * из окружения, а локально — из `.env`/`.env.local` (см. `.env.example`).
 * Машинного пути по умолчанию нет.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * Простой разбор `.env`: KEY=VALUE, комментарии и пустые строки.
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseEnv(text) {
  /** @type {Record<string, string>} */
  const env = {}
  for (const rawLine of text.replace(/^\uFEFF/u, '').split(/\r\n?|\n/u)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u.exec(line)
    if (!match) continue
    const key = match[1]
    if (!key) continue
    let value = /** @type {string} */ (match[2]).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    env[key] = value
  }
  return env
}

/**
 * @param {string} [appRoot]
 * @returns {Record<string, string | undefined>}
 */
export function readEnvFiles(appRoot = APP_ROOT) {
  /** @type {Record<string, string | undefined>} */
  const result = {}
  for (const name of ['.env', '.env.local']) {
    const file = path.join(appRoot, name)
    if (!fs.existsSync(file)) continue
    Object.assign(result, parseEnv(fs.readFileSync(file, 'utf8')))
  }
  return result
}

/**
 * Разрешает PROJECT_ROOT: окружение важнее `.env.local`, затем `.env`.
 * Путь обязан существовать и быть каталогом.
 * @param {Record<string, string | undefined>} [env]
 * @param {{ appRoot?: string }} [options]
 * @returns {string}
 */
export function resolveProjectRoot(env = process.env, options = {}) {
  const appRoot = options.appRoot ?? APP_ROOT
  const fromEnv = env['PROJECT_ROOT']
  if (fromEnv !== undefined && String(fromEnv).trim() === '') {
    throw new Error('PROJECT_ROOT пуст — укажите путь к проекту вольта')
  }
  const fileEnv = readEnvFiles(appRoot)
  const raw = fromEnv ?? fileEnv['PROJECT_ROOT']
  if (raw === undefined || String(raw).trim() === '') {
    throw new Error(
      'PROJECT_ROOT не задан. Укажите путь к проекту вольта в переменной окружения PROJECT_ROOT или в .env (см. .env.example).',
    )
  }
  const resolved = path.resolve(String(raw).trim())
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error(`PROJECT_ROOT не найден или не каталог: ${resolved}. Проверьте .env (см. .env.example).`)
  }
  return resolved
}

/**
 * Файл проекта по относительному пути; выход за пределы корня запрещён.
 * @param {string} relative
 * @param {string} root
 * @returns {string}
 */
export function projectFile(relative, root) {
  if (typeof relative !== 'string' || relative.trim() === '') {
    throw new Error('путь к файлу проекта пуст')
  }
  if (typeof root !== 'string' || root.trim() === '') {
    throw new Error('не задан корень проекта')
  }
  if (path.isAbsolute(relative) || relative.split(/[\\/]/u).includes('..')) {
    throw new Error(`путь к файлу проекта должен быть относительным и без «..»: ${relative}`)
  }
  return path.join(root, relative)
}
