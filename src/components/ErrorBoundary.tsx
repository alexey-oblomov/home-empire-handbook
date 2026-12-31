import { Component, type ErrorInfo, type ReactNode } from 'react'

export interface ErrorBoundaryProps {
  children: ReactNode
  /** Меняется при смене маршрута/экрана: сбрасывает состояние ошибки. */
  resetKey?: string
  title?: string
  /** Для тестов: по умолчанию перезагружает страницу. */
  reloadPage?: () => void
  /** Пересоздаёт загрузчик ленивого экрана перед повтором. */
  onRetry?: () => void
}

interface ErrorBoundaryState {
  error: unknown
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Неизвестная ошибка'
}

/** Ошибка сети/загрузки динамического модуля, а не ошибка рендера. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  return /dynamically imported module|module script failed|Loading chunk|ChunkLoadError|не удалось загрузить/iu.test(
    message,
  )
}

function friendlyMessage(error: unknown): string {
  if (isChunkLoadError(error)) {
    return 'Не удалось загрузить раздел. Проверьте подключение к сети и попробуйте ещё раз.'
  }
  return 'Не удалось показать страницу. Попробуйте повторить или перезагрузить приложение.'
}

/**
 * Граница ошибок публичного сайта: вместо пустого `#root` показывает
 * понятное сообщение, основное действие «Перезагрузить страницу» и
 * второстепенное «Повторить» (если повтор выполним).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Ошибка рендера «Хэндбука»:', error, info.componentStack)
  }

  override componentDidUpdate(previous: ErrorBoundaryProps): void {
    if (previous.resetKey !== this.props.resetKey && this.state.error !== null) {
      this.setState({ error: null })
    }
  }

  private readonly retry = (): void => {
    this.props.onRetry?.()
    this.setState({ error: null })
  }

  private readonly reload = (): void => {
    if (this.props.reloadPage) this.props.reloadPage()
    else window.location.reload()
  }

  override render(): ReactNode {
    if (this.state.error === null) return this.props.children
    const error = this.state.error
    const title = this.props.title ?? 'Страница не открылась'
    const canRetry = this.props.onRetry !== undefined || !isChunkLoadError(error)
    return (
      <div className="error-screen" role="alert">
        <div className="error-screen__panel">
          <p className="error-screen__eyebrow">Хэндбук</p>
          <h1 className="error-screen__title">{title}</h1>
          <p className="error-screen__message">{friendlyMessage(error)}</p>
          <p className="error-screen__detail">Техническая деталь: {messageOf(error)}</p>
          <div className="error-screen__actions">
            <button
              type="button"
              className="error-screen__button error-screen__button--primary"
              onClick={this.reload}
            >
              Перезагрузить страницу
            </button>
            {canRetry ? (
              <button type="button" className="error-screen__button" onClick={this.retry}>
                Повторить
              </button>
            ) : null}
            <a className="error-screen__link" href="#/">
              На главную
            </a>
          </div>
        </div>
      </div>
    )
  }
}
