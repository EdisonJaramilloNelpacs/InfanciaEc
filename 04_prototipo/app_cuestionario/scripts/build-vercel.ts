import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Client } from 'pg'
import { build } from 'vite'
import { SCHEMA } from '../server/schema.ts'

// Prepares the database and writes .vercel/output, the folder Vercel publishes.
// Format: https://vercel.com/docs/build-output-api
const root = fileURLToPath(new URL('..', import.meta.url))
const output = `${root}.vercel/output`
const api = `${output}/functions/api.func`

function required(name: string, minLength = 1): string {
  const value = process.env[name] ?? ''
  if (value.length < minLength) throw new Error(`${name} is missing or has fewer than ${minLength} characters. Set it in Vercel.`)
  return value
}

// Stop here rather than publish a site that cannot work, or one with the example passwords.
required('DATABASE_URL')
for (const value of [required('RESULTS_PASSWORD', 12), required('SESSION_SECRET', 32)]) {
  if (/prueba/i.test(value)) throw new Error('RESULTS_PASSWORD and SESSION_SECRET must not be the local test values.')
}

rmSync(output, { recursive: true, force: true })
await build({ root })
await build({
  root,
  configFile: false,
  publicDir: false,
  ssr: { noExternal: true },
  build: { ssr: 'server/vercel.ts', outDir: api, target: 'node24', rolldownOptions: { output: { entryFileNames: 'index.mjs' } } },
})
mkdirSync(`${output}/static`, { recursive: true })
cpSync(`${root}dist`, `${output}/static`, { recursive: true })

const write = (file: string, value: object) => writeFileSync(file, JSON.stringify(value, null, 2))
write(`${api}/.vc-config.json`, {
  runtime: 'nodejs24.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  regions: ['fra1'], // Frankfurt, next to the database
  maxDuration: 30,
})
write(`${output}/config.json`, {
  version: 3,
  routes: [
    // Opened by QR only: keep it out of search engines.
    { src: '/.*', headers: { 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }, continue: true },
    { src: '/assets/.*', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/api(?:/.*)?', dest: '/api' },
    { handle: 'filesystem' },
    { src: '/(?!assets/).*', dest: '/index.html' },
  ],
})

// Last, so a failed build leaves the database as it was. Neon asks for the direct address for this.
const db = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL })
await db.connect()
await db.query(`begin; ${SCHEMA} commit;`)
await db.end()
console.log('Database and .vercel/output are ready.')
