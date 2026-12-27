import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { sections } from '../src/terrain-data.js'

const game = readFileSync('Merritt-Mayhem.html', 'utf8')
if (/\b(FONTDATA|SPEEDDATA|ET3BRAND|BUNDLE|[A-Z]+_MP3)\b/.test(game))
  throw new Error('The game still contains an unfilled template slot')
if (!game.includes(JSON.stringify(sections)))
  throw new Error('The built game is missing the current terrain profile')

// Wrangler publishes every file under this directory. Fail closed on stray files.
mkdirSync('dist', { recursive: true })
if (!lstatSync('dist').isDirectory() ||
    readdirSync('dist', { withFileTypes: true }).some(f => f.name !== 'index.html' || !f.isFile()))
  throw new Error('Expected dist/ to contain only the game index.html')

writeFileSync('dist/index.html', game)
console.log('Game SHA-256', createHash('sha256').update(game).digest('hex'))
