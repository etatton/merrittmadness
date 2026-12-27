import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const url = 'https://merritt.et3.media/'
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const expected = digest(readFileSync('dist/index.html'))
const response = await fetch(url, {
  redirect: 'error',
  cache: 'no-store',
  signal: AbortSignal.timeout(30000)
})
if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`)
const actual = digest(new Uint8Array(await response.arrayBuffer()))
if (actual !== expected)
  throw new Error(`${url} serves ${actual}, expected ${expected}`)
console.log(`Verified ${url} matches dist/index.html (SHA-256 ${actual})`)
