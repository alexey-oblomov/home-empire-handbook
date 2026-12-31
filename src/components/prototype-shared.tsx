import type { ReactNode } from 'react'
import { getQuickLinkPages, type Page } from '../domain/model'
import { QuickLinks as BaseQuickLinks, type QuickLinksProps } from './shared'

export { NavTree, type NavTreeProps } from './nav-tree'

export interface PrototypeQuickLinksProps extends Omit<QuickLinksProps, 'pages'> {
  pages?: Page[]
}

/** Быстрые переходы прототипов по умолчанию используют срез канона. */
export function QuickLinks({ pages, ...props }: PrototypeQuickLinksProps): ReactNode {
  return <BaseQuickLinks {...props} pages={pages ?? getQuickLinkPages()} />
}
