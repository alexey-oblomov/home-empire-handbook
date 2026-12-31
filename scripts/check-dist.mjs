#!/usr/bin/env node
/**
 * check-dist.mjs — проверка собранного `dist` после `vite build`:
 * бюджет стартового JS, оптимизированный арт и наличие CSP.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkDist } from './lib/project-checks.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const issues = checkDist(APP_ROOT)
if (issues.length > 0) {
  for (const issue of issues) console.error(issue)
  process.exit(1)
}
console.log('dist: стартовый JS в бюджете, арт оптимизирован, CSP на месте')
