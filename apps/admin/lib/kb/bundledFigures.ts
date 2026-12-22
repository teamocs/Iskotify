// Figures we drew for questions whose images never reached the Drive folder
// (scripts/question-figures). They are listed as if they sat beside the CSVs,
// so the sync, preview and publish steps need no special case. An image that is
// really in Drive at the same path always wins.

import { createHash } from 'crypto'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import type { DriveEntry, DriveGateway } from './syncDriveFolder'

export const FIGURES_DIR = join(process.cwd(), 'content', 'question-figures')
const PREFIX = 'bundled:'
const keyOf = (e: { path: string; name: string }) => `${e.path}/${e.name}`.toLowerCase()

async function bundledEntries(): Promise<DriveEntry[]> {
  const folders = await readdir(FIGURES_DIR)
  const perFolder = await Promise.all(folders.map(async path => {
    const names = await readdir(join(FIGURES_DIR, path))
    return Promise.all(names.map(async (name): Promise<DriveEntry> => {
      const bytes = await readFile(join(FIGURES_DIR, path, name))
      return {
        id: `${PREFIX}${path}/${name}`,
        name,
        path,
        mimeType: 'image/png',
        md5Checksum: createHash('md5').update(bytes).digest('hex'),
        size: bytes.length,
      }
    }))
  }))
  return perFolder.flat()
}

export function withBundledFigures(drive: DriveGateway): DriveGateway {
  return {
    async listTree(rootId, opts) {
      const [entries, bundled] = await Promise.all([drive.listTree(rootId, opts), bundledEntries()])
      const inDrive = new Set(entries.map(keyOf))
      return [...entries, ...bundled.filter(e => !inDrive.has(keyOf(e)))]
    },
    downloadText: (entry, opts) => drive.downloadText(entry, opts),
    downloadBytes: entry => entry.id.startsWith(PREFIX)
      ? readFile(join(FIGURES_DIR, entry.id.slice(PREFIX.length)))
      : drive.downloadBytes(entry),
  }
}
