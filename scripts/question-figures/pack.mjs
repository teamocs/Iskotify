// Copy the drawn figures into the admin app, shrunk to a 128-colour palette.
// The Drive sync serves them from there (apps/admin/lib/kb/bundledFigures.ts).
//   node scripts/question-figures/render.mjs && node scripts/question-figures/pack.mjs
import { mkdir, readdir, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '../../apps/admin/content/question-figures')
await rm(out, { recursive: true, force: true })
let count = 0
for (const set of ['science', 'reading', 'language']) {
  for (const folder of await readdir(join(here, 'out', set))) {
    await mkdir(join(out, folder), { recursive: true })
    const names = await readdir(join(here, 'out', set, folder))
    await Promise.all(names.map(name =>
      sharp(join(here, 'out', set, folder, name)).png({ palette: true, colours: 128, quality: 95, effort: 10, dither: 0.4 }).toFile(join(out, folder, name))))
    count += names.length
  }
}
console.log(`${count} figure(s) packed into ${out}`)
