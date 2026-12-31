import { Component, type ErrorInfo, type ReactNode } from 'react'

export interface ErrorBoundaryProps {
  children: ReactNode
  /** Меняется при смене маршрута/экрана: сбрасывает состояние ошибки. */
  resetKey?: string
  title?: string
  /** Для тестов: по умолчанию перезагружает страницу. */
  reloadPage?: () => void
}

interface ErrorBoundaryState {
  error: unknown
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Неизвестная ошибка'
}

/**
 * Граница ошибок публичного сайта: вместо пустого `#root` показывает
 * сообщение и два пути восстановления — сброс/повтор и перезагрузку.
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
    this.setState({ error: null })
  }

  private readonly reload = (): void => {
    if (this.props.reloadPage) this.props.reloadPage()
    else window.location.reload()
  }

  override render(): ReactNode {
    if (this.state.error === null) return this.props.children
    const title = this.props.title ?? 'Страница не открылась'
    return (
      <div className="error-screen" role="alert">
        <div className="error-screen__panel">
          <p className="error-screen__eyebrow">Хэндбук</p>
          <h1 className="error-screen__title">{title}</h1>
          <p className="error-screen__message">
            Произошла ошибка при показе страницы. Можно попробовать ещё раз или перезагрузить
            страницу; закладки и адрес при этом сохранятся.
          </p>
          <p className="error-screen__detail">{messageOf(this.state.error)}</p>
          <div className="error-screen__actions">
            <button type="button" className="error-screen__button" onClick={this.retry}>
              Повторить
            </button>
            <button type="button" className="error-screen__button" onClick={this.reload}>
              Перезагрузить страницу
            </button>
            <a className="error-screen__link" href="#/">
              На главную
            </a>
          </div>
        </div>
      </div>
    )
  }
}
