/** Размеры оптимизированных концепт-артов (ширина 1344, высота 768). */
export const ART_WIDTH = 1344
export const ART_HEIGHT = 768
export const ART_SMALL_WIDTH = 900

/**
 * Приводит путь к публичному ассету к базовому пути сборки.
 * На GitHub Pages проект живёт в подпапке репозитория, локально — в корне.
 */
export function assetUrl(src: string, base: string = import.meta.env.BASE_URL): string {
  if (!src.startsWith('/')) return src
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}${src.replace(/^\/+/u, '')}`
}

/**
 * `srcset` для WebP-арта: уменьшенный вариант 900px из того же каталога.
 * Для не-WebP пути возвращает undefined — остаётся обычный `src`.
 */
export function artSrcSet(
  src: string,
  base: string = import.meta.env.BASE_URL,
): string | undefined {
  if (!src.endsWith('.webp')) return undefined
  const small = `${src.slice(0, -'.webp'.length)}-${ART_SMALL_WIDTH}.webp`
  return `${assetUrl(small, base)} ${ART_SMALL_WIDTH}w, ${assetUrl(src, base)} ${ART_WIDTH}w`
}
