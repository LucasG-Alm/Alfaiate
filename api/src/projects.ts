import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { FastifyInstance } from 'fastify'
import { validateDocument, type ShirtDocument } from './document.ts'
import { ApiError } from './errors.ts'

interface ProjectRow { id: string; revision: number; updatedAt: string; document: string }

const envelope = (row: ProjectRow) => ({ ...row, document: JSON.parse(row.document) as ShirtDocument })

function requireAssets(db: DatabaseSync, doc: ShirtDocument) {
  const ids = [doc.referenceId, doc.allOver?.assetId, ...doc.layers.map((layer) => (layer.kind === 'image' ? layer.assetId : null))]
  const exists = db.prepare('SELECT 1 FROM assets WHERE id = ?')
  for (const id of ids) {
    if (id && !exists.get(id)) throw new ApiError(422, 'MISSING_ASSET', `Imagem não encontrada: ${id}`)
  }
}

export function registerProjects(app: FastifyInstance, db: DatabaseSync) {
  app.post('/api/v1/projects', async (req, reply) => {
    const doc = validateDocument(req.body)
    requireAssets(db, doc)
    const row: ProjectRow = { id: randomUUID(), revision: 1, updatedAt: new Date().toISOString(), document: JSON.stringify(doc) }
    db.prepare('INSERT INTO projects (id, revision, updatedAt, document) VALUES (?, ?, ?, ?)').run(row.id, row.revision, row.updatedAt, row.document)
    return reply.code(201).send(envelope(row))
  })

  app.get('/api/v1/projects', async () => ({
    items: db.prepare("SELECT id, document ->> '$.name' AS name, revision, updatedAt FROM projects ORDER BY updatedAt DESC, id").all(),
  }))

  app.get<{ Params: { id: string } }>('/api/v1/projects/:id', async (req) => {
    const row = db.prepare('SELECT id, revision, updatedAt, document FROM projects WHERE id = ?').get(req.params.id)
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Projeto não encontrado.')
    return envelope(row as unknown as ProjectRow)
  })
}
