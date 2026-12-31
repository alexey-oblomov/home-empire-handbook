/**
 * Концепт-арты «Хэндбука»: исходники в вольте, оптимизированные WebP
 * и хэш-манифест в `scripts/art-manifest.json`.
 *
 * Генератор запускает `ffmpeg` (libwebp) для двух ширин — 1344 и 900.
 * `--check` и `check:hygiene` не требуют ffmpeg: они сверяют манифест,
 * хэши исходников (если вольт доступен) и готовых файлов.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileSha256, sha256 } from './manifest.mjs'

export const ART_MANIFEST_RELATIVE = 'scripts/art-manifest.json'
export const ART_WIDTHS = [1344, 900]
export const ART_HEIGHT = 768
export const ART_QUALITY = 78
export const ART_MAX_TOTAL_BYTES = 6 * 1024 * 1024
export const ART_DIR_RELATIVE = 'public/art'
export const ART_EXTENSIONS = new Set(['.webp', '.avif'])

/**
 * @typedef {Object} ArtOutput
 * @property {string} file
 * @property {string} sha256
 * @property {number} bytes
 */

/**
 * @typedef {Object} ArtAssetEntry
 * @property {string} source
 * @property {string} sourceSha256
 * @property {Record<string, ArtOutput>} outputs
 */

/**
 * @typedef {Object} ArtManifest
 * @property {string} schemaVersion
 * @property {number[]} widths
 * @property {number} height
 * @property {number} quality
 * @property {Record<string, ArtAssetEntry>} assets
 */

/** Все 21 кадр: ключ, имя файла без расширения, исходник в вольте. */
export const ART_ASSETS = [
  { key: 'island', base: 'h-01-island', source: 'assets/Концепт-арты/H-01_Остров_общий_вид.png' },
  { key: 'residence', base: 'h-02-residence', source: 'assets/Концепт-арты/H-02_Резиденция_вид_с_моря.png' },
  { key: 'core', base: 'h-03-core', source: 'assets/Концепт-арты/H-03_Ядро_резиденции_интерьер.png' },
  { key: 'staff', base: 'h-04-staff', source: 'assets/Концепт-арты/H-04_Штаб_дежурного_старшего_v6.png' },
  { key: 'construction', base: 'h-05-construction', source: 'assets/Концепт-арты/H-05_Стройка_резиденции.png' },
  { key: 'quiet', base: 't-01-quiet', source: 'assets/Концепт-арты/T-01_Комната_тишины_Кокон.png' },
  { key: 'library', base: 'r-02-library', source: 'assets/Концепт-арты/R-02_Библиотека_и_кабинет_тишины.png' },
  { key: 'lounge', base: 'r-05-lounge', source: 'assets/Концепт-арты/R-05_Комната_отдыха_с_друзьями.png' },
  { key: 'valleyMap', base: 'm-03-valley', source: 'assets/Концепт-арты/M-03_Пробная_карта_река_и_поля_наклон.png' },
  { key: 'villageMap', base: 'm-05-village', source: 'assets/Концепт-арты/M-05_Пробная_карта_деревня_сверху_плотнее.png' },
  { key: 'v02', base: 'v-02-security', source: 'assets/Концепт-арты/V-02_Безопасность_КПП.png' },
  { key: 'v05', base: 'v-05-supply', source: 'assets/Концепт-арты/V-05_Снабжение_Порт_v2.png' },
  { key: 'v06', base: 'v-06-medicine', source: 'assets/Концепт-арты/V-06_Медицина_Клиника.png' },
  { key: 'v07', base: 'v-07-defense', source: 'assets/Концепт-арты/V-07_Оборона_Сектор_v2.png' },
  { key: 'v08', base: 'v-08-intel', source: 'assets/Концепт-арты/V-08_Разведка_Штаб.png' },
  { key: 'v09', base: 'v-09-politics', source: 'assets/Концепт-арты/V-09_Политика_Кабинет.png' },
  { key: 'v10', base: 'v-10-finance', source: 'assets/Концепт-арты/V-10_Финансы_Казначейство_v2.png' },
  { key: 'v12', base: 'v-12-people', source: 'assets/Концепт-арты/V-12_Люди_Обучение.png' },
  { key: 'v13', base: 'v-13-contours', source: 'assets/Концепт-арты/V-13_Контуры_Аудит_v2.png' },
  { key: 'v14', base: 'v-14-waves', source: 'assets/Концепт-арты/V-14_Волны_Этапы.png' },
  { key: 'v16', base: 'v-16-development', source: 'assets/Концепт-арты/V-16_Развитие_Мастерская.png' },
]

/** @param {string} base @param {number} width @returns {string} */
export function artOutputName(base, width) {
  return width === ART_WIDTHS[0] ? `${base}.webp` : `${base}-${width}.webp`
}

/** @param {string} appRoot @returns {string} */
export function artManifestPath(appRoot) {
  return path.join(appRoot, ART_MANIFEST_RELATIVE)
}

/** @param {string} appRoot @returns {ArtManifest | null} */
export function readArtManifest(appRoot) {
  const target = artManifestPath(appRoot)
  if (!fs.existsSync(target)) return null
  try {
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8').replace(/^\uFEFF/u, ''))
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.widths) ||
      !parsed.assets ||
      typeof parsed.assets !== 'object'
    ) {
      return null
    }
    for (const entry of Object.values(parsed.assets)) {
      if (!entry || typeof entry !== 'object' || !entry.outputs || typeof entry.outputs !== 'object') {
        return null
      }
    }
    return /** @type {ArtManifest} */ (parsed)
  } catch {
    return null
  }
}

/**
 * @param {string} ffmpeg
 * @param {string} source
 * @param {string} target
 * @param {number} width
 * @returns {void}
 */
function runFfmpeg(ffmpeg, source, target, width) {
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    source,
    '-vf',
    `scale=${width}:-2`,
    '-c:v',
    'libwebp',
    '-quality',
    String(ART_QUALITY),
    '-compression_level',
    '6',
    target,
  ]
  const result = spawnSync(ffmpeg, args, { encoding: 'utf8' })
  if (result.error) throw new Error(`ffmpeg не запущен: ${result.error.message}`)
  if (result.status !== 0) {
    throw new Error(`ffmpeg не собрал ${path.basename(target)}: ${result.stderr?.trim() ?? ''}`)
  }
}

/**
 * Пересобирает все WebP-варианты и манифест. Старые PNG/лишние файлы в
 * `public/art` удаляются, чтобы в деплой не попадал исходный вес.
 * @param {{ appRoot: string, projectRoot: string, projectFile: (relative: string, root: string) => string, ffmpeg?: string }} options
 * @returns {ArtManifest}
 */
export function generateArt({ appRoot, projectRoot, projectFile, ffmpeg = 'ffmpeg' }) {
  const artDir = path.join(appRoot, ART_DIR_RELATIVE)
  fs.mkdirSync(artDir, { recursive: true })
  /** @type {ArtManifest} */
  const manifest = {
    schemaVersion: '1.0.0',
    widths: ART_WIDTHS,
    height: ART_HEIGHT,
    quality: ART_QUALITY,
    assets: {},
  }
  const expected = new Set()
  for (const asset of ART_ASSETS) {
    const source = projectFile(asset.source, projectRoot)
    if (!fs.existsSync(source)) throw new Error(`Нет исходника арта: ${asset.source}`)
    const sourceSha256 = fileSha256(source)
    /** @type {Record<string, ArtOutput>} */
    const outputs = {}
    for (const width of ART_WIDTHS) {
      const file = artOutputName(asset.base, width)
      const target = path.join(artDir, file)
      runFfmpeg(ffmpeg, source, target, width)
      expected.add(file)
      outputs[String(width)] = {
        file,
        sha256: fileSha256(target),
        bytes: fs.statSync(target).size,
      }
    }
    manifest.assets[asset.base] = {
      source: asset.source,
      sourceSha256,
      outputs,
    }
  }
  for (const entry of fs.readdirSync(artDir, { withFileTypes: true })) {
    if (entry.isFile() && !expected.has(entry.name)) fs.rmSync(path.join(artDir, entry.name))
  }
  fs.mkdirSync(path.dirname(artManifestPath(appRoot)), { recursive: true })
  fs.writeFileSync(artManifestPath(appRoot), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  return manifest
}

/**
 * @param {string} artDir
 * @param {ArtManifest | null} manifest
 * @param {{ maxTotalBytes?: number }} [options]
 * @returns {string[]}
 */
export function checkArtDirectory(artDir, manifest, options = {}) {
  const maxTotalBytes = options.maxTotalBytes ?? ART_MAX_TOTAL_BYTES
  /** @type {string[]} */
  const issues = []
  if (!manifest) {
    return ['art-manifest: нет данных манифеста']
  }
  if (!fs.existsSync(artDir)) return [`Нет каталога арта: ${artDir}`]
  /** @type {Map<string, ArtOutput>} */
  const expected = new Map()
  for (const [key, entry] of Object.entries(manifest.assets)) {
    for (const output of Object.values(entry.outputs)) {
      if (typeof output.file !== 'string') {
        issues.push(`art-manifest: у ${key} нет имени файла`)
        continue
      }
      expected.set(output.file, output)
    }
  }
  let total = 0
  for (const entry of fs.readdirSync(artDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    const ext = path.extname(entry.name).toLowerCase()
    if (!ART_EXTENSIONS.has(ext)) {
      issues.push(`dist/art: лишний файл ${entry.name} (допустимы только webp/avif)`)
      continue
    }
    if (!expected.has(entry.name)) {
      issues.push(`dist/art: файл ${entry.name} не описан в манифесте`)
      continue
    }
    const absolute = path.join(artDir, entry.name)
    const bytes = fs.statSync(absolute).size
    total += bytes
    const meta = expected.get(entry.name)
    if (!meta) continue
    if (bytes !== meta.bytes) issues.push(`dist/art: ${entry.name} изменился по размеру`)
    if (fileSha256(absolute) !== meta.sha256) issues.push(`dist/art: ${entry.name} не совпадает с манифестом`)
  }
  for (const file of expected.keys()) {
    if (!fs.existsSync(path.join(artDir, file))) issues.push(`dist/art: нет файла ${file}`)
  }
  if (total > maxTotalBytes) {
    issues.push(`dist/art: общий вес ${total} Б больше бюджета ${maxTotalBytes} Б`)
  }
  return issues
}

/**
 * @param {{ appRoot: string, projectRoot?: string | null, projectFile?: ((relative: string, root: string) => string) | null }} options
 * @returns {string[]}
 */
export function verifyArt({ appRoot, projectRoot = null, projectFile = null }) {
  const manifest = readArtManifest(appRoot)
  if (!manifest) {
    return [`Нет ${ART_MANIFEST_RELATIVE}: запусти pnpm build:data`]
  }
  /** @type {string[]} */
  const issues = []
  if (manifest.widths.join(',') !== ART_WIDTHS.join(',')) {
    issues.push(`${ART_MANIFEST_RELATIVE}: ширины не совпадают с ожидаемыми`)
  }
  if (manifest.height !== ART_HEIGHT) {
    issues.push(`${ART_MANIFEST_RELATIVE}: высота не совпадает с ожидаемой`)
  }
  for (const asset of ART_ASSETS) {
    if (!Object.prototype.hasOwnProperty.call(manifest.assets, asset.base)) {
      issues.push(`${ART_MANIFEST_RELATIVE}: нет записи для ${asset.base}`)
      continue
    }
    const entry = /** @type {ArtAssetEntry} */ (manifest.assets[asset.base])
    if (entry.source !== asset.source) {
      issues.push(`${ART_MANIFEST_RELATIVE}: у ${asset.base} другой исходник`)
    }
    if (projectRoot && projectFile) {
      const source = projectFile(asset.source, projectRoot)
      if (!fs.existsSync(source)) {
        issues.push(`art: нет исходника ${asset.source}`)
      } else if (fileSha256(source) !== entry.sourceSha256) {
        issues.push(`art: исходник ${asset.source} изменился — запусти pnpm build:data`)
      }
    }
  }
  issues.push(...checkArtDirectory(path.join(appRoot, ART_DIR_RELATIVE), manifest))
  return issues
}

/** @param {string} text @returns {string} */
export function textHash(text) {
  return sha256(Buffer.from(text, 'utf8'))
}
