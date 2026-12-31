#!/usr/bin/env node
/**
 * check-project.mjs — гигиена «Хэндбука» без вольта (для CI и локально).
 * Код 1 при любой ошибке.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runHygieneChecks } from './lib/project-checks.mjs'

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const issues = runHygieneChecks(APP_ROOT)
if (issues.length > 0) {
  for (const issue of issues) console.error(issue)
  process.exit(1)
}
console.log('Гигиена проекта: манифесты, арт, workflows, секреты, кегль и метаданные в порядке')
