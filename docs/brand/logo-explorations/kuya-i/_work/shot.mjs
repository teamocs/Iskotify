// node shot.mjs in.html out.png w h
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const [i,o,w,h]=process.argv.slice(2)
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({viewport:{width:+w,height:+h}})
await p.goto(pathToFileURL(resolve(i)).href)
await p.screenshot({path:o}); await b.close()
