import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const defaultDbPath = resolve(import.meta.dirname, '../../dados/alfaiate.sqlite')

// A posição na lista é a versão do banco: só acrescentar no fim, nunca editar uma migração já publicada.
const migrations = ['001.sql'].map((name) => readFileSync(resolve(import.meta.dirname, '../migrations', name), 'utf8'))

export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  // Sem WAL de propósito: a pasta é sincronizada pelo OneDrive, e um arquivo único é mais seguro de copiar.
  const db = new DatabaseSync(path, { timeout: 5000 })
  try {
    migrate(db)
    return db
  } catch (error) {
    db.close() // fechar também desfaz a transação aberta
    throw error
  }
}

function migrate(db: DatabaseSync) {
  // IMMEDIATE: se dois serviços abrirem juntos, o segundo espera e já encontra o banco migrado.
  db.exec('BEGIN IMMEDIATE')
  const current = Number(db.prepare('PRAGMA user_version').get()!.user_version)
  if (current > migrations.length) {
    throw new Error(`O banco está na versão ${current}, mais nova que a deste programa (${migrations.length}). Atualize o Alfaiate.`)
  }
  for (const sql of migrations.slice(current)) db.exec(sql)
  if (current < migrations.length) db.exec(`PRAGMA user_version = ${migrations.length}`)
  db.exec('COMMIT')
}
