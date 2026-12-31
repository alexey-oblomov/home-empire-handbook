import { describe, expect, test } from 'vitest'
import {
  CSP_META_CONTENT,
  cspMetaTag,
  findDynamicChunkFile,
  injectHeadTags,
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
    expect(CSP_META_CONTENT).not.toContain("script-src 'self' 'unsafe-inline'")
    expect(CSP_META_CONTENT).toContain("style-src 'self' 'unsafe-inline'")
    expect(CSP_META_CONTENT).toContain("object-src 'none'")
    expect(CSP_META_CONTENT).toContain("base-uri 'self'")
    expect(CSP_META_CONTENT).toContain("form-action 'none'")
    expect(cspMetaTag()).toContain('http-equiv="Content-Security-Policy"')
  })

  test('injectHeadTags ставит CSP первым в head — до script и link', () => {
    const html =
      '<html><head><meta charset="utf-8"><script type="module" src="/assets/index.js"></script><link rel="stylesheet" href="/assets/index.css"></head></html>'
    const result = injectHeadTags(html, [cspMetaTag()])
    expect(result.indexOf('Content-Security-Policy')).toBeGreaterThan(-1)
    expect(result.indexOf('Content-Security-Policy')).toBeLessThan(result.indexOf('<script'))
    expect(result.indexOf('Content-Security-Policy')).toBeLessThan(result.indexOf('<link'))
    expect(injectHeadTags('<html></html>', [cspMetaTag()])).toBe('<html></html>')
  })

  test('findDynamicChunkFile находит чанк FinalLab по facadeModuleId', () => {
    const bundle = {
      'index-abc.js': { type: 'chunk', fileName: 'index-abc.js', facadeModuleId: '/app/src/app.tsx' },
      'FinalLab-x.js': {
        type: 'chunk',
        fileName: 'FinalLab-x.js',
        facadeModuleId: '/app/src/final/FinalLab.tsx',
      },
      'style.css': { type: 'asset', fileName: 'style.css' },
    }
    expect(findDynamicChunkFile(bundle, '/src/final/FinalLab.tsx')).toBe('FinalLab-x.js')
    expect(findDynamicChunkFile(bundle, '/src/final/Other.tsx')).toBeNull()
    expect(findDynamicChunkFile(undefined, '/src/final/FinalLab.tsx')).toBeNull()
  })
})
