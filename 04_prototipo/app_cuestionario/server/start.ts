import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import fastifyStatic from '@fastify/static'
import Fastify from 'fastify'
import { Pool } from 'pg'
import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'

/** Published server: the web from dist/ and the API under /api, on one address. */
const { DATABASE_URL, RESULTS_PASSWORD = '', SESSION_SECRET = '', PORT = '10000' } = process.env
if (!DATABASE_URL) throw new Error('DATABASE_URL is missing.')
if (/prueba/i.test(RESULTS_PASSWORD + SESSION_SECRET)) throw new Error('Do not publish with the local test values of .env.example.')

const pool = new Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 10_000 })
// Without a listener, an idle connection closed by the database would stop the process.
pool.on('error', (error) => console.error('[db]', error.message))

const api = createApp(pool, { resultsPassword: RESULTS_PASSWORD, secret: SESSION_SECRET, secureCookie: true })

const web = Fastify({ logger: false })
web.addHook('onSend', async (_request, reply) => {
  // Opened by QR only: keep it out of search engines.
  reply.headers({ 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' })
})
web.register(fastifyStatic, {
  root: fileURLToPath(new URL('../dist', import.meta.url)),
  cacheControl: false,
  // Asset names change with their content. The rest must be checked every time, or phones would miss updates.
  setHeaders: (reply, path) => {
    reply.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache')
  },
})
// Screens such as /resultados exist only in the browser: they all start from index.html.
web.setNotFoundHandler((request, reply) =>
  request.method === 'GET' && !request.url.startsWith('/assets/') ? reply.sendFile('index.html') : reply.code(404).send(),
)

await pool.query(`begin; ${SCHEMA} commit;`)
await Promise.all([api.ready(), web.ready()])

const server = createServer((request, response) => {
  const app = request.url?.startsWith('/api/') ? api : web
  app.routing(request, response)
})
server.listen(Number(PORT), '0.0.0.0', () => console.log(`Listening on port ${PORT}.`))

// Render sends SIGTERM before replacing the server: finish the uploads in progress first.
process.once('SIGTERM', () => {
  server.close(() => void pool.end())
  server.closeIdleConnections()
})
