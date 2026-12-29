import { readFile, mkdir } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { EVENTS, posterUrl } from '../src/data/events.ts'

const inventory = JSON.parse(await readFile('docs/source/live-inventory.json', 'utf8'))
const run = promisify(execFile)
const queue = [...EVENTS]
await mkdir('public/media/posters', { recursive: true })
async function worker() {
  for (let event; (event = queue.shift());) {
    const original = inventory.events.find((item) => item.img === event.poster)
    if (
      !original ||
      original.name !== event.name ||
      original.href.replace(/\/$/, '') !== event.registerUrl.replace(/\/$/, '')
    )
      throw new Error('Inventory mismatch for ' + event.id)
    const { stdout } = await run(
      'curl',
      [
        '--fail',
        '--silent',
        '--show-error',
        '--retry',
        '3',
        '--max-time',
        '35',
        posterUrl(event.poster, 800),
      ],
      { encoding: 'buffer', maxBuffer: 4_000_000 },
    )
    const image = sharp(stdout)
    const { width, height } = await image.metadata()
    if (width !== 800 || height !== 450) throw new Error(`${event.id} is ${width} x ${height}`)
    await image.webp({ quality: 86 }).toFile(`public/media/posters/${event.id}.webp`)
    console.log(event.id, width, height)
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
