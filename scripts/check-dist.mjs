#!/usr/bin/env node
/**
 * check-dist.mjs — проверка собранного `dist` после `vite build`:
 * бюджет стартового JS и ленивых чанков, modulepreload домашнего чанка,
 * оптимизированный арт и корректная meta-CSP.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkDist, normalizeBasePath } from './lib/project-checks.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const base = normalizeBasePath(process.env['VITE_BASE_PATH'])
const issues = checkDist(APP_ROOT, { base })
if (issues.length > 0) {
  for (const issue of issues) console.error(issue)
  process.exit(1)
}
console.log('dist: стартовый JS и ленивые чанки в бюджете, modulepreload есть, арт оптимизирован, CSP корректен')
