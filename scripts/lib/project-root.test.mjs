import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseEnv, projectFile, resolveProjectRoot } from './project-root.mjs'

test('parseEnv читает KEY=VALUE, комментарии и кавычки', () => {
  const env = parseEnv('# комментарий\nPROJECT_ROOT="C:/vault/project"\nEMPTY=\nA=1\n')
  assert.deepEqual(env, { PROJECT_ROOT: 'C:/vault/project', EMPTY: '', A: '1' })
})

test('resolveProjectRoot: env, .env, пустое значение и отсутствие каталога', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-root-'))
  const project = path.join(dir, 'project')
  fs.mkdirSync(project)
  fs.writeFileSync(path.join(dir, '.env'), `PROJECT_ROOT=${project}\n`, 'utf8')
  assert.equal(resolveProjectRoot({}, { appRoot: dir }), path.resolve(project))
  assert.equal(
    resolveProjectRoot({ PROJECT_ROOT: project }, { appRoot: dir }),
    path.resolve(project),
  )
  assert.throws(() => resolveProjectRoot({ PROJECT_ROOT: '  ' }, { appRoot: dir }), /PROJECT_ROOT пуст/u)
  assert.throws(
    () => resolveProjectRoot({}, { appRoot: fs.mkdtempSync(path.join(os.tmpdir(), 'handbook-root-empty-')) }),
    /PROJECT_ROOT не задан/u,
  )
  assert.throws(
    () => resolveProjectRoot({ PROJECT_ROOT: path.join(dir, 'missing') }, { appRoot: dir }),
    /не найден или не каталог/u,
  )
})

test('projectFile не выпускает за пределы корня', () => {
  const root = path.resolve('/tmp/project')
  assert.equal(projectFile('docs/a.md', root), path.join(root, 'docs', 'a.md'))
  assert.throws(() => projectFile('../secret', root), /без «..»/u)
  assert.throws(() => projectFile('/abs', root), /относительным/u)
  assert.throws(() => projectFile('', root), /пуст/u)
  assert.throws(() => projectFile('a.md', ''), /не задан корень/u)
})
