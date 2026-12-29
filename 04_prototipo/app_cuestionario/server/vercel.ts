import type { IncomingMessage, ServerResponse } from 'node:http'
import { attachDatabasePool } from '@vercel/functions'
import { Pool } from 'pg'
import { createApp } from './app.ts'

/** Entry point of the published server: one Vercel function for all of /api, with Neon as database. */
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10_000 })
// Without a listener, an idle connection closed by Neon would stop the process.
pool.on('error', (error) => console.error('[db]', error.message))
attachDatabasePool(pool)

const app = createApp(pool, {
  resultsPassword: process.env.RESULTS_PASSWORD ?? '',
  secret: process.env.SESSION_SECRET ?? '',
  secureCookie: true,
})

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  await app.ready()
  app.routing(request, response)
}
