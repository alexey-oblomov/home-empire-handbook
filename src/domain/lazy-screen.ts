import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

function isComponent<Props>(value: unknown): value is ComponentType<Props> {
  return typeof value === 'function'
}

/**
 * Создаёт ленивый экран с понятной ошибкой, если модуль не вернул компонент.
 * Исходная ошибка сети/загрузки не маскируется: она уходит в границу ошибок
 * как есть, а при повторе App пересоздаёт загрузчик новым вызовом `lazy`.
 */
export function createLazyScreen<Props, Module>(
  label: string,
  load: () => Promise<Module>,
  pick: (module: Module) => unknown,
): LazyExoticComponent<ComponentType<Props>> {
  return lazy(() =>
    load().then((loaded) => {
      let candidate: unknown
      try {
        candidate = pick(loaded)
      } catch (error) {
        throw new Error(`Не удалось загрузить «${label}»: модуль не вернул компонент`, {
          cause: error,
        })
      }
      if (!isComponent<Props>(candidate)) {
        throw new Error(`Не удалось загрузить «${label}»: модуль не вернул компонент`)
      }
      return { default: candidate }
    }),
  )
}
