import type { ReactNode } from 'react'
import { NAV_GROUPS, PAGE_BY_ID } from '../domain/model'
import { pageHref } from '../domain/navigation'
import { useDetailsState } from './use-details-state'

export interface NavTreeProps {
  variantId: string
  currentPageId: string
  className?: string
  childrenMode?: 'auto' | 'context' | 'hidden'
  hrefForPage?: (pageId: string) => string
}

export function NavTree({
  variantId,
  currentPageId,
  className,
  childrenMode = 'auto',
  hrefForPage,
}: NavTreeProps): ReactNode {
  const current = PAGE_BY_ID.get(currentPageId)
  const currentId = current?.id
  const activeBranchIds = NAV_GROUPS.flatMap((group) =>
    group.items
      .filter(
        ({ page }) =>
          currentId === page.id ||
          (current?.parentId != null && current.parentId === page.id),
      )
      .map(({ page }) => page.id),
  )
  const details = useDetailsState(currentId ?? '', activeBranchIds)

  return (
    <nav className={`nav-tree${className ? ` ${className}` : ''}`} aria-label="Разделы хэндбука">
      {NAV_GROUPS.map((group) => (
        <section className="nav-group" key={group.id}>
          <h2 className="nav-group__label">
            {group.label}
            <span className="nav-group__count">{group.items.length}</span>
          </h2>
          <ul className="nav-group__list">
            {group.items.map(({ page, children }) => {
              const branchActive =
                currentId === page.id ||
                (current?.parentId != null && current.parentId === page.id)
              return (
                <li className="nav-item" key={page.id}>
                  <a
                    href={hrefForPage?.(page.id) ?? pageHref(variantId, page.id)}
                    className={`nav-link${currentId === page.id ? ' is-active' : ''}`}
                    aria-current={currentId === page.id ? 'page' : undefined}
                    aria-label={`${page.code}: ${page.navTitle}`}
                  >
                    <span className="nav-link__code">{page.code}</span>
                    <span className="nav-link__title">{page.navTitle}</span>
                  </a>
                  {children.length > 0 && childrenMode !== 'hidden' ? (
                    childrenMode === 'context' ? (
                      branchActive ? (
                        <ul className="nav-children nav-children--flat">
                          {children.map((child) => (
                            <li key={child.id}>
                              <a
                                href={hrefForPage?.(child.id) ?? pageHref(variantId, child.id)}
                                className={`nav-link nav-link--child${currentId === child.id ? ' is-active' : ''}`}
                                aria-current={currentId === child.id ? 'page' : undefined}
                                aria-label={`${child.code}: ${child.navTitle}`}
                              >
                                <span className="nav-link__code">{child.code}</span>
                                <span className="nav-link__title">{child.navTitle}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null
                    ) : (
                      <details
                        className="nav-branch"
                        open={details.isOpen(page.id, branchActive)}
                        onToggle={(event) =>
                          details.setOpen(page.id, event.currentTarget.open)
                        }
                      >
                        <summary>Подтома · {children.length}</summary>
                        <ul className="nav-children">
                          {children.map((child) => (
                            <li key={child.id}>
                              <a
                                href={hrefForPage?.(child.id) ?? pageHref(variantId, child.id)}
                                className={`nav-link nav-link--child${currentId === child.id ? ' is-active' : ''}`}
                                aria-current={currentId === child.id ? 'page' : undefined}
                                aria-label={`${child.code}: ${child.navTitle}`}
                              >
                                <span className="nav-link__code">{child.code}</span>
                                <span className="nav-link__title">{child.navTitle}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </nav>
  )
}
