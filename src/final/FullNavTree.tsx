import { memo, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { FULL_PAGES, FULL_PAGE_BY_ID } from '../domain/full-model'
import { GROUP_LABELS, SUBGROUP_LABELS, finalHref } from '../domain/navigation'
import type { Page } from '../domain/model'
import { useDetailsState } from '../components/use-details-state'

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

const NavLink = memo(function NavLink({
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
})

interface VolumeItemViewProps {
  page: Page
  children: Page[]
  active: boolean
  branchActive: boolean
  activeChildId: string | null
  open: boolean
  onOpenChange: (key: string, open: boolean) => void
}

const VolumeItemView = memo(function VolumeItemView({
  page,
  children,
  active,
  branchActive,
  activeChildId,
  open,
  onOpenChange,
}: VolumeItemViewProps): ReactNode {
  const key = `vol:${page.id}`
  return (
    <li className="nav-item">
      <NavLink page={page} active={active} branchActive={branchActive} />
      {children.length > 0 ? (
        <details
          className="nav-branch"
          open={open}
          onToggle={(event) => onOpenChange(key, event.currentTarget.open)}
        >
          <summary>Подтома · {children.length}</summary>
          <ul className="nav-children">
            {children.map((child) => (
              <li key={child.id}>
                <NavLink page={child} active={activeChildId === child.id} child />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  )
})

interface SubgroupItemViewProps {
  id: string
  label: string
  pages: Page[]
  active: boolean
  activePageId: string | null
  open: boolean
  onOpenChange: (key: string, open: boolean) => void
}

const SubgroupItemView = memo(function SubgroupItemView({
  id,
  label,
  pages,
  active,
  activePageId,
  open,
  onOpenChange,
}: SubgroupItemViewProps): ReactNode {
  const key = `sub:${id}`
  const className = `nav-subgroup${active ? ' is-active' : ''}`
  return (
    <li className="nav-item">
      <details
        className={className}
        data-subgroup={id}
        open={open}
        onToggle={(event) => onOpenChange(key, event.currentTarget.open)}
      >
        <summary aria-label={`${label}, страниц: ${pages.length}`}>
          <span className="nav-subgroup__label">{label}</span>
          <span className="nav-subgroup__count">{pages.length}</span>
        </summary>
        <ul className="nav-children">
          {pages.map((page) => (
            <li key={page.id}>
              <NavLink page={page} active={activePageId === page.id} child />
            </li>
          ))}
        </ul>
      </details>
    </li>
  )
})

export interface FullNavTreeProps {
  currentPageId: string
  className?: string
}

/**
 * Дерево полного канона для сайдбара итоговой сборки: 17 корневых пунктов
 * томов с раскрываемыми подтомами, подгруппы справочников и процессов.
 * Активная ветка/подгруппа открыта; остальные ветки мемоизированы и не
 * перерисовываются при переходе по страницам. Все ссылки — `#/final/…`.
 */
export function FullNavTree({ currentPageId, className }: FullNavTreeProps): ReactNode {
  const current = FULL_PAGE_BY_ID.get(currentPageId)
  const currentId = current?.id ?? null
  const currentParentId = current?.parentId ?? null
  const currentGroup = current?.group ?? null
  const currentSubgroup = current?.subgroup ?? null
  const currentKind = current?.kind ?? null
  const navRef = useRef<HTMLElement>(null)

  const activeKeys = useMemo(() => {
    const keys: string[] = []
    if (currentKind === 'volume' || (currentParentId !== null && currentGroup === 'volumes')) {
      const volumeId = currentParentId ?? currentId
      if (volumeId) keys.push(`vol:${volumeId}`)
    }
    if (currentGroup === 'helpers' || currentGroup === 'processes') {
      keys.push(`sub:${currentSubgroup ?? ''}`)
    }
    return keys
  }, [currentKind, currentParentId, currentGroup, currentSubgroup, currentId])
  const details = useDetailsState(currentPageId, activeKeys)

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
            const active = currentId === page.id
            const branchActive = active || (currentParentId !== null && currentParentId === page.id)
            const activeChildId =
              branchActive && currentId !== null && currentId !== page.id ? currentId : null
            return (
              <VolumeItemView
                key={page.id}
                page={page}
                children={children}
                active={active}
                branchActive={branchActive}
                activeChildId={activeChildId}
                open={details.isOpen(`vol:${page.id}`, branchActive)}
                onOpenChange={details.setOpen}
              />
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
            const active = currentGroup === 'helpers' && currentSubgroup === subgroup.id
            return (
              <SubgroupItemView
                key={subgroup.id}
                id={subgroup.id}
                label={subgroup.label}
                pages={subgroup.pages}
                active={active}
                activePageId={active ? currentId : null}
                open={details.isOpen(`sub:${subgroup.id}`, active)}
                onOpenChange={details.setOpen}
              />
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
            const active = currentGroup === 'processes' && currentSubgroup === subgroup.id
            return (
              <SubgroupItemView
                key={subgroup.id}
                id={subgroup.id}
                label={subgroup.label}
                pages={subgroup.pages}
                active={active}
                activePageId={active ? currentId : null}
                open={details.isOpen(`sub:${subgroup.id}`, active)}
                onOpenChange={details.setOpen}
              />
            )
          })}
        </ul>
      </section>
    </nav>
  )
}
