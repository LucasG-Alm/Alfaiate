import { existsSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { buildApp } from '../src/app.ts'
import { validateDocument } from '../src/document.ts'

const url = (name: string) => new URL(`../../contracts/examples/${name}.json`, import.meta.url)
const example = (name: string) => JSON.parse(readFileSync(url(name), 'utf8'))

let app: ReturnType<typeof buildApp>
beforeEach(() => {
  app = buildApp({ dbPath: ':memory:' })
  // Rotas só de teste: exercitam validação e erros por HTTP antes de existir POST /projects (B03).
  app.post('/probe', async (req) => validateDocument(req.body))
  app.get('/boom', async () => { throw new Error('falha em C:\\segredo\\data.sqlite') })
})
afterEach(() => app.close())

const post = (payload: unknown) =>
  app.inject({ method: 'POST', url: '/probe', headers: { 'content-type': 'application/json' }, payload: JSON.stringify(payload) })

test('R-API-001 health', async () => {
  const res = await app.inject('/api/v1/health')
  expect(res.statusCode).toBe(200)
  expect(res.json()).toEqual({ ok: true, apiVersion: 1 })
})

// somos-1.json fica fora do repositório público; num clone limpo o caso é pulado, não falha.
for (const name of ['luz', 'misto', 'somos-1']) {
  test.skipIf(!existsSync(url(name)))(`R-API-002 aceita ${name} sem alterar`, async () => {
    const res = await post(example(name))
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(example(name))
  })
}

const luz = example('luz')
const titulo = luz.layers[0]
const invalid: [string, unknown][] = [
  ['R-API-003 tamanho XX', example('invalido')],
  ['R-API-003 campo extra', { ...luz, extra: true }],
  ['R-API-003 número como texto', { ...luz, layers: [{ ...titulo, x: '0.5' }] }],
  ['R-API-003 corpo que não é objeto', []],
  ['R-API-004 nome em branco', { ...luz, name: '   ' }],
  ['R-API-004 texto em branco', { ...luz, layers: [{ ...titulo, text: ' \n ' }] }],
  ['R-API-005 IDs repetidos', { ...luz, layers: [titulo, { ...titulo, text: 'OUTRO' }] }],
]
test.each(invalid)('%s', async (_name, doc) => {
  const res = await post(doc)
  expect(res.statusCode).toBe(422)
  expect(res.json().error.code).toBe('INVALID_DOCUMENT')
  expect(res.json().error.message).toBeTruthy()
})

test.each([
  ['R-API-006 malformado', 'application/json', '{"a":', 400, 'BAD_JSON'],
  ['R-API-006 vazio', 'application/json', '', 400, 'BAD_JSON'],
  ['R-API-007 grande demais', 'application/json', JSON.stringify('a'.repeat(1024 * 1024)), 413, 'TOO_LARGE'],
  ['R-API-008 tipo não aceito', 'application/xml', '<a/>', 415, 'UNSUPPORTED_MEDIA'],
  ['R-API-008 texto puro', 'text/plain', 'oi', 415, 'UNSUPPORTED_MEDIA'],
])('%s', async (_name, type, payload, status, code) => {
  const res = await app.inject({ method: 'POST', url: '/probe', headers: { 'content-type': type }, payload })
  expect(res.statusCode).toBe(status)
  expect(res.json().error.code).toBe(code)
})

test.each(['/api/v1/nada', '/api/v1/%zz'])('R-API-009 endereço inexistente ou malformado: %s', async (address) => {
  const res = await app.inject(address)
  expect(res.statusCode).toBe(404)
  expect(res.json().error.code).toBe('NOT_FOUND')
})

test('R-API-010 erro interno não vaza detalhes', async () => {
  const res = await app.inject('/boom')
  expect(res.statusCode).toBe(500)
  expect(res.json().error.code).toBe('STORAGE_ERROR')
  expect(res.body).not.toContain('segredo')
})

const imagem = example('misto').layers.find((layer: { kind: string }) => layer.kind === 'image')
test.each([['texto', titulo], ['imagem', imagem]])('R-API-011 erro aponta o campo da camada de %s', async (_kind, layer) => {
  const res = await post({ ...luz, layers: [{ ...layer, x: 5 }] })
  expect(res.statusCode).toBe(422)
  expect(res.json().error.message).toContain('/layers/0/x')
})
