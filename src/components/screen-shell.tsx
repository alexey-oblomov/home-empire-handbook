import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

/** Скрытый live-регион для объявления смены раздела/файла. */
export function ScreenStatus({ message }: { message: string }): ReactNode {
  return (
    <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  )
}

/**
 * Единый каркас фокуса для ленивых экранов: при первом монтировании и
 * смене ключа переводит фокус на `h1` внутри контейнера и объявляет переход.
 */
export function useScreenFocus(
  key: string,
  heading: string,
  prefix: string,
  containerRef: RefObject<HTMLElement | null>,
): string {
  const previousKey = useRef<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    if (previousKey.current === key) return
    previousKey.current = key
    setAnnouncement(`${prefix}: ${heading}`)
    containerRef.current?.querySelector<HTMLElement>('h1')?.focus()
  }, [key, heading, prefix, containerRef])

  return announcement
}
