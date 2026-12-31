/** Настройки сборки, проверяемые тестами без запуска Vite. */

/**
 * Проверяет и нормализует VITE_BASE_PATH. Пустое значение — корень `/`;
 * путь обязан начинаться с `/` (или быть полным http(s)-адресом) и
 * получить завершающий `/`.
 */
export function resolveBasePath(raw: string | undefined): string {
  const value = (raw ?? '').trim()
  if (value === '') return '/'
  if (!value.startsWith('/') && !/^https?:\/\//u.test(value)) {
    throw new Error(
      'VITE_BASE_PATH должен начинаться с «/» (например, /home-empire-handbook/) или быть полным http(s)-адресом',
    )
  }
  if (/\s/u.test(value)) {
    throw new Error('VITE_BASE_PATH не должен содержать пробелы')
  }
  return value.endsWith('/') ? value : `${value}/`
}

/**
 * Содержимое meta-CSP для собранного сайта. Инлайн-стили нужны Vite/CSS,
 * скрипты — только свои; внешних источников, объектов и форм нет.
 */
export const CSP_META_CONTENT = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ') + ';'

export function cspMetaTag(): string {
  return `<meta http-equiv="Content-Security-Policy" content="${CSP_META_CONTENT}" />`
}

/**
 * Вставляет теги первыми в `<head>`, чтобы meta-CSP действовала на все
 * последующие script/link и не зависела от порядка, который добавляет Vite.
 */
export function injectHeadTags(html: string, tags: readonly string[]): string {
  const match = /<head\b[^>]*>/iu.exec(html)
  if (!match) return html
  const insertion = tags.filter((tag) => tag.length > 0).join('\n    ')
  if (!insertion) return html
  const at = match.index + match[0].length
  return `${html.slice(0, at)}\n    ${insertion}${html.slice(at)}`
}

/**
 * Ищет в бандле файл динамического чанка, экспортирующий указанный модуль.
 * Используется для modulepreload домашнего чанка `FinalLab`.
 */
export function findDynamicChunkFile(
  bundle: Record<string, unknown> | undefined,
  moduleSuffix: string,
): string | null {
  if (!bundle) return null
  const normalized = moduleSuffix.replace(/\\/gu, '/')
  for (const output of Object.values(bundle)) {
    if (typeof output !== 'object' || output === null) continue
    const chunk = output as {
      type?: unknown
      fileName?: unknown
      facadeModuleId?: unknown
    }
    if (chunk.type !== 'chunk' || typeof chunk.fileName !== 'string') continue
    if (
      typeof chunk.facadeModuleId === 'string' &&
      chunk.facadeModuleId.replace(/\\/gu, '/').endsWith(normalized)
    ) {
      return chunk.fileName
    }
  }
  return null
}
