import { act, fireEvent, render, screen } from '@testing-library/react'
import { Suspense, type ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { LoadingScreen, LOADING_TIMEOUT_MS } from '../src/components/LoadingScreen'
import { ErrorBoundary } from '../src/components/ErrorBoundary'
import { createLazyScreen } from '../src/domain/lazy-screen'

afterEach(() => {
  vi.useRealTimers()
})

describe('заглушка загрузки ленивого экрана', () => {
  test('сначала показывает прогресс, по таймауту — «Повторить» и «Перезагрузить»', async () => {
    vi.useFakeTimers()
    const onRetry = vi.fn()
    const reloadPage = vi.fn()
    render(<LoadingScreen onRetry={onRetry} reloadPage={reloadPage} />)
    expect(screen.getByText('Загрузка раздела…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Перезагрузить страницу' })).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOADING_TIMEOUT_MS)
    })
    expect(screen.getByText('Раздел загружается дольше обычного.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Перезагрузить страницу' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  test('без onRetry оставляет только перезагрузку', async () => {
    vi.useFakeTimers()
    render(<LoadingScreen reloadPage={() => undefined} timeoutMs={10} />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Перезагрузить страницу' })).toBeInTheDocument()
  })
})

describe('загрузчик ленивого экрана', () => {
  test('показывает компонент, а отказ импорта передаёт исходную ошибку в границу', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const Good = createLazyScreen<
      { text: string },
      { Screen: (props: { text: string }) => ReactNode }
    >(
      'хороший',
      async () => ({ Screen: ({ text }) => <p>{text}</p> }),
      (module) => module.Screen,
    )
    const goodView = render(
      <Suspense fallback={<p>…</p>}>
        <Good text="Готово" />
      </Suspense>,
    )
    expect(await screen.findByText('Готово')).toBeInTheDocument()
    goodView.unmount()

    const Broken = createLazyScreen<Record<string, never>, Record<string, unknown>>(
      'сломанный',
      async () => {
        throw new Error('Failed to fetch dynamically imported module: FinalLab.js')
      },
      (module) => module['Screen'],
    )
    const brokenView = render(
      <ErrorBoundary>
        <Suspense fallback={<p>…</p>}>
          <Broken />
        </Suspense>
      </ErrorBoundary>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to fetch dynamically imported module: FinalLab.js',
    )
    brokenView.unmount()
    const UndefinedModule = createLazyScreen<Record<string, never>, unknown>(
      'без модуля',
      async () => undefined,
      (module) => (module as Record<string, unknown>)['Screen'],
    )
    const undefinedView = render(
      <ErrorBoundary>
        <Suspense fallback={<p>…</p>}>
          <UndefinedModule />
        </Suspense>
      </ErrorBoundary>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('модуль не вернул компонент')
    undefinedView.unmount()
    consoleError.mockRestore()
  })
})
