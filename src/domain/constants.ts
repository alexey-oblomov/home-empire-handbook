/** Константы, общие для среза и полного канона, без импорта данных. */

/** Избранные страницы, с которых начинается знакомство с прототипом. */
export const DEFAULT_BOOKMARKS: readonly string[] = [
  'sec31',
  'role-house-manager',
  'vol14',
]

/** Быстрые переходы, общие для всех вариантов: один и тот же набор страниц. */
export const QUICK_LINK_IDS: readonly string[] = [
  'sec31',
  'role-house-manager',
  'protocol-fire',
  'process-kitchen-prep',
  'vol14',
]

/** Ожидаемые версии схемы сгенерированных JSON. */
export const CANON_SAMPLE_SCHEMA_VERSION = '1.0.0'
export const CANON_FULL_SCHEMA_VERSION = '2.0.0'
export const UCHENS_SCHEMA_VERSION = '1.0.0'
