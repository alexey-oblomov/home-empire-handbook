import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {
  cspMetaTag,
  findDynamicChunkFile,
  injectHeadTags,
  resolveBasePath,
} from './src/domain/build-config'

// GitHub Pages публикует проект в подпапке репозитория; локально оставляем корень.
const base = resolveBasePath(process.env['VITE_BASE_PATH'])

export default defineConfig({
  base,
  plugins: [
    react(),
    {
      name: 'handbook-html-head',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          const tags = [cspMetaTag()]
          const homeChunk = findDynamicChunkFile(
            ctx.bundle as Record<string, unknown> | undefined,
            '/src/final/FinalLab.tsx',
          )
          if (homeChunk) {
            tags.push(`<link rel="modulepreload" crossorigin href="${base}${homeChunk}">`)
          }
          return injectHeadTags(html, tags)
        },
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5230,
    strictPort: true,
    watch: {
      // Vitest и pnpm пишут временные каталоги; на Windows watcher на них падает с EBUSY.
      ignored: [
        '**/tests/**',
        '**/coverage/**',
        '**/test-results/**',
        '**/dist/**',
        '**/node_modules/**',
        '**/.pnpm-store/**',
        '**/.*.tmpdir/**',
        '**/.*.tmpdir',
        '**/.tmp-*/**',
        '**/.tmpdir/**',
      ],
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 5230,
    strictPort: true,
  },
  build: {
    target: 'es2022',
  },
})
