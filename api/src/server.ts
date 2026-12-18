import { buildApp } from './app.ts'

// Só a própria máquina: nunca expor à rede.
console.log(await buildApp().listen({ host: '127.0.0.1', port: 4310 }))
