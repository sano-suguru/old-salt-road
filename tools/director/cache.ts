import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Cut } from './story.ts'

export function fingerprint(paths: string[]) {
  const hash = createHash('sha256')
  for (const file of paths) {
    const data = readFileSync(file)
    hash.update(JSON.stringify([file, data.length])).update(data)
  }
  return hash.digest('hex')
}

export function files(dir: string) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name))
    .toSorted()
}

export function keyFor(cut: Cut, version: string, skip: number, software: boolean) {
  const shot = Object.entries(cut)
    .filter(([k]) => k !== 'id' && k !== 'db')
    .toSorted(([a], [b]) => a.localeCompare(b))
  return createHash('sha256')
    .update(JSON.stringify([version, skip, software, shot]))
    .digest('hex')
}

const pair = (base: string) => [base + '.mp4', base + '.raw']
export function cached(base: string) {
  return (
    existsSync(base + '.sha256') &&
    pair(base).every((f) => existsSync(f)) &&
    readFileSync(base + '.sha256', 'utf8') === fingerprint(pair(base))
  )
}

export function save(dir: string, base: string) {
  renameSync(join(dir, 'video.mp4'), base + '.mp4')
  renameSync(join(dir, 'audio.raw'), base + '.raw')
  // 途中で止まった場合は、次の実行で映像と音をそろえて撮り直す。
  writeFileSync(base + '.sha256', fingerprint(pair(base)))
}
