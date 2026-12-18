import { buildApp } from './app.ts'
import { defaultDbPath } from './db.ts'

// Só a própria máquina: nunca expor à rede.
console.log(await buildApp({ dbPath: defaultDbPath }).listen({ host: '127.0.0.1', port: 4310 }))
