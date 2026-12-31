import { describe, expect, test } from 'vitest'
import {
  CSP_META_CONTENT,
  cspMetaTag,
  resolveBasePath,
} from '../src/domain/build-config'

describe('VITE_BASE_PATH', () => {
  test('пустое значение даёт корень, путь без ведущего / отклоняется', () => {
    expect(resolveBasePath(undefined)).toBe('/')
    expect(resolveBasePath('')).toBe('/')
    expect(resolveBasePath('  ')).toBe('/')
    expect(() => resolveBasePath('home-empire-handbook/')).toThrow(/начинаться с «\/»/u)
    expect(resolveBasePath('https://example.test/app')).toBe('https://example.test/app/')
  })

  test('путь с завершающим / сохраняется, без него — дополняется', () => {
    expect(resolveBasePath('/home-empire-handbook/')).toBe('/home-empire-handbook/')
    expect(resolveBasePath('/home-empire-handbook')).toBe('/home-empire-handbook/')
    expect(resolveBasePath(' /app ')).toBe('/app/')
    expect(() => resolveBasePath('/app path')).toThrow(/пробелы/u)
  })
})

describe('meta-CSP', () => {
  test('содержит ограничительные директивы и инлайн-стили Vite', () => {
    expect(CSP_META_CONTENT).toContain("default-src 'self'")
    expect(CSP_META_CONTENT).toContain("script-src 'self'")
    expect(CSP_META_CONTENT).toContain("style-src 'self' 'unsafe-inline'")
    expect(CSP_META_CONTENT).toContain("object-src 'none'")
    expect(CSP_META_CONTENT).toContain("base-uri 'self'")
    expect(cspMetaTag()).toContain('http-equiv="Content-Security-Policy"')
  })
})
