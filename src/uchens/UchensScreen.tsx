import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Breadcrumbs, DocBody, LocalToc } from '../components/shared'
import { Icon } from '../components/icons'
import { finalHref, uchensHref, type Crumb } from '../domain/navigation'
import { formatBytes } from '../domain/text'
import {
  UCHENS,
  UCHENS_DEFAULT_FILE,
  UCHENS_FILES,
  UCHENS_KIND_LABELS,
  UCHENS_TREE,
  getUchensFile,
  searchUchensFiles,
  type UchensFile,
  type UchensTreeNode,
  type UchensTreeFolder,
} from '../domain/uchens-model'

/** Узлы дерева строятся один раз: состав папки не меняется во время сеанса. */
const ROOT_CHILDREN: UchensTreeNode[] = UCHENS_TREE.children

function TreeNode({ node, currentFileId }: { node: UchensTreeNode; currentFileId: string }): ReactNode {
  if (node.type === 'file') {
    const active = node.file.id === currentFileId
    return (
      <li className="uc-tree__item">
        <a
          href={uchensHref(node.file.id)}
          className={`uc-tree__link${active ? ' is-active' : ''}`}
          aria-current={active ? 'page' : undefined}
          aria-label={`${node.file.label}, ${node.file.folder || 'корень'}`}
          title={node.file.id}
        >
          <span className="uc-tree__label">{node.file.label}</span>
          <span className="uc-tree__ext">{node.file.ext}</span>
        </a>
      </li>
    )
  }
  return <FolderNode folder={node} currentFileId={currentFileId} />
}

function FolderNode({
  folder,
  currentFileId,
}: {
  folder: UchensTreeFolder
  currentFileId: string
}): ReactNode {
  const branchActive =
    currentFileId === folder.path || currentFileId.startsWith(`${folder.path}/`)
  return (
    <li className="uc-tree__item">
      <details
        className={`uc-tree__folder${branchActive ? ' is-active-branch' : ''}`}
        data-folder={folder.path}
        open={branchActive}
      >
        <summary aria-label={`${folder.name}, файлов: ${folder.count}`}>
          <span className="uc-tree__label">{folder.name}</span>
          <span className="uc-tree__count">{folder.count}</span>
        </summary>
        <ul className="uc-tree__children">
          {folder.children.map((child) => (
            <TreeNode
              key={child.type === 'folder' ? `folder:${child.path}` : `file:${child.file.id}`}
              node={child}
              currentFileId={currentFileId}
            />
          ))}
        </ul>
      </details>
    </li>
  )
}

export function UchensNavTree({ currentFileId }: { currentFileId: string }): ReactNode {
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>(
      '.uc-tree__link[aria-current="page"]',
    )
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [currentFileId])
  return (
    <nav ref={navRef} className="uc-tree" aria-label="Файлы учений">
      <p className="uc-tree__root-label">
        Все файлы
        <span>{UCHENS.uchens.files}</span>
      </p>
      <ul className="uc-tree__list">
        {ROOT_CHILDREN.map((child) => (
          <TreeNode
            key={child.type === 'folder' ? `folder:${child.path}` : `file:${child.file.id}`}
            node={child}
            currentFileId={currentFileId}
          />
        ))}
      </ul>
    </nav>
  )
}

function UchensSearchResults({
  query,
  currentFileId,
}: {
  query: string
  currentFileId: string
}): ReactNode {
  const results = searchUchensFiles(UCHENS_FILES, query)
  return (
    <div className="uc-search" role="region" aria-label="Результаты поиска">
      <p className="uc-search__count">Найдено: {results.length}</p>
      {results.length === 0 ? (
        <p className="uc-search__empty">Ничего не найдено по «{query}».</p>
      ) : (
        <ul className="uc-search__list">
          {results.map((file) => {
            const active = file.id === currentFileId
            return (
              <li key={file.id}>
                <a
                  href={uchensHref(file.id)}
                  className={`uc-search__link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="uc-search__label">{file.label}</span>
                  <span className="uc-search__folder">
                    {file.folder ? `${file.folder}/${file.name}` : file.name}
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function crumbsFor(file: UchensFile): Crumb[] {
  const crumbs: Crumb[] = [
    {
      label: 'Учения',
      pageId: file.id === UCHENS_DEFAULT_FILE.id ? null : UCHENS_DEFAULT_FILE.id,
    },
  ]
  if (file.folder) {
    for (const part of file.folder.split('/')) crumbs.push({ label: part, pageId: null })
  }
  crumbs.push({ label: file.name, pageId: null })
  return crumbs
}

/**
 * Раздел «Учения»: дерево всех файлов `docs/УЧЕНИЯ`, поиск по названию и
 * чтение выбранного файла в той же ночной вёрстке, что и итоговая сборка.
 * Данные — производная копия, оригиналы остаются в Obsidian.
 */
export function UchensScreen({ fileId }: { fileId: string | null }): ReactNode {
  const file = getUchensFile(fileId) ?? UCHENS_DEFAULT_FILE
  const [query, setQuery] = useState('')
  const trimmed = query.trim()

  useEffect(() => {
    document.title = `${file.label} · Учения · Хэндбук`
  }, [file.label])

  return (
    <div className="lab final-lab uc-lab">
      <header className="labbar final-labbar">
        <a className="labbar__back" href="#/">
          <Icon name="arrowLeft" size={14} />
          Все варианты
        </a>
        <span className="labbar__badge">учения</span>
        <span className="labbar__page">{file.label}</span>
        <nav className="labbar__final-nav" aria-label="Разделы хэндбука">
          <a href={uchensHref()}>Учения</a>
          <a href={finalHref('overview')}>Сборка</a>
        </nav>
      </header>
      <div className="lab__stage">
        <div className="final uc" data-screen="uchens">
          <aside className="final__side uc-side" data-part="sidebar">
            <a className="final__brand" href={uchensHref()}>
              <span className="final__brand-mark">ДИ</span>
              <span>
                <strong>Домашняя империя</strong>
                <small>Хэндбук · Учения</small>
              </span>
            </a>
            <div className="uc-side__search">
              <label className="visually-hidden" htmlFor="uchens-search">
                Поиск по названию
              </label>
              <input
                id="uchens-search"
                type="search"
                value={query}
                placeholder="Поиск по названию…"
                aria-label="Поиск по названию"
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <p className="uc-side__stats">
              Файлов: <strong>{UCHENS.uchens.files}</strong> · MD {UCHENS.uchens.markdown} · JSON{' '}
              {UCHENS.uchens.json} · скриптов {UCHENS.uchens.mjs}
            </p>
            {trimmed ? (
              <UchensSearchResults query={trimmed} currentFileId={file.id} />
            ) : (
              <UchensNavTree currentFileId={file.id} />
            )}
          </aside>

          <main className="final__main" data-part="content">
            <div className="final__scroll v-scroll" key={file.id}>
              <Breadcrumbs
                crumbs={crumbsFor(file)}
                variantId="uchens"
                className="final__crumbs"
                hrefForPage={uchensHref}
              />
              <section
                className="final__hero final__hero--fallback uc-hero"
                data-code={file.ext.toUpperCase() || 'TXT'}
              >
                <div className="final__hero-copy">
                  <p className="final__eyebrow">
                    Учения · {UCHENS_KIND_LABELS[file.kind]}
                  </p>
                  <h1>{file.heading}</h1>
                  <p className="final__hero-meta">
                    <span>{file.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(file.size)}</span>
                    {file.folder ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{file.folder}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </section>
              <div className="final__spread uc-spread">
                <aside className="final__fields uc-fields">
                  <section className="final__context" aria-label="Контекст файла">
                    <header className="final__context-head">
                      <span>Файл</span>
                      <span>{file.ext || 'txt'}</span>
                    </header>
                    <dl className="page-meta">
                      <div className="page-meta__item">
                        <dt>Путь</dt>
                        <dd>{file.folder ? `${file.folder}/${file.name}` : file.name}</dd>
                      </div>
                      <div className="page-meta__item">
                        <dt>Размер</dt>
                        <dd>{formatBytes(file.size)}</dd>
                      </div>
                      <div className="page-meta__item">
                        <dt>Тип</dt>
                        <dd>{UCHENS_KIND_LABELS[file.kind]}</dd>
                      </div>
                    </dl>
                  </section>
                  <LocalToc page={file} scope="uchens-main" className="final__toc" title="В этом файле" />
                </aside>
                <article className="final__article">
                  {file.blocks.length > 0 ? (
                    <DocBody page={file} scope="uchens-main" />
                  ) : (
                    <p className="uc-empty">Файл пуст.</p>
                  )}
                </article>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
