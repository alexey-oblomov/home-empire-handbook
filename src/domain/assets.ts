/**
 * Приводит путь к публичному ассету к базовому пути сборки.
 * На GitHub Pages проект живёт в подпапке репозитория, локально — в корне.
 */
export function assetUrl(src: string, base: string = import.meta.env.BASE_URL): string {
  if (!src.startsWith('/')) return src
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}${src.replace(/^\/+/u, '')}`
}
