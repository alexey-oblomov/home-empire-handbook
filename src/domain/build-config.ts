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
