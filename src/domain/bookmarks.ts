export const BOOKMARKS_STORAGE_KEY = 'handbook-prototype:bookmarks'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function validUnique(ids: readonly string[], validIds?: ReadonlySet<string>): string[] {
  const result: string[] = []
  for (const id of ids) {
    if (typeof id !== 'string') continue
    if (validIds && !validIds.has(id)) continue
    if (!result.includes(id)) result.push(id)
  }
  return result
}

/** Разбирает сырое значение хранилища без проверки по набору id. */
export function parseBookmarksValue(raw: string | null): string[] | null {
  if (raw === null) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return null
    return validUnique(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return null
  }
}

/**
 * Читает закладки без проверки по корпусу: валидацию id делает экран
 * после загрузки своего чанка (срез/полный канон/учения).
 */
export function loadBookmarksRaw(
  storage: StorageLike | null | undefined,
  fallback: readonly string[],
): string[] {
  const defaultIds = validUnique(fallback)
  if (!storage) return defaultIds
  let raw: string | null
  try {
    raw = storage.getItem(BOOKMARKS_STORAGE_KEY)
  } catch {
    return defaultIds
  }
  return parseBookmarksValue(raw) ?? defaultIds
}

export function toggleBookmark(ids: readonly string[], pageId: string): string[] {
  return ids.includes(pageId) ? ids.filter((id) => id !== pageId) : [...ids, pageId]
}

/**
 * Читает закладки из локального хранилища. Пустой сохранённый список — это
 * намеренно пустое состояние, а не повод вернуть значения по умолчанию.
 * Испорченное или недоступное хранилище не роняет приложение.
 */
export function loadBookmarks(
  storage: StorageLike | null | undefined,
  validIds: ReadonlySet<string>,
  fallback: readonly string[],
): string[] {
  const defaultIds = validUnique(fallback, validIds)
  if (!storage) return defaultIds
  let raw: string | null
  try {
    raw = storage.getItem(BOOKMARKS_STORAGE_KEY)
  } catch {
    return defaultIds
  }
  if (raw === null) return defaultIds
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return defaultIds
    const strings = parsed.filter((item): item is string => typeof item === 'string')
    return validUnique(strings, validIds)
  } catch {
    return defaultIds
  }
}

export function saveBookmarks(storage: StorageLike | null | undefined, ids: readonly string[]): boolean {
  if (!storage) return false
  try {
    storage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(ids))
    return true
  } catch {
    return false
  }
}

/** Меняет список и возвращает новый массив, не мутируя исходный. */
export function toggleBookmarkInList(ids: readonly string[], pageId: string): string[] {
  return toggleBookmark(ids, pageId)
}
