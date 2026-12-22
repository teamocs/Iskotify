// Draw the question figures the Drive sync reports as missing.
//   node scripts/question-figures/render.mjs [science|reading|language] [nameFilter]
// Each set exports `figures`: { 'diagrams/x.png': { html, mustContain?: string[] } }.
// Fails when a figure overflows its frame, throws, or lacks a required string.
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = dirname(fileURLToPath(import.meta.url))
const [set, filter = ''] = process.argv.slice(2)
const sets = set ? [set] : ['science', 'reading', 'language']
const jobs = []
for (const s of sets) {
  const { figures } = await import(`./sets/${s}.mjs`)
  for (const [name, fig] of Object.entries(figures)) if (name.includes(filter)) jobs.push([s, name, fig])
}
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ deviceScaleFactor: 3, viewport: { width: 640, height: 900 } })
const problems = []
const squash = t => t.replace(/\s+/g, ' ').trim()
const total = jobs.length
await Promise.all(Array.from({ length: 6 }, async () => {
  const p = await ctx.newPage()
  for (let job; (job = jobs.shift());) {
    const [s, name, fig] = job
    try {
      await p.setContent(fig.html)
      const { text, spill } = await p.evaluate(() => {
        const root = document.getElementById('fig'), box = root.getBoundingClientRect()
        const spill = []
        for (const el of root.querySelectorAll('*')) {
          if (el.closest('defs')) continue
          const r = el.getBoundingClientRect()
          if (r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1))
            spill.push(el.tagName + ':' + (el.textContent || '').slice(0, 30))
        }
        const texts = [...root.querySelectorAll('svg text')].map(t => t.textContent)
        return { text: root.innerText + '\n' + texts.join('\n'), spill }
      })
      if (spill.length) problems.push(`${name}: outside the frame -> ${spill.slice(0, 3).join(' | ')}`)
      for (const m of fig.mustContain ?? []) if (!squash(text).includes(squash(m))) problems.push(`${name}: missing text "${m}"`)
      const out = join(here, 'out', s, name)
      await mkdir(dirname(out), { recursive: true })
      await p.locator('#fig').screenshot({ path: out })
    } catch (e) { problems.push(`${name}: ${e.message}`) }
  }
}))
await browser.close()
console.log(`${total} figure(s) drawn, ${problems.length} problem(s)`)
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
