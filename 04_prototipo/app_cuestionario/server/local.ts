import { mkdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { loadEnv, type Connect, type Plugin } from 'vite'
import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'

/** Serves /api from the Vite process, with PostgreSQL stored in a folder. Local use only. */
export function localApi(): Plugin {
  let close = async () => {}

  function middleware(root: string, folder: string): Connect.NextHandleFunction {
    const env = loadEnv('', root, ['RESULTS_', 'SESSION_'])
    async function start() {
      const dataDir = `${root}/.data/${folder}`
      mkdirSync(dataDir, { recursive: true })
      const db = await PGlite.create(dataDir)
      await db.exec(SCHEMA)
      const app = createApp(db, {
        resultsPassword: env.RESULTS_PASSWORD ?? '',
        secret: env.SESSION_SECRET ?? '',
        secureCookie: false,
      })
      await app.ready()
      close = async () => {
        await app.close()
        await db.close()
      }
      return app
    }
    // Started on the first request, so tools that only read the Vite config never open the database.
    let app: ReturnType<typeof start> | undefined
    return (request, response, next) => {
      if (!request.url?.startsWith('/api/')) return next()
      app ??= start()
      app.then((ready) => ready.routing(request, response), (error) => {
        app = undefined
        console.error('[api] No se pudo iniciar. Compare el archivo .env con .env.example.', error)
        response.writeHead(500, { 'content-type': 'application/json' }).end('{"error":"server"}')
      })
    }
  }

  return {
    name: 'local-api',
    // Runs when the dev server stops, and also when Vite restarts it after a server file changes.
    buildEnd: () => close(),
    // Separate folders: PGlite allows a single process per database.
    configureServer(server) {
      server.middlewares.use(middleware(server.config.root, 'encuestas-dev'))
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware(server.config.root, 'encuestas-preview'))
      server.httpServer.on('close', () => void close())
    },
  }
}
