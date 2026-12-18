import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { buildApp } from '../src/app.ts'
import { defaultDbPath, openDatabase } from '../src/db.ts'

let dir: string
let file: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'alfaiate-'))
  file = join(dir, 'dados', 'alfaiate.sqlite')
})
// Também prova que ninguém deixou o arquivo aberto: no Windows, apagar falharia.
afterEach(() => rmSync(dir, { recursive: true }))

const tables = (db: DatabaseSync) =>
  db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all().map((row) => row.name)
const version = (db: DatabaseSync) => db.prepare('PRAGMA user_version').get()!.user_version

test('R-BD-001 cria pasta, banco e tabelas', () => {
  const db = openDatabase(file)
  expect(tables(db)).toEqual(['assets', 'projects'])
  expect(version(db)).toBe(1)
  db.close()
})

test('R-BD-002 reabrir mantém acentos e bytes', () => {
  const text = JSON.stringify({ name: 'Coração · “Somos Um” 👕', text: 'mas um só corpo\nem Cristo' })
  const bytes = new Uint8Array([0, 255, 137, 80, 0])
  const first = openDatabase(file)
  first.prepare('INSERT INTO projects (id, revision, updatedAt, document) VALUES (?, ?, ?, ?)').run('p1', 1, '2026-12-18T12:00:00Z', text)
  first.prepare('INSERT INTO assets (id, mime, width, height, bytes) VALUES (?, ?, ?, ?, ?)').run('a1', 'image/png', 2, 3, bytes)
  first.close()

  const second = openDatabase(file)
  expect({ ...second.prepare('SELECT * FROM projects').get() }).toEqual({ id: 'p1', revision: 1, updatedAt: '2026-12-18T12:00:00Z', document: text })
  expect({ ...second.prepare('SELECT * FROM assets').get() }).toEqual({ id: 'a1', mime: 'image/png', width: 2, height: 3, bytes })
  second.close()
})

test('R-BD-003 recusa banco mais novo sem alterar', () => {
  file = join(dir, 'novo.sqlite')
  const future = new DatabaseSync(file)
  future.exec("CREATE TABLE futuro (x TEXT); INSERT INTO futuro VALUES ('não apague'); PRAGMA user_version = 99")
  future.close()
  const before = readFileSync(file)
  expect(() => openDatabase(file)).toThrow(/versão 99/)
  expect(readFileSync(file).equals(before)).toBe(true)
})

test('R-BD-004 migração que falha não deixa rastro', () => {
  file = join(dir, 'conflito.sqlite')
  const other = new DatabaseSync(file)
  other.exec('CREATE TABLE assets (x TEXT)') // a 001 cria projects e depois esbarra em assets
  other.close()
  expect(() => openDatabase(file)).toThrow(/already exists/)
  const after = new DatabaseSync(file)
  expect(tables(after)).toEqual(['assets'])
  expect(version(after)).toBe(0)
  after.close()
})

test.each([
  ['projects', ['id', 'revision', 'updatedAt', 'document'], ['p1', 1, '2026-12-18T12:00:00Z', '{}']],
  ['assets', ['id', 'mime', 'width', 'height', 'bytes'], ['a1', 'image/png', 1, 1, new Uint8Array([1])]],
])('R-BD-005 %s não aceita coluna vazia', (table, columns, values) => {
  const db = openDatabase(file)
  const insert = db.prepare(`INSERT INTO ${table} (${columns.join()}) VALUES (${columns.map(() => '?').join()})`)
  columns.forEach((column, i) => {
    expect(() => insert.run(...values.map((value, j) => (i === j ? null : value)))).toThrow(`NOT NULL constraint failed: ${table}.${column}`)
  })
  insert.run(...values)
  db.close()
})

test('R-BD-006 recusa arquivo que não é banco sem alterar', () => {
  file = join(dir, 'foto.sqlite')
  const content = 'isto não é um banco '.repeat(100)
  writeFileSync(file, content)
  expect(() => openDatabase(file)).toThrow(/not a database/)
  expect(readFileSync(file, 'utf8')).toBe(content)
})

test('R-BD-007 caminho padrão fica na raiz do projeto', () => {
  expect(defaultDbPath).toBe(resolve(import.meta.dirname, '../../dados/alfaiate.sqlite'))
})

test('R-BD-008 encerrar a API libera o arquivo', async () => {
  const app = buildApp({ dbPath: file })
  await app.ready()
  expect(existsSync(file)).toBe(true)
  await app.close()
  renameSync(file, `${file}.movido`) // no Windows falha se o banco seguir aberto
})
