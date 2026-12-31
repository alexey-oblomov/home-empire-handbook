import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cspMetaTag, resolveBasePath } from './src/domain/build-config'

// GitHub Pages публикует проект в подпапке репозитория; локально оставляем корень.
const base = resolveBasePath(process.env['VITE_BASE_PATH'])

export default defineConfig({
  base,
  plugins: [
    react(),
    {
      name: 'handbook-csp',
      apply: 'build',
      transformIndexHtml(html: string) {
        return html.replace('</head>', `    ${cspMetaTag()}\n  </head>`)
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
