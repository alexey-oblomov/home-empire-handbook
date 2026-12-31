import { useCallback, useEffect, useRef, useState } from 'react'

export interface DetailsState {
  isOpen: (key: string, active: boolean) => boolean
  setOpen: (key: string, open: boolean) => void
}

/**
 * Управляемое состояние `<details>` с автоматическим раскрытием активной
 * ветки при смене страницы и сохранением ручных переключений остальных.
 */
export function useDetailsState(resetKey: string, activeKeys: readonly string[]): DetailsState {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const previousActive = useRef<readonly string[]>([])
  const activeRef = useRef<readonly string[]>(activeKeys)
  activeRef.current = activeKeys

  useEffect(() => {
    const currentActive = activeRef.current
    setOverrides((previous) => {
      let changed = false
      const next = { ...previous }
      for (const key of previousActive.current) {
        if (!currentActive.includes(key) && key in next) {
          delete next[key]
          changed = true
        }
      }
      for (const key of currentActive) {
        if (key in next) {
          delete next[key]
          changed = true
        }
      }
      return changed ? next : previous
    })
    previousActive.current = currentActive
  }, [resetKey])

  const isOpen = useCallback(
    (key: string, active: boolean) => overrides[key] ?? active,
    [overrides],
  )
  const setOpen = useCallback((key: string, open: boolean) => {
    setOverrides((previous) => (previous[key] === open ? previous : { ...previous, [key]: open }))
  }, [])

  return { isOpen, setOpen }
}
