import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { ErrorBoundary } from '../src/components/ErrorBoundary'

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('Сломанный рендер')
  return <p>Всё показано</p>
}

describe('граница ошибок публичного сайта', () => {
  test('ошибка рендера показывает role=alert с сообщением и действиями', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <ErrorBoundary title="Раздел не открылся">
        <Boom shouldThrow />
      </ErrorBoundary>,
    )
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Раздел не открылся')
    expect(alert.textContent).toContain('Сломанный рендер')
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Перезагрузить страницу' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'На главную' })).toHaveAttribute('href', '#/')
    consoleError.mockRestore()
  })

  test('«Повторить» сбрасывает ошибку, если рендер снова успешен', async () => {
    const user = userEvent.setup()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let shouldThrow = true
    function Flaky() {
      if (shouldThrow) throw new Error('Временная ошибка')
      return <p>Восстановлено</p>
    }
    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    )
    shouldThrow = false
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByText('Восстановлено')).toBeInTheDocument()
    consoleError.mockRestore()
  })

  test('ошибка ленивого чанка: понятный текст, retry скрыт без onRetry, с onRetry вызывает пересоздание', async () => {
    const user = userEvent.setup()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const chunkError = new Error('Failed to fetch dynamically imported module: /assets/FinalLab.js')
    function BrokenChunk(): never {
      throw chunkError
    }
    const view = render(
      <ErrorBoundary>
        <BrokenChunk />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert').textContent).toContain('Не удалось загрузить раздел')
    expect(screen.getByRole('alert').textContent).toContain('Failed to fetch')
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Перезагрузить страницу' })).toBeInTheDocument()
    view.unmount()

    const onRetry = vi.fn()
    render(
      <ErrorBoundary onRetry={onRetry}>
        <BrokenChunk />
      </ErrorBoundary>,
    )
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    consoleError.mockRestore()
  })

  test('«Перезагрузить страницу» вызывает перезагрузку, а resetKey сбрасывает ошибку', async () => {
    const user = userEvent.setup()
    const reload = vi.fn()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const view = render(
      <ErrorBoundary reloadPage={reload} resetKey="one">
        <Boom shouldThrow />
      </ErrorBoundary>,
    )
    await user.click(screen.getByRole('button', { name: 'Перезагрузить страницу' }))
    expect(reload).toHaveBeenCalledTimes(1)

    view.rerender(
      <ErrorBoundary reloadPage={reload} resetKey="two">
        <Boom shouldThrow={false} />
      </ErrorBoundary>,
    )
    await waitFor(() => expect(screen.getByText('Всё показано')).toBeInTheDocument())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    consoleError.mockRestore()
  })
})
