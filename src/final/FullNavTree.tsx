import { useEffect, useRef, type ReactNode } from 'react'
import { FULL_PAGES, FULL_PAGE_BY_ID } from '../domain/full-model'
import { GROUP_LABELS, SUBGROUP_LABELS, finalHref } from '../domain/navigation'
import type { Page } from '../domain/model'

const byOrder = (a: Page, b: Page) => a.order - b.order

/** Подгруппы справочников полного канона в порядке показа. */
const HELPER_SUBGROUPS: readonly string[] = ['roles', 'protocols', 'scenarios', 'succession', 'reference']

/** Подгруппы процессов полного канона в порядке показа. */
const PROCESS_SUBGROUPS: readonly string[] = ['model', 'house', 'city', 'security', 'supply', 'construction']

interface VolumeItem {
  page: Page
  children: Page[]
}

interface SubgroupItem {
  id: string
  label: string
  pages: Page[]
}

function buildVolumeItems(): VolumeItem[] {
  return FULL_PAGES.filter((page) => page.group === 'volumes' && page.parentId === null)
    .sort(byOrder)
    .map((page) => ({
      page,
      children: FULL_PAGES.filter((child) => child.parentId === page.id).sort(byOrder),
    }))
}

function buildSubgroups(group: Page['group'], order: readonly string[]): SubgroupItem[] {
  return order.map((id) => ({
    id,
    label: SUBGROUP_LABELS[id] ?? id,
    pages: FULL_PAGES.filter((page) => page.group === group && page.subgroup === id).sort(byOrder),
  }))
}

const VOLUME_ITEMS: VolumeItem[] = buildVolumeItems()
const HELPER_ITEMS: SubgroupItem[] = buildSubgroups('helpers', HELPER_SUBGROUPS)
const PROCESS_ITEMS: SubgroupItem[] = buildSubgroups('processes', PROCESS_SUBGROUPS)

function NavLink({
  page,
  active,
  branchActive = false,
  child = false,
}: {
  page: Page
  active: boolean
  branchActive?: boolean
  child?: boolean
}): ReactNode {
  const classes = ['nav-link']
  if (child) classes.push('nav-link--child')
  if (active) classes.push('is-active')
  else if (branchActive) classes.push('is-active-branch')
  return (
    <a
      href={finalHref(page.id)}
      className={classes.join(' ')}
      aria-current={active ? 'page' : undefined}
      aria-label={`${page.code}: ${page.navTitle}`}
    >
      <span className="nav-link__code">{page.code}</span>
      <span className="nav-link__title">{page.navTitle}</span>
    </a>
  )
}

export interface FullNavTreeProps {
  currentPageId: string
  className?: string
}

/**
 * Дерево полного канона для сайдбара итоговой сборки: 17 корневых пунктов
 * томов с раскрываемыми подтомами, подгруппы справочников и процессов.
 * Активная ветка/подгруппа открыта, остальные сворачиваются; все ссылки —
 * `#/final/…`. DOM содержит все 234 страницы, поэтому поиск и скринридер
 * видят полный состав без «ленивой» подгрузки.
 */
export function FullNavTree({ currentPageId, className }: FullNavTreeProps): ReactNode {
  const current = FULL_PAGE_BY_ID.get(currentPageId)
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('.nav-link[aria-current="page"]')
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [currentPageId])

  return (
    <nav
      ref={navRef}
      className={`nav-tree nav-tree--full${className ? ` ${className}` : ''}`}
      aria-label="Разделы хэндбука"
    >
      <section className="nav-group">
        <h2 className="nav-group__label">
          {GROUP_LABELS.volumes}
          <span className="nav-group__count">{VOLUME_ITEMS.length}</span>
        </h2>
        <ul className="nav-group__list">
          {VOLUME_ITEMS.map(({ page, children }) => {
            const active = current?.id === page.id
            const branchActive =
              active || (current?.parentId != null && current.parentId === page.id)
            return (
              <li className="nav-item" key={page.id}>
                <NavLink page={page} active={active} branchActive={branchActive} />
                {children.length > 0 ? (
                  <details className="nav-branch" open={branchActive}>
                    <summary>Подтома · {children.length}</summary>
                    <ul className="nav-children">
                      {children.map((child) => (
                        <li key={child.id}>
                          <NavLink page={child} active={current?.id === child.id} child />
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="nav-group">
        <h2 className="nav-group__label">
          {GROUP_LABELS.helpers}
          <span className="nav-group__count">{HELPER_ITEMS.length}</span>
        </h2>
        <ul className="nav-group__list">
          {HELPER_ITEMS.map((subgroup) => {
            const open = current?.group === 'helpers' && current.subgroup === subgroup.id
            return (
              <li className="nav-item" key={subgroup.id}>
                <details
                  className={`nav-subgroup${open ? ' is-active' : ''}`}
                  data-subgroup={subgroup.id}
                  open={open}
                >
                  <summary aria-label={`${subgroup.label}, страниц: ${subgroup.pages.length}`}>
                    <span className="nav-subgroup__label">{subgroup.label}</span>
                    <span className="nav-subgroup__count">{subgroup.pages.length}</span>
                  </summary>
                  <ul className="nav-children">
                    {subgroup.pages.map((page) => (
                      <li key={page.id}>
                        <NavLink page={page} active={current?.id === page.id} child />
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="nav-group">
        <h2 className="nav-group__label">
          {GROUP_LABELS.processes}
          <span className="nav-group__count">{PROCESS_ITEMS.length}</span>
        </h2>
        <ul className="nav-group__list">
          {PROCESS_ITEMS.map((subgroup) => {
            const open = current?.group === 'processes' && current.subgroup === subgroup.id
            return (
              <li className="nav-item" key={subgroup.id}>
                <details
                  className={`nav-subgroup${open ? ' is-active' : ''}`}
                  data-subgroup={subgroup.id}
                  open={open}
                >
                  <summary aria-label={`${subgroup.label}, страниц: ${subgroup.pages.length}`}>
                    <span className="nav-subgroup__label">{subgroup.label}</span>
                    <span className="nav-subgroup__count">{subgroup.pages.length}</span>
                  </summary>
                  <ul className="nav-children">
                    {subgroup.pages.map((page) => (
                      <li key={page.id}>
                        <NavLink page={page} active={current?.id === page.id} child />
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            )
          })}
        </ul>
      </section>
    </nav>
  )
}