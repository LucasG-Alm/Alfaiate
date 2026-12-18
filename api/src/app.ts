import Fastify, { type FastifyError, type FastifyReply } from 'fastify'
import { openDatabase } from './db.ts'
import { ApiError } from './errors.ts'
import { registerProjects } from './projects.ts'

const httpErrors: Record<number, [code: string, message: string]> = {
  400: ['BAD_JSON', 'O corpo não é um JSON válido.'],
  413: ['TOO_LARGE', 'O conteúdo passa do tamanho permitido.'],
  415: ['UNSUPPORTED_MEDIA', 'Tipo de conteúdo não aceito.'],
}

const notFound = (_req: unknown, reply: FastifyReply) =>
  reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Endereço não encontrado.' } })

export function buildApp({ dbPath }: { dbPath: string }) {
  const db = openDatabase(dbPath)
  // URL malformada não passa pelo setErrorHandler, só por frameworkErrors.
  const app = Fastify({ bodyLimit: 1024 * 1024, frameworkErrors: (_error, req, reply) => notFound(req, reply as FastifyReply) })
  app.addHook('onClose', async () => db.close())
  app.removeContentTypeParser('text/plain')

  app.setErrorHandler((error: FastifyError | ApiError, _req, reply) => {
    if (error instanceof ApiError) {
      return reply.code(error.statusCode).send({ error: { code: error.code, message: error.message } })
    }
    const known = httpErrors[error.statusCode ?? 500]
    if (!known) console.error(error)
    const [code, message] = known ?? ['STORAGE_ERROR', 'Falha interna. Tente de novo.']
    return reply.code(known ? error.statusCode! : 500).send({ error: { code, message } })
  })
  app.setNotFoundHandler(notFound)

  app.get('/api/v1/health', async () => ({ ok: true, apiVersion: 1 }))
  registerProjects(app, db)

  return app
}
