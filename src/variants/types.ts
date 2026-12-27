import type { Crumb } from '../domain/navigation'
import type { Page } from '../domain/model'
import type { VariantDef } from '../domain/variants'

export interface VariantProps {
  variant: VariantDef
  page: Page
  breadcrumbs: Crumb[]
  bookmarks: string[]
  bookmarkedPages: Page[]
  onToggleBookmark: (pageId: string) => void
  scope: string
  interactive: boolean
}
