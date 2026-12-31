import { useEffect, useState, type ReactNode } from 'react'

export const LOADING_TIMEOUT_MS = 12000

export interface LoadingScreenProps {
  onRetry?: () => void
  /** Для тестов: по умолчанию перезагружает страницу. */
  reloadPage?: () => void
  timeoutMs?: number
}

/**
 * Заглушка ленивого экрана: скелет и прогресс загрузки. Если чанк не
 * пришёл за отведённое время, появляются выполнимые действия — повторить
 * загрузку (пересоздать загрузчик) или перезагрузить страницу.
 */
export function LoadingScreen({
  onRetry,
  reloadPage,
  timeoutMs = LOADING_TIMEOUT_MS,
}: LoadingScreenProps): ReactNode {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), timeoutMs)
    return () => window.clearTimeout(timer)
  }, [timeoutMs])

  const reload = (): void => {
    if (reloadPage) reloadPage()
    else window.location.reload()
  }

  return (
    <div className="loading-screen">
      <div className="loading-screen__skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p className="loading-screen__text" role="status" aria-live="polite">
        {slow ? 'Раздел загружается дольше обычного.' : 'Загрузка раздела…'}
      </p>
      {slow ? (
        <div className="loading-screen__actions">
          {onRetry ? (
            <button type="button" className="loading-screen__button" onClick={onRetry}>
              Повторить
            </button>
          ) : null}
          <button
            type="button"
            className="loading-screen__button loading-screen__button--primary"
            onClick={reload}
          >
            Перезагрузить страницу
          </button>
        </div>
      ) : null}
    </div>
  )
}
