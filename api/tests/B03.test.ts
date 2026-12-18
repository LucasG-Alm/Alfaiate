import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { buildApp } from '../src/app.ts'
import { openDatabase } from '../src/db.ts'

const example = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../contracts/examples/${name}.json`, import.meta.url), 'utf8'))
const luz = { ...example('luz'), name: 'Coração · “Somos Um” 👕' }
const misto = example('misto')

let dir: string
let file: string
let app: ReturnType<typeof buildApp>
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'alfaiate-'))
  file = join(dir, 'teste.sqlite')
  app = buildApp({ dbPath: file })
})
afterEach(async () => {
  vi.useRealTimers()
  await app.close()
  rmSync(dir, { recursive: true })
})

const create = (payload: object) => app.inject({ method: 'POST', url: '/api/v1/projects', payload })
const list = async () => (await app.inject('/api/v1/projects')).json()

function addAssets(...ids: string[]) {
  const db = openDatabase(file)
  for (const id of ids) {
    db.prepare('INSERT INTO assets (id, mime, width, height, bytes) VALUES (?, ?, ?, ?, ?)').run(id, 'image/png', 1, 1, new Uint8Array([1]))
  }
  db.close()
}

test('R-PRJ-001 cria com revisão 1 e documento idêntico', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T12:00:00Z') })
  const res = await create(luz)
  expect(res.statusCode).toBe(201)
  expect(res.json()).toEqual({
    id: expect.stringMatching(/^[a-zA-Z0-9_-]{1,64}$/),
    revision: 1,
    updatedAt: '2026-12-18T12:00:00.000Z',
    document: luz,
  })
})

test('R-PRJ-002 documento igual vira outro projeto', async () => {
  const [a, b] = [(await create(luz)).json(), (await create(luz)).json()]
  expect(a.id).not.toBe(b.id)
  expect((await list()).items).toHaveLength(2)
})

test('R-PRJ-003 reabre igual depois de reiniciar', async () => {
  const created = (await create(luz)).json()
  await app.close()
  app = buildApp({ dbPath: file })
  const res = await app.inject(`/api/v1/projects/${created.id}`)
  expect(res.statusCode).toBe(200)
  expect(res.json()).toEqual(created)
})

test('R-PRJ-004 projeto inexistente', async () => {
  const res = await app.inject('/api/v1/projects/nao-existe')
  expect(res.statusCode).toBe(404)
  // A mensagem separa este 404 do de rota inexistente.
  expect(res.json().error).toEqual({ code: 'NOT_FOUND', message: 'Projeto não encontrado.' })
})

test('R-PRJ-005 lista do mais recente ao mais antigo', async () => {
  expect(await list()).toEqual({ items: [] })
  vi.useFakeTimers({ toFake: ['Date'] })
  const at = async (time: string, name: string) => {
    vi.setSystemTime(new Date(time))
    const { id, revision, updatedAt } = (await create({ ...luz, name })).json()
    return { id, name, revision, updatedAt }
  }
  const middle = [await at('2026-12-18T12:00:00Z', 'B'), await at('2026-12-18T12:00:00Z', 'C'), await at('2026-12-18T12:00:00Z', 'D')]
  const newest = await at('2026-12-19T12:00:00Z', 'nova')
  const oldest = await at('2026-12-17T12:00:00Z', 'antiga')
  middle.sort((a, b) => (a.id < b.id ? -1 : 1))
  expect(await list()).toEqual({ items: [newest, ...middle, oldest] })
})

test.each([
  ['referência', ['padrao', 'simbolo'], 'foto'],
  ['fundo', ['foto', 'simbolo'], 'padrao'],
  ['camada', ['foto', 'padrao'], 'simbolo'],
])('R-PRJ-006 recusa imagem ausente: %s', async (_use, present, missing) => {
  addAssets(...present)
  const res = await create(misto)
  expect(res.statusCode).toBe(422)
  expect(res.json().error.code).toBe('MISSING_ASSET')
  expect(res.json().error.message).toContain(missing)
  expect((await list()).items).toEqual([])
})

test('R-PRJ-006 aceita quando todas as imagens existem', async () => {
  addAssets('foto', 'padrao', 'simbolo')
  const res = await create(misto)
  expect(res.statusCode).toBe(201)
  expect(res.json().document).toEqual(misto)
})

test('R-PRJ-007 documento inválido não é gravado', async () => {
  const res = await create(example('invalido'))
  expect(res.statusCode).toBe(422)
  expect(res.json().error.code).toBe('INVALID_DOCUMENT')
  expect((await list()).items).toEqual([])
})
