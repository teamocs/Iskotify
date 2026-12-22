// node shot.mjs in.html out.png [w] [h] [scale]
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const [i, o, w = 1600, h = 1200, s = 1] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s })
await p.goto(pathToFileURL(i).href); await p.screenshot({ path: o }); await b.close()
