import { readFileSync } from 'node:fs'
import { Ajv, type ErrorObject } from 'ajv'
import { ApiError } from './errors.ts'

// Só os campos que a API lê; o formato completo é o do schema do contrato.
export interface ShirtDocument {
  name: string
  referenceId: string | null
  allOver: { assetId: string } | null
  layers: ({ id: string; kind: 'text'; text: string } | { id: string; kind: 'image'; assetId: string })[]
}

const schema = JSON.parse(readFileSync(new URL('../../contracts/project.schema.json', import.meta.url), 'utf8'))
const matchesSchema = new Ajv({ coerceTypes: false, removeAdditional: false, useDefaults: false }).compile<ShirtDocument>(schema)

const invalid = (message: string) => new ApiError(422, 'INVALID_DOCUMENT', message)

// Camada inválida gera erros das duas variantes do oneOf (0 = texto, 1 = imagem); mostra o da variante certa.
function relevantError(doc: unknown, errors: ErrorObject[]) {
  const index = errors[0]?.instancePath.match(/^\/layers\/(\d+)/)?.[1]
  const isImage = index !== undefined && (doc as ShirtDocument).layers[Number(index)]?.kind === 'image'
  return (isImage && errors.find((error) => error.schemaPath.includes('/oneOf/1/'))) || errors[0]
}

export function validateDocument(doc: unknown): ShirtDocument {
  if (!matchesSchema(doc)) {
    const error = relevantError(doc, matchesSchema.errors ?? [])
    throw invalid(`Documento inválido em ${error?.instancePath || '/'}: ${error?.message}`)
  }
  if (!doc.name.trim()) throw invalid('O nome da camisa está em branco.')
  const ids = new Set<string>()
  for (const layer of doc.layers) {
    if (ids.has(layer.id)) throw invalid(`ID de camada repetido: ${layer.id}`)
    ids.add(layer.id)
    if (layer.kind === 'text' && !layer.text.trim()) throw invalid(`O texto da camada ${layer.id} está em branco.`)
  }
  return doc
}
