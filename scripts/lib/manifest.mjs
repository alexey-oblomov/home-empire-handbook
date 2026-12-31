/**
 * Хэш-манифест сгенерированных данных «Хэндбука».
 *
 * В CI нет вольта, поэтому свежесть относительно источника проверяет
 * локальный `pnpm check` с `--check`, а манифест дополнительно ловит
 * ручную правку или подмену уже собранных JSON в CI (`pnpm check:ci`).
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const DATA_MANIFEST_RELATIVE = 'scripts/data-manifest.json'
export const DATA_DIR_RELATIVE = 'src/data'
export const DATA_FILES = [
  'src/data/canon-sample.json',
  'src/data/canon-full.json',
  'src/data/uchens.json',
]

/**
 * Все публикуемые JSON-файлы данных в каталоге приложения.
 * @param {string} appRoot
 * @returns {string[]}
 */
export function listDataFiles(appRoot) {
  const dir = path.join(appRoot, DATA_DIR_RELATIVE)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => `${DATA_DIR_RELATIVE}/${name}`)
}

/**
 * @typedef {Object} ManifestFile
 * @property {string} sha256
 * @property {number} bytes
 */

/**
 * @typedef {Object} DataManifest
 * @property {string} schemaVersion
 * @property {Record<string, ManifestFile | undefined>} files
 */

/** @param {Uint8Array} buffer @returns {string} */
export function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

/** @param {string} file @returns {string} */
export function fileSha256(file) {
  return sha256(fs.readFileSync(file))
}

/** @param {string} appRoot @returns {DataManifest} */
export function buildDataManifest(appRoot) {
  /** @type {Record<string, ManifestFile | undefined>} */
  const files = {}
  const discovered = listDataFiles(appRoot)
  for (const relative of discovered) {
    if (!DATA_FILES.includes(relative)) {
      throw new Error(`Лишний JSON данных без записи в DATA_FILES: ${relative}`)
    }
  }
  for (const relative of DATA_FILES) {
    const absolute = path.join(appRoot, relative)
    if (!fs.existsSync(absolute)) throw new Error(`Нет файла данных для манифеста: ${relative}`)
    files[relative] = { sha256: fileSha256(absolute), bytes: fs.statSync(absolute).size }
  }
  return { schemaVersion: '1.0.0', files }
}

/** @param {string} appRoot @returns {DataManifest} */
export function writeDataManifest(appRoot) {
  const manifest = buildDataManifest(appRoot)
  const target = path.join(appRoot, DATA_MANIFEST_RELATIVE)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  return manifest
}

/** @param {string} appRoot @returns {string[]} */
export function verifyDataManifest(appRoot) {
  const target = path.join(appRoot, DATA_MANIFEST_RELATIVE)
  /** @type {string[]} */
  const issues = []
  if (!fs.existsSync(target)) {
    return [`Нет ${DATA_MANIFEST_RELATIVE}: запусти pnpm build:data / build:full / build:uchens`]
  }
  /** @type {unknown} */
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(target, 'utf8').replace(/^\uFEFF/u, ''))
  } catch {
    return [`${DATA_MANIFEST_RELATIVE}: битый JSON`]
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('files' in parsed) ||
    typeof parsed.files !== 'object' ||
    parsed.files === null
  ) {
    return [`${DATA_MANIFEST_RELATIVE}: нет секции files`]
  }
  const manifest = /** @type {DataManifest} */ (parsed)
  const discovered = listDataFiles(appRoot)
  for (const relative of discovered) {
    if (!DATA_FILES.includes(relative)) {
      issues.push(`${relative}: JSON данных не описан в манифесте (добавь его в DATA_FILES)`)
    }
  }
  for (const relative of DATA_FILES) {
    const expected = manifest.files[relative]
    if (!expected || typeof expected.sha256 !== 'string') {
      issues.push(`${DATA_MANIFEST_RELATIVE}: нет записи для ${relative}`)
      continue
    }
    const absolute = path.join(appRoot, relative)
    if (!fs.existsSync(absolute)) {
      issues.push(`${relative}: файл отсутствует`)
      continue
    }
    const actual = fileSha256(absolute)
    if (actual !== expected.sha256) {
      issues.push(`${relative}: хэш не совпадает с манифестом (пересобери данные и манифест)`)
    }
  }
  for (const relative of Object.keys(manifest.files)) {
    if (!DATA_FILES.includes(relative)) {
      issues.push(`${DATA_MANIFEST_RELATIVE}: лишняя запись ${relative}`)
    }
  }
  return issues
}
