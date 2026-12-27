import { useState, type ReactNode } from 'react'
import { Icon } from '../components/icons'
import { FULL, FULL_PAGES } from '../domain/full-model'
import { formatPeople } from '../domain/text'

const FULL_VOLUMES = FULL_PAGES.filter((page) => page.kind === 'volume').sort(
  (a, b) => a.order - b.order,
)

/**
 * Атлас канона: 16 томов-районов полного канона. Показывается только на
 * `overview`, не является отдельной страницей и пунктом дерева. По умолчанию
 * раскрыт.
 */
export function AtlasBlock({
  currentPageId,
  hrefForPage,
}: {
  currentPageId: string
  hrefForPage: (pageId: string) => string
}): ReactNode {
  const [expanded, setExpanded] = useState(true)
  const volumes = FULL_VOLUMES
  return (
    <section className="final__atlas" aria-label="Атлас томов">
      <header className="final__atlas-head">
        <div>
          <p className="final__eyebrow">Атлас канона</p>
          <h2>Шестнадцать томов-районов</h2>
        </div>
        <button
          type="button"
          className="final__atlas-toggle"
          aria-expanded={expanded}
          aria-controls="final-atlas-map"
          onClick={() => setExpanded((value) => !value)}
        >
          <Icon name="chevronRight" size={13} />
          {expanded ? 'Свернуть' : 'Развернуть'}
        </button>
      </header>
      <p className="final__atlas-stats">
        {volumes.length} томов · {formatPeople(FULL.full.peopleTotal) ?? '—'} человек
      </p>
      <ol className="final__atlas-map" id="final-atlas-map" hidden={!expanded}>
        {volumes.map((volume) => {
          const current = volume.id === currentPageId
          return (
            <li key={volume.id}>
              <a
                className={`final__region${current ? ' is-current' : ''}`}
                href={hrefForPage(volume.id)}
                aria-current={current ? 'page' : undefined}
                aria-label={`${volume.code}: ${volume.navTitle}`}
              >
                <span className="final__region-code">{volume.code}</span>
                <span className="final__region-title">{volume.navTitle}</span>
                <span className="final__region-people">
                  {formatPeople(volume.people) ?? '—'} чел.
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
