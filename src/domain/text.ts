export type InlineTokenKind = 'text' | 'strong' | 'em' | 'code'

export interface InlineToken {
  kind: InlineTokenKind
  value: string
}

/**
 * Разбирает минимальную разметку, которую генератор оставляет в тексте:
 * **жирный**, *курсив* и `код`. Ссылки уже превращены в подписи.
 */
export function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  const pattern = /\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`/gu
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    const index = match.index
    if (index > cursor) {
      tokens.push({ kind: 'text', value: text.slice(cursor, index) })
    }
    const raw = match[0]
    if (raw.startsWith('**')) {
      tokens.push({ kind: 'strong', value: raw.slice(2, -2) })
    } else if (raw.startsWith('`')) {
      tokens.push({ kind: 'code', value: raw.slice(1, -1) })
    } else {
      tokens.push({ kind: 'em', value: raw.slice(1, -1) })
    }
    cursor = index + raw.length
  }
  if (cursor < text.length) tokens.push({ kind: 'text', value: text.slice(cursor) })
  return tokens
}

/** ISO-дата из паспорта → привычная запись для интерфейса. */
export function formatUpdated(iso: string | null): string | null {
  if (!iso) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(iso)
  if (!match) return iso
  const [, year, month, day] = match
  return `${day}.${month}.${year}`
}

export function formatPeople(people: number | null): string | null {
  if (people === null) return null
  return new Intl.NumberFormat('ru-RU').format(people).replace(/\u00A0/gu, ' ')
}

/** Размер файла для карточки учений: Б, КБ, МБ без лишних знаков. */
export function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size < 0) return '—'
  if (size < 1024) return `${Math.round(size)} Б`
  const kb = size / 1024
  if (kb < 1024) return `${(Math.round(kb * 10) / 10).toLocaleString('ru-RU')} КБ`
  const mb = kb / 1024
  return `${(Math.round(mb * 10) / 10).toLocaleString('ru-RU')} МБ`
}
