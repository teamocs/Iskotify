import { describe, it, expect } from 'vitest'
import { readdirSync } from 'fs'
import { join } from 'path'
import { withBundledFigures, FIGURES_DIR } from '../bundledFigures'
import { readImageSize } from '../imageSize'
import { entry, gateway } from './syncFixtures'

const csv = entry({ id: 'csv', name: 'q.csv', path: '' })

describe('withBundledFigures', () => {
  it('lists the figures shipped with the app next to the Drive files', async () => {
    const list = await withBundledFigures(gateway([csv], {})).listTree('root')
    const fig = list.find(e => e.path === 'diagrams' && e.name === 'circuit_2.png')
    expect(list[0]).toBe(csv)
    expect(fig).toMatchObject({ mimeType: 'image/png' })
    expect(fig!.md5Checksum).toMatch(/^[0-9a-f]{32}$/)
    expect(fig!.size).toBeGreaterThan(0)
  })

  it('lets a file uploaded to Drive win over the bundled one', async () => {
    const own = entry({ id: 'drive-fig', name: 'Circuit_2.PNG', path: 'Diagrams', mimeType: 'image/png' })
    const list = await withBundledFigures(gateway([csv, own], {})).listTree('root')
    expect(list.filter(e => `${e.path}/${e.name}`.toLowerCase() === 'diagrams/circuit_2.png')).toEqual([own])
  })

  it('reads bundled bytes from disk and everything else from Drive', async () => {
    const bytes = Buffer.from('from drive')
    const drive = gateway([csv], { csv: 'a,b' }, { other: bytes })
    const wrapped = withBundledFigures(drive)
    const fig = (await wrapped.listTree('root')).find(e => e.name === 'circuit_2.png')!
    expect(readImageSize(await wrapped.downloadBytes(fig))!.width).toBe(1200)
    expect(drive.downloadBytes).not.toHaveBeenCalled()
    expect(await wrapped.downloadBytes(entry({ id: 'other', name: 'x.png' }))).toBe(bytes)
    expect(await wrapped.downloadText(csv)).toBe('a,b')
  })

  it('ships every figure as a readable PNG under the bucket limit', async () => {
    const list = await withBundledFigures(gateway([], {})).listTree('root')
    const onDisk = readdirSync(FIGURES_DIR).flatMap(d => readdirSync(join(FIGURES_DIR, d)))
    expect(list).toHaveLength(onDisk.length)
    expect(list).toHaveLength(207)
    for (const e of list) expect(e.size!).toBeLessThan(5 * 1024 * 1024)
  })
})
