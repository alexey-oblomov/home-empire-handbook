import { SAMPLE, type ArtItem, type Page } from '../domain/model'

/** Id страниц, которым в демонстрационном срезе показывается резиденция. */
const RESIDENCE_PAGE_IDS: ReadonlySet<string> = new Set([
  'role-house-manager',
  'protocol-fire',
  'protocol-guest',
  'process-kitchen-prep',
  'process-breakfast',
])

/**
 * Подбирает концепт-арт для hero итоговой сборки. Для среза:
 * `overview`/`vol04` — остров, третий том и его подтома, а также карточки
 * ролей/протоколов и процессы дома — резиденция; остальные — без арта.
 */
export function heroArtFor(page: Page): ArtItem | null {
  if (page.id === 'overview' || page.id === 'vol04') return SAMPLE.art['island'] ?? null
  if (page.id === 'vol03' || page.parentId === 'vol03' || RESIDENCE_PAGE_IDS.has(page.id)) {
    return SAMPLE.art['residence'] ?? null
  }
  return null
}
